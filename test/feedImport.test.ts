import { describe, expect, it, vi } from "vitest";
import { HttpRequest, type InvocationContext } from "@azure/functions";

import { importHandler } from "../src/functions/feedImports";
import { createAdminSessionCookieValue, ADMIN_SESSION_COOKIE_NAME } from "../src/lib/adminSession";
import { loadConfig } from "../src/lib/config";
import { hashSecret, IMPORT_SCHEMA, validateCommit, validateManifest, type FeedImport, type ImportHandoff } from "../src/lib/feedImport";
import type { SourceFeedEntity } from "../src/lib/tableStore";

const config = loadConfig({ OUTPUT_STORAGE_ACCOUNT: "teststorage", ENABLE_TABLE_STORAGE: "true", ADMIN_ACCESS_CODE: "secret" });
const cookie = `${ADMIN_SESSION_COOKIE_NAME}=${createAdminSessionCookieValue(config)}`;
const context = { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() } as unknown as InvocationContext;
const fixture = (ref = "team-1", name = "Team A", url = "https://example.com/team.ics") => ({ schemaVersion: IMPORT_SCHEMA, generatedAt: "2026-12-21T00:00:00Z", feeds: [{ clientRef: ref, name, url, provider: "teamsnap", scope: "team" }] });
const request = (body?: unknown, params: Record<string, string> = {}, headers: Record<string, string> = {}) => new HttpRequest({ url: "https://example.com/api/feed-imports", method: body === undefined ? "GET" : "POST", headers: { cookie, "x-requested-with": "XMLHttpRequest", ...headers }, params, ...(body === undefined ? {} : { body: { string: JSON.stringify(body) } }) });

function setup() {
  const records = new Map<string, FeedImport>();
  const handoffs = new Map<string, ImportHandoff>();
  const created: SourceFeedEntity[] = [];
  const refresh = vi.fn().mockResolvedValue(undefined);
  const validate = vi.fn().mockResolvedValue({ valid: true, eventCount: 2 });
  const imports = { get: async (id: string) => records.get(id) ?? null, put: async (record: FeedImport) => { records.set(record.id, record); }, getHandoff: async (hash: string) => handoffs.get(hash) ?? null, putHandoff: async (record: ImportHandoff) => { handoffs.set(record.tokenHash, record); } };
  const feeds = { listFeeds: vi.fn().mockResolvedValue([]), getFeed: vi.fn().mockResolvedValue(null), createFeed: vi.fn(async (feed: Omit<SourceFeedEntity, "createdAt" | "updatedAt">) => { const entity = { ...feed, createdAt: "", updatedAt: "" }; created.push(entity); return entity; }) };
  return { config: () => config, imports: () => imports, feeds: () => feeds, validate, refresh, records, handoffs, created };
}

describe("feed import manifest", () => {
  it("validates and normalizes without accepting credentials or unknown data", () => {
    expect(validateManifest(fixture("team-1", "Team A", "webcal://example.com/team.ics")).valid).toBe(true);
    expect(validateManifest(fixture("team-1", "Team A", "https://u:p@example.com/team.ics")).valid).toBe(false);
    expect(validateManifest({ ...fixture(), cookie: "secret" }).valid).toBe(false);
    expect(validateManifest({ ...fixture(), feeds: [fixture().feeds[0], fixture().feeds[0]] }).valid).toBe(false);
  });
  it("requires explicit commit selections and warning acknowledgement", () => {
    expect(validateCommit({ clientRefs: ["team-1"], acknowledgeWarnings: false }).valid).toBe(true);
    expect(validateCommit({ clientRefs: [] }).valid).toBe(false);
  });
  it("previews masked URLs and commits only selected feeds once", async () => {
    const deps = setup();
    const preview = await importHandler("preview", deps)(request(fixture()), context);
    const data = preview.jsonBody as { data: { importId: string; candidates: Array<{ clientRef: string; url?: string }> } };
    expect(data.data.candidates[0].url).toBeUndefined();
    expect(deps.created).toHaveLength(0);
    const commit = await importHandler("commit", deps)(request({ clientRefs: ["team-1"], acknowledgeWarnings: false }, { importId: data.data.importId }), context);
    expect(commit.status).toBe(200);
    expect(deps.created).toHaveLength(1);
    expect(deps.refresh).toHaveBeenCalledTimes(1);
    const replay = await importHandler("commit", deps)(request({ clientRefs: ["team-1"], acknowledgeWarnings: false }, { importId: data.data.importId }), context);
    expect(replay.status).toBe(409);
  });
  it("rejects missing admin sessions and makes handoff tokens single-use and staging-only", async () => {
    const deps = setup();
    const denied = await importHandler("preview", deps)(request(fixture(), {}, { cookie: "" }), context);
    expect(denied.status).toBe(401);
    const issued = await importHandler("handoff", deps)(request({}), context);
    const token = (issued.jsonBody as { data: { token: string } }).data.token;
    expect(deps.handoffs.get(hashSecret(token))).toBeDefined();
    const stage = await importHandler("stage", deps)(request(fixture(), {}, { cookie: "", authorization: `Bearer ${token}` }), context);
    expect(stage.status).toBe(200);
    expect(deps.created).toHaveLength(0);
    const replay = await importHandler("stage", deps)(request(fixture(), {}, { cookie: "", authorization: `Bearer ${token}` }), context);
    expect(replay.status).toBe(401);
  });
  it("allows warnings only when acknowledged and treats existing feeds as duplicates", async () => {
    const deps = setup();
    deps.validate.mockResolvedValue({ valid: true, eventCount: 0, warnings: ["No events"] });
    const preview = await importHandler("preview", deps)(request(fixture()), context);
    const id = (preview.jsonBody as { data: { importId: string } }).data.importId;
    const denied = await importHandler("commit", deps)(request({ clientRefs: ["team-1"], acknowledgeWarnings: false }, { importId: id }), context);
    expect(denied.status).toBe(400);
    const accepted = await importHandler("commit", deps)(request({ clientRefs: ["team-1"], acknowledgeWarnings: true }, { importId: id }), context);
    expect(accepted.status).toBe(200);
    deps.feeds().listFeeds.mockResolvedValue([{ id: "x", name: "Team A", url: "https://example.com/team.ics" }]);
    const duplicate = await importHandler("preview", deps)(request(fixture()), context);
    expect((duplicate.jsonBody as { data: { candidates: Array<{ status: string }> } }).data.candidates[0].status).toBe("duplicate");
  });
  it("rejects a revoked handoff and returns staging status only to its owner", async () => {
    const deps = setup();
    const issued = await importHandler("handoff", deps)(request({}), context);
    const token = (issued.jsonBody as { data: { token: string } }).data.token;
    const status = await importHandler("handoff-status", deps)(request({ token }), context);
    expect((status.jsonBody as { data: { importId?: string } }).data.importId).toBeUndefined();
    const revoked = await importHandler("revoke", deps)(request({ token }), context);
    expect(revoked.status).toBe(200);
    const stage = await importHandler("stage", deps)(request(fixture(), {}, { cookie: "", authorization: `Bearer ${token}` }), context);
    expect(stage.status).toBe(401);
  });
  it("validates unresolved teams separately without allowing secret fields or messages", () => {
    const unresolved = { clientRef: "missing", name: "Team B", provider: "leagueapps", scope: "team", reason: "manual-required" };
    expect(validateManifest({ ...fixture(), feeds: [], unresolved: [unresolved] }).valid).toBe(true);
    expect(validateManifest({ ...fixture(), feeds: [] }).valid).toBe(false);
    expect(validateManifest({ ...fixture(), unresolved: [{ ...unresolved, clientRef: "team-1" }] }).valid).toBe(false);
    expect(validateManifest({ ...fixture(), unresolved: [{ ...unresolved, url: "https://secret.example" }] }).valid).toBe(false);
    expect(validateManifest({ ...fixture(), unresolved: [{ ...unresolved, message: "Bearer secret" }] }).valid).toBe(false);
    expect(validateManifest({ ...fixture(), unresolved: [{ ...unresolved, message: "https://secret.example" }] }).valid).toBe(false);
  });
  it("flags duplicate URLs in the batch and matching names without dropping or exposing links", async () => {
    const deps = setup();
    const feeds = [fixture().feeds[0], { ...fixture().feeds[0], clientRef: "two" }, { ...fixture().feeds[0], clientRef: "three", url: "https://example.com/other.ics" }];
    const response = await importHandler("preview", deps)(request({ ...fixture(), feeds }), context);
    const data = (response.jsonBody as { data: { candidates: Array<{ status: string; warnings?: string[]; url?: string }> } }).data;
    expect(data.candidates.map((candidate) => candidate.status)).toEqual(["ready", "duplicate", "warning"]);
    expect(data.candidates[2].warnings?.[0]).toMatch(/same team name/i);
    expect(data.candidates.every((candidate) => !("url" in candidate))).toBe(true);
    expect(deps.validate).toHaveBeenCalledTimes(2);
  });
  it("stages unresolved-only manifests and keeps them separate from candidates", async () => {
    const deps = setup();
    const issued = await importHandler("handoff", deps)(request({}), context);
    const token = (issued.jsonBody as { data: { token: string } }).data.token;
    const unresolved = [{ clientRef: "missing", name: "Team B", provider: "leagueapps", scope: "team", reason: "manual-required" }];
    const stage = await importHandler("stage", deps)(request({ ...fixture(), feeds: [], unresolved }, {}, { cookie: "", authorization: `Bearer ${token}` }), context);
    const id = (stage.jsonBody as { data: { importId: string } }).data.importId;
    expect(stage.status).toBe(200);
    expect((stage.jsonBody as { data: { candidates: unknown[]; unresolved: unknown[] } }).data).toMatchObject({ candidates: [], unresolved });
    const get = await importHandler("get", deps)(request(undefined, { importId: id }), context);
    expect((get.jsonBody as { data: { unresolved: unknown[] } }).data.unresolved).toEqual(unresolved);
    expect(deps.created).toHaveLength(0);
    expect(deps.validate).not.toHaveBeenCalled();
  });
});

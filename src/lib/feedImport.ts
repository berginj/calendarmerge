import { createHash, randomBytes } from "node:crypto";
import { TableClient } from "@azure/data-tables";
import { DefaultAzureCredential } from "@azure/identity";

import type { ValidationResult } from "./api-types";
import { fieldError, invalid, valid } from "./httpValidation";
import { looksLikeConnectionString, normalizeFeedUrl } from "./util";

export const IMPORT_SCHEMA = "calendarmerge.feed-import.v1";
export const IMPORT_MAX_BYTES = 24 * 1024;
export const IMPORT_MAX_FEEDS = 50;
export const IMPORT_TTL_MS = 15 * 60 * 1000;
export const HANDOFF_TTL_MS = 10 * 60 * 1000;
export const PROVIDERS = ["gamechanger", "teamsnap", "sportsengine", "leagueapps", "teamsideline", "teamlinkt", "sportsconnect", "arbitersports", "google", "unknown"] as const;
export const SCOPES = ["team", "person", "organization", "division", "combined", "unknown"] as const;
export const UNRESOLVED_REASONS = ["manual-required", "permission-locked", "unavailable", "not-found", "ambiguous", "other"] as const;

export interface ImportFeed {
  clientRef: string;
  name: string;
  url: string;
  provider?: typeof PROVIDERS[number];
  scope?: typeof SCOPES[number];
}

export interface UnresolvedFeed { clientRef: string; name: string; provider?: typeof PROVIDERS[number]; scope?: typeof SCOPES[number]; reason: typeof UNRESOLVED_REASONS[number]; message?: string }
export interface FeedManifest { schemaVersion: typeof IMPORT_SCHEMA; generatedAt: string; feeds: ImportFeed[]; unresolved?: UnresolvedFeed[] }
export interface ImportCandidate extends ImportFeed {
  status: "ready" | "warning" | "duplicate" | "invalid";
  message?: string;
  warnings?: string[];
  eventCount?: number;
  detectedPlatform?: string;
  eventDateRange?: { earliest: string; latest: string };
}
export interface FeedImport {
  id: string;
  owner: string;
  expiresAt: string;
  candidates: ImportCandidate[];
  unresolved?: UnresolvedFeed[];
  committed?: boolean;
  commitOutcome?: { created: string[]; failed: string[] };
}
export interface ImportHandoff { owner: string; expiresAt: string; tokenHash: string; importId?: string }

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newHandoffToken(): string { return randomBytes(32).toString("base64url"); }

export function validateManifest(input: unknown): ValidationResult<FeedManifest> {
  const errors: Record<string, string[]> = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return invalid({ body: ["Manifest must be an object."] });
  const root = input as Record<string, unknown>;
  if (Buffer.byteLength(JSON.stringify(input), "utf8") > IMPORT_MAX_BYTES) fieldError(errors, "body", `Manifest exceeds ${IMPORT_MAX_BYTES} bytes.`);
  for (const key of Object.keys(root)) if (!["schemaVersion", "generatedAt", "feeds", "unresolved"].includes(key)) fieldError(errors, key, "Unknown manifest field.");
  if (root.schemaVersion !== IMPORT_SCHEMA) fieldError(errors, "schemaVersion", "Unsupported manifest schema version.");
  if (typeof root.generatedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(root.generatedAt) || !Number.isFinite(Date.parse(root.generatedAt))) fieldError(errors, "generatedAt", "Use an ISO-8601 timestamp.");
  if (!Array.isArray(root.feeds) || root.feeds.length > IMPORT_MAX_FEEDS) fieldError(errors, "feeds", `Provide an array of at most ${IMPORT_MAX_FEEDS} feeds.`);
  if (Array.isArray(root.feeds) && root.unresolved === undefined && !root.feeds.length) fieldError(errors, "feeds", "Provide at least one feed or unresolved team.");
  if (root.unresolved !== undefined && (!Array.isArray(root.unresolved) || root.unresolved.length > IMPORT_MAX_FEEDS)) fieldError(errors, "unresolved", `Provide an array of at most ${IMPORT_MAX_FEEDS} unresolved teams.`);
  if (Array.isArray(root.feeds) && Array.isArray(root.unresolved) && root.feeds.length + root.unresolved.length > IMPORT_MAX_FEEDS) fieldError(errors, "body", `Provide at most ${IMPORT_MAX_FEEDS} total entries.`);
  if (Array.isArray(root.feeds) && Array.isArray(root.unresolved) && !root.feeds.length && !root.unresolved.length) fieldError(errors, "feeds", "Provide at least one feed or unresolved team.");
  const feeds: ImportFeed[] = [];
  const unresolved: UnresolvedFeed[] = [];
  const refs = new Set<string>();
  const validateIdentity = (row: Record<string, unknown>, path: string) => {
    const ref = typeof row.clientRef === "string" ? row.clientRef.trim() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(ref)) fieldError(errors, `${path}.clientRef`, "Use 1–64 letters, numbers, dashes or underscores.");
    if (refs.has(ref)) fieldError(errors, `${path}.clientRef`, "Feed reference must be unique.");
    refs.add(ref);
    if (!name || name.length > 100 || /[a-z][a-z0-9+.-]*:\/\//i.test(name)) fieldError(errors, `${path}.name`, "Use a name between 1 and 100 characters without URLs.");
    if (row.provider !== undefined && !PROVIDERS.includes(row.provider as typeof PROVIDERS[number])) fieldError(errors, `${path}.provider`, "Unknown provider.");
    if (row.scope !== undefined && !SCOPES.includes(row.scope as typeof SCOPES[number])) fieldError(errors, `${path}.scope`, "Unknown scope.");
    return { clientRef: ref, name, provider: row.provider as ImportFeed["provider"], scope: row.scope as ImportFeed["scope"] };
  };
  if (Array.isArray(root.feeds)) root.feeds.slice(0, IMPORT_MAX_FEEDS).forEach((item: unknown, index: number) => {
    const path = `feeds.${index}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) { fieldError(errors, path, "Feed must be an object."); return; }
    const row = item as Record<string, unknown>;
    for (const key of Object.keys(row)) if (!["clientRef", "name", "url", "provider", "scope"].includes(key)) fieldError(errors, `${path}.${key}`, "Unknown feed field.");
    const identity = validateIdentity(row, path);
    let url = "";
    if (typeof row.url !== "string" || row.url.length > 2048) fieldError(errors, `${path}.url`, "Use a calendar URL of at most 2048 characters.");
    else {
      try {
        url = normalizeFeedUrl(row.url);
        const parsed = new URL(url);
        if (parsed.username || parsed.password) throw new Error("URL credentials are not allowed.");
      } catch { fieldError(errors, `${path}.url`, "Use a valid public HTTP(S) or webcal URL without embedded credentials."); }
    }
    feeds.push({ ...identity, url });
  });
  if (Array.isArray(root.unresolved)) root.unresolved.slice(0, IMPORT_MAX_FEEDS).forEach((item: unknown, index: number) => {
    const path = `unresolved.${index}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) { fieldError(errors, path, "Unresolved team must be an object."); return; }
    const row = item as Record<string, unknown>;
    for (const key of Object.keys(row)) if (!["clientRef", "name", "provider", "scope", "reason", "message"].includes(key)) fieldError(errors, `${path}.${key}`, "Unknown unresolved field.");
    const identity = validateIdentity(row, path);
    if (!UNRESOLVED_REASONS.includes(row.reason as typeof UNRESOLVED_REASONS[number])) fieldError(errors, `${path}.reason`, "Unknown unresolved reason.");
    if (row.message !== undefined && (typeof row.message !== "string" || row.message.length > 200 || /[a-z][a-z0-9+.-]*:\/\/|\bbearer\s/i.test(row.message))) fieldError(errors, `${path}.message`, "Use a short message without URLs or tokens.");
    unresolved.push({ ...identity, reason: row.reason as UnresolvedFeed["reason"], ...(typeof row.message === "string" ? { message: row.message } : {}) });
  });
  if (Object.keys(errors).length) return invalid(errors);
  return valid({ schemaVersion: IMPORT_SCHEMA, generatedAt: root.generatedAt as string, feeds, ...(unresolved.length ? { unresolved } : {}) });
}

export function validateManifestRequestSize(request: { headers: { get(name: string): string | null } }): boolean {
  const length = request.headers.get("content-length");
  return length === null || (!Number.isNaN(Number(length)) && Number(length) <= IMPORT_MAX_BYTES);
}

export function validateCommit(input: unknown): ValidationResult<{ clientRefs: string[]; acknowledgeWarnings: boolean }> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return invalid({ body: ["Commit must be an object."] });
  const row = input as Record<string, unknown>;
  const errors: Record<string, string[]> = {};
  for (const key of Object.keys(row)) if (!["clientRefs", "acknowledgeWarnings"].includes(key)) fieldError(errors, key, "Unknown field.");
  if (!Array.isArray(row.clientRefs) || !row.clientRefs.length || row.clientRefs.length > IMPORT_MAX_FEEDS || row.clientRefs.some((ref) => typeof ref !== "string" || !ref) || new Set(row.clientRefs).size !== row.clientRefs.length) fieldError(errors, "clientRefs", "Select one or more unique references.");
  if (typeof row.acknowledgeWarnings !== "boolean") fieldError(errors, "acknowledgeWarnings", "Acknowledge warnings explicitly.");
  if (Object.keys(errors).length) return invalid(errors);
  return valid({ clientRefs: row.clientRefs as string[], acknowledgeWarnings: row.acknowledgeWarnings as boolean });
}

export function publicCandidates(record: FeedImport): Array<Omit<ImportCandidate, "url">> {
  return record.candidates.map(({ url: _url, ...candidate }) => candidate);
}

export interface ImportStore {
  get(id: string): Promise<FeedImport | null>;
  put(record: FeedImport): Promise<void>;
  claimCommit?(id: string): Promise<boolean>;
  getHandoff(hash: string): Promise<ImportHandoff | null>;
  putHandoff(record: ImportHandoff): Promise<void>;
  claimHandoff?(hash: string, importId: string): Promise<boolean>;
}

export class TableImportStore implements ImportStore {
  private readonly imports: TableClient;
  private readonly handoffs: TableClient;

  constructor(connection: string) {
    const client = (name: string) => looksLikeConnectionString(connection)
      ? TableClient.fromConnectionString(connection, name)
      : new TableClient(`https://${connection}.table.core.windows.net`, name, new DefaultAzureCredential());
    this.imports = client("FeedImports");
    this.handoffs = client("FeedImportHandoffs");
  }

  private async ensure(client: TableClient): Promise<void> {
    try { await client.createTable(); } catch (error) {
      if (!error || typeof error !== "object" || !("statusCode" in error) || error.statusCode !== 409) throw error;
    }
  }

  async get(id: string): Promise<FeedImport | null> {
    await this.ensure(this.imports);
    const row = await this.getRow(this.imports, id);
    return row ? JSON.parse(row.data) as FeedImport : null;
  }

  async put(record: FeedImport): Promise<void> {
    await this.ensure(this.imports);
    await this.imports.upsertEntity({ partitionKey: "default", rowKey: record.id, data: JSON.stringify(record) }, "Replace");
  }

  async getHandoff(hash: string): Promise<ImportHandoff | null> {
    await this.ensure(this.handoffs);
    const row = await this.getRow(this.handoffs, hash);
    return row ? JSON.parse(row.data) as ImportHandoff : null;
  }

  async putHandoff(record: ImportHandoff): Promise<void> {
    await this.ensure(this.handoffs);
    await this.handoffs.upsertEntity({ partitionKey: "default", rowKey: record.tokenHash, data: JSON.stringify(record) }, "Replace");
  }

  async claimHandoff(hash: string, importId: string): Promise<boolean> {
    await this.ensure(this.handoffs);
    try {
      const row = await this.handoffs.getEntity<{ data: string }>("default", hash);
      const record = JSON.parse(row.data) as ImportHandoff;
      if (record.importId || Date.parse(record.expiresAt) <= Date.now()) return false;
      await this.handoffs.updateEntity({ partitionKey: "default", rowKey: hash, data: JSON.stringify({ ...record, importId }) }, "Replace", { etag: row.etag });
      return true;
    } catch (error) {
      if (error && typeof error === "object" && "statusCode" in error && (error.statusCode === 409 || error.statusCode === 412 || error.statusCode === 404)) return false;
      throw error;
    }
  }

  async claimCommit(id: string): Promise<boolean> {
    await this.ensure(this.imports);
    try {
      const row = await this.imports.getEntity<{ data: string }>("default", id);
      const record = JSON.parse(row.data) as FeedImport;
      if ((record.committed && !record.commitOutcome?.failed.length) || Date.parse(record.expiresAt) <= Date.now()) return false;
      await this.imports.updateEntity({ partitionKey: "default", rowKey: id, data: JSON.stringify({ ...record, committed: true }) }, "Replace", { etag: row.etag });
      return true;
    } catch (error) {
      if (error && typeof error === "object" && "statusCode" in error && (error.statusCode === 409 || error.statusCode === 412 || error.statusCode === 404)) return false;
      throw error;
    }
  }

  private async getRow(client: TableClient, id: string): Promise<{ data: string } | null> {
    try { return await client.getEntity<{ data: string }>("default", id); } catch (error) {
      if (error && typeof error === "object" && "statusCode" in error && error.statusCode === 404) return null;
      throw error;
    }
  }
}

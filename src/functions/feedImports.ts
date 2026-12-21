import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from "@azure/functions";

import { adminSessionIdentity, buildAdminUnauthorizedResponse, verifyCsrfHeader } from "../lib/adminSession";
import { createErrorResponse, createPartialSuccessResponse, createSuccessResponse, ERROR_CODES, toHttpResponse } from "../lib/api-types";
import { getConfig } from "../lib/config";
import { validateFeed } from "../lib/feedValidation";
import { HANDOFF_TTL_MS, hashSecret, IMPORT_TTL_MS, newHandoffToken, publicCandidates, TableImportStore, validateCommit, validateManifest, validateManifestRequestSize, type FeedImport, type ImportCandidate, type ImportHandoff, type ImportStore, type UnresolvedFeed } from "../lib/feedImport";
import { parseJsonObjectRequest, validationErrorResponse } from "../lib/httpValidation";
import { createLogger } from "../lib/log";
import { TableStore } from "../lib/tableStore";
import type { AppConfig, SourceFeedConfig } from "../lib/types";
import { errorMessage, generateId, getStorageConnectionString, normalizeFeedUrl } from "../lib/util";

interface Dependencies {
  config: () => AppConfig;
  imports: (config: AppConfig) => ImportStore;
  feeds: (config: AppConfig) => Pick<TableStore, "listFeeds" | "getFeed" | "createFeed">;
  validate: typeof validateFeed;
  refresh: (logger: ReturnType<typeof createLogger>) => Promise<unknown>;
}

const dependencies: Dependencies = {
  config: getConfig,
  imports: (config) => new TableImportStore(getStorageConnectionString(config.outputStorageAccount)),
  feeds: (config) => new TableStore(getStorageConnectionString(config.outputStorageAccount)),
  validate: validateFeed,
  refresh: async (logger) => { const { runRefresh } = await import("../lib/refresh"); return runRefresh(logger, "feed_import"); },
};

export function importHandler(action: "preview" | "commit" | "handoff" | "stage" | "revoke" | "get" | "handoff-status", deps: Dependencies = dependencies) {
  return async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const requestId = generateId();
    const logger = createLogger(context).withContext(undefined, requestId).setCategory("api");
    try {
      const config = deps.config();
      const owner = adminSessionIdentity(request, config);
      if (action !== "stage" && !owner) return buildAdminUnauthorizedResponse(requestId);
      if (action !== "stage" && action !== "get" && !verifyCsrfHeader(request)) return buildAdminUnauthorizedResponse(requestId, "Missing CSRF header");
      const store = deps.imports(config);
      if (action === "get" && owner) {
        const id = request.params.importId;
        if (!id || !/^[a-f0-9-]{36}$/.test(id)) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Import not found."));
        const record = await store.get(id);
        if (!record || record.owner !== owner || Date.parse(record.expiresAt) <= Date.now()) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Import not found or expired."));
        return toHttpResponse(createSuccessResponse(requestId, { importId: record.id, expiresAt: record.expiresAt, candidates: publicCandidates(record), unresolved: record.unresolved ?? [], committed: Boolean(record.commitOutcome), ...(record.commitOutcome ? { commitOutcome: record.commitOutcome } : {}) }));
      }
      if (action === "handoff" && owner) {
        const token = newHandoffToken();
        const tokenHash = hashSecret(token);
        const expiresAt = new Date(Date.now() + HANDOFF_TTL_MS).toISOString();
        await store.putHandoff({ owner, expiresAt, tokenHash });
        logger.info("feed_import_handoff_created", { requestId });
        return toHttpResponse(createSuccessResponse(requestId, { token, expiresAt }));
      }
      if (action === "revoke" && owner) {
        const parsed = await parseJsonObjectRequest(request);
        if (!parsed.valid) return validationErrorResponse(requestId, parsed.message, parsed.errors, parsed.code);
        const token = parsed.data.token;
        if (typeof token !== "string" || token.length > 128) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.VALIDATION_ERROR, "A handoff token is required."));
        const record = await store.getHandoff(hashSecret(token));
        if (!record || record.owner !== owner) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Handoff not found."));
        await store.putHandoff({ ...record, expiresAt: new Date(0).toISOString() });
        return toHttpResponse(createSuccessResponse(requestId, { revoked: true }));
      }
      if (action === "handoff-status" && owner) {
        const parsed = await parseJsonObjectRequest(request);
        if (!parsed.valid) return validationErrorResponse(requestId, parsed.message, parsed.errors, parsed.code);
        const token = parsed.data.token;
        if (typeof token !== "string" || token.length > 128) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.VALIDATION_ERROR, "A handoff token is required."));
        const record = await store.getHandoff(hashSecret(token));
        if (!record || record.owner !== owner) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Handoff not found."));
        return toHttpResponse(createSuccessResponse(requestId, { importId: record.importId, expired: Date.parse(record.expiresAt) <= Date.now() }));
      }
      if (action === "stage") {
        if (!validateManifestRequestSize(request)) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.VALIDATION_ERROR, "Manifest is too large."));
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token || token.length > 128) return buildAdminUnauthorizedResponse(requestId, "Valid handoff token required");
        const tokenHash = hashSecret(token);
        const handoff = await store.getHandoff(tokenHash);
        if (!handoff || handoff.importId || Date.parse(handoff.expiresAt) <= Date.now()) return buildAdminUnauthorizedResponse(requestId, "Handoff expired or already used");
        const parsed = await parseJsonObjectRequest(request);
        if (!parsed.valid) return validationErrorResponse(requestId, parsed.message, parsed.errors, parsed.code);
        const checked = validateManifest(parsed.data);
        if (!checked.valid) return validationErrorResponse(requestId, "Invalid manifest", checked.errors);
        const record = await previewImport(checked.data.feeds, handoff.owner, deps, config, logger, checked.data.unresolved);
        const fresh = await store.getHandoff(tokenHash);
        if (!fresh || fresh.importId || Date.parse(fresh.expiresAt) <= Date.now()) return buildAdminUnauthorizedResponse(requestId, "Handoff expired or already used");
        await store.put(record);
        if (store.claimHandoff) {
          if (!await store.claimHandoff(tokenHash, record.id)) return buildAdminUnauthorizedResponse(requestId, "Handoff expired or already used");
        } else {
          await store.putHandoff({ ...handoff, importId: record.id });
        }
        logger.info("feed_import_staged", { requestId, count: record.candidates.length });
        return toHttpResponse(createSuccessResponse(requestId, { importId: record.id, expiresAt: record.expiresAt, candidates: publicCandidates(record), unresolved: record.unresolved ?? [] }));
      }
      if (action === "preview" && owner) {
        if (!validateManifestRequestSize(request)) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.VALIDATION_ERROR, "Manifest is too large."));
        const parsed = await parseJsonObjectRequest(request);
        if (!parsed.valid) return validationErrorResponse(requestId, parsed.message, parsed.errors, parsed.code);
        const checked = validateManifest(parsed.data);
        if (!checked.valid) return validationErrorResponse(requestId, "Invalid manifest", checked.errors);
        const record = await previewImport(checked.data.feeds, owner, deps, config, logger, checked.data.unresolved);
        await store.put(record);
        logger.info("feed_import_previewed", { requestId, count: record.candidates.length });
        return toHttpResponse(createSuccessResponse(requestId, { importId: record.id, expiresAt: record.expiresAt, candidates: publicCandidates(record), unresolved: record.unresolved ?? [] }));
      }
      if (action === "commit" && owner) {
        const id = request.params.importId;
        if (!id || !/^[a-f0-9-]{36}$/.test(id)) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Import not found."));
        const parsed = await parseJsonObjectRequest(request);
        if (!parsed.valid) return validationErrorResponse(requestId, parsed.message, parsed.errors, parsed.code);
        const checked = validateCommit(parsed.data);
        if (!checked.valid) return validationErrorResponse(requestId, "Invalid selection", checked.errors);
        const record = await store.get(id);
        if (!record || record.owner !== owner || Date.parse(record.expiresAt) <= Date.now()) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Import not found or expired."));
        if (record.committed && !record.commitOutcome?.failed.length) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.CONFLICT, "Import has already been committed."));
        const selected = record.candidates.filter((candidate) => checked.data.clientRefs.includes(candidate.clientRef));
        if (selected.length !== checked.data.clientRefs.length || selected.some((candidate) => candidate.status === "invalid" || candidate.status === "duplicate" || (candidate.status === "warning" && !checked.data.acknowledgeWarnings))) {
          return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.VALIDATION_ERROR, "Selection includes invalid, duplicate, or unacknowledged candidates."));
        }
        if (record.committed && checked.data.clientRefs.some((ref) => !record.commitOutcome?.failed.includes(ref))) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.CONFLICT, "Already-created feeds cannot be committed again."));
        if (store.claimCommit ? !await store.claimCommit(record.id) : false) return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.CONFLICT, "Import has already been committed."));
        const feeds = deps.feeds(config);
        const created: string[] = [];
        const failed: Array<{ clientRef: string; message: string }> = [];
        for (const candidate of selected) {
          const id = TableStore.generateFeedId(candidate.url);
          try {
            if (await feeds.getFeed(id)) { failed.push({ clientRef: candidate.clientRef, message: "Feed already exists." }); continue; }
            await feeds.createFeed({ partitionKey: "default", rowKey: id, id, name: candidate.name, url: candidate.url, enabled: true });
            created.push(candidate.clientRef);
          } catch (error) {
            logger.warn("feed_import_item_failed", { requestId, clientRef: candidate.clientRef, error: errorMessage(error) });
            failed.push({ clientRef: candidate.clientRef, message: "Could not create this feed." });
          }
        }
        const previousCreated = record.commitOutcome?.created ?? [];
        await store.put({ ...record, committed: true, commitOutcome: { created: [...previousCreated, ...created], failed: failed.map((item) => item.clientRef) } });
        if (created.length) void deps.refresh(logger).catch((error) => logger.warn("feed_import_refresh_failed", { requestId, error: errorMessage(error) }));
        logger.info("feed_import_committed", { requestId, created: created.length, failed: failed.length });
        const result = { importId: record.id, created, failed, refreshTriggered: created.length > 0 };
        return toHttpResponse(failed.length ? createPartialSuccessResponse(requestId, result, ["Some selected feeds could not be created."]) : createSuccessResponse(requestId, result));
      }
      return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.NOT_FOUND, "Import operation not found."));
    } catch (error) {
      logger.error("feed_import_failed", { requestId, error: errorMessage(error) });
      return toHttpResponse(createErrorResponse(requestId, ERROR_CODES.INTERNAL_ERROR, "Feed import failed."));
    }
  };
}

async function previewImport(feeds: Array<{ clientRef: string; name: string; url: string; provider?: string; scope?: string }>, owner: string, deps: Dependencies, config: AppConfig, logger: ReturnType<typeof createLogger>, unresolved?: UnresolvedFeed[]): Promise<FeedImport> {
  const existing = await deps.feeds(config).listFeeds("default", { includeDisabled: true });
  const urls = new Set(existing.map((feed) => normalizeFeedUrl(feed.url)));
  const names = new Map<string, string>();
  const candidates: ImportCandidate[] = [];
  for (const feed of feeds) {
    const candidate: ImportCandidate = { ...feed, provider: feed.provider as ImportCandidate["provider"], scope: feed.scope as ImportCandidate["scope"], status: "ready" };
    if (urls.has(feed.url)) { candidate.status = "duplicate"; candidate.message = "This subscription already exists in CalendarMerge or earlier in this batch."; candidates.push(candidate); continue; }
    urls.add(feed.url);
    const name = feed.name.toLocaleLowerCase();
    if (names.has(name) && names.get(name) !== feed.url) { candidate.status = "warning"; candidate.warnings = ["Another calendar in this batch has the same team name but a different subscription URL. Confirm this is intentional."]; }
    names.set(name, feed.url);
    const source: SourceFeedConfig = { id: feed.clientRef, name: feed.name, url: feed.url };
    const validation = await deps.validate(source, config, logger);
    candidate.eventCount = validation.eventCount;
    candidate.detectedPlatform = validation.detectedPlatform;
    candidate.eventDateRange = validation.eventDateRange;
    if (!validation.valid) { candidate.status = "invalid"; candidate.message = "Could not fetch or parse a valid ICS calendar."; }
    else if (validation.warnings?.length) { candidate.status = "warning"; candidate.warnings = [...(candidate.warnings ?? []), ...validation.warnings]; }
    candidates.push(candidate);
  }
  return { id: generateId(), owner, expiresAt: new Date(Date.now() + IMPORT_TTL_MS).toISOString(), candidates, ...(unresolved?.length ? { unresolved } : {}) };
}

app.http("feedImportPreview", { route: "feed-imports/preview", methods: ["POST"], authLevel: "anonymous", handler: importHandler("preview") });
app.http("feedImportCommit", { route: "feed-imports/{importId}/commit", methods: ["POST"], authLevel: "anonymous", handler: importHandler("commit") });
app.http("feedImportGet", { route: "feed-imports/{importId}", methods: ["GET"], authLevel: "anonymous", handler: importHandler("get") });
app.http("feedImportHandoff", { route: "feed-imports/handoff", methods: ["POST"], authLevel: "anonymous", handler: importHandler("handoff") });
app.http("feedImportRevoke", { route: "feed-imports/handoff/revoke", methods: ["POST"], authLevel: "anonymous", handler: importHandler("revoke") });
app.http("feedImportHandoffStatus", { route: "feed-imports/handoff/status", methods: ["POST"], authLevel: "anonymous", handler: importHandler("handoff-status") });
app.http("feedImportStage", { route: "feed-imports/stage", methods: ["POST"], authLevel: "anonymous", handler: importHandler("stage") });

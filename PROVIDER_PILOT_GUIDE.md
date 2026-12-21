# Real-provider calendar import pilot

This is an operator and user checklist, not a report of a completed pilot. No real provider access or metrics were verified for this change. CalendarMerge is not a provider integration or partnership. Run this with approved accounts and explicit browser consent only.

## Consent and privacy

- Obtain explicit approval from the account owner for each provider and browser context; record approval as yes/no and scope, not credentials or account identifiers. An open tab or a previously signed-in session is not consent.
- The user signs in directly. Never ask for, collect, store, paste, or send passwords, MFA codes, cookies, headers, or provider tokens. Do not inspect network traffic, private APIs, developer tools, or unrelated pages/tabs. Do not scrape rosters, player names, contacts, photos, messages, statistics or event details.
- Use only documented official calendar subscription controls. Stop on access restrictions or terms conflicts. Use a trusted agent with acceptable data handling; CalendarMerge does not host an agent or discover browser sessions. Subscription URLs are bearer secrets: never put them in chat, logs, screenshots, telemetry, tickets, or reports; store manifests locally only, and delete them after the pilot.
- The direct-handoff token is a short-lived staging secret. Share complete generated instructions only with the explicitly authorized agent and only for the intended CalendarMerge endpoint; revoke when finished or if consent is withdrawn. It cannot read feeds or activate imports. Do not send it in reports or telemetry.
- GameChanger: guided collection may use the official calendar controls only; its terms prohibit sharing a password with a third-party service. TeamSnap and SportsEngine: guided collection through documented controls only; stop if access, permissions or official terms prevent continuation. LeagueApps: **manual only**; do not automate any page or collection, and record the manual result separately.
- Prefer a non-production CalendarMerge environment if available; only activate feeds if the owner approves that environment and its publication behavior. Keep public outputs and any shared reports free of real URLs, names and event details; use anonymous team labels in reports.

## Run checklist

1. Record pilot date, environment, agent/browser version (if known), and explicit consent for each approved provider. Record which providers are not approved as not attempted, not failures.
2. Establish an independent expected team list with the user, using anonymous labels (for example `T1`, `T2`); record provider, intended scope (team/person/organization/division/combined) and whether a calendar is expected. Do not copy real team names into the report. Establish expected totals before discovery.
3. Open **Feeds -> Add Calendars -> Collect all teams in one batch**. Copy the in-app prompt. Have the user sign in directly and explicitly grant access only to the relevant context. Record setup time separately from collection and review time.
4. Run GameChanger, TeamSnap and SportsEngine separately, each through its official flow. Track per-team found, missed, manual-required, permission-locked, unavailable, not-found, ambiguous or duplicate. A known expected team absent from results is missed; report it rather than treating absence as success. Stop if a provider is inaccessible; mark it unresolved and capture a safe reason.
5. For LeagueApps, show the official manual steps to the user and let them copy the link themselves. Never have an agent automate collection. Record whether manual completion succeeded and any friction, separate from guided-provider metrics.
6. Before staging, confirm only names/providers/scopes and unresolved entries with the user; keep URLs masked. Use a local manifest or direct handoff, then verify the UI automatically shows a staged import when the page remains open. If the agent stops, record unfinished labels, resume without repeating finished work, and try the local-manifest fallback if the token expires. Do not collect a new token for a completed stage.
7. Review the masked output. Verify ready, warning, duplicate, invalid and unresolved states; verify **Add all ready calendars** excludes warnings and problem entries. If activation is approved, add only selected feeds and verify a single refresh per successful batch; exercise retry on a failure only if safe. Otherwise record activation as not attempted.
8. Revoke handoff, end authorized browser access, and delete local manifests or notes containing bearer URLs. Do not include credentials, tokens, URLs or private event data in the final report.

## Metrics and report template

Use an elapsed timer; for each provider capture setup (sign-in and grant), discovery/collection, review, and optional add/refresh. Use seconds or `not attempted`; distinguish user time and agent time if known. Found means a confirmed team with a valid subscription link; missed means an expected team not found. `found + missed` must equal expected teams for each guided provider; duplicates are not extra teams. Report unresolved separately, and never infer a failure from an unapproved or unattempted provider.

```text
Pilot date / environment / agent and browser versions:
Consent (approved scopes only; no account details):
CalendarMerge activation approved? yes/no; environment:

Provider | Expected teams | Found | Missed | Duplicate | Unresolved | Setup s | Collection s | Review s | Add/refresh s | Result
GameChanger | | | | | | | | | | 
TeamSnap | | | | | | | | | | 
SportsEngine | | | | | | | | | | 
LeagueApps (manual only) | | | | | | | | | | 

Per-team (anonymous labels only):
Label | Provider | Scope | Expected? | Result/reason | Recovery attempted | Outcome

Friction / interruptions (safe summary; no secrets):
- Sign-in or access boundary:
- Provider UI or terminology:
- Agent stop / expiry / local-manifest fallback:
- Review / warnings / duplicates / unresolved / retry:
- Remaining manual or permission-locked teams and owner:

Totals: setup time, collection time, review time, total elapsed, guided teams found vs expected, missed vs expected.
Activation / refresh: not attempted, succeeded, or failed (safe reason).
Open issues / next actions / evidence links (public official links only):
```

Official provider evidence: [PLATFORM_INTEGRATION_NOTES.md](PLATFORM_INTEGRATION_NOTES.md). In-app prompt and manifest details: [BROWSER_AGENT_INGEST.md](BROWSER_AGENT_INGEST.md).

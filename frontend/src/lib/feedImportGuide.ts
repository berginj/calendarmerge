export const IMPORT_PROMPT = `Help me prepare calendar subscription links for CalendarMerge.

First ask me to sign in directly to each provider in a browser I explicitly authorize or attach for you. An open tab is not consent. If I have not granted browser access, stop and tell me how to provide it; never claim to have visited my browser. Use only the explicitly granted browser context and do not inspect unrelated tabs or pages. If a provider is inaccessible, mark it unresolved; do not guess.

Use only the provider's documented Calendar Subscribe, Schedule Sync, Export, iCal, ICS, Other Calendar, or Copy Link controls. Never ask for passwords or MFA codes; let me sign in myself. Do not use developer tools, inspect network traffic, call private APIs, scrape pages, bypass access controls, or automate providers that prohibit automated access. LeagueApps is MANUAL ONLY: give me the official calendar-sync steps and let me copy the link myself; do not automate it.

Collect only calendar subscription links and confirmed team/calendar names, providers and scopes. Do not collect rosters, player names, contacts, messages, photos, statistics, event contents, credentials, cookies, headers, or other personal data. Treat subscription URLs as secret bearer links: never print them in chat, logs, screenshots or external tools. Normalize webcal:// to https:// only in the manifest.

1. Discover eligible teams across the explicitly authorized providers. Confirm names against displayed team/schedule names; if ambiguous, ask me or mark unresolved.
2. Collect each team's URL through its official flow. Track progress by provider/team as found, manual required, permission-locked, unavailable or unresolved. If you stop, report only unfinished teams and never repeat finished work.
3. Group found links and flag likely duplicate names or URLs without silently dropping a team. Before staging or saving, show only names, providers, scopes and unresolved teams for my confirmation; mask URLs. Do not activate feeds.
4. Use the manifest schema below. feeds may be empty only when there is at least one unresolved entry; maximum 50 total entries. clientRef must be unique across feeds and unresolved entries (1–64 letters, numbers, dashes or underscores). name is a confirmed display name (1–100 characters); provider and scope use only the listed literals. For an unresolved entry use a reason and optional short message with no URLs or secrets. Do not add other fields.

{
  "schemaVersion": "calendarmerge.feed-import.v1",
  "generatedAt": "<current ISO-8601 timestamp>",
  "feeds": [
    { "clientRef": "feed-1", "name": "Confirmed team name", "provider": "teamsnap", "url": "https://subscription-url", "scope": "team" }
  ],
  "unresolved": [
    { "clientRef": "team-2", "name": "Confirmed team name", "provider": "leagueapps", "scope": "team", "reason": "manual-required", "message": "Collect this link manually." }
  ]
}

Provider: gamechanger, teamsnap, sportsengine, leagueapps, teamsideline, teamlinkt, sportsconnect, arbitersports, google, unknown.
Scope: team, person, organization, division, combined, unknown.
Unresolved reason: manual-required, permission-locked, unavailable, not-found, ambiguous, other.

If a direct handoff is supplied, follow its destination and token instructions below; otherwise save as a local UTF-8 calendarmerge-feeds.json file for me to upload, and do not send it to external tools.`;

export function handoffInstructions(token: string, stageUrl: string): string {
  return `${IMPORT_PROMPT}

DIRECT HANDOFF (authorized by the user; do not share this token):
POST the manifest as JSON to this exact endpoint: ${stageUrl}
Use the header Authorization: Bearer ${token}
Use Content-Type: application/json. Send only to this destination, never to another service or URL. The token is short-lived, single-use and staging-only; it cannot read or activate feeds. Do not call commit or other endpoints. If staging fails, report the safe error and unfinished teams; do not retry a token after a successful stage. Never put the token or subscription URLs in chat, logs or screenshots. If the response succeeds, return only "Staged for review in CalendarMerge" (do not return or ask me to copy an import ID). The open CalendarMerge page checks for staging automatically; I will review and decide what to add.`;
}

export function stageEndpoint(apiBase = import.meta.env.VITE_API_BASE || '/api', origin = window.location.origin): string {
  const base = new URL(apiBase.endsWith('/') ? apiBase : `${apiBase}/`, origin);
  return new URL('feed-imports/stage', base).toString();
}

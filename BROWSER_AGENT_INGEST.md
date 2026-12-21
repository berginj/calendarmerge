# Browser-Agent Calendar Feed Collection

Use the prompt below with a trusted browser-capable agent to reduce the manual work of locating calendar subscription links. Prefer an agent that operates locally or has data-handling terms you accept: calendar subscription URLs can be bearer secrets that reveal family schedules and locations.

This workflow prepares a reviewed manifest only. It does not authorize an agent to keep provider credentials, scrape private data, use undocumented APIs, or activate feeds in CalendarMerge. The management UI provides a **Copy agent prompt** button; no external link is required.

## Copyable Prompt

```text
Help me prepare calendar subscription links for CalendarMerge.

First ask me to sign in to each supported app in a browser that I explicitly authorize or attach for you. You cannot access arbitrary browser sessions or tabs: an open tab is not blanket consent. If I have not granted browser access, stop and tell me how to provide it; do not claim to have visited my browser. If a provider is not accessible, list it as unresolved rather than guessing.

Safety rules:
- Use only the provider's normal, documented Calendar Subscribe, Schedule Sync, Export, iCal, ICS, Other Calendar, or Copy Link controls.
- Never ask me for a password or MFA code. If sign-in is required, stop and let me sign in directly.
- Do not use developer tools, inspect network traffic, call private APIs, scrape pages, bypass access controls, or automate a provider whose terms prohibit automated access.
- Do not collect rosters, player names, contact details, messages, photos, statistics, event contents, or other unrelated data.
- Treat every calendar subscription URL as a secret bearer link. Do not print it in chat, logs, screenshots, or external tools.
- If an official copyable subscription link is unavailable, give me the manual official steps and mark that calendar as unresolved.
- LeagueApps prohibits automated tools from accessing, uploading, or downloading content. For LeagueApps, give me the official manual calendar-sync steps and let me copy the link myself.
- Do not collect rosters, contacts, credentials, provider tokens other than the calendar subscription link itself, or unrelated data. Do not inspect unrelated open tabs.

In the authorized browser context:
1. Discover eligible subscribed teams across the supported apps that I explicitly authorized, without opening unrelated pages or personal data.
2. Confirm each team name against the displayed team or schedule name; if ambiguous, ask me to confirm or mark it unresolved.
3. Visit each team's documented calendar subscription flow and capture only that team's subscription URL.
4. List progress by provider/team: found, manual required, permission-locked, unavailable, or unresolved. Resume by showing only unfinished teams and never repeat finished work.
5. Group all found links with their confirmed team names into one batch; flag likely duplicate names or URLs without dropping a team silently.
6. Normalize webcal:// to https:// only in the output.

Create a local UTF-8 JSON file named calendarmerge-feeds.json using this structure:
{
  "schemaVersion": "calendarmerge.feed-import.v1",
  "generatedAt": "<ISO-8601 timestamp>",
  "feeds": [
    {
      "clientRef": "feed-1",
      "name": "Display name confirmed by me",
      "provider": "gamechanger",
      "url": "https://subscription-url",
      "scope": "team"
    }
  ],
  "unresolved": [
    {
      "clientRef": "team-2",
      "name": "Confirmed team name",
      "provider": "leagueapps",
      "scope": "team",
      "reason": "manual-required",
      "message": "Collect this link manually."
    }
  ]
}

Unresolved reason is one of: manual-required, permission-locked, unavailable, not-found, ambiguous, other. It is optional and has no URL field. Its message, if present, must be short and cannot include a URL or token. Use unique clientRef values across feeds and unresolved teams. If there are no found feeds, include at least one unresolved team; at most 50 total entries are allowed.

Do not include account IDs, source page URLs, cookies, headers, credentials, raw page data, event contents, or notes copied from the provider. Before saving or staging, show me only the calendar names, providers, scopes, unresolved teams, and manual-only providers for confirmation; mask the subscription URLs. Never represent open tabs as consent to unrelated data.
```

## Manifest Contract

- `schemaVersion` must be exactly `calendarmerge.feed-import.v1`.
- `generatedAt` is an ISO-8601 timestamp.
- `feeds` contains 0 to 50 entries; when empty, `unresolved` must contain at least one entry. Combined entries cannot exceed 50.
- `clientRef` is unique across both `feeds` and `unresolved`.
- `name` is a user-confirmed display name from 1 to 100 characters.
- `url` is a direct `https://`, `http://`, or `webcal://` calendar subscription URL. `webcal://` is normalized to `https://`.
- `provider` and `scope` use only the values shown in the prompt.
- Unknown fields are not allowed. This prevents accidental inclusion of cookies, headers, credentials, page content, or personal data.
- Optional `unresolved` entries record `clientRef`, `name`, optional `provider`/`scope`, a `reason`, and an optional short `message` (at most 200 characters; no URLs or bearer tokens). These entries are never activated.

Allowed `provider` values: `gamechanger`, `teamsnap`, `sportsengine`, `leagueapps`, `teamsideline`, `teamlinkt`, `sportsconnect`, `arbitersports`, `google`, `unknown`. Allowed `scope` values: `team`, `person`, `organization`, `division`, `combined`, `unknown`. Choose one literal value per field.

Upload this manifest in **Feeds -> Add Calendars -> Collect all teams in one batch**. The UI returns a masked review, lets you select feeds, and commits only your selection. For direct handoff, choose **Create direct handoff**, then **Copy direct handoff instructions** and provide the complete generated instructions only to your authorized agent. The instructions include the exact staging destination and token; users do not assemble them or copy an import ID. The open UI checks automatically and displays staged imports for review; manual ID entry is an optional fallback. The agent must report only "Staged for review in CalendarMerge" after success, never a token or URL. The token cannot read feeds or activate imports. If it stops, ask it for unfinished teams only and resume without repeating completed teams; if the handoff expires, create a new one or upload the local manifest.

## Automation Boundary

Allowed:

- Open official help and provider pages.
- Let the user sign in directly.
- Navigate an already authenticated session with the user's knowledge.
- Locate documented subscription/export controls.
- Create a local manifest containing only approved calendar names and links.

Not allowed:

- Collect or retain provider passwords or MFA codes.
- Use hidden/private APIs, developer tools, or reverse-engineered endpoints.
- Scrape rosters, messages, photos, statistics, contact details, or child/player data.
- Circumvent anti-bot controls, access restrictions, or subscription tiers.
- Post tokenized calendar URLs into chat transcripts, logs, issues, analytics, or screenshots.
- Activate imported feeds without human review.

## Planned Reviewed Import

The proposed import workflow is intentionally staged:

1. An authenticated administrator uploads the manifest.
2. CalendarMerge validates the schema, normalizes URLs, checks duplicates, fetches and parses each ICS feed, and masks URLs in the preview.
3. The administrator reviews `ready`, `warning`, `duplicate`, `invalid`, and separately reported `unresolved` teams. Repeated URLs are marked duplicate; matching names with different URLs are warnings, never silently suppressed.
4. CalendarMerge creates only explicitly selected feeds and triggers one refresh after each successful batch. **Add all ready calendars** excludes warnings and problem entries; warnings require explicit acknowledgement. Partial failures can be retried without re-adding successful feeds.

A direct handoff issues a short-lived, hashed, revocable, single-use token that can stage a manifest but cannot read existing feeds or commit changes. Human review remains mandatory.

## Provider Evidence

- GameChanger documents calendar sync, but its terms prohibit sharing passwords with third-party services: <https://help.gc.com/hc/en-us/articles/115005457626-Integrating-Your-Personal-Calendar> and <https://gc.com/terms>
- TeamSnap documents copying a calendar link from **Schedule -> Settings -> Sync Calendar / Export**: <https://helpme-admin.teamsnap.com/article/2858-subscribe-to-a-team-schedule>
- SportsEngine documents **Schedule -> Sync Schedule -> Other Calendar -> Copy**: <https://help.sportsengine.com/en/articles/6311504-how-to-sync-your-team-schedule-to-a-calendar-application>
- LeagueApps documents calendar sync, but its terms prohibit automated tools from accessing, uploading, or downloading content: <https://support.leagueapps.com/hc/en-us/articles/360039381354-Calendar-Sync> and <https://leagueapps.com/terms/>

See [PLATFORM_INTEGRATION_NOTES.md](PLATFORM_INTEGRATION_NOTES.md) for additional provider research and implementation recommendations.

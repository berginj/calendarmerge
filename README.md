# CalendarMerge

**One family calendar from sports, school, and personal schedules.** CalendarMerge is a self-hosted, privacy-aware Azure Functions service that merges standard ICS/iCalendar subscriptions and publishes a full calendar and a games-only calendar.

[![Deploy Calendar Merge](https://github.com/berginj/calendarmerge/actions/workflows/calendarmerge-functions.yml/badge.svg?branch=main)](https://github.com/berginj/calendarmerge/actions/workflows/calendarmerge-functions.yml)

**Status:** Implemented and self-hosted; this repository does not include a public hosted demo or a live deployment URL. The optional browser-agent workflow stages feeds for human review; CalendarMerge does not host an agent.

**Quick links:** [Quick start](QUICK_START.md) · [Deployment](DEPLOYMENT_GUIDE.md) · [Browser-agent import](BROWSER_AGENT_INGEST.md) · [Provider support](#provider-support) · [Monitoring](MONITORING_GUIDE.md) · [License](LICENSE)

## Public calendar preview

![CalendarMerge public viewer with synthetic soccer, basketball, and school events](docs/images/public-calendar.png)

The read-only Schedule-X viewer is generated from published JSON feeds. The screenshot is from the real viewer running locally with synthetic events, not a deployed instance or real family data. It shows the full calendar; a games-only toggle and public ICS subscription links are also available. [Screenshot source and capture details](docs/README_MEDIA.md).

## Privacy and provider boundaries

> [!IMPORTANT]
> Calendar subscription URLs often contain bearer tokens and should be treated like passwords. Do not post real feed URLs in issues, logs, screenshots, public prompts, or example configuration. Published calendar files are public: locations remain visible, so only publish data you are comfortable sharing publicly. CalendarMerge strips attendees, organizers, contacts, original event descriptions, and direct contact fields; it does not anonymize locations or event titles.

CalendarMerge is not affiliated with GameChanger, TeamSnap, SportsEngine, LeagueApps, TeamSideline, or other providers named in this repository. Provider support means that CalendarMerge can consume a calendar subscription URL obtained through the provider's documented UI; it does not imply a first-party API integration or partnership.

## Available Today

- Authenticated React management UI with single and bulk feed entry
- Paste → Review → Subscribe setup, with provider guidance and optional browser-agent import alongside manual entry
- Defensive ICS fetching, parsing, merge, duplicate flagging, and games-only filtering
- Sanitized ICS and Schedule-X JSON publication
- Healthy, degraded, and failed operational states with last-known-good preservation
- Reschedule, cancellation, feed-count, and stale-calendar monitoring
- Configurable scheduled refresh plus an authenticated manual refresh

## Browser-agent import

The **Add Calendars** workflow starts with pasting subscription links and reviewing them before adding. Optional browser-agent import is available under **Use a browser agent instead (optional)**: sign in and explicitly authorize the relevant browser context, then use **Copy agent prompt** in-app, upload a local manifest or choose **Create direct handoff** and **Copy direct handoff instructions**. The generated instructions include the staging endpoint and token; you do not need to assemble them or copy an import ID. Review shows ready calendars, warnings requiring acknowledgement, duplicates, invalid links, and separately reported unresolved teams. **Add all ready calendars** excludes warnings and problem entries; only selected feeds are activated. [Browser-agent import](BROWSER_AGENT_INGEST.md) documents the prompt and manifest; [Provider pilot guide](PROVIDER_PILOT_GUIDE.md) provides the real-provider pilot checklist and report template. The agent cannot access arbitrary browser sessions; LeagueApps remains manual.

An agent is not hosted by CalendarMerge. Use a browser-enabled agent you trust and explicitly grant it access to the relevant browser context; CalendarMerge does not discover browser sessions on its own.

[Provider research checklist](RESEARCH_PROMPT.md) is for maintainers doing public provider research; it is not intended for collecting real user feed URLs.

## Features

**Web UI for Feed Management:**
- Add, edit, disable, and restore calendar feed sources
- Disabled feeds remain visible and reversible for 15 days
- Feed validation on URL changes
- React-based management interface
- Feeds stored in Azure Table Storage
- Accessible at `https://<storage>.z13.web.core.windows.net/manage/`

**Backend Services:**
- Timer-triggered refresh job (every 4 hours by default)
- HTTP manual refresh endpoint
- HTTP health/status endpoint
- REST API for feed management (GET/POST/PUT/DELETE)
- Automatic refresh triggers on feed URL changes

**Published Outputs:**
- `calendar.ics` - Merged calendar feed (cancelled events filtered)
- `calendar-games.ics` - Games-only merged calendar feed
- `schedule-x-full.json` - Read-only Schedule-X event payload for the full calendar
- `schedule-x-games.json` - Read-only Schedule-X event payload for the games-only calendar
- `status.json` - Public service health and published output counts
- `index.html` - Public read-only Schedule-X viewer
- `games.html` - Games-only subscribe page
- `manage/` - Feed management web UI

The public viewer and Schedule-X JSON do not expose original event descriptions; the JSON includes a synthetic description containing the location and source name when present.

**Change Detection:**
- Reschedule detection (time/location changes within 7-day window)
- Feed event count monitoring (alerts for 0-event conditions)
- Potential duplicate flagging (same summary + date)
- LeagueApps reschedule marker handling

## Provider Support

CalendarMerge does not depend on provider-specific APIs. It accepts user-authorized ICS subscription URLs and processes them as untrusted external input.

| Provider | Evidence | Current handling |
| --- | --- | --- |
| GameChanger | Official calendar sync instructions | User copies the documented subscription link; role permissions can affect whether practices are included. |
| TeamSnap | Official team schedule subscription instructions | User copies the link from **Schedule -> Settings -> Sync Calendar / Export**. |
| SportsEngine | Official **Sync Schedule -> Other Calendar -> Copy** instructions | User copies the documented subscription link. |
| LeagueApps | Official calendar sync instructions | Manual link collection only; LeagueApps terms prohibit automated tools from accessing, uploading, or downloading content. |
| TeamSideline | Official organization/division/team subscription instructions | User copies the subscription link; season and roster scope can affect availability. |
| Other ICS providers | User-provided feed | Accepted as generic ICS; provider-specific behavior is not guaranteed. |

See [PLATFORM_INTEGRATION_NOTES.md](PLATFORM_INTEGRATION_NOTES.md) for evidence, unknowns, and operator recommendations.

## Architecture

- Azure Functions handles scheduled and manual refreshes.
- Merge logic is implemented as pure TypeScript library code under `src/lib/`.
- Azure Blob Storage stores the public outputs in `$web/`.
- `status.json` is written on every run with public-safe health details.
- Full refresh diagnostics are stored in a private internal status blob for change detection between runs and are exposed to the management UI only through the protected `/api/status/internal` endpoint.
- `calendar.ics`, `calendar-games.ics`, `schedule-x-full.json`, and `schedule-x-games.json` are published together from the merged event set.
- Public calendar artifacts are sanitized before publishing so attendees, organizers, contacts, and direct contact notes are not exposed.
- `calendar.ics` is only replaced when all feeds succeed, or when there is no previous good calendar and at least one feed succeeds.
- If some feeds fail and a prior published calendar already exists, the service keeps the last known good public artifacts and records the errors in `status.json`.

See [Design contracts](DESIGN_CONTRACTS.md) for implementation standards and [Operational state](STATE_MACHINE.md) for failure and recovery behavior.

**Duplicate Detection:**
- Identity-based deduplication removes true duplicates (same UID or identical details)
- Potential duplicate flagging identifies likely duplicates but keeps all events
- Confidence levels (high/medium/low) based on time proximity
- See [DUPLICATE_DETECTION.md](DUPLICATE_DETECTION.md) for details

**Operational Monitoring:**
- Three-tier health model: Healthy 🟢 / Degraded 🟡 / Failed 🔴
- Per-calendar timestamp tracking (full and games calendars independently)
- Degradation reasons for troubleshooting
- Feed health tracking with consecutive failure counts
- See [STATE_MACHINE.md](STATE_MACHINE.md) for state transitions

## Config

The app reads configuration from Azure Functions app settings or `local.settings.json`.

**Feed Management:**
- Feeds can be managed via the web UI (stored in Azure Table Storage)
- Or configured via `SOURCE_FEEDS_JSON` environment variable (legacy mode)
- Set `ENABLE_TABLE_STORAGE=true` to load feeds from Table Storage
- Write actions in the UI require an authenticated admin session; sign in with the configured admin access code to get an HttpOnly session cookie

Required:

- `OUTPUT_STORAGE_ACCOUNT`
- `SOURCE_FEEDS_JSON` when `ENABLE_TABLE_STORAGE=false`, or as an optional fallback when table storage is enabled
- `ADMIN_ACCESS_CODE` for management UI sign-in and protected admin endpoints

Supported settings:

| Setting | Required | Default | Notes |
| --- | --- | --- | --- |
| `SOURCE_FEEDS_JSON` | Yes* | none | JSON array of feed objects or URLs. *Only required if `ENABLE_TABLE_STORAGE=false` |
| `OUTPUT_STORAGE_ACCOUNT` | Yes | none | Azure Storage account used for published output. |
| `OUTPUT_BASE_URL` | No | blob URL | Public base URL for published output. Set this to the static website endpoint for browser-friendly links. |
| `ENABLE_TABLE_STORAGE` | No | `false` | Set to `true` to load feeds from Azure Table Storage. |
| `OUTPUT_CONTAINER` | No | `$web` | Blob container for published files. |
| `OUTPUT_BLOB_PATH` | No | `calendar.ics` | Public merged calendar path. |
| `OUTPUT_GAMES_BLOB_PATH` | No | `calendar-games.ics` | Public merged games-only calendar path. |
| `SCHEDULE_X_FULL_BLOB_PATH` | No | `schedule-x-full.json` | Public Schedule-X data for the full calendar. |
| `SCHEDULE_X_GAMES_BLOB_PATH` | No | `schedule-x-games.json` | Public Schedule-X data for the games-only calendar. |
| `STATUS_BLOB_PATH` | No | `status.json` | Public health/status path. |
| `INTERNAL_STATUS_CONTAINER` | No | `calendarmerge-internal` | Private container for full refresh diagnostics. |
| `INTERNAL_STATUS_BLOB_PATH` | No | `status-internal.json` | Private full refresh diagnostics path. |
| `REFRESH_SCHEDULE` | No | `0 */5 * * * *` | Azure Functions timer wake-up schedule. The app settings table controls the effective refresh cadence, defaulting to every 4 hours. |
| `FETCH_TIMEOUT_MS` | No | `10000` | Per-request timeout. |
| `FETCH_RETRY_COUNT` | No | `2` | Retry count after the initial attempt. |
| `FETCH_RETRY_DELAY_MS` | No | `750` | Base retry backoff in milliseconds. |
| `ALERT_WEBHOOK_URL` | No | none | HTTPS webhook URL for operational alerts. When unset, alert delivery is disabled. |
| `ALERT_STALE_HOURS` | No | `2` | Calendar age threshold for stale-calendar alerts. |
| `ALERT_CONSECUTIVE_FAILURE_THRESHOLD` | No | `3` | Consecutive feed failures required before repeated-failure alerts. |
| `ALERT_DEDUPE_COOLDOWN_MINUTES` | No | `360` | Dedupe cooldown for identical operational alerts. |
| `ADMIN_ACCESS_CODE` | Yes for admin auth | none | Shared admin sign-in code used to mint the HttpOnly session cookie for `/manage/`. |
| `ADMIN_SESSION_TTL_HOURS` | No | `12` | Lifetime for the admin session cookie. |
| `ADMIN_COOKIE_SECURE` | No | `true` | The admin session cookie is `Secure` by default. Set to `false` only for local HTTP development. |
| `SERVICE_NAME` | No | `calendarmerge` | Included in logs and `status.json`. |

Example `SOURCE_FEEDS_JSON`:

```json
[
  {
    "id": "school",
    "name": "School Calendar",
    "url": "https://example.com/school.ics"
  },
  {
    "id": "athletics",
    "name": "Athletics",
    "url": "https://example.com/athletics.ics"
  }
]
```

## Migrating to Feed Management UI

To enable the web-based feed management UI:

### 1. Migrate Existing Feeds to Table Storage

```bash
# Run migration script to copy feeds from SOURCE_FEEDS_JSON to Table Storage
npx tsx scripts/migrate-feeds-to-table.ts
```

### 2. Enable Table Storage

```powershell
# Update Azure Function App settings
az functionapp config appsettings set `
  --resource-group $env:AZ_RESOURCE_GROUP `
  --name $env:AZ_FUNCTIONAPP_NAME `
  --settings ENABLE_TABLE_STORAGE=true
```

### 3. Access the UI

Navigate to: `https://<storage-account>.z13.web.core.windows.net/manage/`

**Features:**
- Add new calendar feeds
- Add multiple calendar feeds in one setup pass by pasting one subscription URL per line
- Edit feed names and URLs
- Delete feeds (soft delete)
- Changes take effect on next refresh (automatic or manual)

New feed creation validates the request and URL syntax before storage. Changing an existing feed URL additionally fetches and parses the feed before accepting the update. A newly created feed receives its first fetch/parse validation during refresh.

### Adding Multiple Calendar Feeds

In `/manage/`, sign in with your admin access code. If this is the first setup, the **Add Calendars** panel opens automatically; you can also open **Feeds** and choose **Add Calendars**.
Paste one calendar subscription link per line. The bulk form accepts:

```text
Parker GameChanger | webcal://example.gc.com/team-calendar.ics
Conner SportsEngine, https://example.sportsengine.com/team_schedule.ics
https://calendar.google.com/calendar/ical/example/private-basic/basic.ics
```

Supported input formats:

- `Name | URL`
- `Name, URL`
- `Name URL`
- `URL` only, which uses an inferred name

The UI converts `webcal://` links to `https://` before saving.

Provider link locations:

- **GameChanger:** in the mobile app, open the team, tap the gear icon, choose the schedule sync/calendar integration option, then copy or send yourself the webcal/iCal subscription link. Official help: <https://help.gc.com/hc/en-us/articles/115005457626-Integrating-Your-Personal-Calendar>
- **SportsEngine:** in the mobile app, open **Schedules** or the team **Schedule** and tap **Subscribe**. If that only opens Apple/Google Calendar, use the web flow: **Sync Schedule** -> **Other Calendar** -> **Copy**. Official help: <https://help.sportsengine.com/en/articles/8317530-how-to-subscribe-to-a-team-calendar-from-the-mobile-app> and <https://help.sportsengine.com/en/articles/6311504-how-to-sync-your-team-schedule-to-a-calendar-application>
- **TeamSnap:** on the web, open the team schedule, choose **Settings** -> **Sync Calendar / Export**, then copy the calendar link. Official help: <https://helpme-admin.teamsnap.com/article/2858-subscribe-to-a-team-schedule>
- **TeamSideline:** open the organization calendar or division game schedule, click **Subscribe**, then copy the calendar URL. Official help: <https://support.teamsideline.com/hc/en-us/articles/201151987-How-to-subscribe-to-a-TeamSideline-calendar-in-Google-Calendar-and-on-Android>
- **Google Calendar:** open calendar settings, select **Integrate calendar**, then copy **Secret address in iCal format**. Official help: <https://support.google.com/calendar/answer/37648>

Setup checklist for non-technical users:

1. Sign in to `/manage/` with the admin access code.
2. Open each team app on the phone that has access to the team schedule.
3. Copy, text, or email each calendar subscription link to the device with `/manage/` open.
4. Paste one link per line into **Add Calendars**.
5. Add the feeds, run the first refresh, then copy the merged calendar link into the calendar app the family uses.

**Note:** `SOURCE_FEEDS_JSON` is kept as a fallback. If table storage is empty or fails to load, feeds from the environment variable will be used.
If you want a table-only deployment, leave `SOURCE_FEEDS_JSON` unset and populate the `SourceFeeds` table before the first refresh.

## Local Dev

Prerequisites:

- Node.js 22+ (LTS)
- npm
- Azure Functions Core Tools v4
- Azure CLI
- Either Azurite or a real `AzureWebJobsStorage` connection string for local Functions runtime storage

Setup:

```powershell
Copy-Item local.settings.example.json local.settings.json
npm ci
npm ci --prefix frontend
npm run build
npm run build --prefix frontend
```

Run tests:

```powershell
npm test
```

Run locally:

```powershell
func start
```

Local endpoints:

- `GET http://localhost:7071/api/status` - public health summary
- `POST http://localhost:7071/api/refresh` - requires an authenticated admin session and `x-requested-with: XMLHttpRequest` CSRF header

## Provision Azure

The bootstrap script assumes you are already signed in with `az login`.

Set the requested placeholders:

```powershell
$env:AZ_SUBSCRIPTION_ID = "AZ_SUBSCRIPTION_ID"
$env:AZ_LOCATION = "AZ_LOCATION"
$env:AZ_RESOURCE_GROUP = "AZ_RESOURCE_GROUP"
$env:AZ_STORAGE_ACCOUNT = "AZ_STORAGE_ACCOUNT"
$env:AZ_FUNCTIONAPP_NAME = "AZ_FUNCTIONAPP_NAME"
$env:AZ_APPINSIGHTS_NAME = "AZ_APPINSIGHTS_NAME"
$env:SOURCE_FEEDS_JSON = '[{"id":"school","name":"School Calendar","url":"https://example.com/calendar.ics"}]'
```

Provision infrastructure:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\azure\bootstrap.ps1
```

What the bootstrap script does:

- runs `az group create`
- deploys `infra/main.bicep`
- creates the Function App with `az functionapp create`
- sets app settings with `az functionapp config appsettings set`
- grants the Function App managed identity `Storage Blob Data Contributor`
- enables blob static website hosting with `az storage blob service-properties update`
- uploads `public/index.html` and `public/games.html`

## Deploy Functions

Build, package, and zip-deploy the Functions app:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\azure\deploy-functions.ps1
```

That script:

- runs `npm ci`
- runs `npm run build`
- creates a clean deployment package under `.artifacts/`
- installs production dependencies into the staged package
- deploys with `az functionapp deployment source config-zip`

## CI/CD

This repo includes a GitHub Actions [deployment workflow](.github/workflows/calendarmerge-functions.yml). It automatically deploys on pushes to `main` that affect the configured application, frontend, script, or dependency paths; documentation-only pushes do not trigger it. It can also be run manually:

**Backend:**
- Installs dependencies
- Runs tests
- Builds deployment package
- Deploys to Azure Functions

**Frontend:**
- Builds React app
- Deploys to Azure Blob Storage (`$web/manage/`)

**Authentication:** Uses Azure-managed deployment credentials (auto-configured); see the workflow for the exact secret names.

### Setup

**If deploying from Azure Portal:**
- Azure automatically creates deployment secrets when you connect to GitHub
- Workflow uses existing Azure-generated credentials
- No manual secret setup required! ✅

**If using manual OIDC setup:**
See [GITHUB_DEPLOYMENT.md](GITHUB_DEPLOYMENT.md) for detailed instructions

### Required GitHub Variables

- `AZ_RESOURCE_GROUP` - Your Azure resource group name
- `AZ_FUNCTIONAPP_NAME` - Your function app name
- `AZ_STORAGE_ACCOUNT` - Your storage account name

**Note:** Secrets are auto-created by Azure or via setup script

When using the management UI against protected write endpoints, sign in with the configured admin access code. The browser receives an HttpOnly session cookie and uses that cookie for protected requests.

## Public URLs

Discover the static website base URL:

```powershell
$web = az storage account show `
  --resource-group $env:AZ_RESOURCE_GROUP `
  --name $env:AZ_STORAGE_ACCOUNT `
  --query "primaryEndpoints.web" `
  --output tsv
```

Public output URLs:

- `$($web.TrimEnd('/'))/calendar.ics` - Merged calendar feed
- `$($web.TrimEnd('/'))/calendar-games.ics` - Games-only merged calendar feed
- `$($web.TrimEnd('/'))/schedule-x-full.json` - Schedule-X data for the full calendar
- `$($web.TrimEnd('/'))/schedule-x-games.json` - Schedule-X data for the games-only calendar
- `$($web.TrimEnd('/'))/status.json` - Service status
- `$($web.TrimEnd('/'))/` - Read-only Schedule-X viewer
- `$($web.TrimEnd('/'))/games.html` - Games-only subscribe page
- `$($web.TrimEnd('/'))/games` - Games-only subscribe page
- `$($web.TrimEnd('/'))/games/` - Games-only subscribe page
- `$($web.TrimEnd('/'))/manage/` - Feed management UI

Blob paths written by the app:

- `$web/calendar.ics`
- `$web/calendar-games.ics`
- `$web/schedule-x-full.json`
- `$web/schedule-x-games.json`
- `$web/status.json`
- `$web/index.html`
- `$web/games.html`
- `$web/games`
- `$web/games/index.html`
- `$web/manage/` - Frontend app

Function endpoints:

**Public:**
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/status` - Health check
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/settings` - Read refresh settings (GET)

**Protected:**
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/status/internal` - Admin status diagnostics (GET)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/refresh` - Manual refresh (POST)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/feeds` - List feeds (GET)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/feeds` - Create feed (POST)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/feeds/{id}` - Update/Delete feed (PUT/DELETE)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/settings` - Update refresh settings (PUT)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/settings/game-filter/preview` - Preview games-only filter rules (POST)
- `https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/diagnostic` - Deployment diagnostics (GET)

Manual refresh uses the same admin session cookie as the management UI. Sign in first, then invoke it with the session cookie and `x-requested-with: XMLHttpRequest` header:

```powershell
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$adminAccessCode = Read-Host "Admin access code"

Invoke-WebRequest `
  -Method POST `
  -Uri "https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/session" `
  -ContentType "application/json" `
  -Body (@{ accessCode = $adminAccessCode } | ConvertTo-Json) `
  -WebSession $session | Out-Null

Invoke-WebRequest `
  -Method POST `
  -Uri "https://$env:AZ_FUNCTIONAPP_NAME.azurewebsites.net/api/refresh" `
  -Headers @{ "x-requested-with" = "XMLHttpRequest" } `
  -WebSession $session
```

Manual refresh is limited to one successful refresh every 30 seconds. The cooldown is stored in Azure Table Storage (`ManualRefreshRateLimits`) so it applies across Function App instances, and failed refresh attempts do not start the cooldown. A rate-limited request returns the standard error envelope with `RATE_LIMIT_EXCEEDED` and a `Retry-After` header.

## Testing

The test suite covers:

**Unit Tests:**
- Identity-based deduplication (UID or summary+time+location)
- Potential duplicate detection with confidence levels
- Cancelled event filtering (status field, keywords, LeagueApps markers)
- All-day event preservation
- Public artifact sanitization (ATTENDEE, ORGANIZER stripped)
- Schedule-X JSON generation (full and games-only)
- Event filtering (games vs practices)
- Configuration validation
- Utility functions

**Integration Tests:**
- Partial failure scenarios (some feeds succeed, some fail)
- Complete failure scenarios (all feeds fail)
- Feed change detection (0 events, significant drops, increases)
- Operational state calculations (healthy/degraded/failed)
- Calendar age tracking
- Reschedule detection (time and location changes)
- Cancellation detection (multiple signals)
- LeagueApps reschedule marker handling

**Security Tests:**
- SSRF protection (private IP, DNS rebinding, URL validation)
- Input validation (malformed JSON, injection attempts, field constraints)
- API response contract validation (no internal detail leakage)

**Frontend Tests:**
- Service health banner rendering
- Dashboard with public-only and admin status
- Changes view with reschedules and alerts
- Insights view with feed health and duplicates
- Feed input parsing and validation
- API client behavior

Run tests:
```powershell
npm test                            # Run all backend tests
npm run test:watch                  # Watch mode for development
npm test --prefix frontend          # Run frontend tests
```

## Monitoring & Operations

**Service Health:**
- Three-tier operational model: Healthy 🟢, Degraded 🟡, Failed 🔴
- Detailed degradation reasons for troubleshooting
- Per-calendar freshness tracking (full and games independently)
- Feed health monitoring with consecutive failure counts

**Change Detection:**
- Reschedule alerts (time/location changes within 7-day window)
- Feed event count monitoring (0-event alerts, significant drops/increases)
- Potential duplicate flagging with confidence levels
- LeagueApps reschedule marker handling

**Webhook Alerts:**
- Set `ALERT_WEBHOOK_URL` to enable JSON webhook delivery for operational events
- Triggers include failed service state, stale calendars, events-to-zero, significant feed drops, reschedules, and repeated feed failures
- Payloads include `serviceName`, `refreshId`, `operationalState`, `statusUrl`, and actionable alert details
- Dedupe state is stored in Azure Table Storage (`AlertDedupe`) so identical alerts are not sent every refresh
- Tune thresholds with `ALERT_STALE_HOURS`, `ALERT_CONSECUTIVE_FAILURE_THRESHOLD`, and `ALERT_DEDUPE_COOLDOWN_MINUTES`

**API Tracking:**
- Request ID on all API calls for tracing
- Refresh ID on all refresh operations
- Structured logging with categories (refresh, feed, publish, api, etc.)

**Monitoring Endpoints:**
- `GET /api/status` - Public service health API
- `GET /api/status/internal` - Protected admin diagnostics API
- `GET https://{storage}.z13.web.core.windows.net/status.json` - Public-safe status artifact
- See [MONITORING_GUIDE.md](MONITORING_GUIDE.md) for complete monitoring setup
- See [STATE_MACHINE.md](STATE_MACHINE.md) for state transitions

## Deployment

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for complete deployment instructions.

**Quick Deploy:**
```powershell
# Deploy backend
powershell -ExecutionPolicy Bypass -File .\scripts\azure\deploy-functions.ps1

# Deploy frontend
npm run build --prefix frontend
az storage blob upload-batch `
  --account-name $env:AZ_STORAGE_ACCOUNT `
  --destination '$web/manage' `
  --source frontend/build `
  --auth-mode login `
  --overwrite
```

`frontend/build/` is generated output and is intentionally not tracked in git.

## Rollback And Troubleshooting

**Operational Issues:**
- Partial feed failures do not overwrite an existing `calendar.ics`; check `status.json` for public degradation summary and `/api/status/internal` for per-feed errors
- Full failures write `status.json` and keep the existing `calendar.ics` untouched
- Check `operationalState` and `degradationReasons` in status.json for specific issues
- Review `/api/status/internal` `feedChangeAlerts` for feed event count changes
- Check `/api/status/internal` `rescheduledEvents` for detected time/location changes
- Review `/api/status/internal` `potentialDuplicates` for flagged duplicate events

**Permission Issues:**
- If publishing fails, confirm the managed identity still has `Storage Blob Data Contributor` on the storage account
- If local runs fail on storage bindings, set `AzureWebJobsStorage` in `local.settings.json` to Azurite or a real storage connection string

**Rollback:**
- To roll back code, redeploy a previous commit with `scripts/azure/deploy-functions.ps1`
- Trigger a manual refresh after the deployment completes
- See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for detailed rollback procedures

## License

Licensed under the [Apache License, Version 2.0](LICENSE).

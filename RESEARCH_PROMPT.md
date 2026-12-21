# Sports Platform Calendar Integration - Maintainer Research Prompt

This is a maintainer checklist for researching public provider documentation. For a copyable prompt to collect authorized subscription links with a browser agent, use [BROWSER_AGENT_INGEST.md](BROWSER_AGENT_INGEST.md).

Do not ask a user to share a real subscription URL, credentials, cookies, headers, or a downloaded feed. Real URLs can act as bearer secrets and expose family schedules and locations. Use synthetic examples and mask all tokens, identifiers, locations, attendee data, and contact details in any fixture.

---

## Research Prompt

I'm building a calendar merge service that aggregates ICS calendar feeds from multiple youth sports management platforms into a unified calendar. I need detailed technical information about how these platforms expose calendar data.

### Platforms to Research (Priority Order)

1. **GameChanger** (highest priority - baseball/softball focused)
2. **TeamSnap** (multi-sport)
3. **SportsEngine** (multi-sport, NBC Sports owned)
4. **LeagueApps** (multi-sport recreation leagues)
5. **FinalForms** (high school athletics)
6. **TeamLinkt** (youth sports)
7. **SportsConnect** (tournament management)
8. **Hudl** (video platform with scheduling)
9. **MaxPreps** (high school sports)
10. **ArbiterSports** (officials/scheduling)

### Required Information Per Platform

For each platform, please research and document:

#### 1. **Calendar Feed Access**
- How do users export/subscribe to calendars?
- Is there a public ICS feed URL?
- If an official source documents a URL format, cite it; use placeholders such as `https://example.com/feeds/{teamId}/calendar.ics` only for synthetic examples.
- Is the feed URL visible in the UI? Where?
- Can feeds be bookmarked/shared?

#### 2. **Authentication & Authorization**
- Are feeds publicly accessible with URL?
- Do they require authentication? (API key, OAuth, basic auth?)
- Are there different permission levels (public team view vs private team member)?
- How long do feed URLs remain valid?
- Do they use URL tokens/signatures?

#### 3. **Rate Limiting & Throttling**
- What are the documented rate limits?
- What are the observed/community-known limits?
- How do they respond to rate limit violations? (429 status? Temporary ban?)
- Recommended polling frequency
- Any burst allowances?

#### 4. **ICS Format & Quirks**
- Do they follow standard ICS/iCalendar (RFC 5545)?
- Any non-standard properties or extensions?
- Common issues users report with their feeds?
- How do they handle:
  - All-day events
  - Recurring events
  - Time zones
  - Cancellations (STATUS:CANCELLED or removal?)
  - Rescheduling (update SEQUENCE or create new event?)
  - Location formatting
  - Event descriptions

#### 5. **Event Metadata**
- What properties are included in events?
  - Summary format (e.g., "Team vs Opponent" or "Game @ Location")
  - Location details (address, field name, facility)
  - Description content
  - Categories/tags (e.g., CATEGORIES:Game,Practice)
  - Attendees/participants
  - Organizer information
  - Custom properties (X-*)

#### 6. **Update Behavior**
- How frequently do they update feeds?
- Is there a Last-Modified header?
- Do they support ETag for conditional requests?
- When a game time changes, how is it reflected?
  - New UID?
  - Same UID with updated SEQUENCE?
  - Same UID without SEQUENCE change?
- When a game is cancelled:
  - Removed from feed?
  - Marked with STATUS:CANCELLED?
  - Other approach?

#### 7. **Known Issues & Workarounds**
- Common complaints from users about calendar feeds?
- Bugs or inconsistencies?
- Workarounds that developers have found?
- Third-party tools that parse their feeds?
- Community discussions (Reddit, forums, GitHub issues)?

#### 8. **API & Developer Resources**
- Do they have a developer API?
- API documentation links
- Developer portal or signup process
- Official integrations or partnerships?
- Do not reverse engineer or recommend undocumented APIs, hidden endpoints, or automated account access. Record an officially documented API only when one exists.

#### 9. **Subscription/Pricing Impact**
- Does calendar export require paid subscription?
- Different tiers with different access?
- Free tier limitations?

#### 10. **Real-World Examples**
- Provide synthetic example feed URLs only; never request real ones.
- For screenshots, use official documentation screenshots or redact all URLs and private data.
- Use synthetic ICS content showing their format; never request a real downloaded feed.
- Links to documentation or help articles

### Output Format

Please structure your research as:

```markdown
# Platform Name

## Overview
Brief description of the platform and its focus

## Calendar Feed Access
[Details]

## Authentication
[Details]

## Rate Limits
- Documented limit: X requests per Y
- Recommended polling: Every Z hours
- Notes: [any special considerations]

## ICS Format
[Details and quirks]

## Event Metadata Example
```ics
BEGIN:VEVENT
[sample event]
END:VEVENT
```

## Update Behavior
[Details]

## Known Issues
- Issue 1
- Issue 2

## Resources
- Documentation: [URL]
- Help articles: [URL]
- Community discussions: [URL]

## Integration Recommendations
What we should implement to support this platform well

---
```

### Additional Context

**Our Use Case:**
- Aggregating multiple team calendars for families with kids on different teams
- Detecting duplicate events across feeds
- Highlighting when game times/locations change
- Filtering game events vs practices/meetings
- Primarily youth sports (ages 5-18)
- Focus on baseball/softball initially (GameChanger)

**Technical Constraints:**
- Polling-based (no webhooks)
- Must respect rate limits
- Need to detect when feeds go stale or return errors
- Must handle partial failures gracefully

**Questions to Prioritize:**
1. What's the safest polling frequency that won't get us throttled?
2. How do we reliably detect rescheduled games (time/location changes)?
3. Are there common pitfalls when parsing their ICS format?
4. Do they have any undocumented behaviors we should know about?

### Research Tips

- Check their official documentation and help centers
- Search GitHub for projects that integrate with these platforms
- Look for forum posts, Reddit discussions (r/baseball, r/softball, etc.)
- Check Stack Overflow for questions about their feeds
- Try web searches like "[Platform] ICS feed problems"
- Look for third-party integration platforms (Zapier, IFTTT) that connect to them

---

## How to Use This Research

Record source-backed findings in `PLATFORM_INTEGRATION_NOTES.md` with the official URL and verification date. Separate documented behavior from CalendarMerge recommendations and explicitly mark unknowns.

Do not ask users to share real subscription URLs or downloaded feeds. If a feed fixture is required for testing, create a synthetic ICS fixture or require thorough sanitization before it enters the repository or an AI conversation.

---

## Quick Start (If You Have GameChanger Access)

Use only public official documentation or the safe workflow in [BROWSER_AGENT_INGEST.md](BROWSER_AGENT_INGEST.md). Do not submit real feed URLs, account information, or downloaded feed contents to this repository or a maintainer conversation.

---

## Example Output (Template)

The following is an illustrative synthetic example, not a verified URL, token, or polling claim:

```markdown
# GameChanger

## Overview
Mobile-first baseball/softball scoring and team management app. Focus on game streaming and stats tracking, with scheduling as secondary feature.

## Calendar Feed Access
- Official help documents calendar sync and copying/sending a calendar link.
- Exact URL format and token lifetime: unknown.
- Never record or infer a production URL pattern from a user's bearer link.

## Authentication
- The official documentation does not define the feed's authentication or token lifecycle.
- Treat the complete subscription URL as a bearer secret.

## Rate Limits
- Documented limit: not found.
- CalendarMerge recommendation: use the application's conservative configured cadence and do not present it as a provider guarantee.

[etc...]
```

---

## Timeline

**Suggested approach:**
- Spend 2-3 hours on this research
- Focus on GameChanger first (30-60 min)
- Then top 4-5 other platforms (20-30 min each)
- Document even partial findings
- We can always research more later as needed

The goal is to gather enough information to make smart implementation decisions, not perfect documentation.

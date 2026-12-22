# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Families and teams combining sports, school, and personal calendars; administrators manage feed sources and published calendars.

## Product Purpose

CalendarMerge is a self-hosted, privacy-aware service that merges standard ICS/iCalendar subscriptions and publishes full and games-only family calendars. The primary setup flow is Paste, Review, Subscribe.

## Capabilities and Constraints

- Authenticated feed creation, editing, disabling, restoration, bulk operations and refresh.
- A read-only public calendar retains location details but strips attendees, organizers, contacts, descriptions, and direct contact fields.
- Subscription links may contain bearer tokens; treat them as secrets. The management interface requires an admin session for protected feed actions.
- Provider support means a user can obtain an ICS subscription through a documented provider UI; it is not a partnership or first-party API integration.
- Optional browser-agent import requires explicit user authorization; CalendarMerge does not host an agent or discover browser sessions. LeagueApps remains manual.

## Brand Commitments

CalendarMerge retains its name and recognizable teal accent. The experience should feel calmer and warmer without changing product facts or implying unavailable capabilities.

## Evidence on Hand

The README, design contracts, provider integration notes, browser-agent documentation, source UI and existing tests describe current functionality and limitations. No new claims, partnerships, or provider guarantees are established.

# README media

[`public-calendar.png`](images/public-calendar.png) is a screenshot of the actual public Schedule-X viewer in [`public/index.html`](../public/index.html), running locally with synthetic JSON responses. It is not a screenshot of a deployed calendar, and it contains no personal data, real feed URLs, or live provider data.

The fixture uses seven generic soccer, basketball, and school events; source names and locations are explicitly marked as demos. The capture uses the full-calendar mode and the viewer's real external Schedule-X dependencies. No product files were modified to make the screenshot. The capture was made on 2026-12-22.

To recreate it, open `public/index.html` locally and provide synthetic responses for `status.json`, `schedule-x-full.json`, and `schedule-x-games.json` (for example, with a local browser fixture). Use the payload shape in [`src/lib/publicCalendars.ts`](../src/lib/publicCalendars.ts); set the event dates near the day of capture so the viewer opens to a populated week. The capture used a 1280 x 720 CSS viewport at 40% browser zoom, with the `.shell` element selected and no browser controls. Only unused space below the visible calendar was cropped from the PNG.

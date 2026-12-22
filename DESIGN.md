---
name: CalendarMerge
description: A calm, warm calendar workspace with a recognizable teal accent.
colors:
  primary: "#0f766e"
  primary-deep: "#115e59"
  paper: "#f7f4ee"
  surface: "#fffcf7"
  ink: "#28332d"
  muted: "#56584f"
  line: "#e3ded3"
  error: "#991b1b"
  white: "#ffffff"
typography:
  display:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(1.8rem, 4vw, 2.75rem)"
    fontWeight: 750
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  public-display:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2rem, 5vw, 3.4rem)"
    lineHeight: 0.95
  body:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "0.95rem"
    lineHeight: 1.55
  public-body:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  public-title:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "1.15rem"
  label:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
  micro:
    fontFamily: "Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
rounded:
  control: "0.5rem"
  surface: "0.9rem"
  pill: "999px"
spacing:
  compact: "0.5rem"
  control: "0.75rem"
  content: "1rem"
  panel: "1.25rem"
  section: "1.5rem"
  wide: "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "0.5rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
---

# Design System: CalendarMerge

## Overview

**Creative North Star: "The Family Calendar Table"**

Warm paper and quiet cream surfaces make a task-oriented family calendar feel approachable without turning it into a decorative dashboard. The recognizable teal belongs to actions and active states; deep green ink carries hierarchy.

**Key Characteristics:**
- Warm, light surfaces instead of slate gradients.
- An explicit primary action and quieter secondary paths.
- Calendar and setup content remain ahead of supporting guidance.

## Colors

### Primary
- **Calendar Teal** (`#0f766e`): primary actions, active navigation and the brand mark.
- **Deep Teal** (`#115e59`): primary hover and stronger supporting text.

### Neutral
- **Warm Paper** (`#f7f4ee`): application and public page background.
- **Cream Surface** (`#fffcf7`): panels and input surfaces.
- **Deep Green Ink** (`#28332d`): headings and main text.
- **Muted Green** (`#56584f`): secondary copy.
- **Warm Divider** (`#e3ded3`): boundaries between regions.
- **Error Red** (`#991b1b`): public status errors.
- **White** (`#ffffff`): primary action and active public toggle text.

## Typography

Use the system stack `Segoe UI, system-ui, -apple-system, sans-serif`; there are no external font dependencies. Page headings are 750-weight with tight tracking; normal copy remains comfortably spaced and readable. Use a monospace face only for pasted subscription data, not as an interface costume.

## Layout

The management workspace is centered at 1120px. Use 1.25rem horizontal gutters on phones and 2rem at 768px and up. Page headings lead; the setup flow is Paste, Review, Subscribe. Provider guidance and agent import are optional disclosures below the manual form. In the public viewer, the calendar precedes upcoming events at every width.

## Elevation & Depth

Keep depth restrained. The setup panel uses `0 8px 25px rgba(60, 53, 36, 0.045)`; the public viewer uses the same offset and blur at `0.06` opacity. Prefer dividers and tonal changes elsewhere.

## Shapes

Controls use 0.5rem corners, the setup panel and public containers use 0.9rem, and the brand mark uses 0.75rem. Public viewer toggles and links use full pills (999px), while event and detail containers retain 0.9rem. Keep borders thin and warm; colored edges are not a replacement for hierarchy.

## Components

- **Buttons:** primary is white on teal, secondary has a quiet warm surface and border, ghost is text-only. Medium buttons are at least 44px tall. Focus uses a visible teal ring.
- **Forms:** the paste input is prominent, with a warm surface and a visible focus ring. Provider help follows the action; agent import is a separate disclosure.
- **Cards:** cream surfaces, warm borders and restrained corners. The focused setup title is unboxed.
- **Navigation:** desktop tabs and an accessible mobile dialog; active destinations use teal and a visible active marker.
- **Public calendar:** switches between full and games, preserves event details and subscription links, and puts the calendar itself first on mobile.

## Do's and Don'ts

### Do:
- Do preserve the existing teal and use it where users act or see state.
- Do keep optional guidance after the primary task and visible when opened.
- Do preserve native focus and disclosure controls.

### Don't:
- Don't use slate gradients or decorative glass in the management shell.
- Don't let optional agent import compete with manual paste and review.
- Don't move mobile guidance ahead of the primary task or calendar.

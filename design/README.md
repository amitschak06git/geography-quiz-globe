# Handoff: World Map for Children's Geography Game

## Overview
An interactive world globe for a geography quiz game aimed at kids aged 5–7: rotate/zoom the earth, tap the glowing target
country to answer a "find this country" question, get a flag pin + name label once correct, and a short terrain fact.

## About the Design Files
The bundled file is a **design reference built in HTML** (vanilla JS + d3-geo/topojson, Canvas 2D rendering) — a working
prototype of the exact visuals and interaction, not production code to copy verbatim. Recreate it in the target app's
existing stack (React Native / SwiftUI / Compose / web, whichever the game is built in), using this file as the source of
truth for geometry, colors, marker/label rules, and interaction behavior.

## Fidelity
**High-fidelity.** Colors, marker construction, border/zoom rules, and interaction are final; the flag artwork and the
country/fact list are demo-scale placeholders (8 countries) meant to be extended to the full quiz set.

## Screens / Views

### Globe / quiz screen (the only screen)
- **Purpose**: child rotates/zooms a globe and taps the highlighted country to answer the current question.
- **Layout**: single 4:3 responsive frame (fluid width, `aspect-ratio: 4/3`), question banner above it, a row of found-country
  flag chips below it. No fixed pixel canvas — scales to any tablet/phone width.
- **Components**:
  - **Question banner**: flag chip (26×18px equivalent) + country name, Archivo 800, flush left, plus Reset/Restart buttons.
  - **Globe canvas**: see Design Tokens below for exact colors and rules.
  - **Target marker**: 34px amber (`#f5a623`) pulsing ring at the target country's centroid, `animation: pulse 1.6s` (scale
    1→1.35, opacity 1→0.55, ease-in-out, infinite). No text — works before a child can read.
  - **Found-country pin**: 26×18px flag chip, 2px ink keyline, on a short stem; permanent name label below it (Archivo 700,
    small green ✓ prefix) once a country is answered correctly.
  - **Found-flags row**: same 8 chips shown at 35% opacity until found, 100% + flag art once found.
  - **Toast**: centered banner, 2px ink border, shows "Yes! `<Country>` — `<fact>`" for 3.2s on correct, "Try again" for 1s on
    incorrect tap.

## Interactions & Behavior
- **Drag** rotates the globe (pan). **Wheel / pinch** zooms by increasing projection scale — one continuous projection
  (`d3.geoOrthographic`) handles both the full-globe view and the zoomed-in "flat-feeling" close view; there is no separate
  flat-map mode to build.
- **Tap the highlighted country** → correct: reveal its flag pin + label, show fact toast, advance to next question.
- **Tap any other country** while a question is active → "Try again" toast, no state change, no penalty (never punish
  exploration for this age group).
- Redraw is event-driven only (on drag/zoom/resize/click) — not a continuous animation loop — to keep the main thread free on
  tablet hardware. The CSS pulse ring runs independently via CSS animation, not canvas redraw.
- **Reset view** re-centers rotation/scale. **Restart** clears found countries and starts the question order over.

## State Management
- `rotate: [lambda, phi, 0]`, `scale` (clamped `[baseScale, baseScale*14]`) — globe camera state.
- `qi` — index into the fixed question `ORDER` array; `targetId` — current target's numeric country id.
- `foundIds: Set<number>` — countries answered correctly this session.
- Country ids from the topojson come through as **strings** — cast to `Number` once on load; every comparison against
  `targetId` / `DISPUTED` must compare numbers, not mixed types.

## Design Tokens

### Palette (continent fills)
- North America `#4f9bf5`
- South America `#f77c7a`
- Europe `#ffc247`
- Africa `#5fd48d`
- Asia `#a878e8`
- Oceania `#38d0bb`
- Antarctica `#e4ebf0`
- Ink / text `#20343f`
- Coastline `#c9d6de`
- Target glow / amber accent `#f5a623`
- Ocean center → limb gradient: `#eef3f6` → `#cfdce6`

### Ocean depth treatment
A blurred silhouette of all land (built at half canvas resolution, `blur(20px)`, then upscaled) is composited over the ocean
gradient in `lighten` mode at 40% opacity — lightens sea near coasts, leaves open water darker farther from any coast. This
is a **distance-from-land proxy**, not measured bathymetry; swap in a real GEBCO/ETOPO raster if true depth is wanted later.

### Land terrain treatment
A small tiled texture (earthy blotches, browns/greens, generated once) multiplies over land at up to 40% opacity, fading in
only once zoomed past ~1.6× the base (whole-globe) scale. Decorative relief cue, not measured elevation — same caveat as
ocean depth.

### Borders
- Interior country lines: white, base 1px, eased up to ~1.6px past 4× zoom (`ease = clamp(scale/baseScale, 1, 3.2)`,
  `lineWidth = ease` for interiors, same `ease` for coastline).
- Coastline: `#c9d6de`, same eased width.
- **Disputed / limited-recognition territories** (Western Sahara, Taiwan, Palestine — extend as needed): drawn with a dashed
  outline (`[ease*3, ease*2.4]` dash) instead of a solid one, on top of the normal fill — shown, not merged into a neighbor or
  omitted.
- Target country: filled 35% toward white (lifted look), 3px amber stroke, soft amber glow (`shadowBlur: 14`).

### Typography
Archivo throughout (`--font-heading` weight 800 for headings/labels, `--font-body` for UI chrome). Country labels: Archivo
700, small caps-style ink text with a green ✓ for found countries. No label at all for unanswered/target countries (avoids
giving away the answer).

### Markers
Two types, both screen-space fixed-size (never scale with zoom), both hidden via `d3.geoDistance` against current rotation
when their country is on the globe's far side:
1. Pulsing amber ring — marks the current question's country.
2. Flag chip + stem + label — marks a found country, placed permanently once correct.

## Assets
Flag art in the prototype is simplified placeholder geometry (colored bands/shapes), not real flag files — swap in actual
flag assets (SVG/PNG) per country in the production build, sized to the same 26×18px chip.

## Data source
Natural Earth admin-0 country boundaries via `world-atlas@2.0.2/countries-50m.json` (public domain), loaded with d3-geo +
topojson-client. Continent grouping is a centroid-based heuristic with manual overrides for ambiguous cases — replace with a
proper ISO-3166 region lookup table in production; the boundary geometry itself is already accurate at this resolution.

## Files
- `World Map Final.html` — the full working prototype (open directly in a browser).

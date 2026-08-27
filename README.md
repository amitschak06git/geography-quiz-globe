# Geography Quiz Globe

An interactive rotating globe geography quiz for kids aged 5–7: drag to rotate the earth, scroll/pinch to zoom, and tap
the glowing highlighted country to answer. Correct answers reveal a flag pin, name label, and a short terrain fact.

## Running it

Just open `index.html` in a browser — no build step, no dependencies beyond the CDN-loaded `d3` and `topojson-client`
scripts.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## How it works

- **Projection**: a single `d3.geoOrthographic` projection handles both the full-globe view and zoomed-in views —
  increasing its scale is what "flattens" the view, so there's one continuous interaction model.
- **Data**: Natural Earth admin-0 country boundaries via `world-atlas@2.0.2/countries-50m.json` (public domain).
- **Rendering**: Canvas 2D, redrawn only on drag/zoom/resize/click (not a continuous animation loop) to keep the main
  thread free on tablet hardware. The pulsing target ring runs independently via CSS animation.
- **Game state**: `qi` indexes into the fixed `ORDER` question list; `foundIds` tracks answered countries for the
  session; `targetId` is the current question's country id.

## Extending

- **Countries**: add entries to `NAMES`, `ORDER`, `FLAGS`, and `FACTS` in `js/game.js` to grow past the current 8-country
  demo set.
- **Flags**: `FLAGS` currently draws simplified placeholder geometry per country — swap in real flag SVG/PNG assets
  sized to the 26×18px chip.
- **Continents**: `continentOf()` uses a centroid heuristic with manual `OVERRIDE`s for ambiguous cases — replace with a
  proper ISO-3166 region lookup table for full country coverage.
- **Disputed territories**: tracked in the `DISPUTED` set (drawn with a dashed outline rather than merged or omitted) —
  extend as needed.

## Design source

`design/` contains the original high-fidelity design handoff (prototype HTML + spec) this implementation was built
from — see `design/README.md` for the full design token reference (palette, borders, markers, typography, etc).

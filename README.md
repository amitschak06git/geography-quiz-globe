# Geography Quiz Globe

An interactive rotating globe geography quiz for kids aged 5–7: drag to rotate the earth, scroll/pinch to zoom, and tap
the glowing highlighted country to answer. Correct answers reveal a real flag pin and name label. Difficulty adapts
to how well the child is doing, with a light stars/streak reward layer on top.

## Running it

Just open `index.html` in a browser — no build step, no dependencies beyond the CDN-loaded `d3` and
`topojson-client` scripts and flag images from flagcdn.com.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

### On a tablet

1. Enable GitHub Pages for this repo (Settings → Pages → Deploy from branch `main`, folder `/`), then open the
   published `https://<you>.github.io/geography-quiz-globe/` URL in the tablet's browser — or
2. Serve it from your computer with the command above and open `http://<your-computer's-LAN-IP>:8000` on the
   tablet (same WiFi network).

Touch is fully supported: drag rotates, pinch zooms, and every tap target (flag chips, the glow ring) renders at
40px+ regardless of zoom level.

## Data

- **Country list**: full ISO 3166-1 coverage (~248 countries/territories) from the
  [lukes/ISO-3166-Countries-with-Regional-Codes](https://github.com/lukes/ISO-3166-Countries-with-Regional-Codes)
  reference dataset, keyed by ISO 3166-1 numeric code — the same id scheme `world-atlas`'s `countries-50m.json`
  topojson uses, so names/flags/regions line up directly with the rendered map. See `js/countries-data.js`.
- **Continent grouping**: taken from the dataset's real ISO region/sub-region fields (not a geometric heuristic),
  mapped to the map's 7-color palette (NA/SA/EU/AF/AS/OC/AN). Central America and the Caribbean are grouped with
  North America for simplicity.
- **Flags**: real flag images from [flagcdn.com](https://flagcdn.com), keyed by ISO alpha-2 — not placeholder
  artwork.
- **Facts**: only the original 8 demo countries (Peru, France, Sweden, Nigeria, India, Japan, Australia, Canada)
  have a verified terrain fact shown on correct answer. Deliberately **not** extended to all ~248 countries —
  generating facts for the full list without a verified source risks teaching a wrong fact, so the rest just get
  a plain "Yes! `<Country>`!".
- **Disputed territories**: Western Sahara, Taiwan, Palestine, Somaliland — shown on the map with a dashed
  outline rather than merged into a neighbor or dropped.

## Adaptive difficulty & gamification

- Countries are bucketed into 3 recognizability **tiers** (`js/countries-data.js`, `tier: 1|2|3` — 1 = highly
  familiar like the US/Canada/France/Japan, 3 = more obscure). This is a curated heuristic based on general
  prominence (size, population, common recognition), not measured data.
- The game tracks a rolling window (last 5) of whether each question was answered **without a wrong tap**. High
  recent accuracy (≥80%) nudges the next question toward a harder tier; a rough patch (<40%) nudges back toward
  an easier one. Selection is weighted, not a hard cutoff, so it still feels varied rather than gated.
- **Stars**: +1 per correct answer, +2 bonus every 3-answer streak.
- **Streak**: consecutive correct answers with no wrong taps in between; resets on any miss.
- **Level badge** in the HUD reflects the current adaptive tier (Explorer → Adventurer → Globetrotter).
- **Persistence**: total stars and best streak are saved to `localStorage` and survive a reload — a lifetime
  high score, not a per-session counter. "Restart" clears the current round's found countries/streak/difficulty
  but keeps that lifetime score.

## Extending

- **More facts**: add verified entries to `FACTS` in `js/game.js`, keyed by the same ISO numeric id.
- **Better tiering**: `TIER1`/`TIER2` in the build script (see below) are a manual curation — swap in a real
  population/GDP dataset if you want the difficulty signal to be measured rather than curated.
- **Real flag art bundled locally**: currently flags load from flagcdn.com at request time; vendor the images
  locally if offline play is needed.

`js/countries-data.js` is generated, not hand-written — see the comment at the top of the file for the source
dataset. Regenerate it by re-running the same CSV → JS mapping if the tiering or continent rules change.

## Design source

`design/` contains the original high-fidelity design handoff (prototype HTML + spec) this implementation was
built from — see `design/README.md` for the full design token reference (palette, borders, markers, typography,
etc). Note the country-set, flags, and gamification described there were the demo-scale starting point; this
build has since replaced the demo data with the full accurate set described above.

# BL orchestration canvas (source)

Concept prototype of the BharatLiquid orchestration canvas. Front end only: simulated numbers, no real trading, no backend.

The built page is committed to `../canvas00/` and served by GitHub Pages at `/bl/canvas00/`.

```bash
npm install
npm run dev     # prototype on localhost
npm test        # engine tests: one per row of the spec's Demo canvases tables
npm run build   # rebuilds ../canvas00 (commit the result)
```

- `src/engine/` pure simulation (`simulate.ts`, `types.ts`, `presets.ts`), no React
- `src/nodes/` one component per node type
- `src/canvas/` canvas, edges, palette, top bar, activity log
- `src/demos/` the three pre-wired demos
- `src/ui/` tokens and shared controls

Colour values in `src/ui/tokens.css` are placeholders until the BL Brand variables are supplied.
Search for `DECISION:` for choices made where the spec was silent.

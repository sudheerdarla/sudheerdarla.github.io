# Liquid Run

A small arcade game from BharatLiquid. Hold your ride, dodge the red rocks, collect global markets, fill the BL Buff and keep the Liquid Monster back.

Play online: https://sudheerdarla.github.io/bl/Liquidrun/

## Run it

- **From the website:** open the link above.
- **From this folder:** double-click `index.html`. Everything works offline except the two web fonts (Manrope and Host Grotesk), which fall back to system fonts without internet.
- **With a local server** (closest to the live site):

  ```bash
  python3 -m http.server
  ```

  Then open http://localhost:8000/.

No build step, no dependencies. Plain HTML, CSS and JavaScript.

## Files

```
index.html            the screens and HUD markup; loads the files below in order
css/game.css          all styles, including the phone layout
js/core.js            site links, embed detection
js/leaderboard.js     sample leaderboard: replace top(), totalPlays() and submit() with your backend
js/data/brand.js      brand colours and the BharatLiquid mark
js/data/markets.js    the 39 coins (20 US stocks, 15 crypto, 4 commodities) and their logos
js/data/obstacles.js  the rocks: labels and icons
js/audio.js           sound effects, the five music tracks, mute and music choice
js/canvas.js          canvas sizing
js/state.js           game state, speeds and timers
js/world.js           spawning, collisions, scoring, leverage, BL Buff, Liquid Monster, rides
js/render.js          drawing: track, coins, rocks, rides and trails
js/hud.js             score, trend arrow, leverage badge, hearts, tug bar
js/screens.js         start, pause, results and leaderboard screens
js/input.js           hold and drag, keyboard
js/main.js            the game loop
assets/               BharatLiquid logo and favicon
fonts/                Banxel (the game font) and its licence
```

The scripts are classic scripts that share one scope, so their order in `index.html` matters.

## Embedding

The waitlist page opens the game in an iframe with `?embed=1`. The game then talks to the page with `postMessage`:

- `liquidrun:close`: the player closed the game.
- `liquidrun:join` with `score`: a guest wants to save their score; the page opens its waitlist form.
- `liquidrun:user` with `name` and `id` (page to game): a signed-in player, shown on the leaderboard.

## Notes

- Leaderboard names and scores are sample data until a backend is connected in `js/leaderboard.js`.
- The Banxel font is a demo font licensed for personal use only (see `fonts/`). Commercial use needs a licence from its author.
- Market names and logos belong to their owners and appear for illustration only.

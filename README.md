# CHAINWORKS — Rube Goldberg Physics Sandbox

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Alim-14-code/best-physics-sandbox-game-20261129-0300-r2/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Alim-14-code/best-physics-sandbox-game-20261129-0300-r2/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A Rube Goldberg / chain-reaction physics sandbox game for the
[best physics sandbox game](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
competition on make.fun. Round 2 entry — a completely different game from our
Round 1 stack-and-topple entry.

## How to play

1. **BUILD** — pick a part from the toolbar (steel ball, domino, ramp, spring,
   fan, seesaw, pendulum hammer, portal pair, target bell, wall block,
   breakable crate), click the bench to place it, drag parts to move them,
   press **R** to rotate, right-click or **Delete** to remove.
2. **RUN** — press RUN (or Space) and the starter ball drops. Dominoes topple,
   springs launch, fans blow, the hammer swings — and the chain reaction
   unfolds.
3. **RING THE BELLS** — hit every target bell to clear the level. Fewer parts
   and faster rings earn more stars.

Three built-in levels plus a free **Sandbox** mode with no goal and no part
limit — just build the wildest contraption you can dream up.

## Controls

| Input | Action |
|---|---|
| Click bench | Place selected part |
| Drag | Move a placed part |
| R | Rotate selected / dragged part |
| Right-click / Delete | Remove a placed part |
| Space / Enter | Run / stop |
| 1–9 | Pick toolbar part |
| H | Help overlay |
| Esc | Stop the run |

## Tech

- Custom 2D physics engine written from scratch (`game/src/physics.js`):
  circles + rectangles, gravity, impulse collision with restitution and
  friction, seesaw pivot and pendulum constraints, fans, springs, portals.
  No external physics library.
- One clear job per file: `physics.js` (simulation), `parts.js` (part
  catalogue), `levels.js` (levels + sandbox), `render.js` (drawing, trails,
  particles, screen shake), `input.js` (mouse + keyboard), `audio.js`
  (WebAudio synthesized sounds), `ui.js` (toolbar + HUD), `main.js`
  (game state, loop, scoring, screenshot presets).
- Classic `<script>` tags in load order, zero network requests, system fonts
  only, all sounds synthesized with WebAudio.
- Canvas 1280×720, warm workshop look: pegboard wall, wooden bench, bold
  coloured parts, motion trails, impact particles, bell glow.

## Run it

Serve `game/` with any static server and open `game/index.html`, e.g.:

```sh
python3 -m http.server 8080 --directory game
```

then open http://localhost:8080 in desktop Chrome.

Screenshot presets (used to capture the entry's screenshots):

- `?shot=cover` — level mid-chain-reaction
- `?shot=build` — build phase with ghost preview
- `?shot=success` — bell ringing with score popup
- `?shot=sandbox` — free sandbox with a big contraption

## License

MIT — see [LICENSE](LICENSE).

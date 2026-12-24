# ECLIPSE: Lost Frontier

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/hioraeriska/eclipse-lost-frontier/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/hioraeriska/eclipse-lost-frontier/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An original 3D open-world adventure that plays offline in a desktop browser
from static files — raw WebGL, no libraries, no network. Explore the Lost
Frontier: Solace City's lit towers and eclipse monument, the tropical forest
and Verdant Falls, snow-capped Mount Umbra, Palm Village, Sunset Beach and
the Eclipse Lighthouse, Mirror Lake, the Sky Bridge, the Old Observatory and
the container cranes of Ironport. Talk to ten living NPCs, collect twelve
eclipse shards, drive three vehicles through traffic, and follow the golden
route across six missions from the city plaza to the observatory.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

- **Enter** new game · **C** continue save · **WASD / Arrows** move · **Shift** sprint
- **Mouse drag** camera · **Wheel** zoom · **Space** jump / brake
- **E** talk to NPCs / enter and exit vehicles · **M** world map
- **J / I** quest journal + inventory · **P** pause/settings · **G** graphics quality
- **N** mute · **S** save · **R** return to plaza

Day turns to dusk and night over lit streets, rain sweeps in and roads
shine, NPCs wander their own routines, traffic loops the avenues, and a
synthesized score follows you — all from one original source file plus the
vendored make.fun hand-in library.

## Layout

- `game/` — the playable game (`index.html` + `src/main.js`: world building,
  WebGL renderer with sun/fog/specular shading, NPC and traffic simulation,
  missions, HUD, minimap, full map, journal, audio)
- `screenshots/` — four real renders of the game
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server for `game/`

MIT licensed. All art, names, music and code are original to this entry.

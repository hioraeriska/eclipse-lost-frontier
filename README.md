# ECLIPSE: Lost Frontier

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/hioraeriska/eclipse-lost-frontier/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/hioraeriska/eclipse-lost-frontier/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An original 3D open-world adventure that plays offline in a desktop browser
from static files — raw WebGL, no libraries, no network. Explore the Lost
Frontier: Solace City's jewel-toned towers, festival market and eclipse monument, the tropical forest
and Verdant Falls, snow-capped Mount Umbra, Palm Village, Sunset Beach and
the Eclipse Lighthouse, Mirror Lake, the Sky Bridge, the Old Observatory and
the container cranes of Ironport, its factory halls, storage tanks and pipe
runs, a mountain tunnel on the observatory road, traffic lights and
crosswalks on the avenues, a frontier fuel station and a three-level
parking deck. The grand avenue is the vertical slice: a gateway arch
carrying the eclipse disc, a cafe terrace, a bus stop, bollards,
hydrants, newspaper boxes and parking meters — and the same density
carries region by region through Lantern Suburb row houses, Saffron
Farm crop rows with barn, silo and turning windmill, a beach pier with
sailboats, a forest shrine stone circle, mountain cairns with prayer
flags and a Mirror Lake dock, so no region reads empty. Eight viewpoint
decks with telescopes and ten frontier relics reward exploration beyond
the twelve eclipse shards. Deer graze and flee in the west woods, birds circle the
lighthouse, and Verdant Falls pours into its plunge pool. Talk to ten
living NPCs who keep daily schedules and know the frontier, collect twelve
eclipse shards, drive five vehicles (sedan, SUV, truck, sport coupe and
motorcycle) through traffic, and follow the golden
route across eight missions from the city plaza to the observatory. Fight
umbra hounds in the wilds and iron sentinels at the port with your frontier
blade and ranged shard-bolt, level up, and face the Eclipse Warden boss at the observatory — or
run the five-gate Frontier Checkpoint Run against the clock. Landmarks,
people and threats carry readable nameplates, and the HUD quantifies the
whole loop: missions, shards, victories, level and race time.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

- **Enter** new game · **C** continue save / crouch in game · **WASD / Arrows** move · **Shift** sprint
- **Mouse drag** camera · **Wheel** zoom · **Space** jump / brake
- **E** talk to NPCs / enter and exit vehicles · **F** blade attack · **B** shard-bolt · **Q** potion
- **T** start the 5-gate checkpoint run · **M** world map
- **J / I** quest journal + inventory · **P** pause/settings · **G** graphics quality
- **N** mute · **V** master volume · **X** music volume · **Z** effects volume
- **S** save · **R** return to plaza

Day turns to golden hour, dusk and night over lit streets and emissive
windows. Six weather states roll through — clear, cloudy, light rain,
heavy rain, fog and wind — wetting the asphalt until it mirrors the
lights, growing puddles, and swaying foliage and banners. Procedural
material shading gives asphalt, concrete, wood, stone, metal, glass,
grass, sand, water, cloth, car paint and roof tile their own roughness,
specular response and surface detail, hemisphere ambient and fresnel
rim light, elongated soft blob shadows and a cinematic vignette on
higher quality presets (Low–Ultra change resolution, rain and cloud
particles, nameplate budget, shadows and view distance for real).
Characters wear hats, caps and scarves, the explorer carries a backpack
and blade sheath, and vehicles carry bumpers, grilles, mirrors, door
seams and exhausts. NPCs keep daily
schedules, step aside for you, and each has something to say; traffic
lights cycle, deer flee, and a synthesized score, wind/rain ambience and
engine note follow you on separate volume buses — all from original
source modules plus the vendored make.fun hand-in library.

## Layout

- `game/` — the playable game (`index.html` + `src/main.js` world building,
  WebGL renderer, NPC/traffic simulation, missions, HUD, maps, journal,
  audio; `src/combat.js` enemies and blade rules; `src/activities.js`
  checkpoint race and level ladder; `src/labels.js` world nameplates;
  `src/props.js` Solace City market, banners, planter trees and signs;
  `src/districts.js` industrial halls, tunnel, traffic lights, fuel
  station, parking deck, waterfall, wildlife and material ids;
  `src/slice.js` vertical-slice density, region identity, viewpoints,
  frontier relics and Low–Ultra quality profiles)
- `screenshots/` — four real renders of the game
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server for `game/`

MIT licensed. All art, names, music and code are original to this entry.

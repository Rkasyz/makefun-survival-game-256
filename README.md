[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Rkasyz/makefun-survival-game-256/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Rkasyz/makefun-survival-game-256/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# EMBERWILD — Survive the Emberwood

A complete top-down survival game in plain static files. No build step, no
network requests, no libraries: just a canvas, a seeded forest, and five
nights to live through.

You are **Wren, keeper of the Emberwood**. You wake in a pine forest with an
axe, an empty pack, and a long day ahead. Chop pines for wood, break boulders
for stone, pick wildberries and mooncap mushrooms, gather fiber grass — and
before dusk, raise a campfire and a spike wall, because when the night comes
the grey wolves come out hunting, and the cold bites anyone away from the
fire.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server) and click to begin.

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint (drains stamina) |
| Mouse click / Space | Swing the axe (fight, hunt hares, fell trees) |
| E | Gather what is near: pine, boulder, berry bush, grass, mooncap |
| B, then 1 / 2 / 3 | Build menu: campfire, spike wall, torch post — click to place |
| 4 | Eat wildberries |
| 5 | Eat raw meat (risky) |
| 6 | Bind a fiber bandage (+25 health) |
| 7 | Eat roast meat |
| C | Cook raw meat at a campfire |
| P / Esc | Pause |
| M | Mute |
| R | Start again after the end |

## Surviving

- **Hunger** drains steadily. At zero, health follows. Berries, mooncap and
  roast meat fill it; raw meat fills it badly.
- **Warmth** drains at night unless you stand by a campfire or a torch.
  Freezing drains health.
- **Wolves** spawn at nightfall and chase you. They chew through spike
  walls, so keep your axe ready — and your fire lit.
- **Hares** flee, but two cuts of raw meat each, cooked at a fire, are the
  best meal in the wood.
- **Survive five nights.** Dawn of day six is the win.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning, recipes, foods
- `game/src/random.js` — seeded random generator
- `game/src/world.js` — forest generation, nodes, collision
- `game/src/entities.js` — player, wolves, hares and their AI
- `game/src/craft.js` — inventory, recipes, building, eating
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — procedural WebAudio sounds (no audio files)
- `game/src/sky.js` — the day/night clock
- `game/src/render.js` — canvas drawing, firelight, HUD
- `game/src/shots.js` — staged screenshot states (`?shot=day|night|build|dawn`)
- `game/src/main.js` — game loop, rules, screens

## Screenshots

`screenshots/` holds four real renders of the game's own code: a day in the
wood with a campfire built, a night with wolves closing in, the build menu at
dusk, and the dawn of day three.

## License

MIT — see `LICENSE`.

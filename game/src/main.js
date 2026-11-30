// EMBERWILD — the game loop and the rules that hold it together: the day
// clock, hunger and cold, the wolves that come with the dark, gathering and
// building, and the screens between title, play, victory and the end.
import { CONFIG, FOODS, ITEM_NAMES, RECIPES } from './config.js';
import { makeRng } from './random.js';
import { generateWorld, nearestNode, inWater } from './world.js';
import { makePlayer, makeWolf, makeRabbit, updatePlayer, updateWolf, updateRabbit } from './entities.js';
import { makeInventory, eat, useBandage, cookAtFire, recipeByKey, recipeById, placeStructure, canAfford, addYield } from './craft.js';
import { makeInput, attachInput, endFrame } from './input.js';
import { makeAudio, sfx, updateFireSound, toggleMute } from './audio.js';
import { makeRenderer, render } from './render.js';
import { dayPhase, isNight } from './sky.js';
import { shotFromUrl, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = makeRenderer(canvas);
const input = makeInput();
const audio = makeAudio();
const rng = makeRng((Math.random() * 1e9) | 0);

const state = {
  screen: 'title', // title | play | paused | over | win
  world: null,
  player: null,
  inv: makeInventory(),
  wolves: [],
  rabbits: [],
  day: 1,
  timeSec: 8,
  kills: 0,
  gathered: 0,
  built: 0,
  messages: [],
  buildOpen: false,
  selectedRecipe: 'campfire',
  prompt: '',
  raining: false,
  rainDrops: [],
  frozen: false, // screenshot staging freezes the clock
  prevPhase: 'dawn',
  nightSpawned: 0,
  stats: { playSeconds: 0 },
};

function say(msg) {
  state.messages.push(msg);
  if (state.messages.length > 8) state.messages.shift();
}

function newGame(seed) {
  state.world = generateWorld(seed ?? ((Math.random() * 1e9) | 0));
  state.player = makePlayer(state.world.spawn.x, state.world.spawn.y);
  state.inv = makeInventory();
  state.wolves = [];
  state.rabbits = [];
  state.day = 1;
  state.timeSec = 8;
  state.kills = 0;
  state.gathered = 0;
  state.built = 0;
  state.messages = [];
  state.buildOpen = false;
  state.selectedRecipe = 'campfire';
  state.prompt = '';
  state.raining = false;
  state.rainDrops = Array.from({ length: 90 }, () => ({
    x: rng.range(0, CONFIG.viewWidth),
    y: rng.range(0, CONFIG.viewHeight),
    speed: rng.range(0.4, 0.9),
  }));
  state.frozen = false;
  state.prevPhase = 'dawn';
  state.nightSpawned = 0;
  state.screen = 'play';
  say('Wren wakes in the Emberwood. Gather wood and stone before dark.');
  say('WASD move · E gather · click to swing the axe · B to build.');
}

function nearestFire() {
  let best = null;
  let bestD = Infinity;
  for (const s of state.world.structures) {
    if (s.kind !== 'campfire' && s.kind !== 'torch') continue;
    const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { fire: best, dist: bestD };
}

function spawnNightWolves() {
  const count = Math.min(1 + state.day, 5); // night one brings two; it gets worse
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(520, 720);
    const x = state.player.x + Math.cos(a) * d;
    const y = state.player.y + Math.sin(a) * d;
    const cx = Math.max(40, Math.min(state.world.size - 40, x));
    const cy = Math.max(40, Math.min(state.world.size - 40, y));
    state.wolves.push(makeWolf(cx, cy, rng));
  }
  state.nightSpawned = count;
  say(`Night falls — ${count} grey wolves slip between the trees.`);
  sfx.wolf(audio);
}

function update(dt) {
  const p = state.player;
  const world = state.world;
  const prevHp = p.hp;

  if (!state.frozen) {
    state.timeSec += dt;
    state.stats.playSeconds += dt;
    if (state.timeSec >= CONFIG.dayLengthSec) {
      state.timeSec -= CONFIG.dayLengthSec;
      state.day += 1;
      state.nightSpawned = 0;
      if (state.day >= CONFIG.winDay) {
        state.screen = 'win';
        sfx.win(audio);
        return;
      }
      say(`Dawn of day ${state.day}. You lived through the night.`);
      sfx.dawn(audio);
      state.raining = rng.next() < 0.35;
      if (state.raining) say('Rain moves in over the Emberwood.');
    }
  }

  const phase = dayPhase(state.timeSec);
  if (phase.phase === 'night' && state.prevPhase !== 'night' && !state.frozen) {
    spawnNightWolves();
    sfx.dusk(audio);
  }
  if (phase.phase === 'dusk' && state.prevPhase === 'day') say('Dusk — the light is leaving. Get to your fire.');
  state.prevPhase = phase.phase;

  updatePlayer(world, p, input, dt, state.timeSec);

  // Hunger, cold and the slow cost of being alive.
  p.hunger = Math.max(0, p.hunger - CONFIG.drains.hungerPerSec * dt);
  if (p.hunger <= 0) p.hp = Math.max(0, p.hp - CONFIG.drains.hungerHealthPerSec * dt);
  const { fire, dist } = nearestFire();
  const nearFire = fire && dist < (fire.kind === 'campfire' ? CONFIG.fire.lightRadius : CONFIG.fire.torchRadius);
  if (phase.phase === 'night' && !nearFire) {
    p.warmth = Math.max(0, p.warmth - CONFIG.drains.warmthNightPerSec * dt);
  } else if (nearFire) {
    p.warmth = Math.min(100, p.warmth + CONFIG.drains.warmthFirePerSec * dt);
  } else if (phase.phase === 'day') {
    p.warmth = Math.min(100, p.warmth + 1.2 * dt);
  }
  if (p.warmth <= 0) p.hp = Math.max(0, p.hp - CONFIG.drains.coldHealthPerSec * dt);
  if (p.hp < prevHp && p.hp > 0 && p.hurtFlash <= 0) sfx.hurt(audio);

  // The axe: click or Space swings at the mouse-side arc.
  if ((input.clicked || input.pressed.has('Space')) && p.axeTimer <= 0 && !state.buildOpen) {
    p.axeTimer = CONFIG.player.axeCooldownSec;
    p.swing = 1;
    const wx = input.mouseX + (p.x - CONFIG.viewWidth / 2);
    const wy = input.mouseY + (p.y - CONFIG.viewHeight / 2);
    p.swingAngle = Math.atan2(wy - p.y, wx - p.x);
    swingAxe(wx, wy);
  }

  // Gathering: hold E beside a tree, rock, bush, tuft or mooncap.
  const node = nearestNode(world, p.x, p.y, CONFIG.player.interactRange);
  if (input.pressed.has('KeyE')) {
    if (node) {
      p.gatherTarget = node;
      p.gatherProgress = 0;
    } else if (fire && dist < CONFIG.fire.cookRange && fire.kind === 'campfire') {
      say(cookAtFire(state.inv));
      sfx.eat(audio);
    }
  }
  if (p.gatherTarget) {
    const t = p.gatherTarget;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (t.hp <= 0 || d > CONFIG.player.interactRange + 30) {
      p.gatherTarget = null;
      p.gatherProgress = 0;
    } else {
      p.gatherProgress += dt / CONFIG.player.gatherChannelSec;
      if (p.gatherProgress >= 1) {
        t.hp -= 1;
        state.gathered += 1;
        const gone = t.hp <= 0;
        say(`${addYield(state.inv, t.kind)} — ${t.kind === 'tree' ? (gone ? 'the pine comes down.' : 'the axe bites deep.') : t.kind === 'rock' ? 'stone for the pack.' : t.kind === 'bush' ? 'berries for the pack.' : t.kind === 'grass' ? 'fiber for the pack.' : 'a mooncap, glowing faintly.'}`);
        sfx.pickup(audio);
        p.gatherTarget = null;
        p.gatherProgress = 0;
        if (gone && t.kind === 'tree') sfx.chop(audio);
      }
    }
  }

  // Build mode: number keys pick a recipe, click places it.
  if (input.pressed.has('KeyB')) {
    state.buildOpen = !state.buildOpen;
    if (state.buildOpen) say('Build menu — 1 campfire, 2 spike wall, 3 torch post. Click to place.');
  }
  for (const recipe of RECIPES.filter((r) => !r.instant)) {
    if (input.pressed.has(`Digit${recipe.key}`) || input.pressed.has(`Numpad${recipe.key}`)) {
      state.selectedRecipe = recipe.id;
      state.buildOpen = true;
    }
  }
  if (state.buildOpen && input.clicked) {
    const camX = p.x;
    const camY = p.y;
    const wx = input.mouseX + camX - CONFIG.viewWidth / 2;
    const wy = input.mouseY + camY - CONFIG.viewHeight / 2;
    const recipe = recipeById(state.selectedRecipe);
    if (recipe) {
      if (inWater(world, wx, wy)) {
        say('Too wet to build there — the pond takes everything.');
        sfx.denied(audio);
      } else if (Math.hypot(wx - p.x, wy - p.y) > 260) {
        say('Too far to build — stand closer.');
        sfx.denied(audio);
      } else {
        const placed = placeStructure(world, state.inv, recipe.id, wx, wy);
        if (typeof placed === 'string') {
          say(placed);
          sfx.denied(audio);
        } else {
          state.built += 1;
          say(`${recipe.name} raised. ${recipe.desc}`);
          sfx.build(audio);
        }
      }
    }
  }

  // Eating and bandages from the hotbar.
  if (input.pressed.has('Digit4')) say(eat(state.inv, p, 'berry') ?? 'No wildberries in the pack.');
  if (input.pressed.has('Digit5')) say(eat(state.inv, p, 'meat') ?? 'No raw meat in the pack.');
  if (input.pressed.has('Digit7')) say(eat(state.inv, p, 'cooked') ?? 'No roast meat in the pack.');
  if (input.pressed.has('Digit6')) say(useBandage(state.inv, p));
  if (input.pressed.has('KeyC')) {
    if (fire && fire.kind === 'campfire' && dist < CONFIG.fire.cookRange) {
      say(cookAtFire(state.inv));
      sfx.eat(audio);
    } else {
      say('Cooking needs a campfire — stand close to one and press C.');
    }
  }

  // The animals.
  for (const w of state.wolves) updateWolf(world, w, p, dt, rng);
  // Wolves shove each other apart, so they cannot all bite from one spot.
  for (let i = 0; i < state.wolves.length; i++) {
    for (let j = i + 1; j < state.wolves.length; j++) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < 36) {
        const push = (36 - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
  for (const rb of state.rabbits) updateRabbit(world, rb, p, state.wolves, dt);
  state.wolves = state.wolves.filter((w) => w.fade > 0);
  state.rabbits = state.rabbits.filter((r) => r.fade > 0);
  // A few hares always wander the wood.
  if (state.rabbits.filter((r) => !r.dead).length < 4 && rng.next() < dt * 0.12) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(380, 560);
    state.rabbits.push(makeRabbit(
      Math.max(40, Math.min(world.size - 40, p.x + Math.cos(a) * d)),
      Math.max(40, Math.min(world.size - 40, p.y + Math.sin(a) * d)),
      rng,
    ));
  }

  // Interaction prompt.
  state.prompt = '';
  if (state.buildOpen) {
    const recipe = recipeById(state.selectedRecipe);
    if (recipe) state.prompt = `Placing: ${recipe.name} — click to build`;
  } else if (node) {
    const names = { tree: 'Chop the pine', rock: 'Break the boulder', bush: 'Pick the berries', grass: 'Gather fiber grass', mushroom: 'Gather the mooncap' };
    state.prompt = `E — ${names[node.kind] ?? 'Gather'}`;
  } else if (fire && fire.kind === 'campfire' && dist < CONFIG.fire.cookRange && (state.inv.meat ?? 0) > 0) {
    state.prompt = 'C — Cook the raw meat over the fire';
  }

  // Fire crackle follows the nearest flame.
  updateFireSound(audio, fire ? dist : null);

  if (p.hp <= 0) {
    state.screen = 'over';
    sfx.lose(audio);
  }
}

function swingAxe(wx, wy) {
  const p = state.player;
  const world = state.world;
  sfx.chop(audio);
  let hitSomething = false;
  // Wolves and hares first: the axe is a weapon before it is a tool.
  for (const w of state.wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < CONFIG.player.axeRange + w.r) {
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      if (Math.abs(ang - p.swingAngle) < 1.1) {
        w.hp -= CONFIG.player.axeDamage;
        hitSomething = true;
        if (w.hp <= 0) {
          w.dead = true;
          state.kills += 1;
          say('The wolf falls. The wood is quiet again — for now.');
        }
      }
    }
  }
  for (const rb of state.rabbits) {
    if (rb.dead) continue;
    const d = Math.hypot(rb.x - p.x, rb.y - p.y);
    if (d < CONFIG.player.axeRange + rb.r) {
      const ang = Math.atan2(rb.y - p.y, rb.x - p.x);
      if (Math.abs(ang - p.swingAngle) < 1.1) {
        rb.hp -= CONFIG.player.axeDamage;
        if (rb.hp <= 0) {
          rb.dead = true;
          state.kills += 1;
          state.inv.meat = (state.inv.meat ?? 0) + 2;
          say('Hare taken — +2 raw meat. Cook it at a fire before eating.');
          sfx.pickup(audio);
        }
        hitSomething = true;
      }
    }
  }
  if (!hitSomething) {
    // A chop at a tree also fells it a little faster.
    const node = nearestNode(world, p.x, p.y, CONFIG.player.axeRange + 10);
    if (node && node.kind === 'tree') {
      node.hp -= 1;
      state.gathered += 1;
      say(`${addYield(state.inv, 'tree')} — the axe bites deep.`);
      sfx.pickup(audio);
    }
  }
}

function onKey(code) {
  if (code === 'KeyM') {
    say(toggleMute(audio) ? 'Sound muted.' : 'Sound on.');
    return;
  }
  if (state.screen === 'title' && (code === 'Enter' || code === 'Space')) {
    startFromTitle();
    return;
  }
  if ((state.screen === 'over' || state.screen === 'win') && code === 'KeyR') {
    newGame();
    return;
  }
  if (state.screen === 'play' && (code === 'KeyP' || code === 'Escape')) {
    state.screen = 'paused';
    say('Paused — P to carry on.');
    return;
  }
  if (state.screen === 'paused' && (code === 'KeyP' || code === 'Escape')) {
    state.screen = 'play';
  }
}

function startFromTitle() {
  newGame();
}

canvas.addEventListener('mousedown', () => {
  if (state.screen === 'title') startFromTitle();
});
attachInput(input, canvas, onKey);

// Title screen shows the living wood behind the words.
newGame();
state.screen = 'title';

// Screenshot staging: a real game state, frozen in time.
const staged = shotFromUrl();
if (staged) {
  const seed = staged.seed;
  newGame(seed);
  stageShot(state, staged.shot, makeRng(seed * 31 + 7));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === 'play' && !state.frozen) update(dt);
  if (state.screen === 'title' || state.screen === 'play' || state.screen === 'paused') {
    render(renderer, { ...state, input });
  }
  if (state.screen === 'title') drawTitleScreen();
  if (state.screen === 'paused') drawPausedScreen();
  if (state.screen === 'over' || state.screen === 'win') {
    render(renderer, { ...state, input });
    drawEndScreen(state.screen === 'win');
  }
  endFrame(input);
  requestAnimationFrame(frame);
}

function drawTitleScreen() {
  const ctx = renderer.ctx;
  ctx.fillStyle = 'rgba(10, 16, 12, 0.62)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('A SURVIVAL GAME IN THE EMBERWOOD', CONFIG.viewWidth / 2, 168);
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('EMBERWILD', CONFIG.viewWidth / 2, 268);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Gather by day. Build by dusk. See five nights through.', CONFIG.viewWidth / 2, 312);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f5efe0';
  ctx.fillText('WASD move · Shift sprint · E gather · Click / Space swing the axe', CONFIG.viewWidth / 2, 372);
  ctx.fillText('B build (1 campfire · 2 spike wall · 3 torch) · 4 eat berry · 5 raw meat · 6 bandage · 7 roast meat · C cook', CONFIG.viewWidth / 2, 400);
  ctx.fillText('Wolves hunt at night. Cold bites away from the fire. Hunger never waits.', CONFIG.viewWidth / 2, 428);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = '#ffb02e';
  const blink = 0.65 + 0.35 * Math.sin(performance.now() / 350);
  ctx.globalAlpha = blink;
  ctx.fillText('Click or press Enter to begin', CONFIG.viewWidth / 2, 500);
  ctx.globalAlpha = 1;
}

function drawPausedScreen() {
  const ctx = renderer.ctx;
  ctx.fillStyle = 'rgba(10, 16, 12, 0.6)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('PAUSED', CONFIG.viewWidth / 2, 340);
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Press P to carry on', CONFIG.viewWidth / 2, 380);
}

function drawEndScreen(won) {
  const ctx = renderer.ctx;
  ctx.fillStyle = won ? 'rgba(20, 40, 26, 0.82)' : 'rgba(30, 10, 12, 0.82)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(won ? 'THE EMBERWOOD KEEPS YOU' : 'THE WOOD CLAIMS YOU', CONFIG.viewWidth / 2, 250);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(
    won
      ? 'Five nights survived — Wren walks out of the Emberwood at dawn.'
      : 'Wren falls beneath the pines. The Emberwood keeps its own.',
    CONFIG.viewWidth / 2,
    300,
  );
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#f5efe0';
  ctx.fillText(
    `Days survived: ${state.day - 1}  ·  Gathered: ${state.gathered}  ·  Built: ${state.built}  ·  Wolves slain: ${state.kills}`,
    CONFIG.viewWidth / 2,
    350,
  );
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#cfe8e2';
  ctx.fillText('Press R to begin again', CONFIG.viewWidth / 2, 410);
}

requestAnimationFrame(frame);

// A small debug handle for play-testing: state, and a way to move time.
window.EMBERWILD = {
  state: () => ({
    screen: state.screen,
    day: state.day,
    timeSec: Math.round(state.timeSec * 10) / 10,
    phase: dayPhase(state.timeSec).phase,
    hp: Math.round(state.player.hp),
    hunger: Math.round(state.player.hunger),
    warmth: Math.round(state.player.warmth),
    x: Math.round(state.player.x),
    y: Math.round(state.player.y),
    inv: { ...state.inv },
    wolves: state.wolves.filter((w) => !w.dead).length,
    rabbits: state.rabbits.filter((r) => !r.dead).length,
    structures: state.world.structures.map((s) => s.kind),
    gathered: state.gathered,
    built: state.built,
    kills: state.kills,
  }),
  setTime: (t) => {
    state.timeSec = t;
  },
  setDay: (d) => {
    state.day = d;
  },
  give: (item, n) => {
    state.inv[item] = (state.inv[item] ?? 0) + n;
  },
  teleport: (x, y) => {
    state.player.x = x;
    state.player.y = y;
  },
  nearest: (kind) => {
    const lists = { tree: state.world.trees, rock: state.world.rocks, bush: state.world.bushes, grass: state.world.grass, mushroom: state.world.mushrooms };
    const list = lists[kind] ?? [];
    let best = null;
    let bestD = Infinity;
    for (const n of list) {
      if (n.hp <= 0) continue;
      const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best ? { x: best.x, y: best.y, d: Math.round(bestD), hp: best.hp } : null;
  },
  wolfPositions: () => state.wolves.filter((w) => !w.dead).map((w) => ({ x: Math.round(w.x), y: Math.round(w.y), hp: w.hp })),
  nearestNode: () => {
    const n = nearestNode(state.world, state.player.x, state.player.y, CONFIG.player.interactRange);
    return n ? { kind: n.kind, d: Math.round(Math.hypot(n.x - state.player.x, n.y - state.player.y)) } : null;
  },
  hurt: (n) => {
    state.player.hp = Math.max(0, state.player.hp - n);
  },
};

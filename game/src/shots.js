// EMBERWILD — staged screenshots. A ?shot=day|night|build|dawn URL sets the
// game into a real, playable state — a fixed seed, a fixed hour, a stocked
// pack and built structures — and freezes the clock, so the shot is a true
// render of the game's own code, not a mockup. The game itself never knows
// the difference: these are ordinary states reached through ordinary code.
import { CONFIG } from './config.js';
import { makeWolf, makeRabbit } from './entities.js';

const SHOTS = ['day', 'night', 'build', 'dawn'];

export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot || !SHOTS.includes(shot)) return null;
  const seed = Number(q.get('seed') ?? 7) || 7;
  return { shot, seed };
}

// Put the game into the staged state for this shot. Returns true when a
// shot was staged (the title screen is skipped and the clock is frozen).
export function stageShot(state, shot, rng) {
  const { world, player, inv } = state;
  const place = (kind, dx, dy) => {
    const s = { kind, x: player.x + dx, y: player.y + dy, hp: kind === 'wall' ? 40 : 9999, born: 0 };
    if (kind === 'campfire') {
      s.fuel = 1;
      s.flicker = 0;
    }
    world.structures.push(s);
    return s;
  };
  // A stocked pack: the shots show gathering and building already done.
  Object.assign(inv, { wood: 14, stone: 9, berry: 7, mushroom: 3, meat: 2, cooked: 3, fiber: 6 });
  state.wolves.length = 0;
  state.rabbits.length = 0;
  state.screen = 'play';
  state.frozen = true;
  state.messages.push('The Emberwood wakes. Gather, build, and see the night through.');
  if (shot === 'day') {
    state.day = 1;
    state.timeSec = 42; // mid-morning
    place('campfire', 120, 60);
    place('wall', -90, 90);
    place('wall', -160, 20);
    place('torch', 60, -90);
    state.wolves.push(makeWolf(player.x + 330, player.y - 180, rng));
    state.rabbits.push(makeRabbit(player.x - 190, player.y + 120, rng));
    state.rabbits.push(makeRabbit(player.x + 210, player.y + 150, rng));
    state.prompt = 'E — Chop the pine  ·  wood for the fire';
  } else if (shot === 'night') {
    state.day = 2;
    state.timeSec = 128; // deep night
    place('campfire', 90, 50);
    place('torch', -70, -80);
    place('wall', -150, 60);
    place('wall', 180, -40);
    const w1 = makeWolf(player.x + 210, player.y - 60, rng);
    const w2 = makeWolf(player.x - 240, player.y + 90, rng);
    const w3 = makeWolf(player.x + 120, player.y + 220, rng);
    w1.face = Math.atan2(player.y - w1.y, player.x - w1.x);
    w2.face = Math.atan2(player.y - w2.y, player.x - w2.x);
    w3.face = Math.atan2(player.y - w3.y, player.x - w3.x);
    state.wolves.push(w1, w2, w3);
    player.warmth = 62;
    player.hunger = 58;
    state.messages.push('Night falls — the grey wolves are hunting.');
    state.prompt = 'Stay by the fire — the cold bites out here';
  } else if (shot === 'build') {
    state.day = 1;
    state.timeSec = 82; // late afternoon, dusk coming
    place('campfire', 110, 70);
    place('wall', -120, 80);
    state.buildOpen = true;
    state.selectedRecipe = 'wall';
    state.rabbits.push(makeRabbit(player.x + 230, player.y - 100, rng));
    state.wolves.push(makeWolf(player.x + 380, player.y + 160, rng));
    state.messages.push('Dusk is coming. Raise a wall before the wolves stir.');
    state.prompt = 'Click to raise a spike wall — 4 wood';
  } else if (shot === 'dawn') {
    state.day = 3;
    state.timeSec = 6; // first rose light
    place('campfire', -140, 90);
    place('torch', 80, 100);
    state.rabbits.push(makeRabbit(player.x + 170, player.y - 60, rng));
    state.rabbits.push(makeRabbit(player.x - 210, player.y - 140, rng));
    const w = makeWolf(player.x + 360, player.y - 120, rng);
    w.face = Math.atan2(player.y - w.y, player.x - w.x);
    state.wolves.push(w);
    player.hp = 82;
    state.messages.push('Dawn of day 3 — you lived through another night.');
    state.prompt = 'E — Pick wildberries  ·  the hares are out';
  }
  return true;
}

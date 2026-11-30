// EMBERWILD — world generation. One seeded pass scatters the Emberwood:
// pine stands, boulders, berry bushes, fiber grass, mooncap mushrooms and a
// still pond, with a clearing at the centre where the player wakes up.
import { makeRng } from './random.js';
import { CONFIG } from './config.js';

function scatter(rng, count, size, margin, avoid) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard++;
    const x = rng.range(margin, size - margin);
    const y = rng.range(margin, size - margin);
    if (avoid && avoid(x, y)) continue;
    out.push({ x, y });
  }
  return out;
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const size = CONFIG.worldSize;
  const cx = size / 2;
  const cy = size / 2;

  // The pond sits north-west; nothing grows in it or on the spawn clearing.
  const pond = { x: size * 0.3, y: size * 0.28, rx: 210, ry: 150 };
  const inPond = (x, y) => {
    const dx = (x - pond.x) / pond.rx;
    const dy = (y - pond.y) / pond.ry;
    return dx * dx + dy * dy < 1.15;
  };
  const nearSpawn = (x, y) => Math.hypot(x - cx, y - cy) < 190;
  const blocked = (x, y) => inPond(x, y) || nearSpawn(x, y);

  const trees = scatter(rng, 240, size, 60, blocked).map((p) => ({
    ...p,
    kind: 'tree',
    hp: 3,
    size: rng.range(0.85, 1.3),
    hue: rng.range(-8, 10),
    sway: rng.range(0, Math.PI * 2),
  }));
  const rocks = scatter(rng, 70, size, 60, blocked).map((p) => ({
    ...p,
    kind: 'rock',
    hp: 3,
    size: rng.range(0.8, 1.4),
    shade: rng.range(-12, 12),
  }));
  const bushes = scatter(rng, 64, size, 60, blocked).map((p) => ({
    ...p,
    kind: 'bush',
    hp: 1,
    size: rng.range(0.9, 1.2),
    berries: rng.int(3, 6),
  }));
  const grass = scatter(rng, 150, size, 50, blocked).map((p) => ({
    ...p,
    kind: 'grass',
    hp: 1,
    size: rng.range(0.8, 1.3),
    lean: rng.range(-0.4, 0.4),
  }));
  const mushrooms = scatter(rng, 42, size, 60, blocked).map((p) => ({
    ...p,
    kind: 'mushroom',
    hp: 1,
    size: rng.range(0.9, 1.25),
    glow: rng.range(0, Math.PI * 2),
  }));

  // Flower meadows and pebbles are decoration only: they never block or give.
  const flowers = scatter(rng, 130, size, 50, inPond).map((p) => ({
    ...p,
    color: rng.pick(['#e8a7c8', '#f2d06b', '#c9a7f2', '#f5f0e6']),
    size: rng.range(2, 4),
  }));
  const pebbles = scatter(rng, 90, size, 50, inPond).map((p) => ({
    ...p,
    size: rng.range(2, 5),
    shade: rng.range(-10, 10),
  }));

  return {
    seed,
    size,
    spawn: { x: cx, y: cy },
    pond,
    trees,
    rocks,
    bushes,
    grass,
    mushrooms,
    flowers,
    pebbles,
    // Built things (campfires, walls, torches) live here once placed.
    structures: [],
    // Dropped pickups are not used; gathering goes straight to the pack.
  };
}

// The nearest gatherable node inside range of a point, or null.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  const lists = [world.trees, world.rocks, world.bushes, world.grass, world.mushrooms];
  for (const list of lists) {
    for (const node of list) {
      if (node.hp <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
  }
  return best;
}

// True when a circle of radius r at (x, y) hits a spike wall: wolves chew
// walls, they do not walk through them.
export function hitsWall(world, x, y, r) {
  for (const s of world.structures) {
    if (s.kind === 'wall' && s.hp > 0 && Math.hypot(s.x - x, s.y - y) < 34 + r) return true;
  }
  return false;
}

// True when a circle of radius r at (x, y) hits a solid node or structure.
export function hitsSolid(world, x, y, r) {
  for (const t of world.trees) {
    if (t.hp > 0 && Math.hypot(t.x - x, t.y - y) < 20 * t.size + r) return true;
  }
  for (const t of world.rocks) {
    if (t.hp > 0 && Math.hypot(t.x - x, t.y - y) < 22 * t.size + r) return true;
  }
  return hitsWall(world, x, y, r);
}

// True when the point is in the pond (deep water: no walking, no building).
export function inWater(world, x, y) {
  const p = world.pond;
  const dx = (x - p.x) / p.rx;
  const dy = (y - p.y) / p.ry;
  return dx * dx + dy * dy < 1;
}

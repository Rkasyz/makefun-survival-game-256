// EMBERWILD — the living things: Wren the forager, the grey wolves that hunt
// after dark, and the hares that feed her. Movement, combat and AI live here.
import { CONFIG } from './config.js';
import { hitsSolid, hitsWall, inWater } from './world.js';

export function makePlayer(x, y) {
  return {
    x,
    y,
    r: CONFIG.player.radius,
    face: -Math.PI / 2, // facing up the screen
    hp: CONFIG.player.maxHealth,
    hunger: CONFIG.player.maxHunger,
    warmth: CONFIG.player.maxWarmth,
    stamina: CONFIG.player.maxStamina,
    axeTimer: 0,
    swing: 0, // axe swing animation 0..1
    swingAngle: 0,
    moving: false,
    sprinting: false,
    hurtFlash: 0,
    stepPhase: 0,
    gatherTarget: null,
    gatherProgress: 0,
  };
}

export function makeWolf(x, y, rng) {
  return {
    kind: 'wolf',
    x,
    y,
    r: CONFIG.wolf.radius,
    hp: CONFIG.wolf.hp,
    maxHp: CONFIG.wolf.hp,
    biteTimer: 0,
    face: rng ? rng.range(0, Math.PI * 2) : 0,
    howl: rng ? rng.range(0, 4) : 0,
    stepPhase: rng ? rng.range(0, 6) : 0,
    targetWall: null,
    dead: false,
    fade: 1,
  };
}

export function makeRabbit(x, y, rng) {
  return {
    kind: 'rabbit',
    x,
    y,
    r: CONFIG.rabbit.radius,
    hp: CONFIG.rabbit.hp,
    face: rng ? rng.range(0, Math.PI * 2) : 0,
    hopPhase: rng ? rng.range(0, 6) : 0,
    fleeX: 0,
    fleeY: 0,
    dead: false,
    fade: 1,
  };
}

function clampToWorld(world, e) {
  const m = 30;
  e.x = Math.max(m, Math.min(world.size - m, e.x));
  e.y = Math.max(m, Math.min(world.size - m, e.y));
}

// Move with collision against trees, rocks, walls and the pond edge.
function tryMove(world, e, dx, dy) {
  const nx = e.x + dx;
  const ny = e.y + dy;
  if (!hitsSolid(world, nx, e.y, e.r * 0.8) && !inWater(world, nx, e.y)) e.x = nx;
  if (!hitsSolid(world, e.x, ny, e.r * 0.8) && !inWater(world, e.x, ny)) e.y = ny;
  clampToWorld(world, e);
}

// Wolves weave between the pines: only walls, the pond and the world's edge
// stop them, so the night's threat always arrives instead of getting wedged
// behind a tree a hundred paces from its prey.
function tryMoveWolf(world, e, dx, dy) {
  const nx = e.x + dx;
  const ny = e.y + dy;
  if (!hitsWall(world, nx, e.y, e.r * 0.8) && !inWater(world, nx, e.y)) e.x = nx;
  if (!hitsWall(world, e.x, ny, e.r * 0.8) && !inWater(world, e.x, ny)) e.y = ny;
  clampToWorld(world, e);
}

export function updatePlayer(world, p, input, dt, time) {
  const cfg = CONFIG.player;
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  p.sprinting = p.moving && input.sprint && p.stamina > 1;
  if (len > 0) {
    mx /= len;
    my /= len;
    const speed = p.sprinting ? cfg.sprintSpeed : cfg.walkSpeed;
    tryMove(world, p, mx * speed * dt, my * speed * dt);
    p.face = Math.atan2(my, mx);
    p.stepPhase += dt * (p.sprinting ? 11 : 8);
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - CONFIG.player.staminaDrain * dt);
  } else {
    p.stamina = Math.min(CONFIG.player.maxStamina, p.stamina + CONFIG.player.staminaRegen * dt);
  }
  if (p.axeTimer > 0) p.axeTimer -= dt;
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt / 0.28);
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  return time;
}

// A wolf chases the player, chews through spike walls in its way, and bites.
export function updateWolf(world, w, player, dt, rng) {
  if (w.dead) {
    w.fade -= dt * 1.4;
    return;
  }
  const d = Math.hypot(player.x - w.x, player.y - w.y);
  if (w.biteTimer > 0) w.biteTimer -= dt;
  if (d > CONFIG.wolf.sightRange) {
    // Out of scent: wander in slow circles, weaving between the pines.
    w.face += Math.sin(performance.now() / 2400 + w.howl) * dt * 1.1;
    tryMoveWolf(world, w, Math.cos(w.face) * 34 * dt, Math.sin(w.face) * 34 * dt);
    w.stepPhase += dt * 4;
    return;
  }
  const dx = player.x - w.x;
  const dy = player.y - w.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  w.face = Math.atan2(dy, dx);
  // A spike wall between wolf and prey gets chewed, not walked around.
  const wall = nearestWallInPath(world, w, player);
  if (wall && dist > 60) {
    const wd = Math.hypot(wall.x - w.x, wall.y - w.y);
    if (wd < 44) {
      if (w.biteTimer <= 0) {
        wall.hp -= 8;
        w.biteTimer = CONFIG.wolf.biteCooldownSec;
      }
      return;
    }
    const wdx = wall.x - w.x;
    const wdy = wall.y - w.y;
    const wl = Math.max(1, Math.hypot(wdx, wdy));
    tryMoveWolf(world, w, (wdx / wl) * CONFIG.wolf.speed * dt, (wdy / wl) * CONFIG.wolf.speed * dt);
    w.stepPhase += dt * 10;
    return;
  }
  if (dist > CONFIG.wolf.attackRange) {
    tryMoveWolf(world, w, (dx / dist) * CONFIG.wolf.speed * dt, (dy / dist) * CONFIG.wolf.speed * dt);
    w.stepPhase += dt * 10;
  } else if (w.biteTimer <= 0) {
    player.hp = Math.max(0, player.hp - CONFIG.wolf.biteDamage);
    player.hurtFlash = 0.5;
    w.biteTimer = CONFIG.wolf.biteCooldownSec;
  }
}

function nearestWallInPath(world, w, player) {
  let best = null;
  let bestD = 130;
  for (const s of world.structures) {
    if (s.kind !== 'wall' || s.hp <= 0) continue;
    const d = Math.hypot(s.x - w.x, s.y - w.y);
    const toPlayer = Math.hypot(player.x - w.x, player.y - w.y);
    const wallToPlayer = Math.hypot(player.x - s.x, player.y - s.y);
    if (d < bestD && wallToPlayer < toPlayer) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

// A hare bolts from anything that comes close, in short panicked hops.
export function updateRabbit(world, r, player, wolves, dt) {
  if (r.dead) {
    r.fade -= dt * 1.4;
    return;
  }
  let fx = 0;
  let fy = 0;
  const pd = Math.hypot(player.x - r.x, player.y - r.y);
  if (pd < CONFIG.rabbit.fleeRange) {
    fx += (r.x - player.x) / Math.max(1, pd);
    fy += (r.y - player.y) / Math.max(1, pd);
  }
  for (const w of wolves) {
    if (w.dead) continue;
    const wd = Math.hypot(w.x - r.x, w.y - r.y);
    if (wd < 200) {
      fx += (r.x - w.x) / Math.max(1, wd);
      fy += (r.y - w.y) / Math.max(1, wd);
    }
  }
  const fl = Math.hypot(fx, fy);
  if (fl > 0.2) {
    r.face = Math.atan2(fy, fx);
    const hop = 0.6 + 0.4 * Math.sin(r.hopPhase * 3);
    tryMove(world, r, (fx / fl) * CONFIG.rabbit.speed * hop * dt, (fy / fl) * CONFIG.rabbit.speed * hop * dt);
    r.hopPhase += dt * 9;
  } else {
    r.hopPhase += dt * 1.5;
  }
}

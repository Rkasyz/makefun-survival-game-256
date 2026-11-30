// EMBERWILD — everything the eye sees: the forest floor, the pond, the
// trees and the creatures, the firelight that pushes back the night, and the
// HUD in the same hand-painted art as the world. Canvas 2D only, no images.
import { CONFIG, HOTBAR, ITEM_NAMES, RECIPES } from './config.js';
import { dayPhase, clockText, skyTint } from './sky.js';

const W = CONFIG.viewWidth;
const H = CONFIG.viewHeight;

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = W;
  lightCanvas.height = H;
  const lightCtx = lightCanvas.getContext('2d');
  return { canvas, ctx, lightCanvas, lightCtx };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(12, 18, 14, 0.72)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + w - 8, y + h / 2 + 0.5);
}

// ---- world drawing ----

function drawGround(ctx, world, cam, light, phase, now) {
  const tint = skyTint(light, phase);
  const mix = (base) => {
    const f = 0.25 + 0.75 * light;
    return `rgb(${Math.round(base[0] * f + tint.r * (1 - f) * 0.25)}, ${Math.round(base[1] * f + tint.g * (1 - f) * 0.25)}, ${Math.round(base[2] * f + tint.b * (1 - f) * 0.25)})`;
  };
  ctx.fillStyle = mix([86, 128, 74]);
  ctx.fillRect(0, 0, W, H);
  // Mottled grass patches, placed by world seed so they never jump around.
  for (let i = 0; i < 220; i++) {
    const gx = ((i * 397) % world.size) - cam.x + W / 2;
    const gy = ((i * 733) % world.size) - cam.y + H / 2;
    if (gx < -40 || gx > W + 40 || gy < -40 || gy > H + 40) continue;
    ctx.fillStyle = i % 3 === 0 ? mix([74, 112, 62]) : mix([98, 142, 82]);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 26 + (i % 5) * 7, 18 + (i % 4) * 5, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pebbles and flowers.
  for (const p of world.pebbles) {
    const sx = p.x - cam.x + W / 2;
    const sy = p.y - cam.y + H / 2;
    if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
    ctx.fillStyle = `rgb(${120 + p.shade}, ${118 + p.shade}, ${110 + p.shade})`;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of world.flowers) {
    const sx = f.x - cam.x + W / 2;
    const sy = f.y - cam.y + H / 2;
    if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
    ctx.fillStyle = f.color;
    ctx.globalAlpha = 0.55 + 0.45 * light;
    ctx.beginPath();
    ctx.arc(sx, sy, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The pond: still water with a slow shimmer.
  const p = world.pond;
  const px = p.x - cam.x + W / 2;
  const py = p.y - cam.y + H / 2;
  ctx.fillStyle = light > 0.6 ? '#4d7fa8' : '#2c4a6e';
  ctx.beginPath();
  ctx.ellipse(px, py, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 235, 245, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const k = ((now / 2400) + i / 3) % 1;
    ctx.globalAlpha = 0.35 * (1 - k);
    ctx.beginPath();
    ctx.ellipse(px, py, p.rx * k, p.ry * k, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawTree(ctx, t, cam, light, now) {
  const sx = t.x - cam.x + W / 2;
  const sy = t.y - cam.y + H / 2;
  if (sx < -80 || sx > W + 80 || sy < -110 || sy > H + 80) return;
  const s = t.size;
  const sway = Math.sin(now / 1600 + t.sway) * 2 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 26 * s, 24 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(sx - 4 * s, sy + 8 * s, 8 * s, 20 * s);
  const greens = ['#2e6b3a', '#35794a', '#2a5f34'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i];
    ctx.globalAlpha = 0.75 + 0.25 * light;
    const wdt = (46 - i * 12) * s;
    const top = sy - (34 - i * 22) * s;
    ctx.beginPath();
    ctx.moveTo(sx + sway * (i + 1) * 0.4 - wdt / 2, top + 26 * s);
    ctx.lineTo(sx + sway * (i + 1) * 0.4, top - 6 * s);
    ctx.lineTo(sx + sway * (i + 1) * 0.4 + wdt / 2, top + 26 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRock(ctx, r, cam, light) {
  const sx = r.x - cam.x + W / 2;
  const sy = r.y - cam.y + H / 2;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;
  const s = r.size;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14 * s, 24 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgb(${128 + r.shade}, ${128 + r.shade}, ${126 + r.shade})`;
  ctx.beginPath();
  ctx.moveTo(sx - 22 * s, sy + 10 * s);
  ctx.lineTo(sx - 14 * s, sy - 16 * s);
  ctx.lineTo(sx + 6 * s, sy - 22 * s);
  ctx.lineTo(sx + 22 * s, sy + 2 * s);
  ctx.lineTo(sx + 14 * s, sy + 14 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(sx - 14 * s, sy - 16 * s);
  ctx.lineTo(sx + 6 * s, sy - 22 * s);
  ctx.lineTo(sx + 2 * s, sy - 6 * s);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, b, cam, light) {
  const sx = b.x - cam.x + W / 2;
  const sy = b.y - cam.y + H / 2;
  if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) return;
  ctx.fillStyle = '#3f7d3a';
  ctx.beginPath();
  ctx.arc(sx - 10, sy, 14 * b.size, 0, Math.PI * 2);
  ctx.arc(sx + 10, sy, 14 * b.size, 0, Math.PI * 2);
  ctx.arc(sx, sy - 10, 15 * b.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d94f3d';
  for (let i = 0; i < b.berries; i++) {
    const a = (i / b.berries) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 12, sy + Math.sin(a) * 8 - 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrass(ctx, g, cam) {
  const sx = g.x - cam.x + W / 2;
  const sy = g.y - cam.y + H / 2;
  if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
  ctx.strokeStyle = '#7ba24f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(sx + i * 5, sy);
    ctx.quadraticCurveTo(sx + i * 5 + g.lean * 10, sy - 10, sx + i * 7 + g.lean * 14, sy - 16 * g.size);
  }
  ctx.stroke();
}

function drawMushroom(ctx, m, cam, light, now) {
  const sx = m.x - cam.x + W / 2;
  const sy = m.y - cam.y + H / 2;
  if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
  const glow = 0.5 + 0.5 * Math.sin(now / 700 + m.glow);
  ctx.fillStyle = '#e8ddc4';
  ctx.fillRect(sx - 2.5, sy - 8, 5, 10);
  if (light < 0.6) {
    ctx.fillStyle = `rgba(140, 220, 255, ${0.25 + 0.35 * glow})`;
    ctx.beginPath();
    ctx.arc(sx, sy - 8, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a5fd0';
  ctx.beginPath();
  ctx.arc(sx, sy - 8, 9 * m.size, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5efe0';
  ctx.beginPath();
  ctx.arc(sx - 3, sy - 12, 1.8, 0, Math.PI * 2);
  ctx.arc(sx + 4, sy - 10, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStructure(ctx, s, cam, now) {
  const sx = s.x - cam.x + W / 2;
  const sy = s.y - cam.y + H / 2;
  if (sx < -260 || sx > W + 260 || sy < -260 || sy > H + 260) return;
  if (s.kind === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a8d90';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 22, sy + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy - 6);
    ctx.lineTo(sx + 14, sy + 4);
    ctx.moveTo(sx + 14, sy - 6);
    ctx.lineTo(sx - 14, sy + 4);
    ctx.stroke();
    const fl = 1 + 0.18 * Math.sin(now / 130) + 0.1 * Math.sin(now / 47);
    ctx.fillStyle = '#f28c1e';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 34 * fl);
    ctx.quadraticCurveTo(sx + 12, sy - 10, sx, sy + 2);
    ctx.quadraticCurveTo(sx - 12, sy - 10, sx, sy - 34 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22 * fl);
    ctx.quadraticCurveTo(sx + 7, sy - 6, sx, sy + 2);
    ctx.quadraticCurveTo(sx - 7, sy - 6, sx, sy - 22 * fl);
    ctx.fill();
  } else if (s.kind === 'wall') {
    const dmg = 1 - s.hp / 40;
    ctx.globalAlpha = 1 - dmg * 0.45;
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(sx - 34, sy - 26, 68, 52);
    ctx.fillStyle = '#8f6238';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(sx - 32 + i * 14, sy - 26, 10, 52);
    }
    ctx.fillStyle = '#e8dcc0';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(sx - 32 + i * 14, sy - 26);
      ctx.lineTo(sx - 27 + i * 14, sy - 40);
      ctx.lineTo(sx - 22 + i * 14, sy - 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (s.kind === 'torch') {
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(sx - 3, sy - 18, 6, 34);
    const fl = 1 + 0.2 * Math.sin(now / 110 + s.x);
    ctx.fillStyle = '#f28c1e';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 34 * fl);
    ctx.quadraticCurveTo(sx + 8, sy - 20, sx, sy - 14);
    ctx.quadraticCurveTo(sx - 8, sy - 20, sx, sy - 34 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(sx, sy - 20, 4 * fl, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, cam, now) {
  const sx = p.x - cam.x + W / 2;
  const sy = p.y - cam.y + H / 2;
  const bob = p.moving ? Math.sin(p.stepPhase) * 2 : Math.sin(now / 500) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 15, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Axe swing arc.
  if (p.swing > 0) {
    const a0 = p.swingAngle - 1.2 + (1 - p.swing) * 2.4;
    ctx.strokeStyle = 'rgba(230, 230, 220, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 44, a0, a0 + 0.9);
    ctx.stroke();
  }
  // Cloak body (teal, the keeper's colour).
  ctx.fillStyle = p.hurtFlash > 0 ? '#c0392b' : '#2e7f7a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 16 + bob);
  ctx.quadraticCurveTo(sx + 13, sy - 4 + bob, sx + 11, sy + 14);
  ctx.lineTo(sx - 11, sy + 14);
  ctx.quadraticCurveTo(sx - 13, sy - 4 + bob, sx, sy - 16 + bob);
  ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(sx - 10, sy + 2 + bob, 20, 4);
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(sx + 8, sy + 4 + bob, 7, 9);
  // Hood and face, turned toward where she walks.
  const fx = Math.cos(p.face);
  const fy = Math.sin(p.face);
  ctx.fillStyle = '#256b66';
  ctx.beginPath();
  ctx.arc(sx, sy - 16 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(sx + fx * 3, sy - 15 + bob + fy * 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2b26';
  ctx.beginPath();
  ctx.arc(sx + fx * 4 - 2, sy - 16 + bob + fy * 2, 1.3, 0, Math.PI * 2);
  ctx.arc(sx + fx * 4 + 2.5, sy - 16 + bob + fy * 2, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // The little axe, held out toward the mouse-side hand.
  const ax = sx + Math.cos(p.face) * 16;
  const ay = sy + Math.sin(p.face) * 12 + bob;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + fx * 8, sy + bob);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(ax + fx * 4, ay + fy * 3, 5, 0, Math.PI * 2);
  ctx.fill();
  // Gather progress ring.
  if (p.gatherTarget && p.gatherProgress > 0) {
    ctx.strokeStyle = 'rgba(245, 239, 224, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy - 30, 12, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, cam, now) {
  if (w.fade <= 0) return;
  const sx = w.x - cam.x + W / 2;
  const sy = w.y - cam.y + H / 2;
  ctx.globalAlpha = Math.max(0, w.fade);
  const bob = Math.sin(w.stepPhase) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const fx = Math.cos(w.face);
  const fy = Math.sin(w.face);
  // Tail.
  ctx.strokeStyle = '#5a5f6b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - fx * 16, sy - fy * 10);
  ctx.quadraticCurveTo(sx - fx * 26, sy - fy * 12 - 6, sx - fx * 30, sy - fy * 8 + bob);
  ctx.stroke();
  // Body.
  ctx.fillStyle = '#6d7280';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob * 0.5, 18, 10, w.face, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout.
  const hx = sx + fx * 18;
  const hy = sy + fy * 12 + bob * 0.5;
  ctx.fillStyle = '#7d828f';
  ctx.beginPath();
  ctx.arc(hx, hy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5f6b';
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 6);
  ctx.lineTo(hx - 9, hy - 14);
  ctx.lineTo(hx - 1, hy - 8);
  ctx.moveTo(hx + 5, hy - 7);
  ctx.lineTo(hx + 8, hy - 14);
  ctx.lineTo(hx + 9, hy - 5);
  ctx.fill();
  ctx.fillStyle = '#4a4f5c';
  ctx.beginPath();
  ctx.arc(hx + fx * 8, hy + fy * 6, 4, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: they glow in the dark.
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.arc(hx + fx * 4 - fy * 3, hy + fy * 3 - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(hx + fx * 4 + fy * 3, hy + fy * 3 + 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (!w.dead && w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(sx - 14, sy - 26, 28, 4);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(sx - 13, sy - 25, 26 * (w.hp / w.maxHp), 2);
  }
  ctx.globalAlpha = 1;
}

function drawRabbit(ctx, r, cam, now) {
  if (r.fade <= 0) return;
  const sx = r.x - cam.x + W / 2;
  const sy = r.y - cam.y + H / 2;
  ctx.globalAlpha = Math.max(0, r.fade);
  const hop = Math.abs(Math.sin(r.hopPhase)) * -4;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8, 10, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b98d5f';
  ctx.beginPath();
  ctx.ellipse(sx, sy + hop, 11, 8, r.face, 0, Math.PI * 2);
  ctx.fill();
  const fx = Math.cos(r.face);
  const fy = Math.sin(r.face);
  ctx.beginPath();
  ctx.arc(sx + fx * 10, sy + fy * 7 + hop, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b98d5f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + fx * 8 - 2, sy + fy * 6 + hop - 4);
  ctx.lineTo(sx + fx * 10 - 4, sy + fy * 8 + hop - 13);
  ctx.moveTo(sx + fx * 8 + 2, sy + fy * 6 + hop - 4);
  ctx.lineTo(sx + fx * 12, sy + fy * 8 + hop - 13);
  ctx.stroke();
  ctx.fillStyle = '#1c2b26';
  ctx.beginPath();
  ctx.arc(sx + fx * 13, sy + fy * 8 + hop - 1, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// ---- lighting: night falls, fires push it back ----

function drawLighting(r, world, player, cam, light, phase, now) {
  const { ctx, lightCtx } = r;
  const darkness = Math.max(0, 0.82 - light * 0.82);
  if (darkness <= 0.01) return;
  lightCtx.clearRect(0, 0, W, H);
  lightCtx.fillStyle = `rgba(8, 10, 28, ${darkness})`;
  lightCtx.fillRect(0, 0, W, H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, radius, strength) => {
    const g = lightCtx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(x, y, radius, 0, Math.PI * 2);
    lightCtx.fill();
  };
  hole(W / 2, H / 2, 130, 0.55); // the keeper carries a little light herself
  for (const s of world.structures) {
    const sx = s.x - cam.x + W / 2;
    const sy = s.y - cam.y + H / 2;
    if (s.kind === 'campfire') {
      const fl = 1 + 0.1 * Math.sin(now / 160);
      hole(sx, sy, CONFIG.fire.lightRadius * fl, 0.96);
    } else if (s.kind === 'torch') {
      hole(sx, sy, CONFIG.fire.torchRadius, 0.9);
    }
  }
  lightCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(r.lightCanvas, 0, 0);
}

// ---- HUD ----

function drawMinimap(ctx, world, player, wolves, rabbits, phase) {
  const size = 132;
  const x = W - size - 16;
  const y = 16;
  ctx.fillStyle = 'rgba(12, 18, 14, 0.72)';
  roundRect(ctx, x - 6, y - 6, size + 12, size + 12, 8);
  ctx.fill();
  const k = size / world.size;
  ctx.fillStyle = '#3d6b35';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#4d7fa8';
  ctx.beginPath();
  ctx.ellipse(x + world.pond.x * k, y + world.pond.y * k, world.pond.rx * k, world.pond.ry * k, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of world.structures) {
    ctx.fillStyle = s.kind === 'campfire' ? '#ffb02e' : s.kind === 'wall' ? '#c9a86a' : '#f28c1e';
    ctx.fillRect(x + s.x * k - 2, y + s.y * k - 2, 4, 4);
  }
  for (const r of rabbits) {
    if (r.dead) continue;
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(x + r.x * k - 1, y + r.y * k - 1, 2, 2);
  }
  for (const w of wolves) {
    if (w.dead) continue;
    ctx.fillStyle = '#ff5a4d';
    ctx.beginPath();
    ctx.arc(x + w.x * k, y + w.y * k, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + player.x * k, y + player.y * k, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e7f7a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + player.x * k, y + player.y * k, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(phase === 'night' ? 'Night — wolves hunt' : 'Emberwood', x, y + size + 20);
}

function drawHotbar(ctx, inv, buildOpen, selectedRecipe) {
  const slot = 62;
  const gap = 6;
  const total = HOTBAR.length * (slot + gap) - gap;
  let x = (W - total) / 2;
  const y = H - slot - 14;
  const icons = {
    wood: '#a4713b',
    stone: '#9a9da2',
    berry: '#d94f3d',
    mushroom: '#7a5fd0',
    meat: '#c96a5a',
    cooked: '#e8a04c',
    fiber: '#7ba24f',
  };
  HOTBAR.forEach((item, i) => {
    const count = inv[item.id] ?? 0;
    const usable = item.key !== '—' && count > 0;
    ctx.fillStyle = usable ? 'rgba(46, 127, 122, 0.85)' : 'rgba(12, 18, 14, 0.72)';
    roundRect(ctx, x, y, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 239, 224, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, slot, slot, 8);
    ctx.stroke();
    ctx.fillStyle = icons[item.id];
    ctx.beginPath();
    ctx.arc(x + slot / 2, y + 22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.label, x + slot / 2, y + 44);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(String(count), x + slot / 2, y + 58);
    if (item.key !== '—') {
      ctx.font = '11px Georgia, serif';
      ctx.fillStyle = '#cfe8e2';
      ctx.fillText(`[${item.key}]`, x + slot / 2, y + 12);
    }
    x += slot + gap;
  });
  if (buildOpen) {
    const bw = 430;
    const bh = 30 + RECIPES.filter((r) => !r.instant).length * 34;
    const bx = (W - bw) / 2;
    const by = y - bh - 52; // sits above the interaction prompt, never under it
    ctx.fillStyle = 'rgba(12, 18, 14, 0.85)';
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Build — click to place, B to close', bx + 14, by + 20);
    let ry = by + 34;
    for (const recipe of RECIPES.filter((r) => !r.instant)) {
      const cost = Object.entries(recipe.cost)
        .map(([item, n]) => `${n} ${ITEM_NAMES[item]}`)
        .join(' + ');
      const afford = Object.entries(recipe.cost).every(([item, n]) => (inv[item] ?? 0) >= n);
      ctx.fillStyle = selectedRecipe === recipe.id ? '#ffb02e' : afford ? '#f5efe0' : '#8a8d90';
      ctx.font = '13px Georgia, serif';
      ctx.fillText(`[${recipe.key}] ${recipe.name} — ${cost}`, bx + 14, ry + 12);
      ry += 34;
    }
  }
}

function drawMessages(ctx, messages) {
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let y = H - 110;
  for (const m of messages.slice(-4)) {
    ctx.fillStyle = 'rgba(12, 18, 14, 0.66)';
    const w = ctx.measureText(m).width + 16;
    roundRect(ctx, 14, y - 15, w, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#f5efe0';
    ctx.fillText(m, 22, y);
    y -= 24;
  }
}

function drawRain(ctx, drops, now) {
  ctx.strokeStyle = 'rgba(190, 210, 235, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of drops) {
    const y = ((d.y + now * d.speed) % (H + 40)) - 20;
    ctx.moveTo(d.x, y);
    ctx.lineTo(d.x - 4, y + 14);
  }
  ctx.stroke();
}

// ---- the frame ----

export function render(r, state) {
  const { ctx } = r;
  const { world, player, wolves, rabbits, day, timeSec, messages, buildOpen, selectedRecipe, input } = state;
  const now = performance.now();
  const phase = dayPhase(timeSec);
  // The camera is centred on the player (screen = world − cam + view/2).
  const cam = { x: player.x, y: player.y };
  cam.x = Math.max(W / 2 - 200, Math.min(world.size - W / 2 + 200, cam.x));
  cam.y = Math.max(H / 2 - 200, Math.min(world.size - H / 2 + 200, cam.y));

  // World space is drawn with the camera as an offset, not a transform, so
  // the HUD stays in screen space.
  drawGround(ctx, world, cam, phase.light, phase.phase, now);
  const drawables = [];
  for (const t of world.trees) if (t.hp > 0) drawables.push({ y: t.y, f: () => drawTree(ctx, t, cam, phase.light, now) });
  for (const t of world.rocks) if (t.hp > 0) drawables.push({ y: t.y, f: () => drawRock(ctx, t, cam, phase.light) });
  for (const b of world.bushes) if (b.hp > 0) drawables.push({ y: b.y, f: () => drawBush(ctx, b, cam, phase.light) });
  for (const g of world.grass) if (g.hp > 0) drawables.push({ y: g.y, f: () => drawGrass(ctx, g, cam) });
  for (const m of world.mushrooms) if (m.hp > 0) drawables.push({ y: m.y, f: () => drawMushroom(ctx, m, cam, phase.light, now) });
  for (const s of world.structures) drawables.push({ y: s.y, f: () => drawStructure(ctx, s, cam, now) });
  for (const w of wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, cam, now) });
  for (const rb of rabbits) drawables.push({ y: rb.y, f: () => drawRabbit(ctx, rb, cam, now) });
  drawables.push({ y: player.y, f: () => drawPlayer(ctx, player, cam, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Build ghost: where the next structure would land.
  if (buildOpen && selectedRecipe && selectedRecipe !== 'bandage') {
    const wx = input.mouseX + cam.x - W / 2;
    const wy = input.mouseY + cam.y - H / 2;
    ctx.globalAlpha = 0.55;
    drawStructure(ctx, { kind: selectedRecipe, x: wx, y: wy, hp: 40, flicker: 0 }, cam, now);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(input.mouseX, input.mouseY, 30, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawLighting(r, world, player, cam, phase.light, phase.phase, now);
  if (state.raining) drawRain(ctx, state.rainDrops, now);

  // Vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // ---- HUD ----
  bar(ctx, 16, 16, 220, 22, player.hp / 100, '#c0392b', '♥ Health', player.hp);
  bar(ctx, 16, 42, 220, 22, player.hunger / 100, '#e8a04c', '🍖 Hunger', player.hunger);
  bar(ctx, 16, 68, 220, 22, player.warmth / 100, '#4d8fd1', '🔥 Warmth', player.warmth);
  bar(ctx, 16, 94, 220, 16, player.stamina / 100, '#5da85f', 'Stamina', player.stamina);

  // Day clock, top centre.
  ctx.fillStyle = 'rgba(12, 18, 14, 0.72)';
  roundRect(ctx, W / 2 - 150, 14, 300, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#f5efe0';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(day, timeSec), W / 2, 32);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = phase.phase === 'night' ? '#ffb02e' : '#cfe8e2';
  const objective = day >= CONFIG.winDay ? 'You survived!' : `Survive ${CONFIG.winDay - 1} nights — ${phase.label}`;
  ctx.fillText(objective, W / 2, 50);

  drawMinimap(ctx, world, player, wolves, rabbits, phase.phase);
  drawHotbar(ctx, state.inv, buildOpen, selectedRecipe);
  drawMessages(ctx, messages);

  // Interaction prompt.
  if (state.prompt) {
    ctx.font = 'bold 15px Georgia, serif';
    const w = ctx.measureText(state.prompt).width + 28;
    ctx.fillStyle = 'rgba(12, 18, 14, 0.78)';
    roundRect(ctx, W / 2 - w / 2, H - 108, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, W / 2, H - 88);
  }

  // Controls hint, under the minimap so it never collides with the prompt.
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · E gather · Click axe', W - 16, H - 530);
  ctx.fillText('B build · 1-7 use · P pause · M mute', W - 16, H - 512);
}

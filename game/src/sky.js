// EMBERWILD — the sky clock. One game day is 150 seconds: a short dawn, a
// long day, a quick dusk, then a night when the wolves come out. Everything
// that cares about light — the renderer, the cold, the wolf spawns — reads
// this one module.
import { CONFIG } from './config.js';

export function dayPhase(t) {
  const L = CONFIG.dayLengthSec;
  const tt = ((t % L) + L) % L;
  if (tt < CONFIG.dawnEnd) {
    const k = tt / CONFIG.dawnEnd;
    return { phase: 'dawn', light: 0.45 + 0.5 * k, label: 'Dawn', t: tt };
  }
  if (tt < CONFIG.dayEnd) {
    return { phase: 'day', light: 1, label: 'Day', t: tt };
  }
  if (tt < CONFIG.duskEnd) {
    const k = (tt - CONFIG.dayEnd) / (CONFIG.duskEnd - CONFIG.dayEnd);
    return { phase: 'dusk', light: 0.95 - 0.6 * k, label: 'Dusk', t: tt };
  }
  return { phase: 'night', light: 0.24, label: 'Night', t: tt };
}

export function isNight(t) {
  return dayPhase(t).phase === 'night';
}

// The clock on the HUD: a game day runs 06:00 to 06:00.
export function clockText(day, t) {
  const hours = 6 + (t / CONFIG.dayLengthSec) * 24;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `Day ${day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Sky colours for the light level, so dawn is rose and night is indigo.
export function skyTint(light, phase) {
  if (phase === 'dawn') return { r: 244, g: 178, b: 132 };
  if (phase === 'dusk') return { r: 232, g: 138, b: 96 };
  if (phase === 'night') return { r: 26, g: 34, b: 68 };
  return { r: 190, g: 214, b: 168 };
}

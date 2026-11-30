// EMBERWILD — every sound is synthesized with WebAudio. No audio files, no
// network: a thock for the axe, a blip for a pickup, a low growl for the
// wolves, and a crackling fire that follows the nearest campfire.
export function makeAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    fireGain: null,
    fireSource: null,
  };
}

function ensure(a) {
  if (a.ctx) {
    if (a.ctx.state === 'suspended') a.ctx.resume();
    return true;
  }
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return false;
    a.ctx = new Ctx();
    a.master = a.ctx.createGain();
    a.master.gain.value = 0.5;
    a.master.connect(a.ctx.destination);
  } catch {
    return false;
  }
  return true;
}

function tone(a, freq, dur, type, vol, slideTo) {
  if (!ensure(a) || a.muted) return;
  const t0 = a.ctx.currentTime;
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(a.master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noiseBurst(a, dur, vol, freq) {
  if (!ensure(a) || a.muted) return;
  const t0 = a.ctx.currentTime;
  const len = Math.floor(a.ctx.sampleRate * dur);
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const f = a.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(a.master);
  src.start(t0);
}

export const sfx = {
  chop(a) {
    tone(a, 180, 0.09, 'triangle', 0.5, 90);
    noiseBurst(a, 0.06, 0.25, 900);
  },
  pickup(a) {
    tone(a, 660, 0.1, 'sine', 0.35, 990);
  },
  eat(a) {
    tone(a, 320, 0.12, 'sine', 0.3, 240);
    setTimeout(() => tone(a, 420, 0.1, 'sine', 0.25, 300), 110);
  },
  hurt(a) {
    tone(a, 140, 0.25, 'sawtooth', 0.4, 60);
    noiseBurst(a, 0.15, 0.3, 500);
  },
  wolf(a) {
    tone(a, 90, 0.7, 'sawtooth', 0.28, 55);
    tone(a, 135, 0.7, 'sawtooth', 0.16, 70);
  },
  build(a) {
    tone(a, 220, 0.12, 'triangle', 0.4, 330);
    setTimeout(() => tone(a, 330, 0.14, 'triangle', 0.35, 440), 120);
  },
  denied(a) {
    tone(a, 200, 0.15, 'square', 0.18, 140);
  },
  dawn(a) {
    [523, 659, 784].forEach((f, i) => setTimeout(() => tone(a, f, 0.5, 'sine', 0.22), i * 140));
  },
  dusk(a) {
    [392, 330, 262].forEach((f, i) => setTimeout(() => tone(a, f, 0.5, 'sine', 0.2), i * 140));
  },
  win(a) {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(a, f, 0.6, 'sine', 0.25), i * 160));
  },
  lose(a) {
    [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(a, f, 0.7, 'triangle', 0.25), i * 200));
  },
};

// A looping crackle whose volume follows the distance to the nearest fire.
export function updateFireSound(a, distance) {
  if (!ensure(a)) return;
  if (a.muted) {
    if (a.fireGain) a.fireGain.gain.value = 0;
    return;
  }
  if (!a.fireSource) {
    const len = a.ctx.sampleRate * 2;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = a.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    f.Q.value = 0.6;
    a.fireGain = a.ctx.createGain();
    a.fireGain.gain.value = 0;
    src.connect(f);
    f.connect(a.fireGain);
    a.fireGain.connect(a.master);
    src.start();
    a.fireSource = src;
  }
  const target = distance == null ? 0 : Math.max(0, 0.22 - distance / 1400);
  a.fireGain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.3);
}

export function toggleMute(a) {
  a.muted = !a.muted;
  if (a.master) a.master.gain.value = a.muted ? 0 : 0.5;
  return a.muted;
}

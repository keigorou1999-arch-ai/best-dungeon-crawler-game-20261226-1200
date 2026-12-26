// Every sound is synthesised with the Web Audio API on the spot (no sound files): a low drone and
// slow drips under the mine, and short shaped noises for swings, hits, fire, doors and pick-ups.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startDrone();
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startDrone() {
    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    gain.connect(master);
    for (const f of [55, 82.4, 110.3]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + f / 3000;
      const depth = ctx.createGain();
      depth.gain.value = 1.5;
      lfo.connect(depth).connect(osc.frequency);
      osc.connect(gain);
      osc.start();
      lfo.start();
    }
    const drip = () => {
      if (!ctx) return;
      if (!muted) tone(1400 + Math.random() * 900, 0.08, 'sine', 0.05, 0.4);
      setTimeout(drip, 2200 + Math.random() * 5200);
    };
    setTimeout(drip, 3000);
  }

  function tone(freq, dur, type = 'square', vol = 0.2, slide = 1) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, freq, vol = 0.3, q = 1, type = 'bandpass') {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t);
  }

  const SOUNDS = {
    swing: () => noise(0.12, 1800, 0.18, 0.8),
    hit: () => { tone(140, 0.12, 'square', 0.18, 0.5); noise(0.08, 600, 0.25, 1); },
    hurt: () => { tone(220, 0.25, 'sawtooth', 0.16, 0.4); noise(0.2, 400, 0.2, 0.7); },
    kill: () => { tone(330, 0.18, 'triangle', 0.15, 0.5); noise(0.25, 2400, 0.12, 2); },
    pickup: () => { tone(880, 0.07, 'triangle', 0.12); setTimeout(() => ctx && tone(1320, 0.09, 'triangle', 0.1), 60); },
    equip: () => { noise(0.08, 3000, 0.15, 4); tone(520, 0.1, 'triangle', 0.1, 1.5); },
    tallow: () => tone(400, 0.3, 'sine', 0.15, 1.8),
    brazier: () => { noise(0.6, 500, 0.35, 0.5, 'lowpass'); tone(90, 0.5, 'sine', 0.2, 1.4); },
    fire: () => noise(0.5, 700, 0.3, 0.6, 'lowpass'),
    throw: () => noise(0.18, 1200, 0.1, 1.5),
    door: () => { tone(70, 0.3, 'sawtooth', 0.1, 1.3); noise(0.3, 300, 0.12, 2); },
    chest: () => { tone(180, 0.2, 'square', 0.1, 1.6); noise(0.3, 3500, 0.12, 3); },
    shrine: () => { tone(660, 0.6, 'sine', 0.14, 1); tone(990, 0.6, 'sine', 0.08, 1); },
    dash: () => noise(0.3, 900, 0.18, 2),
    bolt: () => { noise(0.3, 1100, 0.2, 1); tone(300, 0.25, 'sawtooth', 0.08, 0.6); },
    boss: () => { tone(60, 1.2, 'sawtooth', 0.15, 0.8); tone(90, 1.2, 'sine', 0.15, 0.7); },
    bossdown: () => { tone(110, 1.5, 'sawtooth', 0.2, 0.3); noise(1.2, 400, 0.3, 0.5, 'lowpass'); },
    death: () => tone(160, 1.4, 'sine', 0.25, 0.25),
    descend: () => { tone(200, 0.8, 'triangle', 0.15, 0.5); noise(0.8, 250, 0.15, 0.5, 'lowpass'); },
  };

  return {
    start,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    play(name) {
      if (!ctx || muted || !SOUNDS[name]) return;
      SOUNDS[name]();
    },
  };
}

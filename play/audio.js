// All sound is made live with the Web Audio API: no recordings, no outside music.
// Effects are short synth "recipes"; music is a small step sequencer with three original tracks.

const SET_KEY = 'night-owl-settings-v1';
export function loadSettings() {
  let s = null; try { s = JSON.parse(localStorage.getItem(SET_KEY) || 'null'); } catch { s = null; }
  const d = { master: 0.9, music: 0.55, sfx: 0.8, amb: 0.8, voice: 0.7, quality: 'medium', bloom: true, shadows: false, ao: false, rain: true, fps: false,
    shake: 1, dmgNums: true, loads: true, aimAssist: false, bubbles: true, textSize: 1, textSpeed: 'normal', slot: 1, mobile: 'auto', keys: {} };
  const o = s && typeof s === 'object' ? s : {};
  return { ...d, ...o, keys: { ...(o.keys && typeof o.keys === 'object' ? o.keys : {}) } };
}
export function saveSettings(s) { try { localStorage.setItem(SET_KEY, JSON.stringify(s)); } catch { /* private mode */ } }

const midi = m => 440 * Math.pow(2, (m - 69) / 12);

export function createAudio(settings) {
  let ac = null, voiceBus = null, out, musicBus, musicTone, sfxBus, verbIn, delayIn, noise, rain = null, rainGain;
  let track = null, nextTrack = null, step = 0, nextT = 0, timer = null, bpm = 84, level = 1, nextLevel = 1, ambBus = null, amb = null, ambKind = null, ambNext = 0;
  const last = {}; // throttle for very frequent sounds

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0.9; out.connect(comp);
    musicBus = ac.createGain(); musicTone = ac.createBiquadFilter(); musicTone.type = 'lowpass'; musicTone.frequency.value = 20000;
    musicBus.connect(musicTone); musicTone.connect(out);
    sfxBus = ac.createGain(); sfxBus.connect(out);
    ambBus = ac.createGain(); ambBus.gain.value = 0.8; ambBus.connect(out);
    voiceBus = ac.createGain(); voiceBus.connect(out);
    // reverb from a generated impulse, and a tempo delay for arps
    const len = ac.sampleRate * 2.4, imp = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const verb = ac.createConvolver(); verb.buffer = imp; verbIn = ac.createGain(); verbIn.gain.value = 0.35; verbIn.connect(verb); verb.connect(out);
    const dl = ac.createDelay(1); dl.delayTime.value = 0.36; const fb = ac.createGain(); fb.gain.value = 0.32; const dlf = ac.createBiquadFilter(); dlf.frequency.value = 2400;
    delayIn = ac.createGain(); delayIn.gain.value = 0.5; delayIn.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl); dlf.connect(musicBus);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    setVolumes(settings.music, settings.sfx);
    timer = setInterval(schedule, 25);
  }
  function setVolumes(m = settings.music, s = settings.sfx) {
    settings.music = m; settings.sfx = s; if (!ac) return;
    const T = ac.currentTime;
    out.gain.setTargetAtTime(0.9 * settings.master, T, 0.05);
    musicBus.gain.setTargetAtTime(m * 0.55, T, 0.05); sfxBus.gain.setTargetAtTime(s, T, 0.05);
    ambBus.gain.setTargetAtTime(settings.amb, T, 0.05);
    voiceBus.gain.setTargetAtTime(settings.voice, T, 0.05);
  }

  // ---------- building blocks ----------
  function osc(type, f0, f1, t, dur, gain, dest, o = {}) {
    const g = ac.createGain(), s = ac.createOscillator(); s.type = type;
    s.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (o.detune) s.detune.value = o.detune;
    const a = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (o.release || 0));
    let node = s;
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, t + dur); f.Q.value = o.q || 1; node.connect(f); node = f; }
    node.connect(g); g.connect(dest || sfxBus);
    if (o.verb) { const v = ac.createGain(); v.gain.value = o.verb; g.connect(v); v.connect(verbIn); }
    if (o.echo) { const v = ac.createGain(); v.gain.value = o.echo; g.connect(v); v.connect(delayIn); }
    s.start(t); s.stop(t + a + dur + (o.release || 0) + 0.05);
  }
  function hiss(t, dur, gain, type, f0, f1, dest, o = {}) {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = o.q || 0.8;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + (o.attack || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || sfxBus);
    if (o.verb) { const v = ac.createGain(); v.gain.value = o.verb; g.connect(v); v.connect(verbIn); }
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  // ---------- effects ----------
  const FX = {
    stinger(t) { hiss(t, 0.09, 0.5, 'bandpass', 2200, 700); osc('sine', 190, 60, t, 0.09, 0.5); osc('square', 1400, 500, t, 0.02, 0.08); },
    scatter(t) { hiss(t, 0.28, 0.8, 'lowpass', 2600, 300, null, { verb: 0.25 }); osc('sine', 110, 38, t, 0.22, 0.8); hiss(t + 0.32, 0.05, 0.15, 'bandpass', 3000, 1500); osc('square', 300, 200, t + 0.33, 0.03, 0.05); },
    hornet(t) { hiss(t, 0.05, 0.35, 'bandpass', 3000, 1200); osc('square', 320, 150, t, 0.035, 0.08); },
    longshot(t) { hiss(t, 0.4, 0.75, 'highpass', 4000, 600, null, { verb: 0.5 }); osc('sine', 140, 30, t, 0.35, 0.9); osc('sawtooth', 900, 120, t, 0.08, 0.12, null, { lp: 3000 }); },
    ion(t) { osc('sawtooth', 1500, 280, t, 0.14, 0.16, null, { lp: 4000, lp1: 900, echo: 0.2 }); osc('square', 2600, 700, t, 0.08, 0.05); },
    fist(t) { hiss(t, 0.5, 0.9, 'lowpass', 1800, 120, null, { verb: 0.6 }); osc('sine', 95, 26, t, 0.45, 1); osc('sawtooth', 300, 60, t, 0.12, 0.2, null, { lp: 1400 }); },
    nova(t) { for (let i = 0; i < 3; i++) osc('sawtooth', 1700 - i * 200, 320, t + i * 0.025, 0.12, 0.1, null, { lp: 4200, lp1: 900, echo: 0.15 }); },
    ripper(t) { hiss(t, 0.035, 0.3, 'bandpass', 2400, 900); osc('square', 210, 120, t, 0.03, 0.07); },
    hit(t) { osc('triangle', 1100, 380, t, 0.045, 0.12); hiss(t, 0.03, 0.12, 'highpass', 5000); },
    boom(t, size = 1) { const d = 0.45 + size * 0.3; hiss(t, d, Math.min(1, 0.5 + size * 0.2), 'lowpass', 1500, 90, null, { verb: 0.45 }); osc('sine', 80, 24, t, d * 0.9, Math.min(1, 0.6 + size * 0.15)); hiss(t + 0.03, 0.2, 0.25, 'bandpass', 3500, 800); },
    chip(t, n = 0) { const f = 1100 * Math.pow(2, Math.min(12, n) / 12); osc('sine', f, f, t, 0.06, 0.12); osc('sine', f * 1.5, f * 1.5, t + 0.04, 0.07, 0.09, null, { echo: 0.15 }); },
    loot(t) { [0, 4, 7, 12, 16].forEach((s, i) => osc('triangle', midi(76 + s), 0, t + i * 0.07, 0.4, 0.18, null, { verb: 0.6, echo: 0.3 })); },
    heal(t) { osc('sine', 600, 1200, t, 0.25, 0.15, null, { verb: 0.3 }); },
    // stim kit: a click, a pressurised hiss, then a rising heal chime
    stim(t) { osc('square', 2400, 1200, t, 0.02, 0.08); hiss(t + 0.03, 0.32, 0.4, 'highpass', 5000, 2500); osc('sine', 420, 900, t + 0.12, 0.35, 0.14, null, { verb: 0.4 }); [0, 7, 12].forEach((n, i) => osc('triangle', midi(72 + n), 0, t + 0.2 + i * 0.07, 0.3, 0.12, null, { verb: 0.5 })); },
    stimPick(t) { osc('square', 1800, 900, t, 0.03, 0.08); osc('triangle', midi(79), 0, t + 0.04, 0.2, 0.14, null, { verb: 0.4 }); osc('triangle', midi(84), 0, t + 0.1, 0.25, 0.12, null, { verb: 0.4 }); },
    empty(t) { osc('square', 180, 120, t, 0.08, 0.08); },
    dash(t) { hiss(t, 0.2, 0.35, 'bandpass', 500, 2600, null, { q: 1.5 }); },
    parry(t) { for (const f of [1480, 2350, 3720]) osc('sine', f, f * 0.98, t, 0.6, 0.16, null, { verb: 0.6 }); hiss(t, 0.08, 0.3, 'highpass', 6000); },
    hurt(t) { osc('square', 150, 70, t, 0.16, 0.25, null, { lp: 900 }); hiss(t, 0.12, 0.3, 'lowpass', 1200, 300); },
    eshot(t, v = 1) { osc('sawtooth', 950, 420, t, 0.12, 0.07 * v, null, { lp: 2500 }); },
    bossShot(t, v = 1) { osc('square', 420, 160, t, 0.15, 0.06 * v, null, { lp: 1400 }); },
    bossRoar(t) { osc('sawtooth', 58, 46, t, 1.6, 0.4, null, { lp: 300, lp1: 900, verb: 0.6, attack: 0.15 }); osc('sawtooth', 59.5, 47, t, 1.6, 0.3, null, { lp: 400, attack: 0.15 }); hiss(t, 1.2, 0.2, 'lowpass', 400, 120, null, { attack: 0.3 }); },
    rage(t) { osc('sawtooth', 62, 150, t, 1.1, 0.32, null, { lp: 500, lp1: 2200, verb: 0.5, attack: 0.05 }); osc('square', 124, 300, t, 1.1, 0.12, null, { lp: 900, attack: 0.2 }); hiss(t, 1.1, 0.28, 'lowpass', 300, 2400, null, { attack: 0.5 }); for (let i = 0; i < 3; i++) osc('sine', 62, 38, t + i * 0.32, 0.2, 0.55); },
    rageBlast(t) { hiss(t, 1.4, 1, 'lowpass', 2400, 70, null, { verb: 0.6 }); osc('sine', 90, 22, t, 1.2, 1); osc('sawtooth', 220, 40, t, 0.6, 0.25, null, { lp: 1400 }); hiss(t + 0.05, 0.3, 0.35, 'bandpass', 4200, 900); },
    charge(t) { osc('sawtooth', 80, 300, t, 0.6, 0.2, null, { lp: 800, lp1: 2400 }); },
    waveStart(t) { for (let i = 0; i < 3; i++) { osc('square', 660, 660, t + i * 0.32, 0.14, 0.1, null, { lp: 2000 }); osc('square', 880, 880, t + i * 0.32 + 0.16, 0.14, 0.1, null, { lp: 2000 }); } },
    waveClear(t) { [0, 4, 7, 12].forEach((s, i) => osc('square', midi(69 + s), 0, t + i * 0.09, 0.22, 0.09, null, { lp: 3000, echo: 0.3 })); },
    level(t) { [0, 3, 7, 10, 12, 15].forEach((s, i) => osc('triangle', midi(72 + s), 0, t + i * 0.06, 0.3, 0.13, null, { verb: 0.4 })); },
    combo(t, n = 2) { const f = midi(64 + Math.min(20, n * 1.5)); osc('square', f, f, t, 0.08, 0.07, null, { lp: 3500 }); osc('sine', f * 2, f * 2, t, 0.08, 0.05); },
    click(t) { osc('sine', 950, 700, t, 0.03, 0.08); },
    open(t) { osc('triangle', 520, 780, t, 0.1, 0.08, null, { verb: 0.2 }); },
    buy(t) { osc('triangle', 880, 0, t, 0.08, 0.14); osc('triangle', 1320, 0, t + 0.08, 0.2, 0.14, null, { verb: 0.3 }); hiss(t, 0.05, 0.12, 'highpass', 7000); },
    deny(t) { osc('square', 210, 160, t, 0.14, 0.08, null, { lp: 1200 }); },
    door(t) { hiss(t, 0.5, 0.3, 'lowpass', 300, 1500); osc('sine', 70, 40, t + 0.35, 0.25, 0.4); },
    step(t, wet) { hiss(t, 0.06, wet ? 0.12 : 0.08, wet ? 'bandpass' : 'lowpass', wet ? 1600 : 500, wet ? 900 : 200, null, { q: wet ? 1.2 : 0.7 }); if (wet) hiss(t + 0.02, 0.08, 0.05, 'highpass', 5000); },
    thunder(t) { hiss(t, 3.5, 0.35, 'lowpass', 260, 60, null, { attack: 0.4, verb: 0.5 }); },
    talk(t) { osc('square', 300 + Math.random() * 200, 0, t, 0.04, 0.03, voiceBus, { lp: 1500 }); },
    scrap(t) { osc('square', 420 + Math.random() * 120, 260, t, 0.05, 0.08, null, { lp: 2200 }); hiss(t, 0.06, 0.18, 'bandpass', 3200, 1800, null, { q: 3 }); osc('triangle', 1900, 1700, t + 0.02, 0.09, 0.05); },
    sell(t) { for (let i = 0; i < 4; i++) osc('triangle', midi(79 + i * 2), 0, t + i * 0.05, 0.12, 0.09); hiss(t, 0.15, 0.1, 'bandpass', 4000, 2500); },
    emp(t) { osc('sawtooth', 1800, 60, t, 0.55, 0.3, null, { lp: 6000, lp1: 300, verb: 0.6 }); osc('sine', 120, 30, t, 0.5, 0.7); hiss(t, 0.5, 0.45, 'bandpass', 5000, 400, null, { q: 2, verb: 0.4 }); for (let i = 0; i < 6; i++) hiss(t + 0.08 + Math.random() * 0.5, 0.03, 0.15, 'highpass', 6000); },
    melee(t) { hiss(t, 0.14, 0.5, 'bandpass', 900, 3500, null, { q: 1.2 }); osc('sine', 160, 45, t + 0.04, 0.22, 0.8); hiss(t + 0.04, 0.12, 0.4, 'lowpass', 2000, 200, null, { verb: 0.3 }); osc('square', 220, 90, t + 0.04, 0.06, 0.12, null, { lp: 1200 }); },
    swish(t) { hiss(t, 0.16, 0.3, 'bandpass', 700, 3200, null, { q: 1.4 }); },
    empReady(t) { osc('sine', 1320, 1760, t, 0.12, 0.08, null, { echo: 0.2 }); },
    warp(t) { osc('sawtooth', 110, 1760, t, 0.9, 0.16, null, { lp: 800, lp1: 6000, verb: 0.5 }); osc('square', 220, 3520, t + 0.1, 0.8, 0.05, null, { lp: 4000 }); for (let i = 0; i < 10; i++) osc('square', midi(72 + (i * 5) % 24), 0, t + i * 0.07, 0.05, 0.05, null, { lp: 3000 }); hiss(t + 0.7, 0.9, 0.35, 'bandpass', 600, 5000, null, { q: 1.5, verb: 0.6 }); },
    warpBack(t) { osc('sawtooth', 1760, 110, t, 1.0, 0.15, null, { lp: 6000, lp1: 600, verb: 0.5 }); for (let i = 0; i < 10; i++) osc('square', midi(96 - (i * 5) % 24), 0, t + i * 0.07, 0.05, 0.05, null, { lp: 3000 }); hiss(t + 0.6, 0.9, 0.3, 'bandpass', 5000, 500, null, { q: 1.5, verb: 0.6 }); },
    achieve(t) { [0, 7, 12, 16, 19, 24].forEach((s, i) => osc('square', midi(67 + s), 0, t + i * 0.06, 0.28, 0.07, null, { lp: 3500, echo: 0.3 })); osc('sine', midi(91), 0, t + 0.36, 0.8, 0.08, null, { verb: 0.7 }); },
    // ambient one-shots
    siren(t) { const g = 0.05; for (let i = 0; i < 4; i++) osc('sine', 700, 1100, t + i * 0.9, 0.45, g, ambBus, { verb: 0.7 }); for (let i = 0; i < 4; i++) osc('sine', 1100, 700, t + i * 0.9 + 0.45, 0.45, g, ambBus, { verb: 0.7 }); },
    horn(t) { osc('sawtooth', 330 + Math.random() * 60, 0, t, 0.35, 0.03, ambBus, { lp: 900, verb: 0.6 }); osc('sawtooth', 415 + Math.random() * 60, 0, t, 0.35, 0.025, ambBus, { lp: 900 }); },
    foghorn(t) { osc('sawtooth', 73, 70, t, 2.6, 0.09, ambBus, { lp: 280, attack: 0.4, verb: 0.9 }); osc('sawtooth', 73.6, 70, t, 2.6, 0.07, ambBus, { lp: 320, attack: 0.4 }); },
    creak(t) { osc('sawtooth', 180 + Math.random() * 80, 120, t, 0.6, 0.025, ambBus, { lp: 700, q: 8, attack: 0.1 }); },
    drip(t) { const f = 900 + Math.random() * 900; osc('sine', f, f * 2.2, t, 0.05, 0.06, ambBus, { verb: 0.9 }); },
    gust(t) { hiss(t, 2.5, 0.12, 'bandpass', 300, 1100, ambBus, { q: 2, attack: 1.0 }); },
    chime(t) { [0, 4, 7].forEach((s, i) => osc('sine', midi(84 + s), 0, t + i * 0.18, 0.5, 0.025, ambBus, { verb: 0.8 })); },
    clink(t) { osc('sine', 2600 + Math.random() * 900, 0, t, 0.12, 0.03, ambBus, { verb: 0.4 }); },
    buzz(t) { osc('sawtooth', 120, 120, t, 0.25, 0.012, ambBus, { lp: 2000 }); osc('square', 240, 240, t, 0.2, 0.006, ambBus); },
    beep(t) { osc('square', 1240, 0, t, 0.06, 0.02, ambBus); osc('square', 1240, 0, t + 0.12, 0.06, 0.02, ambBus); },
  };
  function sfx(name, a) {
    if (!ac || ac.state !== 'running' || !FX[name]) return;
    const now = ac.currentTime;
    const gap = { hornet: 0.04, ripper: 0.03, chip: 0.03, hit: 0.03, eshot: 0.05, bossShot: 0.08, step: 0.12, talk: 0.05 }[name];
    if (gap && last[name] && now - last[name] < gap) return;
    last[name] = now;
    FX[name](now + 0.005, a);
  }

  // ---------- music ----------
  // chords by name, e.g. 'Am', 'F', 'C#m', 'Bb': three chord tones near middle C, and a bass note
  const ROOT = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, 'D#': 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, Ab: 8, 'G#': 8, A: 9, Bb: 10, 'A#': 10, B: 11 };
  const chordCache = {};
  function chord(n) {
    if (chordCache[n]) return chordCache[n];
    const m = /^([A-G][b#]?)(m?)$/.exec(n), r = ROOT[m[1]], minor = !!m[2];
    const base = 48 + ((r + 12 - 0) % 12); const third = base + (minor ? 3 : 4), fifth = base + 7;
    const notes = [base, third, fifth].map(x => (x < 52 ? x + 12 : x)).sort((a, b) => a - b);
    return (chordCache[n] = [notes, 36 + r + (r < 4 ? 12 : 0)]);
  }
  // every combat theme has its own track; each wave shifts the key and adds layers
  const TRACKS = {
    home: { bpm: 82, prog: ['Am', 'F', 'C', 'G'], bars: 2, style: 'home' },
    market: { bpm: 74, prog: ['Dm', 'Bb', 'F', 'C'], bars: 2, style: 'market' },
    boss: { bpm: 142, prog: ['Dm', 'Bb', 'Gm', 'A'], bars: 1, style: 'boss' },
    downtown: { bpm: 124, prog: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Em', 'G'], bars: 1, style: 'drive' },
    docks: { bpm: 104, prog: ['Em', 'C', 'D', 'Bm'], bars: 2, style: 'heavy' },
    rooftop: { bpm: 132, prog: ['F', 'C', 'G', 'Am'], bars: 1, style: 'air' },
    sewer: { bpm: 96, prog: ['Cm', 'Cm', 'Ab', 'G'], bars: 2, style: 'industrial' },
    plaza: { bpm: 128, prog: ['Gm', 'Eb', 'Bb', 'F'], bars: 1, style: 'dance' },
  };
  TRACKS.combat = TRACKS.downtown;
  const SHIFT = [0, 2, -2, 3, 5, -3]; // key change per wave
  function kick(t, g = 0.9) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.38); o.connect(v); v.connect(musicBus); o.start(t); o.stop(t + 0.4); }
  function snare(t, g = 0.4) { hiss(t, 0.18, g, 'highpass', 1200, null, musicBus); osc('triangle', 210, 160, t, 0.09, g * 0.5, musicBus); }
  function hat(t, open, g = 0.12) { hiss(t, open ? 0.16 : 0.04, g, 'highpass', 7500, null, musicBus); }
  function bass(t, m, dur, heavy) { osc('sawtooth', midi(m), 0, t, dur, heavy ? 0.22 : 0.18, musicBus, { lp: heavy ? 900 : 600, lp1: heavy ? 260 : 220, q: 4 }); if (heavy) osc('square', midi(m - 12), 0, t, dur, 0.1, musicBus, { lp: 400 }); }
  function pad(t, notes, dur) { for (const n of notes) for (const d of [-8, 8]) osc('sawtooth', midi(n), 0, t, dur, 0.035, musicBus, { lp: 1300, attack: Math.min(0.6, dur * 0.3), release: 0.6, detune: d }); }
  function pluck(t, m, g = 0.06, type = 'square') { osc(type, midi(m), 0, t, 0.18, g, musicBus, { lp: 3200, lp1: 800, echo: 0.6 }); }

  function playStep(t, T, s) {
    const per = 16 * T.bars, ci = Math.floor(s / per) % T.prog.length, st = s % 16, sp = 60 / T.bpm / 4;
    const tr = T.style === 'home' || T.style === 'market' || T.style === 'boss' ? 0 : SHIFT[(level - 1) % SHIFT.length];
    let [notes, root] = chord(T.prog[ci]); notes = notes.map(n => n + tr); root += tr;
    const L = level, bar0 = s % per === 0;
    switch (T.style) {
      case 'home':
        if (bar0) { pad(t, notes, sp * per * 0.95); osc('sine', midi(root), 0, t, sp * per * 0.9, 0.12, musicBus, { attack: 0.2 }); }
        if (st % 2 === 0) pluck(t, notes[(st / 2) % 3] + 12 * ((st >> 3) & 1), 0.045, 'triangle');
        if (st === 0) kick(t, 0.35); if (st === 8) snare(t, 0.12); if (st % 4 === 2) hat(t, false, 0.05);
        break;
      case 'market': // slow and rainy: soft keys, brushed beat
        if (bar0) { pad(t, notes, sp * per); osc('sine', midi(root), 0, t, sp * per * 0.95, 0.1, musicBus, { attack: 0.4 }); }
        if (st === 0 || st === 10) pluck(t, notes[st ? 1 : 0] + 12, 0.04, 'sine');
        if (st === 6 || st === 14) pluck(t, notes[2] + 12, 0.03, 'sine');
        if (st === 0) kick(t, 0.28); if (st === 8) hiss(t, 0.25, 0.06, 'bandpass', 2500, 1200, musicBus); if (st % 2 === 1) hat(t, false, 0.025);
        break;
      case 'drive': // downtown: classic driving synthwave
        if (st === 0 && bar0) pad(t, notes, sp * per * 0.9);
        if (st % 4 === 0) kick(t); if (st === 4 || st === 12) snare(t); hat(t, st % 4 === 2, st % 2 ? 0.06 : 0.1);
        bass(t, root + (st % 4 === 2 ? 12 : 0), sp * 0.9, false);
        pluck(t, notes[st % 3] + (st >= 8 ? 12 : 0), 0.05);
        if (L >= 3 && st % 8 === 0) osc('sawtooth', midi(notes[(s >> 3) % 3] + 24), 0, t, sp * 3, 0.03, musicBus, { lp: 2500, echo: 0.5 });
        break;
      case 'heavy': // docks: half-time, low and grinding
        if (st === 0 || st === 10) kick(t, 1); if (st === 8) snare(t, 0.55); if (st % 4 === 2) hat(t, false, 0.07);
        if (st % 2 === 0) bass(t, root + (st === 14 ? 7 : 0), sp * 1.8, true);
        if (bar0) pad(t, notes.map(n => n - 12), sp * per);
        if (L >= 2 && st % 4 === 3) pluck(t, notes[(s >> 2) % 3] + 12, 0.04, 'sawtooth');
        break;
      case 'air': // rooftop: bright arps and open hats
        if (st % 4 === 0) kick(t, 0.8); if (st === 4 || st === 12) snare(t, 0.3); if (st % 4 === 2) hat(t, true, 0.08); else hat(t, false, 0.05);
        if (st % 2 === 0) bass(t, root, sp * 1.6, false);
        pluck(t, notes[st % 3] + 12 + (st % 6 === 5 ? 12 : 0), 0.05, 'triangle');
        if (bar0) pad(t, notes.map(n => n + 12), sp * per);
        if (L >= 3) pluck(t + sp * 0.5, notes[(st + 1) % 3] + 24, 0.025, 'square');
        break;
      case 'industrial': // sewer: clanks, drones and a slow pulse
        if (st === 0 || st === 6 || st === 10) kick(t, 0.9);
        if (st === 4 || st === 12) { hiss(t, 0.12, 0.3, 'bandpass', 900, 400, musicBus, { q: 6, verb: 0.5 }); osc('square', 310, 280, t, 0.05, 0.06, musicBus, { lp: 1500 }); }
        if (st % 2 === 1) hiss(t, 0.03, 0.05, 'bandpass', 6000, null, musicBus, { q: 4 });
        if (bar0) { osc('sawtooth', midi(root), 0, t, sp * per, 0.1, musicBus, { lp: 500, attack: 0.5 }); osc('sawtooth', midi(root + 7), 0, t, sp * per, 0.05, musicBus, { lp: 400, attack: 0.5, detune: 9 }); }
        if (L >= 2 && st % 8 === 4) pluck(t, notes[0] + 12, 0.05, 'square');
        break;
      case 'dance': // plaza: four on the floor, offbeat bass, chord stabs
        if (st % 4 === 0) kick(t, 1); if (st === 4 || st === 12) snare(t, 0.35); if (st % 4 === 2) hat(t, true, 0.1); else if (L >= 2) hat(t, false, 0.05);
        if (st % 4 === 2) bass(t, root + 12, sp * 1.5, false);
        if (st === 0 || st === 6 || st === 12) for (const n of notes) osc('sawtooth', midi(n + 12), 0, t, sp * 1.2, 0.03, musicBus, { lp: 2800, lp1: 900, echo: 0.3 });
        if (L >= 3 && st % 2 === 0) pluck(t, notes[(s >> 1) % 3] + 24, 0.025);
        break;
      case 'boss':
        if (st % 4 === 0 || st === 14) kick(t, 1); if (st === 4 || st === 12) snare(t, 0.5); if (st === 15) snare(t + sp * 0.5, 0.25);
        hat(t, false, st % 2 ? 0.06 : 0.11);
        bass(t, root + (st % 8 === 6 ? 12 : 0), sp * 0.85, true);
        if (st % 2 === 0) pluck(t, notes[(st / 2) % 3] + 12, 0.06, 'sawtooth');
        if (bar0) pad(t, notes.map(n => n + 12), sp * per);
        break;
    }
    // later waves get one more layer: a pulsing high octave
    if (L >= 4 && T.style !== 'home' && T.style !== 'market' && st % 2 === 0) osc('square', midi(root + 36), 0, t, sp * 0.5, 0.012, musicBus, { lp: 4000 });
  }
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    if (!track) ambTick();
    if (!track) { if (nextTrack) { track = nextTrack; nextTrack = null; step = 0; nextT = ac.currentTime + 0.05; musicBus.gain.setTargetAtTime(settings.music * 0.55, ac.currentTime, 0.3); } else return; }
    ambTick();
    const T = TRACKS[track], sp = 60 / T.bpm / 4;
    while (nextT < ac.currentTime + 0.12) {
      if (step % 16 === 0) level = nextLevel; // key changes land on a bar line
      if (nextTrack && step % 16 === 0) { // switch on a bar line
        musicBus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
        track = null; return;
      }
      playStep(nextT, T, step); nextT += sp; step++;
    }
  }
  function music(name, lvl = 1) {
    if (!TRACKS[name]) name = 'combat';
    nextLevel = lvl;
    if (name === track && !nextTrack) return;
    if (!track) level = lvl;
    nextTrack = name;
    if (!track && ac) schedule();
  }
  function muffle(on) { if (!ac) return; musicTone.frequency.setTargetAtTime(on ? 900 : 20000, ac.currentTime, 0.2); }

  // ---------- ambience: a looping bed per area plus random one-shots ----------
  const AMB = {
    hub: { bed: [['lowpass', 180, 0.05], ['bandpass', 60, 0.03, 10]], shots: [['buzz', 9], ['beep', 25], ['horn', 30]] },
    market: { bed: [['lowpass', 260, 0.07]], shots: [['horn', 9], ['siren', 40], ['chime', 30], ['clink', 14]] },
    bar: { bed: [['bandpass', 420, 0.06, 0.7], ['lowpass', 150, 0.04]], shots: [['clink', 3], ['clink', 5], ['beep', 40]] },
    downtown: { bed: [['lowpass', 220, 0.12], ['bandpass', 900, 0.02, 0.5]], shots: [['horn', 6], ['siren', 22], ['buzz', 12]] },
    docks: { bed: [['lowpass', 380, 0.09, 0.5, 0.12]], shots: [['foghorn', 22], ['creak', 6], ['clink', 18]] },
    rooftop: { bed: [['bandpass', 600, 0.06, 1.4, 0.08], ['lowpass', 120, 0.05]], shots: [['gust', 5], ['siren', 30], ['beep', 20]] },
    sewer: { bed: [['bandpass', 1400, 0.05, 0.8, 0.3], ['lowpass', 90, 0.06]], shots: [['drip', 0.8], ['drip', 1.3], ['creak', 12]] },
    plaza: { bed: [['bandpass', 500, 0.07, 0.6], ['lowpass', 200, 0.05]], shots: [['chime', 14], ['buzz', 8], ['horn', 12], ['beep', 18]] },
  };
  function ambience(kind) {
    if (!ac || kind === ambKind) return;
    ambKind = kind;
    if (amb) { const old = amb; for (const n of old) n.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.4); setTimeout(() => old.forEach(n => n.src.stop()), 2000); amb = null; }
    const A = AMB[kind]; if (!A) return;
    amb = A.bed.map(([type, f, gain, q = 0.8, wob = 0]) => {
      const src = ac.createBufferSource(); src.buffer = noise; src.loop = true; src.playbackRate.value = 0.5 + Math.random() * 0.2;
      const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = ac.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(gain, ac.currentTime, 0.8);
      src.connect(fl); fl.connect(g); g.connect(ambBus); src.start();
      if (wob) { const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.08 + Math.random() * 0.1; lg.gain.value = gain * wob / 0.1; lfo.connect(lg); lg.connect(g.gain); lfo.start(); }
      return { src, g };
    });
    ambNext = 0;
  }
  function ambTick() {
    if (!ambKind || !AMB[ambKind] || !ac) return;
    const now = ac.currentTime;
    if (!ambNext) { ambNext = {}; for (const [n, every] of AMB[ambKind].shots) ambNext[n + every] = now + Math.random() * every; return; }
    for (const [n, every] of AMB[ambKind].shots) {
      const k = n + every;
      if (now >= ambNext[k]) { ambNext[k] = now + every * (0.5 + Math.random()); FX[n](now + 0.01); }
    }
  }

  // rain loop for the market
  function setRain(on) {
    if (!ac) return;
    if (on && !rain) {
      rain = ac.createBufferSource(); rain.buffer = noise; rain.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2800; f.Q.value = 0.4;
      const f2 = ac.createBiquadFilter(); f2.type = 'highshelf'; f2.frequency.value = 6000; f2.gain.value = -6;
      rainGain = ac.createGain(); rainGain.gain.value = 0.0001; rainGain.gain.setTargetAtTime(0.22, ac.currentTime, 0.6);
      rain.connect(f); f.connect(f2); f2.connect(rainGain); rainGain.connect(ambBus); rain.start();
    } else if (!on && rain) { const r = rain; rainGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3); setTimeout(() => r.stop(), 1200); rain = null; }
  }

  return { init, sfx, music, ambience, muffle, setRain, setVolumes, get ready() { return !!ac; } };
}

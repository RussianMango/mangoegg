// Loading screens, drawn on one canvas over the game:
//   sign  the Night Owl sign lights up letter by letter (start-up, and waking up after a blackout)
//   lift  a glass lift between home and the market
//   riff  sound check, before Endless Swarm and boss fights
// Any key, click or tap skips one. play() returns false when it can't run, and the game then uses its quick fade.
import { TIPS } from './tips.js';

const H = 270;                       // scenery is drawn this many pixels tall and scaled up, so it stays pixel art
let W = 480, K = 3;                  // scenery width follows the window; K = screen pixels per scenery pixel
const C = { ink: '#efe8ff', purple: '#9b5cff', cyan: '#3fe6f0', pink: '#ff4fa8', gold: '#ffd36b' };
const STRIP = 26;                    // the dark strip along the bottom where the tip goes
const MID = { lift: 229, sign: 205, riff: 205 }, BODY = 1081; // her centre line in each picture, and her height in all of them
const rnd = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => x * x * (3 - 2 * x);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const box = document.createElement('div'); box.id = 'load'; box.setAttribute('role', 'status'); box.setAttribute('aria-label', 'Loading');
const cv = document.createElement('canvas'), hint = document.createElement('div'), tip = document.createElement('div'); hint.className = 'px hint'; tip.className = 'tip';
box.append(cv, hint, tip);
const x = cv.getContext('2d'), lo = document.createElement('canvas'), g = lo.getContext('2d');

const img = {};
const need = k => { if (!img[k]) { img[k] = new Image(); img[k].src = `load-${k}.webp`; } return img[k]; };
const ready = k => need(k).complete && img[k].naturalWidth > 0;

// ---------- drawing helpers ----------
let kept = {};                       // finished pieces that don't change from frame to frame
const keep = (key, w, h, fn) => { if (kept[key]) return kept[key]; const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); fn(c.getContext('2d'), c); return kept[key] = c; };
const tints = {};
const flat = (k, col) => tints[k + col] ||= (() => { const c = document.createElement('canvas'), i = img[k]; c.width = i.naturalWidth; c.height = i.naturalHeight; const q = c.getContext('2d'); q.drawImage(i, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); return c; })();
const font = size => `700 ${size}px "Pixelify Sans",system-ui,sans-serif`;
const fontReady = () => { try { return document.fonts.check(font(40)); } catch { return true; } };
function grad(stops) { const l = g.createLinearGradient(0, 0, 0, H); stops.forEach(([o, c]) => l.addColorStop(o, c)); g.fillStyle = l; g.fillRect(0, 0, W, H); }
function glow(cx, cy, r, c, a = 1) { if (a <= 0) return; const l = g.createRadialGradient(cx, cy, 0, cx, cy, r); l.addColorStop(0, c); l.addColorStop(1, 'transparent'); g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.restore(); }
function flush() { x.imageSmoothingEnabled = false; x.drawImage(lo, 0, 0, cv.width, cv.height); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; }
// feet at (cx, by), h tall, all in scenery pixels
function nyx(k, cx, by, h, rim, shade = 0) {
  if (!ready(k)) return;
  const i = img[k]; h = Math.min(h, W * 0.94 * BODY / i.naturalWidth);
  const s = h * K / BODY, w = i.naturalWidth * s, hh = i.naturalHeight * s, X = cx * K - MID[k] * s, Y = by * K - hh, o = K * 0.7;
  if (rim > 0.02) { x.globalAlpha = rim * 0.6; x.drawImage(flat(k, '#9a62d8'), X - o, Y - o * 0.6, w, hh); x.drawImage(flat(k, '#49bfd0'), X + o, Y - o * 0.4, w, hh); x.globalAlpha = 1; }
  x.drawImage(i, X, Y, w, hh);
  if (shade > 0.01) { x.globalAlpha = clamp(shade) * 0.93; x.drawImage(flat(k, '#07040f'), X, Y, w, hh); x.globalAlpha = 1; }
}
function text(s, cx, cy, size, col, al = 'left', max = W, lit) {
  x.save(); x.font = font(size * K); x.textAlign = al;
  const wide = x.measureText(s).width / K; if (wide > max) x.font = font(size * K * max / wide);
  if (lit) { x.shadowColor = col; x.shadowBlur = 10 * K; } else { x.lineWidth = 2.4 * K; x.lineJoin = 'round'; x.strokeStyle = 'rgba(8,4,16,.85)'; x.strokeText(s, cx * K, cy * K); }
  x.fillStyle = col; x.fillText(s, cx * K, cy * K); x.restore();
}
// one neon letter: a dark tube, and the lit version on top at strength v
function neon(s, cx, cy, size, col, v) {
  const px = size * K, pad = px * 0.6, w = px + pad * 2, h = px * 1.1 + pad * 2, bx = w / 2, by = pad + px * 0.85, ok = fontReady();
  const tube = (q, lit) => { q.font = font(px); q.textAlign = 'center'; q.lineWidth = K; q.lineJoin = 'round'; if (lit) { q.shadowColor = col; q.shadowBlur = 12 * K; q.fillStyle = col; q.fillText(s, bx, by); q.shadowBlur = 0; } q.strokeStyle = lit ? '#fff' : '#4a3a62'; q.strokeText(s, bx, by); };
  const id = `${ok}${s}${px | 0}`;
  x.drawImage(keep(id + 'off', w, h, q => tube(q, false)), cx * K - bx, cy * K - by);
  if (v > 0.02) { x.globalAlpha = v; x.drawImage(keep(id + 'on', w, h, q => tube(q, true)), cx * K - bx, cy * K - by); x.globalAlpha = 1; }
}

// ---------- the three screens: p = progress 0 to 1, t = seconds ----------
const DRAW = {
  sign(p, t, o) {
    const tall = W < 230, sp = tall ? W / 5.7 : Math.min(51, W * 0.106), x0 = tall ? W / 2 - sp * 2 : Math.max(sp * 0.95, W * 0.13), size = sp * 1.55, y1 = tall ? H * 0.17 : H / 2 - sp * 0.42, y2 = y1 + sp * 1.45;
    g.drawImage(keep('bricks', W, H, q => { q.fillStyle = '#150b20'; q.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 9) for (let i = -(y / 9 % 2) * 10; i < W; i += 20) { const r = rnd(i * 0.3 + y * 1.7); q.fillStyle = `rgb(${34 + r * 14 | 0},${20 + r * 8 | 0},${46 + r * 16 | 0})`; q.fillRect(i, y, 19, 8); } }), 0, 0);
    // each letter catches, dips once, then holds
    const lit = [...'NIGHTOWL'].map((_, i) => { const a = p * 8.4 - i; return a <= 0 ? 0 : a >= 1 || o.still ? 1 : a < 0.35 ? 0.8 : a < 0.6 ? 0.15 : 0.9; }), all = lit.reduce((a, b) => a + b, 0) / 8;
    const at = i => i > 4 ? [x0 + (i - 5 + (tall ? 1 : 0)) * sp, y2] : [x0 + i * sp, y1];
    lit.forEach((v, i) => { const [a, b] = at(i); glow(a, b - size * 0.35, sp * 1.85, i > 4 ? 'rgba(63,230,240,.42)' : 'rgba(170,80,255,.5)', v); });
    g.fillStyle = 'rgba(5,2,10,.8)'; g.fillRect(0, H - STRIP, W, STRIP); flush();
    lit.forEach((v, i) => { const [a, b] = at(i); neon('NIGHTOWL'[i], a, b, size, i > 4 ? C.cyan : '#b985ff', v); });
    nyx('sign', tall ? W * 0.5 : W * 0.74, H - STRIP + 3, tall ? H * 0.56 : H * 0.83, all, 1 - (0.18 + all * 0.82));
  },
  lift(p, t, o) {
    const up = o.dir > 0, q = up ? 1 - ease(p) : ease(p), d = q * 1500, going = p > 0 && p < 1;
    const mode = W >= 440 ? 'wide' : W >= 230 ? 'side' : 'tall', cx = mode === 'side' ? W * 0.35 : W / 2;
    grad([[0, '#150a30'], [1, '#7a2470']]);
    const lay = (k, bw, col, cs, dn, sd) => { for (let i = 0; i < W / bw; i++) { g.fillStyle = col; const bx = i * bw, top = 200 + rnd(i + sd) * 230 - d * k; g.fillRect(bx, top, bw - 4, 4000); for (let r = Math.max(0, -top / 7 | 0), y = top + r * 7 + 6; y < H; r++, y += 7) for (let c = 0; c < (bw - 9) / 6; c++) if (rnd(i * 17 + r * 5.7 + c * 2.3 + sd) < dn) { g.fillStyle = cs[(r + c + i) % cs.length]; g.fillRect(bx + 4 + c * 6, y, 3, 3); } } };
    lay(0.35, 34, '#3a1660', ['#9a58c0', '#d070b0'], 0.3, 2); lay(0.8, 58, '#190b30', [C.gold, C.cyan, C.pink], 0.24, 6);
    if (going) for (let i = 0; i < 2; i++) { const y = H - ((d * 2.2 + i * 190) % 380); g.fillStyle = 'rgba(200,160,255,.16)'; g.fillRect(0, y, W, 18); }
    g.fillStyle = '#0a0614'; g.fillRect(0, 0, W, 16); g.fillRect(0, H - STRIP, W, STRIP);
    for (const b of mode === 'tall' ? [0, W - 6] : [0, cx - 122, cx + 110, W - 12]) if (b >= 0) g.fillRect(b, 0, mode === 'tall' ? 6 : 12, H);
    g.fillStyle = C.purple; g.fillRect(0, 16, W, 1); g.fillRect(0, H - STRIP - 1, W, 1);
    const pw = 78, sx = mode === 'wide' ? Math.min(cx + 177, W - 63) : mode === 'side' ? W - 54 : W / 2, sy = mode === 'tall' ? 24 : 60, ph = mode === 'tall' ? 52 : 78;
    g.fillStyle = '#12081f'; g.fillRect(sx - pw / 2 | 0, sy, pw, ph); g.strokeStyle = C.pink; g.strokeRect((sx - pw / 2 | 0) + 0.5, sy + 0.5, pw - 1, ph - 1); glow(sx, sy + ph / 2, 70, 'rgba(255,79,168,.4)'); flush();
    const fl = Math.ceil((1 - q) * 66), there = p >= 1;
    nyx('lift', cx, H - STRIP + 3 + (going ? Math.sin(t * 23) * 0.3 : 0), mode === 'tall' ? H * 0.6 : H * 0.87, 0.6);
    text(fl ? String(fl) : 'G', sx, sy + (mode === 'tall' ? 40 : 58), mode === 'tall' ? 42 : 50, C.pink, 'center', pw, true);
    text(there ? (up ? 'Home' : 'Street level') : up ? 'Going up' : 'Going down', sx, sy + ph + (mode === 'tall' ? 11 : 20), 9.4, C.ink, 'center', mode === 'tall' ? W - 16 : pw + 14);
  },
  riff(p, t, o) {
    const beat = Math.pow(1 - (t * 2.1 % 1), 2.2), n = Math.ceil(W / 12);
    grad([[0, '#0b0414'], [1, '#34093c']]);
    for (let i = 0; i < 5; i++) { const a = Math.sin(t * 0.9 + i * 1.7) * 0.4, bx = W * (i + 0.5) / 5; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.13 + beat * 0.16; g.fillStyle = [C.purple, C.pink, C.cyan][i % 3]; g.beginPath(); g.moveTo(bx - 3, 0); g.lineTo(bx + 3, 0); g.lineTo(bx + a * 270 + 34, H); g.lineTo(bx + a * 270 - 34, H); g.fill(); g.restore(); }
    for (let i = 0; i < n; i++) { const on = i / n < p, h = 4 + (on ? 9 : 2) * Math.abs(Math.sin(t * (3 + rnd(i) * 5) + i)) + (on ? beat * 7 * rnd(i + 4) : 0); for (let k = 0; k < h; k++) { g.fillStyle = on ? (k > 13 ? '#fff' : k > 8 ? C.pink : C.purple) : '#2a1238'; g.fillRect(i * 12 + 1, H - STRIP - 7 - k * 6, 10, 4); } }
    g.fillStyle = '#080310'; g.fillRect(0, H - STRIP, W, STRIP); g.fillStyle = C.pink; g.fillRect(0, H - STRIP, W * p, 2); flush();
    nyx('riff', W / 2, H - STRIP + 3 - beat * 3, H * 0.87, 0.4 + beat * 0.6);
    text(o.label || 'Sound check', 8, 15, 10, C.ink, 'left', W - 54);
  },
};

// ---------- running one ----------
let run = null, last = 0, deck = [], tipT = 0;
// deal the tips like cards, so none repeats until they have all been shown
function nextTip() {
  if (!deck.length) deck = TIPS.map(s => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  tip.textContent = deck.pop() || ''; tip.classList.toggle('none', !tip.textContent); tipT = 0;
}
function size() {
  const w = innerWidth || 1, h = innerHeight || 1; W = clamp(Math.round(H * w / h), 110, 720);
  K = clamp(Math.ceil(h * Math.min(devicePixelRatio || 1, 2) / H), 2, 4);
  if (cv.width !== W * K || cv.height !== H * K) { cv.width = W * K; cv.height = H * K; lo.width = W; lo.height = H; kept = {}; }
}
function begin(r) {
  run = { p: 0, t: 0, mid: null, done: null, secs: 2, opt: {}, wait: 0.28, hold: 0.3, ...r };
  need(run.id); size(); nextTip(); hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Tap to skip' : 'Any key to skip';
  hint.style.visibility = run.boot ? 'hidden' : ''; if (!box.isConnected) document.body.append(box);
  box.classList.remove('out'); box.classList.toggle('on', !!run.boot); last = 0;
  if (!run.boot) { void box.offsetWidth; box.classList.add('on'); }
  requestAnimationFrame(tick);
}
function middle(r) { const m = r.mid; r.mid = null; if (m) try { m(); } catch (e) { console.error(e); } }
function end() {
  const r = run; if (!r) return; run = null; middle(r);
  box.classList.add('out'); box.classList.remove('on'); setTimeout(() => { if (!run) box.remove(); }, 320);
  r.done?.();
}
function tick(now) {
  const r = run; if (!r) return;
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now; r.t += dt;
  if (r.boot) {
    // the studio intro is still on top: hold the first letter back until it has gone
    if (document.getElementById('intro')) r.t = 0;
    else {
      if ((tipT += dt) > 5 && r.goal < 1) nextTip(); // a slow start gets a fresh tip every few seconds
      const cap = r.goal >= 1 ? 1 : Math.min(0.94, r.goal + 0.42), speed = r.goal >= 1 ? 1 / 1.3 : (cap - r.p) * 0.5;
      r.p = Math.min(cap, r.p + speed * dt);
    }
    if (r.goal >= 1 && r.fast) return end();
  } else {
    if (r.t > r.wait && r.mid && r.p > 0.12) middle(r);
    if (r.t > r.wait) r.p = Math.min(1, r.p + dt / r.secs);
  }
  DRAW[r.id](r.p, r.t, r.opt);
  if (r.p >= 1 && (r.hold -= dt) <= 0) return end();
  requestAnimationFrame(tick);
}
function skip() { if (!run) return; if (run.boot) { if (run.goal >= 1) end(); } else if (run.t > 0.3) end(); }
addEventListener('keydown', e => { if (!run || document.getElementById('intro') || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) skip(); }, true);
box.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); skip(); });
addEventListener('resize', () => { if (run) size(); });

export const loading = {
  get on() { return !!run; },
  // mid runs once the screen is covered (swap the scene there); done runs as it clears
  play(id, { mid, done, secs = 2, ...opt } = {}) {
    if (run || calm.matches || !ready(id)) return false;
    begin({ id, mid, done, secs, opt }); return true;
  },
  // start-up: progress(0..1) as files arrive; fast skips the rest of the sign once they are all in
  progress(v, fast) { if (run?.boot) { run.goal = Math.max(run.goal, v); run.fast = fast; if (v >= 1) hint.style.visibility = ''; } },
  cancel() { if (run?.boot) { run.mid = null; end(); } },
};

// the sign goes up straight away, behind the studio intro
begin({ id: 'sign', boot: true, goal: 0, hold: 1.2, opt: { still: calm.matches } });
document.fonts?.load?.(font(40)).catch(() => {});
addEventListener('error', e => { if (e.target?.tagName === 'SCRIPT') loading.cancel(); }, true);
addEventListener('load', () => setTimeout(() => { need('lift'); need('riff'); }, 300));

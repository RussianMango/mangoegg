// Procedural combat areas. Every trip out builds a fresh layout from one of five themes.
// The home door always sits at the back at HOME_X, and the area around the spawn point stays clear.
import * as THREE from 'three';
import { canvasTex, normalFromCanvas } from './world.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const THEMES = ['downtown', 'docks', 'rooftop', 'sewer', 'plaza'];
const NAMES = {
  downtown: ['Neon Mile', 'Ninth Street', 'Glow District', 'Kessler Row'],
  docks: ['Pier 7', 'Dock 13', 'Container Yard', 'Shipyard B'],
  rooftop: ['Tower 44 Roof', 'Highrise Heights', 'Skyline Roofs'],
  sewer: ['The Undercity', 'Drain 9', 'The Sumps'],
  plaza: ['Axiom Plaza', 'Helix Square', 'Corporate Row'],
  tower: ['Kessler Tower'],
  courier: ['Helix Square'],
};
const LABEL = { downtown: 'Neon downtown', docks: 'Shipyard docks', rooftop: 'Rooftops', sewer: 'Underground sewer', plaza: 'Corporate plaza', tower: 'Kessler Tower', courier: 'Alley, plaza and dock' };

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

export function buildArena(theme, R, opts) {
  const { bounds: BD, home: HOME, spawn: SPAWN } = opts;
  const g = new THREE.Group(), boxes = [], lamps = [], anims = [];
  const pick = a => a[Math.floor(R() * a.length)], rand = (a, b) => a + R() * (b - a);
  const std = (o) => { const m = new THREE.MeshStandardMaterial(o); if (o.map && o.map.userData.n && !o.normalMap) { m.normalMap = o.map.userData.n; m.normalScale.set(0.6, 0.6); } return m; };
  const glow = (c, i = 1.4) => std({ color: c, emissive: c, emissiveIntensity: i });
  const box = (w, h, d, m, x, y, z, parent = g) => { const mn = Math.min(w, h, d); const geo = mn >= 0.15 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.06, mn * 0.15)) : new THREE.BoxGeometry(w, h, d); const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); parent.add(b); return b; };
  const cyl = (r, h, m, x, y, z, seg = 12, parent = g) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.position.set(x, y, z); parent.add(c); return c; };
  const solid = (x, z, w, d) => { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }; boxes.push(b); return b; };
  const sign = (text, c, x, y, z, w, ry = 0) => {
    const t = canvasTex(512, 128, (cx, W, H) => {
      cx.fillStyle = 'rgba(8,5,14,.9)'; cx.fillRect(0, 0, W, H); cx.strokeStyle = c; cx.lineWidth = 8; cx.strokeRect(8, 8, W - 16, H - 16);
      cx.font = '700 70px "Pixelify Sans", Inter, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.shadowColor = c; cx.shadowBlur = 16; cx.fillStyle = '#fff'; cx.fillText(text, W / 2, H / 2 + 4);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), std({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.1, transparent: true }));
    m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
  };
  const winTex = (hue, dark, rep) => { const t = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#18121f'; x.fillRect(0, 0, w, h);
    for (let yy = 12; yy < h - 10; yy += 26) for (let xx = 12; xx < w - 10; xx += 22) {
      const r = R(); x.fillStyle = r < dark ? '#140f1b' : r < dark + .14 ? `hsl(${hue},70%,58%)` : r < dark + .23 ? '#ffcf8a' : '#3fe6f0'; x.fillRect(xx, yy, 13, 15);
    }
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); t.userData.n = normalFromCanvas(t.image, 1.5, rep); return t; };
  const ground = (draw, rep, o = {}) => {
    const map = canvasTex(512, 512, draw, { repeat: rep });
    const rough = new THREE.CanvasTexture(map.image); rough.wrapS = rough.wrapT = THREE.RepeatWrapping; rough.repeat.set(...rep);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), std({ roughness: 0.75, metalness: 0.1, ...o, map, normalMap: normalFromCanvas(map.image, 3, rep), roughnessMap: rough }));
    m.rotation.x = -Math.PI / 2; g.add(m); return m;
  };
  const noise = (x, w, h, n = 2400, a = .06) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${R() * a})`; x.fillRect(R() * w, R() * h, 3, 3); } };
  const lamp = (x, z, c, h = 4.2, i = 14, force) => {
    if (opts.fixed && !force) return;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 3.5 || Math.hypot(x - HOME.x, z - HOME.z) < 3.5) x += x < 0 ? 7 : -7; // keep the arrival spot clear
    const pole = std({ color: 0x2b2736, metalness: 0.6 });
    cyl(0.08, h, pole, x, h / 2, z, 6); box(0.5, 0.12, 0.25, glow(c, 2), x, h, z);
    lamps.push({ x, y: h - 0.3, z, c, i }); solid(x, z, 0.3, 0.3);
  };
  // scatter cover props on a grid-free layout, keeping lanes open and the spawn clear
  const clearAt = [[SPAWN.x, SPAWN.z, 3.8], [HOME.x, HOME.z + 0.5, 2.8], [0, 0, 1.2]];
  function place(n, make, zMax = 99) {
    if (opts.fixed) return; // mission maps are laid out by hand instead
    let tries = 0, made = 0;
    while (made < n && tries++ < n * 40) {
      const spec = make(); // { w, d } and build(x, z)
      const x = rand(BD.minX + 1.5 + spec.w / 2, BD.maxX - 1.5 - spec.w / 2), z = rand(BD.minZ + 2.2 + spec.d / 2, Math.min(zMax, BD.maxZ - 1.2 - spec.d / 2));
      if (clearAt.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + Math.max(spec.w, spec.d) / 2)) continue;
      const pad = 1.6;
      if (boxes.some(o => x + spec.w / 2 + pad > o.x0 && x - spec.w / 2 - pad < o.x1 && z + spec.d / 2 + pad > o.z0 && z - spec.d / 2 - pad < o.z1)) continue;
      spec.build(x, z); solid(x, z, spec.w, spec.d); made++;
    }
  }
  let atmo;

  if (theme === 'downtown') {
    atmo = { bg: 0x120b22, fog: [0x120b22, 22, 46], hemi: [0xa59ae0, 0x2c2242, 2.2], amb: [0x6c5c90, 0.6], moon: [0xc8c0ff, 1.1] };
    ground((x, w, h) => { x.fillStyle = '#26222e'; x.fillRect(0, 0, w, h); noise(x, w, h); x.strokeStyle = 'rgba(160,112,255,.22)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); } }, [12, 10], { metalness: 0.15 });
    const lane = glow(0x3fe6f0, 0.5); const lz = rand(-2, 4);
    for (let i = -14; i <= 14; i += 4) box(2, 0.02, 0.15, lane, i, 0.01, lz);
    const words = ['NOODLE BAR', 'OPEN 24/7', 'ARCADE', 'RAMEN', 'SYNTH', 'REPAIR', 'KARAOKE', 'PAWN', 'TATTOO', 'HOTEL'], cols = ['#ff4fa8', '#3fe6f0', '#ffbf2e', '#8cff3a', '#a070ff'];
    let x = -19;
    while (x < 19) { const w = rand(5, 8), h = rand(8, 18); const t = winTex(pick([270, 200, 320, 190]), 0.72, [w / 4, h / 8]);
      box(w, h, 4, std({ color: 0x9890b0, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.32, roughness: 0.9 }), x + w / 2, h / 2, -14);
      box(w + 0.1, 0.12, 4.1, glow(0x8a4dff, 0.9), x + w / 2, h, -14);
      if (Math.abs(x + w / 2 - HOME.x) > 2.5 && R() < 0.8) sign(pick(words), pick(cols), x + w / 2, rand(3.8, 6.5), -11.9, rand(3, 4.6));
      x += w; }
    for (const s of [-1, 1]) for (let z = -9; z < 10; z += 9) { const h = rand(9, 15), t = winTex(pick([300, 190]), 0.7, [9 / 4, h / 8]); box(4, h, 9, std({ color: 0x9890b0, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }), 18 * s, h / 2, z); if (R() < .6) sign(pick(words), pick(cols), 16.05 * s, rand(3.5, 5), z, 3.2, -s * Math.PI / 2); }
    const crate = std({ color: 0x4a3a2e, roughness: 0.9 }), stripe = glow(0xffbf2e, 0.8), car = std({ color: 0x2c2440, roughness: 0.35, metalness: 0.6 }), barrier = std({ color: 0x3a3546, roughness: 0.7 }), cyan = glow(0x3fe6f0, 1.2);
    place(9, () => pick([
      { w: 1.2, d: 1.2, build: (x, z) => { box(1.2, 1.1, 1.2, crate, x, 0.55, z); box(1.22, 0.06, 1.22, stripe, x, 0.95, z); if (R() < .5) box(0.8, 0.7, 0.8, crate, x + 0.1, 1.45, z - 0.1); } },
      { w: 3.2, d: 0.5, build: (x, z) => { box(3.2, 1, 0.5, barrier, x, 0.5, z); box(3.22, 0.12, 0.52, stripe, x, 0.7, z); } },
      { w: 4.2, d: 1.9, build: (x, z) => { box(4.2, 1.1, 1.9, car, x, 0.6, z); box(2.3, 0.5, 1.7, car, x, 1.4, z); box(4.24, 0.06, 1.94, cyan, x, 0.25, z); } },
      { w: 0.5, d: 3, build: (x, z) => { box(0.5, 1, 3, barrier, x, 0.5, z); box(0.52, 0.12, 3.02, stripe, x, 0.7, z); } },
    ]));
    for (const vx of [rand(-4, -1), rand(2, 6), rand(9, 13)]) { box(1.1, 2, 0.8, std({ color: 0x223040, roughness: 0.5 }), vx, 1, -11.3); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), cyan); p.position.set(vx, 1.2, -10.89); g.add(p); solid(vx, -11.3, 1.1, 0.8); }
    for (let i = 0; i < 5; i++) lamp(rand(-14, 14), rand(-8, 9), pick([0xff6fc0, 0x70e8ff, 0xffb070, 0xa070ff]));
  }

  if (theme === 'docks') {
    atmo = { bg: 0x0b1520, fog: [0x0e1a26, 18, 44], hemi: [0x9ab8d0, 0x22303c, 2.2], amb: [0x506878, 0.7], moon: [0xd0e0ff, 1.2] };
    ground((x, w, h) => { x.fillStyle = '#4a4c52'; x.fillRect(0, 0, w, h); noise(x, w, h, 4000, .08); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.stroke(); } x.fillStyle = 'rgba(255,200,40,.6)'; for (let i = 0; i < 8; i++) x.fillRect(i * 64, 250, 36, 10); }, [10, 8]);
    // water along the front
    const water = new THREE.Mesh(new THREE.PlaneGeometry(70, 20), std({ color: 0x0a2a3a, emissive: 0x08303c, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.8 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.6, 21); g.add(water);
    anims.push(t => { water.material.emissiveIntensity = 0.5 + Math.sin(t * 1.3) * 0.15; });
    box(40, 0.6, 0.5, std({ color: 0x3a3c42 }), 0, -0.3, 11.2);
    for (let i = -15; i <= 15; i += 3) { cyl(0.18, 0.6, std({ color: 0x24262c, metalness: 0.6 }), i, 0.3, 10.9, 8); box(0.38, 0.06, 0.38, glow(0xffbf2e, 0.8), i, 0.62, 10.9); }
    // warehouse wall at the back
    const wh = std({ color: 0x5a6068, roughness: 0.8, metalness: 0.3, map: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#5a6068'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a5058'; for (let i = 0; i < w; i += 12) x.fillRect(i, 0, 5, h); }, { repeat: [12, 3] }) });
    box(40, 9, 3, wh, 0, 4.5, -13.5);
    for (const dx of [-3, 4, 11]) { box(4, 4.2, 0.2, std({ color: 0x3a3a40 }), dx, 2.1, -11.95); box(4.2, 0.12, 0.25, glow(0xffa040, 1), dx, 4.3, -11.9); }
    sign(`PIER ${Math.floor(rand(2, 30))}`, '#ffbf2e', 4, 6.5, -11.9, 4);
    // cranes
    const yellow = std({ color: 0xd8a020, roughness: 0.6, metalness: 0.5 });
    for (const cx of [-15, 15]) { for (const s of [-1, 1]) box(0.4, 16, 0.4, yellow, cx + s * 1.2, 8, -15); box(3, 0.5, 0.5, yellow, cx, 16, -15); box(0.5, 0.5, 14, yellow, cx, 16, -10); box(0.15, 0.15, 0.15, glow(0xff3050, 2), cx, 16.4, -3.2); }
    const cc = [0xa83a32, 0x2a5a9a, 0x3a7a4a, 0xd0802a, 0x6a3a8a];
    place(7, () => { const long = R() < 0.5; const w = long ? 6 : 2.5, d = long ? 2.5 : 6; return { w, d, build: (x, z) => {
      const m = std({ color: pick(cc), roughness: 0.6, metalness: 0.4 }); box(w, 2.6, d, m, x, 1.3, z);
      const rib = std({ color: 0x000000, transparent: true, opacity: 0.25 }); for (let i = -2; i <= 2; i++) box(long ? 0.08 : w + 0.02, 2.4, long ? d + 0.02 : 0.08, rib, x + (long ? i * 1.1 : 0), 1.3, z + (long ? 0 : i * 1.1));
      if (R() < 0.35 && z < 1) box(w, 2.6, d, std({ color: pick(cc), roughness: 0.6, metalness: 0.4 }), x, 3.9, z);
    } }; }, 3);
    place(6, () => pick([
      { w: 1.3, d: 1.3, build: (x, z) => { const m = std({ color: 0x6a4a2a, roughness: 0.9 }); box(1.3, 1, 1.3, m, x, 0.5, z); box(1, 0.8, 1, m, x, 1.4, z); } },
      { w: 1.6, d: 0.8, build: (x, z) => { for (const s of [-1, 1]) { cyl(0.38, 1.1, std({ color: pick([0x2a5a9a, 0xa83a32, 0x3a7a4a]), metalness: 0.5, roughness: 0.5 }), x + s * 0.4, 0.55, z, 12); } } },
    ]));
    for (let i = 0; i < 5; i++) lamp(rand(-14, 14), rand(-8, 9), pick([0xffa040, 0xffa040, 0x70e8ff]), 5, 16);
  }

  if (theme === 'rooftop') {
    atmo = { bg: 0x1a0c26, fog: [0x241032, 20, 52], hemi: [0xd0a8e8, 0x3a2040, 2.3], amb: [0x7a5a90, 0.7], moon: [0xffc8f0, 1.0] };
    ground((x, w, h) => { x.fillStyle = '#2e2a34'; x.fillRect(0, 0, w, h); noise(x, w, h, 6000, .1); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); } }, [14, 12], { roughness: 0.9 });
    // the roof ends at a low wall, and the city drops away below
    const par = std({ color: 0x3a3442, roughness: 0.8 });
    box(34, 0.9, 0.4, par, 0, 0.45, 11); box(0.4, 0.9, 24, par, -16.2, 0.45, -0.5); box(0.4, 0.9, 24, par, 16.2, 0.45, -0.5);
    box(34, 0.06, 0.42, glow(0xff4fa8, 1), 0, 0.92, 11);
    for (let i = 0; i < 26; i++) { const w = rand(3, 7), h = rand(10, 30), t = winTex(pick([300, 190, 330]), 0.65, [w / 4, h / 8]); const x = rand(-40, 40), z = rand(16, 40) * (R() < .25 ? -1 : 1); if (Math.abs(x) < 20 && z < 0) continue; box(w, h, w, std({ color: 0x6a6290, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45 }), x, h / 2 - 32, z); }
    box(40, 6, 3, std({ color: 0x2a2434, roughness: 0.8 }), 0, 3, -13.5); // stairwell block at the back
    const bill = sign(pick(['DREAM IN NEON', 'SLEEP IS FOR LATER', 'AXIOM: TOMORROW', 'NIGHT IS YOURS']), pick(['#ff4fa8', '#3fe6f0', '#a070ff']), 4, 9.5, -14, 12);
    for (const s of [-1, 1]) box(0.3, 7, 0.3, std({ color: 0x2b2736, metalness: 0.6 }), 4 + s * 5.5, 3.5, -14.2);
    anims.push(t => { bill.material.emissiveIntensity = 1 + Math.sin(t * 3) * 0.15; });
    const pad = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 40), glow(0xffbf2e, 0.7)); pad.rotation.x = -Math.PI / 2; pad.position.set(rand(-4, 6), 0.02, rand(0, 5)); g.add(pad);
    const metal = std({ color: 0x8a8c96, roughness: 0.4, metalness: 0.7 }), dark = std({ color: 0x3a3a44, roughness: 0.5, metalness: 0.5 });
    place(10, () => pick([
      { w: 1.8, d: 1.4, build: (x, z) => { box(1.8, 1.2, 1.4, metal, x, 0.6, z); const f = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), dark); f.rotation.x = -Math.PI / 2; f.position.set(x, 1.21, z); g.add(f); } },
      { w: 2, d: 2, z: 1, build: (x, z) => { cyl(0.95, 2.2, std({ color: 0x6a4a3a, roughness: 0.8 }), x, 2.6, z, 14); for (const [a, b] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) box(0.12, 1.5, 0.12, dark, x + a, 0.75, z + b); } },
      { w: 2.4, d: 1.2, build: (x, z) => { box(2.4, 0.5, 1.2, dark, x, 0.25, z); box(2.2, 0.04, 1.0, glow(0x9ad0ff, 0.9), x, 0.52, z); } },
      { w: 0.6, d: 0.6, build: (x, z) => { cyl(0.06, 4, metal, x, 2, z, 6); box(0.12, 0.12, 0.12, glow(0xff3050, 2), x, 4.05, z); box(0.6, 0.4, 0.6, dark, x, 0.2, z); } },
    ]), 4);
    for (let i = 0; i < 4; i++) lamp(rand(-14, 14), rand(-8, 9), pick([0xff6fc0, 0xa070ff, 0x70e8ff]), 3, 12);
  }

  if (theme === 'sewer') {
    atmo = { bg: 0x050806, fog: [0x0a120c, 14, 36], hemi: [0x9aa49c, 0x20241e, 1.6], amb: [0x50584e, 0.7], moon: [0xa0ffb0, 0.35] };
    ground((x, w, h) => { for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { const v = 40 + R() * 20; x.fillStyle = `rgb(${v},${v + 6},${v})`; x.fillRect(c * 64 + (r % 2) * 32, r * 32, 62, 30); } noise(x, w, h, 3000, .1); }, [12, 10], { roughness: 0.35, metalness: 0.2 });
    const toxic = std({ color: 0x184a22, emissive: 0x2aa040, emissiveIntensity: 0.25, roughness: 0.1, transparent: true, opacity: 0.75 });
    for (const z of [rand(-6, -3), rand(3, 7)]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(36, 1.6), toxic); w.rotation.x = -Math.PI / 2; w.position.set(0, 0.015, z); g.add(w); anims.push(t => { w.material.emissiveIntensity = 0.24 + Math.sin(t * 2 + z) * 0.06; }); }
    const brick = std({ color: 0x5a4a40, roughness: 0.9, map: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#3a2e28'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { x.fillStyle = `hsl(18,25%,${22 + R() * 10}%)`; x.fillRect(c * 32 + (r % 2) * 16, r * 16, 30, 14); } }, { repeat: [10, 3] }) });
    box(40, 8, 3, brick, 0, 4, -13.5); box(3, 8, 26, brick, -18, 4, -1); box(3, 8, 26, brick, 18, 4, -1);
    const pipe = std({ color: 0x4a5a50, roughness: 0.4, metalness: 0.7 });
    for (const y of [5.2, 6.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 40, 10), pipe); p.rotation.z = Math.PI / 2; p.position.set(0, y, -11.8); g.add(p); }
    for (const x of [-4, 4, 12]) { const t = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), std({ color: 0x050605 })); t.position.set(x, 2, -11.98); g.add(t); box(2.8, 0.2, 0.3, std({ color: 0x2a2a28, metalness: 0.6 }), x, 0.7, -11.85); }
    const stone = std({ color: 0x4a4a44, roughness: 0.8 });
    place(6, () => ({ w: 1.2, d: 1.2, build: (x, z) => { box(1.2, 7, 1.2, stone, x, 3.5, z); box(1.4, 0.3, 1.4, stone, x, 0.15, z); } }), 1);
    place(6, () => pick([
      { w: 1.6, d: 0.8, build: (x, z) => { for (const s of [-1, 1]) { cyl(0.36, 1.0, std({ color: 0x3a4a2a, metalness: 0.4 }), x + s * 0.4, 0.5, z, 12); const top = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), glow(0x60ff70, 0.7)); top.rotation.x = -Math.PI / 2; top.position.set(x + s * 0.4, 1.01, z); g.add(top); } } },
      { w: 2, d: 1.4, build: (x, z) => { for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.3, 0.6)), stone); r.position.set(x + rand(-0.8, 0.8), 0.25, z + rand(-0.5, 0.5)); g.add(r); } } },
    ]));
    for (let i = 0; i < 5; i++) { const c = pick([0x60ff70, 0x60ff70, 0xffb060]); lamp(rand(-14, 14), rand(-8, 9), c, 3.2, 7); const L = lamps[lamps.length - 1]; if (L && R() < 0.5) L.flicker = true; }
  }

  if (theme === 'plaza') {
    atmo = { bg: 0x0c1020, fog: [0x101830, 22, 52], hemi: [0xc8d8ff, 0x283048, 2.6], amb: [0x8090b0, 0.8], moon: [0xe0eaff, 1.4] };
    ground((x, w, h) => { x.fillStyle = '#7a8090'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(40,50,70,.5)'; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); } x.strokeStyle = 'rgba(63,200,255,.5)'; x.lineWidth = 3; x.strokeRect(128, 128, 256, 256); }, [10, 8], { roughness: 0.25, metalness: 0.3 });
    const glass = winTex(205, 0.35, [10, 3]);
    box(40, 18, 4, std({ color: 0x9ab0d0, map: glass, emissive: 0xffffff, emissiveMap: glass, emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.6 }), 0, 9, -14);
    sign(pick(['AXIOM', 'HELIX CORP', 'VANTA', 'ORBITAL']), '#7ad8ff', 3, 9, -11.9, 9);
    for (const s of [-1, 1]) box(4, 12, 24, std({ color: 0x8a98b8, map: winTex(210, 0.4, [6, 3]), roughness: 0.15, metalness: 0.5 }), 18 * s, 6, -1);
    // hologram statue in the middle of the plaza
    const hx = rand(-3, 5), hz = rand(-1, 4);
    cyl(1.2, 0.6, std({ color: 0xd8dce8, roughness: 0.3, metalness: 0.4 }), hx, 0.3, hz, 20); solid(hx, hz, 2.2, 2.2);
    const holo = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), std({ color: 0x7ad8ff, emissive: 0x4ab8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.7, wireframe: true }));
    holo.position.set(hx, 2.4, hz); g.add(holo); anims.push((t, dt) => { holo.rotation.y += dt; holo.position.y = 2.4 + Math.sin(t * 1.5) * 0.15; });
    lamps.push({ x: hx, y: 2.2, z: hz, c: 0x7ad8ff, i: 14 });
    const planter = std({ color: 0xc8ccd8, roughness: 0.5 }), leaf = std({ color: 0x3a8a4a, roughness: 0.9 }), gl = std({ color: 0x80c8ff, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.5 });
    place(10, () => pick([
      { w: 1.6, d: 1.6, build: (x, z) => { box(1.6, 0.7, 1.6, planter, x, 0.35, z); cyl(0.1, 1.4, std({ color: 0x5a4030 }), x, 1.4, z, 6); const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), leaf); c.position.set(x, 2.3, z); g.add(c); } },
      { w: 3, d: 0.3, build: (x, z) => { box(3, 1.1, 0.12, gl, x, 0.6, z); box(3, 0.05, 0.16, glow(0x7ad8ff, 1), x, 1.15, z); } },
      { w: 0.3, d: 3, build: (x, z) => { box(0.12, 1.1, 3, gl, x, 0.6, z); box(0.16, 0.05, 3, glow(0x7ad8ff, 1), x, 1.15, z); } },
      { w: 1.4, d: 1, build: (x, z) => { box(1.4, 2, 1, std({ color: 0xe0e4ee, roughness: 0.3 }), x, 1, z); box(1.0, 0.8, 0.02, glow(0x7ad8ff, 1.2), x, 1.3, z + 0.51); } },
    ]));
    for (let i = 0; i < 4; i++) lamp(rand(-14, 14), rand(-8, 9), pick([0xd8e8ff, 0x7ad8ff]), 4.5, 14);
  }

  // inside Kessler Tower: one floor per call (opts.floor 1 to 5), each with its own look
  if (theme === 'tower') {
    const F = Math.max(1, Math.min(5, opts.floor || 1));
    const look = [null,
      { floor: '#c9c6ce', line: 'rgba(120,110,140,.35)', wall: 0xb8bcc8, trim: 0x3fe6f0, bg: 0x10141e, hemi: [0xe8ecff, 0x4a4a5a, 2.8], amb: [0x9aa0b8, 0.9], tile: 64 },
      { floor: '#3a3f4c', line: 'rgba(20,24,32,.5)', wall: 0x6a7080, trim: 0xe8ecff, bg: 0x0c1018, hemi: [0xd0d8ff, 0x2a2e3a, 2.4], amb: [0x7a8098, 0.8], tile: 128 },
      { floor: '#12161c', line: 'rgba(63,230,240,.28)', wall: 0x1e2430, trim: 0x3fe6f0, bg: 0x04060a, hemi: [0x7a9ab8, 0x10141a, 1.4], amb: [0x304050, 0.6], tile: 64 },
      { floor: '#4a3224', line: 'rgba(20,10,4,.35)', wall: 0x5a4a3e, trim: 0xffc860, bg: 0x0e0a08, hemi: [0xffe0c0, 0x3a2a20, 2.3], amb: [0x907060, 0.8], tile: 96 },
      { floor: '#0e0c10', line: 'rgba(255,40,64,.22)', wall: 0x18141c, trim: 0xff2040, bg: 0x060408, hemi: [0xffd0d8, 0x2a1418, 1.9], amb: [0x704050, 0.7], tile: 128 },
    ][F];
    atmo = { bg: look.bg, fog: [look.bg, 26, 56], hemi: look.hemi, amb: look.amb, moon: [0xffffff, 0.55] };
    ground((x, w, h) => { x.fillStyle = look.floor; x.fillRect(0, 0, w, h); noise(x, w, h, 1800, F === 1 ? .05 : .04); x.strokeStyle = look.line; x.lineWidth = 2; for (let i = 0; i <= w; i += look.tile) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } if (F === 1) { x.strokeStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(R() * w, R() * h); x.quadraticCurveTo(R() * w, R() * h, R() * w, R() * h); x.stroke(); } } }, [12, 10], { roughness: F === 1 || F === 5 ? 0.18 : 0.7, metalness: F === 1 || F === 5 ? 0.35 : 0.1 });
    if (F === 5) { const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4, 20), std({ color: 0x6a0c18, roughness: 0.95 })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.01, 0); g.add(carpet); }
    // floor-to-ceiling windows at the back, with the city lights outside
    const glassT = winTex(F === 5 ? 350 : F === 4 ? 40 : 205, 0.45, [10, 2]);
    box(40, 9, 1, std({ color: 0x8090b0, map: glassT, emissive: 0xffffff, emissiveMap: glassT, emissiveIntensity: 0.45, roughness: 0.1, metalness: 0.6 }), 0, 4.5, -13);
    for (let x = -18; x <= 18; x += 4) box(0.25, 9, 1.2, std({ color: look.wall, metalness: 0.5, roughness: 0.4 }), x, 4.5, -12.9);
    box(40, 0.06, 0.25, glow(look.trim, 0.9), 0, 0.05, -12.3);
    // side walls
    for (const sx of [-1, 1]) { box(1, 6, 30, std({ color: look.wall, roughness: 0.6, metalness: 0.2 }), 17.5 * sx, 3, -1); box(0.12, 0.1, 30, glow(look.trim, 1), 16.95 * sx, 1.2, -1); }
    sign(['', 'KESSLER · LOBBY', 'FLOOR 2 · OPERATIONS', 'FLOOR 3 · DATA', 'FLOOR 4 · EXECUTIVE', 'PENTHOUSE'][F], '#' + look.trim.toString(16).padStart(6, '0'), 2, 7.2, -12.4, 7);
  }

  // Courier Run: one hand-built street in three zones, left to right: a graffiti alley, Helix Square and a loading dock
  if (theme === 'courier') {
    atmo = { bg: 0x0a0c18, fog: [0x0e1226, 24, 54], hemi: [0xc8d0ff, 0x262a40, 2.4], amb: [0x7a80a8, 0.8], moon: [0xd8e2ff, 1.2] };
    ground((x, w, h) => { x.fillStyle = '#1a1a22'; x.fillRect(0, 0, w, h); noise(x, w, h, 3000, .08); }, [8, 8], { roughness: 0.8 });
    const zone = (x0, x1, draw, rep, o) => { const map = canvasTex(512, 512, draw, { repeat: rep }), rough = new THREE.CanvasTexture(map.image); rough.wrapS = rough.wrapT = THREE.RepeatWrapping; rough.repeat.set(...rep);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 24), std({ map, normalMap: normalFromCanvas(map.image, 2.5, rep), roughnessMap: rough, ...o })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.004, -0.5); g.add(m); return m; };
    // alley: wet, cracked asphalt with dark puddles
    zone(-17, -6, (x, w, h) => { x.fillStyle = '#2a2a30'; x.fillRect(0, 0, w, h); noise(x, w, h, 5000, .14);
      x.strokeStyle = 'rgba(10,10,14,.7)'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); let px = R() * w, py = R() * h; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - .5) * 70; py += (R() - .5) * 70; x.lineTo(px, py); } x.stroke(); }
      for (let i = 0; i < 6; i++) { const gr = x.createRadialGradient(0, 0, 4, 0, 0, 60); gr.addColorStop(0, 'rgba(6,8,14,.85)'); gr.addColorStop(1, 'rgba(6,8,14,0)'); x.save(); x.translate(R() * w, R() * h); x.scale(1 + R(), 0.6 + R() * 0.5); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 60, 0, 7); x.fill(); x.restore(); } }, [2, 4], { roughness: 0.42, metalness: 0.2 });
    // Helix Square: polished tiles that pick up the neon
    zone(-6, 6.5, (x, w, h) => { x.fillStyle = '#8a92a6'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { x.fillStyle = `hsl(222,12%,${50 + R() * 10}%)`; x.fillRect(i * 64 + 2, k * 64 + 2, 60, 60); }
      x.fillStyle = 'rgba(30,36,52,.6)'; for (let i = 0; i <= 8; i++) { x.fillRect(i * 64 - 1, 0, 2, h); x.fillRect(0, i * 64 - 1, w, 2); } noise(x, w, h, 1500, .04); }, [3, 6], { roughness: 0.18, metalness: 0.4 });
    // loading dock: stained concrete with painted bay lines
    zone(6.5, 17, (x, w, h) => { x.fillStyle = '#5a5a5e'; x.fillRect(0, 0, w, h); noise(x, w, h, 4000, .1);
      for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(20,16,12,${.2 + R() * .3})`; x.beginPath(); x.ellipse(R() * w, R() * h, 20 + R() * 40, 10 + R() * 25, R() * 3, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(240,200,40,.85)'; x.fillRect(0, h / 2 - 4, w, 8); x.fillRect(w / 2 - 4, 0, 8, h / 2); }, [2, 4], { roughness: 0.7, metalness: 0.1 });
    // hazard stripes for barricades, the dock edge and the gate frame
    const hazard = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#f0c020'; x.fillRect(0, 0, w, h); x.fillStyle = '#141414'; for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 - 16, h); x.lineTo(i * 32 - 32, h); x.fill(); } }, { repeat: [2, 1] });
    const hazM = std({ map: hazard, roughness: 0.55 });
    // ---- walls ----
    const brickT = canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#2a1a1c'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) { x.fillStyle = `hsl(${8 + R() * 10},${28 + R() * 14}%,${22 + R() * 10}%)`; x.fillRect(c * 60 + (r % 2) * 30 - 30, r * 16 + 1, 57, 14); }
      // spray tags: loose shapes and drips in neon colours
      for (let i = 0; i < 7; i++) { const c = pick(['#ff4fa8', '#3fe6f0', '#8cff3a', '#ffbf2e', '#b07aff']); x.strokeStyle = c; x.lineWidth = 5 + R() * 6; x.lineCap = 'round'; x.shadowColor = c; x.shadowBlur = 8;
        x.beginPath(); let px = R() * w, py = 40 + R() * (h - 80); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += 14 + R() * 30; py += (R() - .5) * 50; x.quadraticCurveTo(px - 10, py - 30 * R(), px, py); } x.stroke();
        x.lineWidth = 2; for (let k = 0; k < 3; k++) { const dx = px - R() * 60; x.beginPath(); x.moveTo(dx, py); x.lineTo(dx, py + 15 + R() * 30); x.stroke(); } x.shadowBlur = 0; }
      x.font = '700 44px "Pixelify Sans", sans-serif'; x.fillStyle = '#ff4fa8'; x.shadowColor = '#ff4fa8'; x.shadowBlur = 12; x.fillText('NIGHT OWL', 40 + R() * 200, 110); x.shadowBlur = 0; }, { repeat: [1, 1] });
    brickT.userData.n = normalFromCanvas(brickT.image, 2, [1, 1]);
    const brick = std({ map: brickT, roughness: 0.85 });
    box(11, 8, 1, brick, -11.5, 4, -13);                       // alley back wall
    box(1, 8, 24, brick, -17.5, 4, -0.5);                      // alley outer wall
    for (const [z0, z1] of [[-12.5, -4], [1.2, 11.5]]) { const L = z1 - z0; box(0.8, 3.2, L, brick, -6, 1.6, (z0 + z1) / 2); solid(-6, (z0 + z1) / 2, 0.8, L); } // the alley wall, with a gap the courier squeezes through
    // Helix Square: a glass tower with a big ad screen
    const glassT = winTex(210, 0.32, [8, 3]);
    box(12.5, 16, 1.2, std({ color: 0x9ab0d0, map: glassT, emissive: 0xffffff, emissiveMap: glassT, emissiveIntensity: 0.45, roughness: 0.08, metalness: 0.7 }), 0.25, 8, -13.2);
    const ads = ['HELIX CORP|BUILDING TOMORROW', 'SYNTH NOODLES|HOT 24/7', 'ORBITAL MEDIA|ALWAYS WATCHING', 'NEON SLEEP|DREAM IN COLOUR'];
    const adCv = document.createElement('canvas'); adCv.width = 512; adCv.height = 256; const adT = new THREE.CanvasTexture(adCv); adT.colorSpace = THREE.SRGBColorSpace;
    const drawAd = i => { const c = adCv.getContext('2d'), [a, b] = ads[i % ads.length].split('|'), hue = [190, 320, 40, 270][i % 4];
      const gr = c.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, `hsl(${hue},80%,18%)`); gr.addColorStop(1, `hsl(${hue + 40},80%,8%)`); c.fillStyle = gr; c.fillRect(0, 0, 512, 256);
      c.textAlign = 'center'; c.fillStyle = '#fff'; c.shadowColor = `hsl(${hue},100%,60%)`; c.shadowBlur = 18; c.font = '700 64px "Pixelify Sans", sans-serif'; c.fillText(a, 256, 120); c.font = '500 34px Inter, sans-serif'; c.fillText(b, 256, 180); c.shadowBlur = 0;
      for (let y = 0; y < 256; y += 4) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, y, 512, 1); } adT.needsUpdate = true; };
    drawAd(0); let adI = 0, adClock = 0;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), std({ map: adT, emissive: 0xffffff, emissiveMap: adT, emissiveIntensity: 1.2 })); screen.position.set(0.25, 6.5, -12.55); g.add(screen);
    box(7.4, 3.9, 0.3, std({ color: 0x14161e, metalness: 0.7 }), 0.25, 6.5, -12.75);
    anims.push((t, dt) => { adClock += dt; if (adClock > 5) { adClock = 0; drawAd(++adI); } });
    sign('HELIX SQUARE', '#7ad8ff', 0.25, 3.3, -12.5, 5);
    // loading dock: corrugated metal with two roll-up shutters
    const tinT = canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < w; i += 8) { x.fillStyle = i % 16 ? '#4a5058' : '#5c636c'; x.fillRect(i, 0, 8, h); } noise(x, w, h, 1500, .1); }, { repeat: [4, 1] });
    tinT.userData.n = normalFromCanvas(tinT.image, 3, [4, 1]);
    const tin = std({ map: tinT, roughness: 0.5, metalness: 0.6 });
    box(10.5, 8, 1, tin, 11.75, 4, -13); box(1, 8, 24, tin, 17.5, 4, -0.5);
    for (const sx of [9.2, 14]) { const shT = canvasTex(128, 256, (x, w, h) => { for (let i = 0; i < h; i += 10) { x.fillStyle = i % 20 ? '#6a6e74' : '#7a7e84'; x.fillRect(0, i, w, 10); } }); box(3.2, 4, 0.2, std({ map: shT, roughness: 0.4, metalness: 0.7 }), sx, 2, -12.45); box(3.6, 0.3, 0.3, hazM, sx, 4.1, -12.4); }
    sign('DOCK 3', '#ffbf2e', 11.6, 5.6, -12.45, 4);
    for (const [z0, z1] of [[-12.5, -3.2], [2.4, 11.5]]) { const L = z1 - z0; box(0.8, 3.2, L, tin, 6.5, 1.6, (z0 + z1) / 2); solid(6.5, (z0 + z1) / 2, 0.8, L); } // the dock fence, with the security gate between
    // ---- props ----
    // alley: dumpsters, trash bags and a steaming vent
    for (const [x, z, r] of [[-15.4, -2, 0], [-15.4, 2.2, 0], [-13.6, -10.6, 1.57]]) { const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = r; g.add(d);
      box(1.2, 1.1, 2, std({ color: 0x2a5a3a, roughness: 0.6, metalness: 0.4 }), 0, 0.55, 0, d); box(1.3, 0.1, 2.1, std({ color: 0x1a3a26 }), 0, 1.15, 0, d); solid(x, z, r ? 2 : 1.2, r ? 1.2 : 2); }
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.35 + R() * 0.15, 10, 8), std({ color: 0x14141a, roughness: 0.3 })); b.scale.y = 0.7; b.position.set(-16 + R() * 1.2, 0.25, -5 + R() * 3); g.add(b); }
    { const vent = box(1, 0.1, 1, std({ color: 0x3a3a40, metalness: 0.8 }), -11, 0.05, -3); void vent;
      const puffs = []; for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc0c8d8, transparent: true, opacity: 0.12, depthWrite: false })); p.userData.o = i / 6; g.add(p); puffs.push(p); }
      anims.push(t => { for (const p of puffs) { const k = (t * 0.25 + p.userData.o) % 1; p.position.set(-11 + Math.sin(k * 6) * 0.3, 0.2 + k * 3, -3); p.scale.setScalar(0.6 + k * 1.6); p.material.opacity = 0.16 * (1 - k); } }); }
    sign('NOODLE BAR', '#ff4fa8', -16.9, 3.4, 6, 3.2, Math.PI / 2);
    // Helix Square: hologram, planters, benches and striped barricades (cover)
    cyl(1.1, 0.6, std({ color: 0xd8dce8, roughness: 0.25, metalness: 0.5 }), 0, 0.3, 5, 20); solid(0, 5, 2.1, 2.1);
    { const holo = new THREE.Mesh(new THREE.TorusKnotGeometry(0.6, 0.16, 64, 8), std({ color: 0x7ad8ff, emissive: 0x4ab8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.75, wireframe: true })); holo.position.set(0, 2.3, 5); g.add(holo); anims.push((t, dt) => { holo.rotation.y += dt * 0.8; holo.position.y = 2.3 + Math.sin(t * 1.4) * 0.12; }); }
    for (const [x, z] of [[-4, 8.5], [4, 8.5], [-4.2, -9.5]]) { box(1.6, 0.7, 1.6, std({ color: 0xc8ccd8, roughness: 0.4 }), x, 0.35, z); const l = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), std({ color: 0x3a8a4a, roughness: 0.9 })); l.position.set(x, 1.1, z); g.add(l); solid(x, z, 1.6, 1.6); }
    for (const [x, z, w, d] of [[-1.5, -1.2, 2.4, 0.4], [3, -1.8, 0.4, 2], [-3.5, -7.5, 2.4, 0.4], [2, -8.5, 2.4, 0.4]]) { box(w, 0.9, d, hazM, x, 0.45, z); solid(x, z, w, d); }
    // dock: crate stacks and pallets
    const crateT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#6a4a2a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a2814'; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, h - 8); x.beginPath(); x.moveTo(8, 8); x.lineTo(w - 8, h - 8); x.stroke(); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, R() * h, w, 3); } });
    const crate = std({ map: crateT, roughness: 0.8 });
    for (const [x, z, n] of [[9, -7, 2], [12.5, -4, 1], [15, -8.5, 3], [15.2, 4.5, 2], [9.5, 8.5, 1]]) { for (let i = 0; i < n; i++) box(1.3, 1.3, 1.3, crate, x + (i % 2) * 0.1, 0.65 + i * 1.3, z); solid(x, z, 1.4, 1.4); }
    for (const [x, z] of [[11, 0], [8.5, 4]]) box(1.6, 0.18, 1.2, std({ color: 0x8a6a40, roughness: 0.9 }), x, 0.09, z);
    box(9.5, 0.12, 0.25, hazM, 11.75, 0.06, -12.2);
    // lights: warm alley, cool plaza, sodium dock
    lamp(-13, -6, 0xff6fb0, 3.6, 12, true); lamp(-9, 10, 0xffb070, 3.6, 12, true); lamp(-3, -10.5, 0x9fd8ff, 4.6, 14, true); lamp(4.5, 10.5, 0x9fd8ff, 4.6, 14, true);
    lamp(10, -10.5, 0xffc060, 4.2, 14, true); lamp(15.5, 9.5, 0xffc060, 4.2, 14, true);
  }

  const name = `${pick(NAMES[theme])}`;
  const kit = { box, cyl, glow, std, solid, sign, lamp: (x, z, c, h, i) => lamp(x, z, c, h, i, true), anims };
  return { group: g, boxes, lamps, atmo, name, label: LABEL[theme], kit, update: (t, dt) => anims.forEach(f => f(t, dt)) };
}

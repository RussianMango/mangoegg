// Safe places outside the bedroom: a rainy night market street and the bar off it.
import * as THREE from 'three';
import { canvasTex, blobShadow, normalFromCanvas } from './world.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NPCS } from './data.js';
import { makePerson } from './npcs.js';

const signTex = (text, c, w = 512, h = 128, font = 64) => canvasTex(w, h, (x) => {
  x.fillStyle = 'rgba(8,5,14,.92)'; x.fillRect(0, 0, w, h);
  x.strokeStyle = c; x.lineWidth = 7; x.strokeRect(7, 7, w - 14, h - 14);
  x.font = `700 ${font}px "Pixelify Sans", Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = c; x.shadowBlur = 18; x.fillStyle = '#fff'; x.fillText(text, w / 2, h / 2 + 3);
});
const glowMat = (c, i = 1.4) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
function box(w, h, d, mat, x, y, z) { const mn = Math.min(w, h, d); const geo = mn >= 0.12 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.05, mn * 0.18)) : new THREE.BoxGeometry(w, h, d); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }
function sign(scene, text, c, x, y, z, w, ry = 0) {
  const t = signTex(text, c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.15, transparent: true }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}
const winTex = (hue, dark = 0.7) => canvasTex(256, 512, (x, w, h) => {
  x.fillStyle = '#120d19'; x.fillRect(0, 0, w, h);
  for (let yy = 12; yy < h - 10; yy += 26) for (let xx = 12; xx < w - 10; xx += 22) {
    const r = Math.random();
    x.fillStyle = r < dark ? '#150f1d' : r < dark + .14 ? `hsl(${hue},70%,58%)` : r < dark + .24 ? '#ffcf8a' : '#3fe6f0';
    x.fillRect(xx, yy, 13, 15);
  }
});

// the bar regulars and Ferro use the detailed person model
export const DEX_LOOK = { skin: 0x9a6a4a, cloth: 0x18303e, shirt: 0x0e1a22, pants: 0x1a1e26, hair: 0x1a1a22, accent: 0x3fe6f0, build: 'lanky', hairStyle: 'hood', hoodie: true, visor: true, cyberArm: true, cables: true, backpack: 0x20262e, height: 1.04 };
export function makeNpc(colors) { return makePerson({ hairStyle: colors.long ? 'long' : 'short', ...colors }); }

export function createMarket() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e0b1c);
  scene.fog = new THREE.Fog(0x161230, 16, 46);
  scene.add(new THREE.HemisphereLight(0x9c98e0, 0x3a3058, 2.6));
  scene.add(new THREE.AmbientLight(0x6a6098, 0.9));
  const boxes = [];
  const solid = (x, z, w, d) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });

  // wet street: dark and glossy so the neon smears across it
  const gmap = canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#3a3646'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 4;
      for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
      for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; x.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
    }, { repeat: [16, 8] });
  // wet street: glossy, so the neon and the sky reflect in it
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({
    color: 0x55506a, roughness: 0.14, metalness: 0.35, map: gmap, normalMap: normalFromCanvas(gmap.image, 2.5, [16, 8]), envMapIntensity: 1.4,
  }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // puddles
  const pud = new THREE.MeshStandardMaterial({ color: 0x2e2846, roughness: 0.02, metalness: 0.9, emissive: 0x5a3aa0, emissiveIntensity: 0.25, envMapIntensity: 2 });
  for (const [x, z, s] of [[-8, 1.5, 1.4], [-2, 3, 1], [3.5, 0.5, 1.6], [8.5, 2.6, 1.1], [-11.5, 3.2, 0.9], [12, 0, 1.2]]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(s, 20), pud); p.rotation.x = -Math.PI / 2; p.scale.set(1, 0.6, 1); p.position.set(x, 0.012, z); scene.add(p);
  }

  // the block of buildings along the back
  const facade = winTex(285, 0.66); facade.wrapS = facade.wrapT = THREE.RepeatWrapping; facade.repeat.set(8, 2);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(32, 14, 4), new THREE.MeshStandardMaterial({ color: 0x8a82a8, map: facade, emissive: 0xffffff, emissiveMap: facade, emissiveIntensity: 0.3, roughness: 0.9 }));
  wall.position.set(0, 7, -6.5); scene.add(wall);
  const base = new THREE.Mesh(new THREE.BoxGeometry(32, 3.4, 0.3), new THREE.MeshStandardMaterial({ color: 0x1c1826, roughness: 0.8 }));
  base.position.set(0, 1.7, -4.45); scene.add(base);
  solid(0, -4.6, 32, 0.6);

  const shops = [
    { id: 'home', x: -11, text: 'HOME', c: '#a070ff', w: 2.4 },
    { id: 'guns', x: -5.2, text: 'IRON & ION', c: '#ff8a3a', w: 4.2 },
    { id: 'clothes', x: 0.6, text: 'THREADWORKS', c: '#ff4fa8', w: 4.4 },
    { id: 'bar', x: 10.2, text: 'THE LAST CALL', c: '#3fe6f0', w: 4.6 },
  ];
  for (const s of shops) {
    const col = new THREE.Color(s.c);
    // doorway or shop window
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(s.id === 'home' || s.id === 'bar' ? 1.5 : 3.2, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x120c1c, emissive: col, emissiveIntensity: s.id === 'home' ? 0.15 : 0.35, roughness: 0.1, metalness: 0.4 }));
    glass.position.set(s.x, 1.25, -4.29); scene.add(glass);
    const frame = glowMat(s.c, 1.3);
    const fw = glass.geometry.parameters.width;
    scene.add(box(fw + 0.16, 0.08, 0.08, frame, s.x, 2.44, -4.27));
    scene.add(box(0.08, 2.4, 0.08, frame, s.x - fw / 2 - 0.04, 1.2, -4.27));
    scene.add(box(0.08, 2.4, 0.08, frame, s.x + fw / 2 + 0.04, 1.2, -4.27));
    // awning
    if (s.id !== 'home') { const aw = box(fw + 1, 0.12, 1.2, new THREE.MeshStandardMaterial({ color: 0x1f1a2c, roughness: 0.6 }), s.x, 2.8, -3.75); scene.add(aw); scene.add(box(fw + 1, 0.05, 0.05, frame, s.x, 2.74, -3.15)); }
    sign(scene, s.text, s.c, s.x, 3.6, -4.25, s.w);
    const l = new THREE.PointLight(col, 9, 8, 1.5); l.position.set(s.x, 2.4, -3.2); scene.add(l);
  }
  // shop goods in the windows
  const gm = new THREE.MeshStandardMaterial({ color: 0x0c0a10, roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 4; i++) { const g = box(0.7, 0.12, 0.05, gm, -6.3 + i * 0.75, 1.0 + (i % 2) * 0.5, -4.24); g.rotation.z = -0.15; scene.add(g); }
  const rack = glowMat(0xff4fa8, 0.4);
  for (let i = 0; i < 5; i++) { const c = box(0.36, 0.6, 0.04, new THREE.MeshStandardMaterial({ color: [0x8a4dff, 0xff4fa8, 0x37e0ea, 0xffbf2e, 0x8cff3a][i], roughness: 0.8 }), -0.8 + i * 0.6, 1.25, -4.24); scene.add(c); }
  scene.add(box(3, 0.04, 0.04, rack, 0.6, 1.6, -4.23));

  // perk vending machine
  const vend = new THREE.Group(); vend.position.set(5.6, 0, -3.85);
  vend.add(box(1.3, 2.3, 0.9, new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.4, metalness: 0.5 }), 0, 1.15, 0));
  const vt = signTex('PERK-O-MAT', '#8cff3a', 512, 128, 66);
  const vsign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: vt, emissive: 0xffffff, emissiveMap: vt, emissiveIntensity: 1.2 }));
  vsign.position.set(0, 2.05, 0.46); vend.add(vsign);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), new THREE.MeshStandardMaterial({ map: canvasTex(64, 96, (x, w, h) => {
    x.fillStyle = '#0a1a10'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { x.fillStyle = ['#8cff3a', '#3fe6f0', '#ff4fa8', '#ffbf2e'][(r + c) % 4]; x.fillRect(6 + c * 19, 6 + r * 17, 13, 10); }
  }, { pixel: true }), emissive: 0xffffff, emissiveIntensity: 0.9 }));
  panel.material.emissiveMap = panel.material.map;
  panel.position.set(-0.12, 1.2, 0.46); vend.add(panel);
  vend.add(box(0.2, 0.5, 0.02, glowMat(0x8cff3a, 1), 0.47, 1.2, 0.46));
  scene.add(vend); solid(5.6, -3.85, 1.4, 1);
  const vl = new THREE.PointLight(0x8cff3a, 6, 6, 1.6); vl.position.set(5.6, 1.6, -2.8); scene.add(vl);

  // railing at the front, with the city dropping away behind it
  const rail = new THREE.MeshStandardMaterial({ color: 0x2b2736, metalness: 0.6, roughness: 0.3 });
  scene.add(box(30, 0.08, 0.08, rail, 0, 1.0, 4.7));
  scene.add(box(30, 0.05, 0.05, glowMat(0xa070ff, 1), 0, 0.55, 4.7));
  for (let i = -14; i <= 14; i += 2) scene.add(box(0.08, 1, 0.08, rail, i, 0.5, 4.7));
  for (let i = 0; i < 22; i++) {
    const w = 2 + Math.random() * 4, h = 8 + Math.random() * 22, t = winTex(Math.random() < .5 ? 190 : 300, 0.62); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 4, h / 8);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x6a6290, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45 }));
    b.position.set(-30 + i * 2.9 + Math.random(), h / 2 - 14, 14 + Math.random() * 14); scene.add(b);
  }
  // street props
  const dark = new THREE.MeshStandardMaterial({ color: 0x24202e, roughness: 0.5, metalness: 0.4 });
  const props = [[3, -3.5, 0.6, 0.6, 1], [-2.8, -3.5, 0.6, 0.6, 1], [7.6, 2.8, 2.2, 0.9, 0.9]];
  for (const [x, z, w, d, h] of props) { scene.add(box(w, h, d, dark, x, h / 2, z)); solid(x, z, w, d); }
  // Ferro's salvage stall: a cart heaped with scrap, a burning drum and the Rust Choir banner
  {
    const rust = new THREE.MeshStandardMaterial({ color: 0x6a4a36, roughness: 0.55, metalness: 0.7, normalMap: normalFromCanvas(canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},128,.25)`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }).image, 1.2) });
    const steel = new THREE.MeshStandardMaterial({ color: 0x5a5a66, roughness: 0.35, metalness: 0.9 });
    const cart = new THREE.Group(); cart.position.set(-8.6, 0, -3.55); scene.add(cart);
    cart.add(box(1.7, 0.55, 0.75, rust, 0, 0.55, 0)); cart.add(box(1.75, 0.06, 0.8, steel, 0, 0.84, 0));
    for (const sx of [-0.7, 0.7]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 14), steel); wh.position.set(sx, 0.2, 0.4); cart.add(wh); }
    const junk = [new THREE.TorusGeometry(0.12, 0.04, 6, 12), new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), new THREE.BoxGeometry(0.22, 0.12, 0.16), new THREE.IcosahedronGeometry(0.12, 0)];
    for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(junk[i % 4], i % 3 ? rust : steel); m.position.set(-0.75 + Math.random() * 1.5, 0.92 + Math.random() * 0.28, -0.3 + Math.random() * 0.6); m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); cart.add(m); }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 16, 1, true), rust); drum.position.set(-7.35, 0.4, -3.4); scene.add(drum);
    const fire = new THREE.PointLight(0xff7a2a, 7, 6, 1.6); fire.position.set(-7.35, 1.1, -3.4); scene.add(fire);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 8), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); flame.position.set(-7.35, 1.0, -3.4); scene.add(flame);
    cart.userData.fire = { fire, flame };
    sign(scene, 'RUST CHOIR', '#ff8a3a', -8.5, 2.35, -4.2, 2.3);
    solid(-8.6, -3.55, 1.8, 0.85); solid(-7.35, -3.4, 0.6, 0.6);
    var salvage = cart.userData.fire;
  }
  // Ferro himself
  const ferro = makeNpc({ skin: 0x8a5a3e, cloth: 0x7a5a30, shirt: 0x3a2a20, pants: 0x4a3a28, hair: 0xb0a898, accent: 0xff8a3a, build: 'stocky', overalls: true, beard: true, goggles: true, gloves: true, rolled: true, tattoo: true, hairStyle: 'bald', name: NPCS.ferro.name, tag: NPCS.ferro.color, height: 0.98, shoe: 0x3a2a1a });
  ferro.g.position.set(-8.6, 0, -2.85); scene.add(ferro.g); solid(-8.6, -2.85, 0.4, 0.4);
  // a parked bike
  const bike = new THREE.Group(); bike.position.set(-6, 0, 2.4); bike.rotation.y = 0.3;
  bike.add(box(1.6, 0.35, 0.35, new THREE.MeshStandardMaterial({ color: 0x2a1840, metalness: 0.7, roughness: 0.3 }), 0, 0.6, 0));
  for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 16), dark); wh.position.set(0.7 * s, 0.3, 0); bike.add(wh); }
  bike.add(box(1.62, 0.04, 0.37, glowMat(0xff4fa8, 1.2), 0, 0.45, 0));
  scene.add(bike); solid(-6, 2.4, 1.8, 0.8);
  // street lamps
  for (const [x, c] of [[-13, 0xff6fc0], [-2, 0x70e8ff], [8, 0xffb070], [13.5, 0xa070ff]]) {
    scene.add(box(0.12, 3.0, 0.12, rail, x, 1.5, 4.35));
    scene.add(box(0.5, 0.1, 0.26, glowMat(c, 1.6), x, 3.0, 4.2));
    const l = new THREE.PointLight(c, 12, 10, 1.4); l.position.set(x, 2.7, 3.9); scene.add(l);
    solid(x, 4.35, 0.3, 0.3);
  }
  // a hanging hologram over the street
  const holo = sign(scene, 'NIGHT MARKET', '#a070ff', 0, 5.6, -4.3, 6); holo.material.opacity = 0.9;

  // rain
  const N = 1800, pos = new Float32Array(N * 6), seed = [];
  for (let i = 0; i < N; i++) seed.push([Math.random() * 34 - 17, Math.random() * 10, Math.random() * 14 - 6, 9 + Math.random() * 5]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaab6ff, transparent: true, opacity: 0.38 }));
  rain.frustumCulled = false; scene.add(rain);
  const splashes = [];
  const splashMat = new THREE.MeshBasicMaterial({ color: 0xbfc8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.08, 12), splashMat.clone()); s.rotation.x = -Math.PI / 2; s.position.y = 0.02; s.userData.t = Math.random(); scene.add(s); splashes.push(s); }

  function update(dt, px, pz) {
    for (let i = 0; i < N; i++) {
      const s = seed[i]; s[1] -= s[3] * dt;
      if (s[1] < 0) { s[1] += 10; s[0] = px + Math.random() * 34 - 17; }
      const k = i * 6; pos[k] = s[0]; pos[k + 1] = s[1]; pos[k + 2] = s[2]; pos[k + 3] = s[0] + 0.03; pos[k + 4] = s[1] + 0.35; pos[k + 5] = s[2] + 0.02;
    }
    rg.attributes.position.needsUpdate = true;
    for (const s of splashes) {
      s.userData.t += dt * 2.2;
      if (s.userData.t > 1) { s.userData.t = 0; s.position.set(px + Math.random() * 24 - 12, 0.02, Math.random() * 8 - 3.6); }
      s.scale.setScalar(1 + s.userData.t * 3); s.material.opacity = 0.5 * (1 - s.userData.t);
    }
    const t = performance.now() / 1000;
    holo.position.y = 5.6 + Math.sin(t * 1.43) * 0.06;
    salvage.flame.scale.set(1 + Math.sin(t * 17) * 0.12, 1 + Math.sin(t * 11) * 0.2, 1); salvage.fire.intensity = 6 + Math.sin(t * 23) * 1.2 + Math.sin(t * 7) * 0.8;
    ferro.body.position.y = Math.sin(t * 2) * 0.008;
    { const want = Math.hypot(px - ferro.g.position.x, (pz ?? 0) - ferro.g.position.z) < 4 ? Math.atan2(px - ferro.g.position.x, (pz ?? 0) - ferro.g.position.z) : 0; let d = want - ferro.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); ferro.g.rotation.y += d * Math.min(1, dt * 3); }
  }

  const stations = [
    { id: 'mhome', label: 'Go back up to your room', at: [-11, -3.6], r: 1.0, mark: [-11, 2.8, -4] },
    { id: 'guns', label: 'Iron & Ion: guns', at: [-5.2, -3.5], r: 1.4, mark: [-5.2, 2.9, -4] },
    { id: 'clothes', label: 'Threadworks: clothing', at: [0.6, -3.5], r: 1.4, mark: [0.6, 2.9, -4] },
    { id: 'perks', label: 'Perk-O-Mat: perks', at: [5.6, -2.9], r: 1.0, mark: [5.6, 2.9, -3.6] },
    { id: 'npc:ferro', label: 'Talk to Ferro, the scrap collector', at: [-8.6, -2.1], r: 1.1, mark: [-8.6, 2.55, -2.85] },
    { id: 'bar', label: 'Enter The Last Call', at: [10.2, -3.6], r: 1.0, mark: [10.2, 2.9, -4] },
  ];
  const bounds = { minX: -14, maxX: 14.5, minZ: -4.2, maxZ: 4.4 };
  const cam = (p, tv, tl, aspect) => {
    const x = Math.max(-9, Math.min(9.5, p.x));
    tv.set(x, aspect < 0.8 ? 9.5 : 7.2, p.z + 6.6); tl.set(x, 0.9, p.z - 0.2);
    return aspect < 0.8 ? 64 : 50;
  };
  function setRainVisible(on) { rain.visible = on; for (const sp of splashes) sp.visible = on; }
  const walkArea = { minX: -13.5, maxX: 13.5, minZ: -2.4, maxZ: 3.6 };
  return { setRainVisible, scene, boxes, bounds, walkArea, stations, cam, update, speed: 3.2, spawnFromHome: [-11, -2.8], spawnFromBar: [10.2, -2.8] };
}

export function createBar() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07050c);
  scene.add(new THREE.HemisphereLight(0xb8a8e8, 0x4a3448, 3.0));
  scene.add(new THREE.AmbientLight(0x8a74a0, 1.0));
  const boxes = [];
  const solid = (x, z, w, d) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.6 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.7 });
  const wallM = new THREE.MeshStandardMaterial({ color: 0x8a78a8, roughness: 0.9, map: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#2c2238'; x.fillRect(0, 0, w, h); x.fillStyle = '#251c30'; for (let i = 0; i < w; i += 16) x.fillRect(i, 0, 8, h); }, { repeat: [8, 2] }) });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 8), new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: 0.45, metalness: 0.2, map: canvasTex(256, 256, (x, w, h) => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { x.fillStyle = (r + c) % 2 ? '#2a1c18' : '#1a1214'; x.fillRect(c * 32, r * 32, 32, 32); }
  }, { repeat: [3, 2] }) }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -0.5; scene.add(floor);
  scene.add(box(13, 3.2, 0.3, wallM, 0, 1.6, -4.5)); solid(0, -4.5, 13, 0.4);
  scene.add(box(0.3, 3.2, 8, wallM, -6.5, 1.6, -0.5)); solid(-6.5, -0.5, 0.4, 8);
  scene.add(box(0.3, 3.2, 8, wallM, 6.5, 1.6, -0.5)); solid(6.5, -0.5, 0.4, 8);
  scene.add(box(13, 0.7, 0.3, wallM, 0, 0.35, 3.5)); // low front wall, cut away for the camera
  // counter, shelves, bottles
  scene.add(box(6.4, 1.05, 0.8, wood, 0, 0.52, -2.7)); solid(0, -2.7, 6.4, 0.8);
  scene.add(box(6.5, 0.06, 0.9, darkWood, 0, 1.08, -2.7));
  scene.add(box(6.4, 0.05, 0.05, glowMat(0x3fe6f0, 1.2), 0, 0.15, -2.28));
  for (const y of [1.5, 2.1]) scene.add(box(6, 0.06, 0.35, darkWood, 0, y, -4.2));
  const bottleC = [0x3fe6f0, 0xff4fa8, 0xffbf2e, 0x8cff3a, 0xa070ff];
  for (let i = 0; i < 26; i++) { const b = box(0.1, 0.32, 0.1, glowMat(bottleC[i % 5], 0.7), -2.8 + (i % 13) * 0.46, (i < 13 ? 1.5 : 2.1) + 0.19, -4.15); scene.add(b); }
  sign(scene, 'THE LAST CALL', '#3fe6f0', 0, 2.75, -4.3, 3.6);
  for (let i = 0; i < 5; i++) { const x = -2.4 + i * 1.2; scene.add(box(0.36, 0.06, 0.36, new THREE.MeshStandardMaterial({ color: 0x5a1f3a, roughness: 0.6 }), x, 0.72, -1.95)); scene.add(box(0.07, 0.7, 0.07, darkWood, x, 0.35, -1.95)); }
  // booths and tables
  const seat = new THREE.MeshStandardMaterial({ color: 0x4a1830, roughness: 0.7 });
  scene.add(box(2.2, 0.5, 0.7, seat, -4.9, 0.25, -2.0)); scene.add(box(2.2, 0.9, 0.2, seat, -4.9, 0.7, -2.35));
  scene.add(box(1.6, 0.06, 0.9, wood, -4.9, 0.75, -1.1)); scene.add(box(0.1, 0.72, 0.1, darkWood, -4.9, 0.36, -1.1));
  solid(-4.9, -1.7, 2.2, 1.6);
  scene.add(box(1.0, 0.06, 1.0, wood, 4.6, 0.75, -1.0)); scene.add(box(0.1, 0.72, 0.1, darkWood, 4.6, 0.36, -1.0)); solid(4.6, -1.0, 1, 1);
  // jukebox
  const juke = box(0.9, 1.5, 0.6, new THREE.MeshStandardMaterial({ color: 0x2a1830, metalness: 0.4, roughness: 0.4 }), 5.7, 0.75, -3.8); scene.add(juke);
  scene.add(box(0.7, 0.7, 0.02, glowMat(0xff4fa8, 1.3), 5.7, 1.0, -3.49)); solid(5.7, -3.8, 0.9, 0.6);
  // exit door
  scene.add(box(1.4, 0.06, 0.06, glowMat(0x3fe6f0, 1.4), 0, 0.72, 3.38));
  for (const [x, z, c, i] of [[0, -2, 0x3fe6f0, 14], [-4.5, -1.2, 0xff4fa8, 12], [4.5, -1.2, 0xffb060, 12], [0, 1.2, 0xffd8b0, 10]]) { const l = new THREE.PointLight(c, i, 10, 1.3); l.position.set(x, 2.6, z); scene.add(l); }

  // the regulars
  const npcs = {
    rook: Object.assign(makeNpc({ skin: 0x6a3e2a, cloth: 0xe8e0d8, shirt: 0xe8e0d8, vest: 0x2a1a20, pants: 0x1a1418, hair: 0xd8d0c8, accent: 0xffb45a, build: 'broad', hairStyle: 'braid', beard: true, rolled: true, tattoo: true, apron: 0x1e1a1c, height: 1.06, name: NPCS.rook.name, tag: NPCS.rook.color }), { home: [0, -3.3], face: 0 }),
    juno: Object.assign(makeNpc({ skin: 0xd8a080, cloth: 0x1a0e1e, shirt: 0x5a1440, pants: 0x14101a, hair: 0xff4fa8, accent: 0xff4fa8, build: 'slim', hairStyle: 'long', coat: true, phone: true, earring: true, glasses: true, lips: 0xb02060, height: 1.02, shoe: 0x2a0a1a, name: NPCS.juno.name, tag: NPCS.juno.color }), { home: [-4.4, -1.6], face: 0.3 }),
    dex: Object.assign(makeNpc({ ...DEX_LOOK, name: NPCS.dex.name, tag: NPCS.dex.color }), { home: [4.6, -1.8], face: 0 }),
  };
  for (const k in npcs) { const n = npcs[k]; n.g.position.set(n.home[0], 0, n.home[1]); n.g.rotation.y = n.face; scene.add(n.g); }
  solid(4.6, -1.8, 0.4, 0.4);
  function update(dt, px, pz) {
    const t = performance.now() / 1000;
    for (const k in npcs) {
      const n = npcs[k], dx = px - n.g.position.x, dz = pz - n.g.position.z;
      n.body.position.y = Math.sin(t * 2 + n.home[0]) * 0.01;
      const want = Math.hypot(dx, dz) < 3.5 ? Math.atan2(dx, dz) - n.g.rotation.y : Math.sin(t * 0.4 + n.home[0]) * 0.4;
      n.head.rotation.y += (Math.max(-1, Math.min(1, Math.atan2(Math.sin(want), Math.cos(want)))) - n.head.rotation.y) * Math.min(1, dt * 4);
      if (n.tick) n.tick(dt, t);
    }
  }
  const stations = [
    { id: 'barexit', label: 'Back out to the street', at: [0, 2.9], r: 0.9, mark: [0, 1.4, 3.2] },
    { id: 'npc:rook', label: 'Talk to Rook, the bartender', at: [0, -1.9], r: 1.1, mark: [0, 2.45, -3.3] },
    { id: 'npc:juno', label: 'Talk to Juno, the fixer', at: [-3.9, -0.8], r: 1.1, mark: [-4.4, 2.45, -1.6] },
    { id: 'npc:dex', label: 'Talk to Dex, the netrunner', at: [3.9, -1.0], r: 1.1, mark: [4.6, 2.45, -1.8] },
  ];
  const bounds = { minX: -6.2, maxX: 6.2, minZ: -4.2, maxZ: 3.2 };
  const cam = (p, tv, tl, aspect) => { tv.set(p.x * 0.45, aspect < 0.8 ? 10 : 7.6, 7.2 + p.z * 0.2); tl.set(p.x * 0.6, 0.6, p.z * 0.5 - 0.6); return aspect < 0.8 ? 66 : 50; };
  const walkArea = { minX: -5.6, maxX: 5.6, minZ: -1.0, maxZ: 2.4 };
  return { scene, boxes, bounds, walkArea, stations, cam, update, speed: 2.6, npcs, spawn: [0, 2.3] };
}

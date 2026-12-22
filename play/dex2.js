// Dex, built from Nyx's own model so he matches her style: same lofted mesh, same painted pixel atlas, same rig.
// The long hair is cut to a short crop, the face is repainted as his (blonde brows, stubble, round glasses),
// the outfit is recoloured in Net Guild cyan, the crop top becomes a tee and his build is squared up through the bones.
import * as THREE from 'three';
import { COLOURWAYS, HAIRS } from './player.js';

async function loadMask(url, W, H) {
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = d[i * 4]; return m;
}

export async function dexify(P, opts = {}) {
  const info = {};
  const tex = P.mesh.material.map, cv = tex.image, W = cv.width, H = cv.height;
  const mask = await loadMask('garment-mask.png', W, H);
  const body = P.model.getObjectByName('PunkCharacter');
  const bones = body.skeleton.bones.map(b => b.name);
  const hairBones = new Set(['Hair1', 'Hair2', 'Hair3'].map(n => bones.indexOf(n)));
  const maskAt = (u, v) => mask[Math.min(H - 1, Math.max(0, Math.floor(v * H))) * W + Math.min(W - 1, Math.max(0, Math.floor(u * W)))];
  // the head loft's cross-sections, from the build script's HEAD_ROWS (reference rows -> widths)
  const S = 1.75 / (1095 - 27), GY = 1095, X0 = 428;
  const HEAD_ROWS = [[31, 408, 442], [40, 394, 455], [60, 383, 466], [85, 378, 471], [110, 376, 472], [130, 380, 467], [145, 386, 461], [158, 395, 452], [168, 405, 443], [177, 416, 434]];
  const headRing = y => {
    const iy = Math.min(177, Math.max(31, GY - y / S)); let r = HEAD_ROWS[0];
    for (let k = 0; k < HEAD_ROWS.length - 1; k++) { const p = HEAD_ROWS[k], q = HEAD_ROWS[k + 1]; if (iy >= p[0] && iy <= q[0]) { const t = (iy - p[0]) / (q[0] - p[0]); r = [iy, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; break; } }
    const rx = (r[2] - r[1]) / 2 * S; return { cx: ((r[1] + r[2]) / 2 - X0) * S, cz: 0.012 + 0.018 * Math.max(0, (iy - 135) / 42), rx, rz: rx * 1.12 };
  };
  const HEAD_TOP = (GY - 31) * S;
  const supR = (R, ang, p = 2.2) => { const ca = Math.cos(ang), sa = Math.sin(ang), k = 1 / Math.pow(Math.pow(Math.abs(ca), p) + Math.pow(Math.abs(sa), p), 1 / p); return [ca * R.rx * k, sa * R.rz * k]; };
  const headIdx = bones.indexOf('Head');
  // ---- hair: remove all of hers (cap, long back panel, crown)
  {
    const g = body.geometry, idx = g.index.array, pos = g.attributes.position, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const onBone = (i, set) => { for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.01 && set.has(si.getComponent(i, k))) return true; return false; };
    const headOnly = i => { for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === headIdx && sw.getComponent(i, k) > 0.9) return true; return false; };
    const keep = []; let cut = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, v = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
      const crown = headOnly(a) && headOnly(b) && headOnly(c) && Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) > HEAD_TOP - 0.004;
      const stray = headOnly(a) && headOnly(b) && headOnly(c) && Math.max(Math.abs(pos.getX(a)), Math.abs(pos.getX(b)), Math.abs(pos.getX(c))) > 0.1;
      const outside = i => { const y = pos.getY(i); if (y > HEAD_TOP) return true; const R = headRing(y), dx = pos.getX(i) - R.cx, dz = pos.getZ(i) - R.cz, ang = Math.atan2(dz / R.rz, dx / R.rx), [ex, ez] = supR(R, ang); return Math.hypot(dx, dz) > Math.hypot(ex, ez) + 0.004; };
      const capTri = maskAt(u, v) === 1 && (outside(a) || outside(b) || outside(c));   // her hair cap sits outside the head; the head itself stays
      if (onBone(a, hairBones) || onBone(b, hairBones) || onBone(c, hairBones) || capTri || crown || stray) { cut++; continue; }
      keep.push(a, b, c);
    }
    g.setIndex(keep); info.cutHair = cut;
    // the back of his head shows neck skin, not a mirror image of the face
    for (let i = 0; i < pos.count; i++) { if (!headOnly(i)) continue; const y = pos.getY(i), R = headRing(y); if (pos.getZ(i) < R.cz - 0.012 && y < 1.66) uv.setXY(i, 840 / 2304, 345 / 2304); }
    uv.needsUpdate = true;
    // a squarer jaw
    for (let i = 0; i < pos.count; i++) {
      if (!headOnly(i)) continue; const y = pos.getY(i); if (y > 1.6 || y < 1.49) continue;
      const k = Math.min(1, (1.6 - y) / 0.06) * 0.1, R = headRing(y);
      pos.setX(i, R.cx + (pos.getX(i) - R.cx) * (1 + k));
    }
    pos.needsUpdate = true;
  }
  // ---- his hair: a short crop lofted over the skull in her style, textured with her painted strand tile
  {
    const HAIR_ROWS = [[27, 401, 444], [39, 376, 462], [51, 369, 475], [63, 361, 481], [87, 356, 487], [111, 354, 493], [135, 352, 500]];
    const capRing = y => { const iy = Math.min(135, Math.max(27, GY - y / S)); let r = HAIR_ROWS[0];
      for (let k = 0; k < HAIR_ROWS.length - 1; k++) { const p = HAIR_ROWS[k], q = HAIR_ROWS[k + 1]; if (iy >= p[0] && iy <= q[0]) { const t = (iy - p[0]) / (q[0] - p[0]); r = [iy, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; break; } }
      const rx = (r[2] - r[1]) / 2 * S; return { cx: ((r[1] + r[2]) / 2 - X0) * S, cz: -0.012, rx, rz: rx * 1.02 }; };
    const J = 56, I = 16, YD = 1.705;                                   // the dome starts above the temples
    const bottomAt = ang => { const f = Math.sin(ang); return f > 0 ? 1.632 + 0.062 * Math.pow(f, 2.5) : 1.632 - 0.085 * Math.pow(-f, 1.5); };
    const P0 = [], UV0 = [], IX = [], COL = [];
    for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) {
      const ang = j / J * Math.PI * 2, t = i / I, yb = bottomAt(ang), front = Math.max(0, Math.sin(ang)), side = Math.abs(Math.cos(ang));
      const ytop = 1.758;
      const y = yb + (ytop - yb) * (1 - Math.pow(1 - t, 1.6));
      const yr = Math.min(y, YD), hR = headRing(yr), cR = capRing(yr);
      const blend = 0.02 + 0.42 * Math.pow(Math.min(1, Math.max(0, (y - 1.655) / 0.06)), 1.5) * (1 - 0.45 * side);   // close on the sides, fuller on top
      const R = { cx: hR.cx + (cR.cx - hR.cx) * blend, cz: hR.cz + (cR.cz - hR.cz) * blend, rx: hR.rx + (cR.rx - hR.rx) * blend + 0.004, rz: hR.rz + (cR.rz - hR.rz) * blend + 0.004 };
      let [ex, ez] = supR(R, ang, 2.2);
      if (y > YD) { const k = Math.sqrt(Math.max(0, 1 - Math.pow((y - YD) / (ytop - YD), 2))); ex *= k; ez *= k; }
      const lift = Math.pow(front, 3) * Math.sin(Math.PI * Math.min(1, t * 1.15)) * Math.min(1, Math.max(0, (y - 1.69) / 0.03));
      const x = R.cx + ex, z = R.cz + ez + 0.01 * lift - 0.008 * t;        // the front sweeps up into a quiff, the top lies back
      P0.push(x, y + 0.008 * lift, z);
      const fade = Math.min(1, Math.max(0, (y - 1.63) / 0.07)) * (1 - front) + front; COL.push(0.62 + 0.38 * fade, 0.6 + 0.4 * fade, 0.56 + 0.44 * fade);
      UV0.push((26 + Math.min(1, Math.max(0, (x + 0.13) / 0.26)) * 100 + (y - 1.63) * 60) / 1152, (60 + Math.min(1, Math.max(0, (0.12 - z) / 0.25)) * 150) / 1152);   // strands combed back over the top
    }
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const a = i * (J + 1) + j, b = a + 1, c = a + J + 1, d = c + 1; IX.push(a, c, b, b, c, d); }
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(UV0, 2)); hg.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
    const n = P0.length / 3, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); for (let k = 0; k < n; k++) { SI[k * 4] = headIdx; SW[k * 4] = 1; }
    hg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); hg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    hg.setIndex(IX); hg.computeVertexNormals();
    const hm = P.mesh.material.clone(); hm.side = THREE.DoubleSide; hm.vertexColors = true;
    const hair = new THREE.SkinnedMesh(hg, hm); hair.name = 'Dex_Hair'; hair.castShadow = hair.receiveShadow = true; hair.frustumCulled = false;
    body.parent.add(hair); hair.bind(body.skeleton, body.bindMatrix);
    hair.position.copy(body.position); hair.quaternion.copy(body.quaternion); hair.scale.copy(body.scale);
  }
  // ---- colours: Net Guild cyan on black, blonde hair
  if (!COLOURWAYS.find(c => c.id === 'netguild')) COLOURWAYS.push({ id: 'netguild', name: 'Net Guild', base: [34, 40, 44], accent: [44, 196, 206], glow: [255, 92, 196] });
  if (!HAIRS.find(c => c.id === 'dexblonde')) HAIRS.push({ id: 'dexblonde', name: 'Blonde', base: [196, 156, 86], accent: [240, 214, 150] });
  const orig = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data.slice();   // her texture before any dye
  P.setOutfit('jacket', 'pants'); P.paint('netguild', 'dexblonde');
  // his colours are his alone: take them back out so they never show in Nyx's dye shop
  for (const [list, id] of [[COLOURWAYS, 'netguild'], [HAIRS, 'dexblonde']]) { const k = list.findIndex(c => c.id === id); if (k >= 0) list.splice(k, 1); }
  P.model.traverse(o => { if (o.name === 'Pistol') o.visible = false; });
  // ---- his own face, painted from scratch over the head's front projection in her style (soft shading, blocked into pixels)
  const LENS = [[808, 212, 27, 22], [888, 212, 27, 22]];            // atlas x, y, rx, ry of his glasses
  {
    const cx = cv.getContext('2d', { willReadFrequently: true });
    // her skin tone, so his face matches the rest of the body
    let sk = [], d0 = orig; for (let y = 230; y < 320; y += 2) for (let x = 790; x < 880; x += 2) { const o = (y * W + x) * 4; if (d0[o] > d0[o + 1] && d0[o + 1] > d0[o + 2] && d0[o] - d0[o + 2] > 35) sk.push([d0[o], d0[o + 1], d0[o + 2]]); }
    sk.sort((p, q) => (p[0] + p[1] + p[2]) - (q[0] + q[1] + q[2])); const SK = sk[Math.floor(sk.length * 0.6)] || [196, 146, 112];
    const X0 = 736, Y0 = 36, X1 = 960, Y1 = 408, CX = 848;
    const layer = document.createElement('canvas'); layer.width = X1 - X0; layer.height = Y1 - Y0; const g = layer.getContext('2d');
    g.translate(-X0, -Y0);
    const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, DARK = [96, 58, 42], LIGHT = [255, 228, 200];
    const ell = (x, y, rx, ry, col, a, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, rgb(col, a)); gr.addColorStop(1, rgb(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    const solid = (x, y, rx, ry, col, a, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = rgb(col, a); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.restore(); };
    g.fillStyle = rgb(SK); g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    // form: lit from his right (the viewer's left), as in her painting
    let lg = g.createLinearGradient(752, 0, 944, 0); lg.addColorStop(0, rgb(DARK, 0.3)); lg.addColorStop(0.18, rgb(DARK, 0)); lg.addColorStop(0.6, rgb(DARK, 0.04)); lg.addColorStop(1, rgb(DARK, 0.42)); g.fillStyle = lg; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    ell(822, 140, 70, 46, LIGHT, 0.16);                                   // forehead
    ell(CX, 196, 92, 20, DARK, 0.16);                                     // brow ridge shadow under the hairline
    for (const sx of [-1, 1]) {
      ell(CX + 50 * sx, 246, 22, 13, LIGHT, sx < 0 ? 0.16 : 0.06);       // cheekbones
      ell(CX + 56 * sx, 278, 22, 28, DARK, sx < 0 ? 0.24 : 0.4);        // hollow under them
      ell(CX + 74 * sx, 318, 20, 36, DARK, 0.38, -0.5 * sx);             // the jaw turning under
    }
    // nose: a straight bridge, a broad rounded tip, nostrils and the shadow it casts
    g.fillStyle = rgb(LIGHT, 0.18); g.fillRect(842, 212, 8, 40);
    g.fillStyle = rgb(DARK, 0.42); g.fillRect(853, 214, 9, 42); g.fillStyle = rgb(DARK, 0.18); g.fillRect(834, 222, 6, 30);
    ell(846, 254, 12, 9, LIGHT, 0.3); ell(860, 262, 15, 9, DARK, 0.45);
    solid(838, 264, 4.5, 2.6, [70, 36, 30], 0.75, 0.2); solid(858, 264, 4.5, 2.6, [70, 36, 30], 0.75, -0.2);
    g.fillStyle = rgb(DARK, 0.5); g.fillRect(834, 268, 30, 4);
    g.fillStyle = rgb(DARK, 0.14); g.fillRect(845, 272, 6, 13);         // philtrum
    // mouth: a firm, thinner mouth with a straight line and a little shadow under the lower lip
    g.fillStyle = rgb([150, 92, 74], 0.55); g.beginPath(); g.moveTo(826, 291); g.quadraticCurveTo(840, 285, 848, 288); g.quadraticCurveTo(856, 285, 870, 291); g.closePath(); g.fill();
    g.strokeStyle = rgb([58, 28, 24], 1); g.lineWidth = 4; g.beginPath(); g.moveTo(824, 292); g.quadraticCurveTo(848, 294, 872, 291); g.stroke();
    ell(848, 298, 18, 4, LIGHT, 0.2); ell(848, 306, 18, 5, DARK, 0.45);
    // a square chin and jaw, and the shadow under them
    ell(846, 326, 22, 12, LIGHT, 0.12);
    lg = g.createLinearGradient(0, 336, 0, 362); lg.addColorStop(0, rgb(DARK, 0)); lg.addColorStop(1, rgb(DARK, 0.42)); g.fillStyle = lg; g.fillRect(X0, 336, X1 - X0, 40);
    // ears on the sides of the head
    for (const ex of [758, 938]) { ell(ex, 226, 7, 22, DARK, 0.28); ell(ex + (ex < CX ? 3 : -3), 224, 3, 14, LIGHT, 0.12); }
    // stubble: dark blonde flecks over the jaw, chin and upper lip
    let rs = 7;
    const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
    for (let i = 0; i < 4200; i++) {
      const ang = rnd() * Math.PI * 2, r = Math.sqrt(rnd()), x = CX + Math.cos(ang) * r * 88, y = 316 + Math.sin(ang) * r * 46;
      if (y < 276) continue; if (Math.abs(x - CX) < 24 && y > 284 && y < 300) continue;
      g.fillStyle = rgb([104, 76, 40], 0.3 + rnd() * 0.35 * (1 - r)); g.fillRect(x, y, 2, 2);
    }
    for (let i = 0; i < 260; i++) { const x = 828 + rnd() * 40, y = 274 + rnd() * 10; g.fillStyle = rgb([118, 88, 50], 0.25); g.fillRect(x, y, 2, 2); }
    // sideburns, joining his hair
    for (const [x0, x1] of [[756, 774], [922, 940]]) for (let i = 0; i < 400; i++) { const x = x0 + rnd() * (x1 - x0), y = 120 + rnd() * 120 * (1 - rnd() * 0.5); g.fillStyle = rgb([150, 114, 62], 0.45); g.fillRect(x, y, 2, 3); }
    // straight, thick blonde brows
    for (const sx of [-1, 1]) { const x0 = sx < 0 ? 778 : 860, x1 = sx < 0 ? 836 : 918;
      for (let x = x0; x < x1; x += 2) { const t = (x - x0) / (x1 - x0), yy = 174 + (sx < 0 ? -t * 3 : -(1 - t) * 3) + (sx < 0 ? (t < 0.15 ? 2 : 0) : (t > 0.85 ? 2 : 0));
        g.fillStyle = rgb([118, 86, 42], 1); g.fillRect(x, yy, 2, 8); g.fillStyle = rgb([176, 138, 76], 0.7); g.fillRect(x, yy - 1, 2, 2); } }
    // block it into pixels like her painting (4 px blocks)
    const L = g.getImageData(0, 0, layer.width, layer.height), ld = L.data, BS = 4, LW = layer.width, LH = layer.height;
    for (let by = 0; by < LH; by += BS) for (let bx = 0; bx < LW; bx += BS) {
      let r = 0, gg = 0, b = 0, n = 0; for (let y = by; y < Math.min(LH, by + BS); y++) for (let x = bx; x < Math.min(LW, bx + BS); x++) { const o = (y * LW + x) * 4; r += ld[o]; gg += ld[o + 1]; b += ld[o + 2]; n++; }
      const j = 1 + (Math.sin(bx * 12.9898 + by * 78.233) * 43758.5453 % 1) * 0.04;
      for (let y = by; y < Math.min(LH, by + BS); y++) for (let x = bx; x < Math.min(LW, bx + BS); x++) { const o = (y * LW + x) * 4; ld[o] = r / n * j; ld[o + 1] = gg / n * j; ld[o + 2] = b / n * j; }
    }
    // copy into his atlas wherever the head (or her old hair around it) was painted
    const img = cx.getImageData(0, 0, W, H), d = img.data;
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { if (mask[y * W + x] > 1) continue; const o = (y * W + x) * 4, q = ((y - Y0) * LW + (x - X0)) * 4; d[o] = ld[q]; d[o + 1] = ld[q + 1]; d[o + 2] = ld[q + 2]; }
    cx.putImageData(img, 0, 0);
    // the frames of his cyber glasses, painted on; the lenses themselves are a glowing layer added below
    cx.save(); cx.imageSmoothingEnabled = false;
    for (const [x, y, rx, ry] of LENS) { cx.strokeStyle = '#17171c'; cx.lineWidth = 7; cx.beginPath(); cx.ellipse(x, y, rx + 2, ry + 2, 0, 0, 7); cx.stroke(); }
    cx.fillStyle = '#17171c'; cx.fillRect(836, 206, 24, 6); cx.fillRect(752, 207, 30, 6); cx.fillRect(914, 207, 30, 6);
    cx.fillStyle = '#3fe6f0'; cx.fillRect(758, 208, 6, 3); cx.fillRect(932, 208, 6, 3);
    cx.restore();
    tex.needsUpdate = true;
  }
  // ---- the crop top's neckline was painted as cleavage: fill those skin pixels with the top's own fabric
  {
    const cx = cv.getContext('2d', { willReadFrequently: true }), img = cx.getImageData(0, 0, W, H), d = img.data;
    const skinO = o => orig[o] > orig[o + 1] && orig[o + 1] > orig[o + 2] && orig[o] - orig[o + 2] > 35 && orig[o] > 70;
    let n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (mask[i] !== 3 || !skinO(i * 4)) continue;
      let src = -1; for (let k = 1; k < 80 && src < 0; k++) for (const xx of [x - k, x + k]) { if (xx < 0 || xx >= W) continue; const j = y * W + xx; if (mask[j] === 3 && !skinO(j * 4) && orig[j * 4 + 1] < 70) { src = j * 4; break; } }
      if (src < 0) for (let k = 1; k < 200 && src < 0; k++) { const yy = y + k; if (yy >= H) break; const j = yy * W + x; if (mask[j] === 3 && !skinO(j * 4) && orig[j * 4 + 1] < 70) src = j * 4; }
      if (src < 0) continue; const o = i * 4; d[o] = d[src]; d[o + 1] = d[src + 1]; d[o + 2] = d[src + 2]; n++;
    }
    cx.putImageData(img, 0, 0); tex.needsUpdate = true; info.cleavage = n;
  }
  // ---- a tee under the jacket: a copy of the torso skin pushed out a few millimetres, mapped onto the crop top's fabric
  {
    const g = body.geometry, idx = g.index.array, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const torso = new Set(['Hips', 'Spine', 'Chest', 'BreastL', 'BreastR', 'Neck'].map(n => bones.indexOf(n)));
    const onTorso = i => { let w = 0; for (let k = 0; k < 4; k++) if (torso.has(si.getComponent(i, k))) w += sw.getComponent(i, k); return w > 0.85; };
    const inTee = i => { const y = pos.getY(i), x = Math.abs(pos.getX(i)); return y > 1.06 && y < 1.47 && x < 0.2 && onTorso(i) && (y < 1.36 || x < 0.16); };
    const map = new Map(), P1 = [], N1 = [], U1 = [], SI1 = [], SW1 = [], IX = [];
    const vid = i => { if (map.has(i)) return map.get(i); const k = map.size; map.set(i, k);
      const off = 0.0045; P1.push(pos.getX(i) + nor.getX(i) * off, pos.getY(i) + nor.getY(i) * off, pos.getZ(i) + nor.getZ(i) * off); N1.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      const ang = Math.atan2(pos.getX(i), pos.getZ(i)), u = 1905 + ((ang / Math.PI + 1) * 330) % 110, v = 610 + (1.47 - pos.getY(i)) / 0.41 * 140;
      U1.push(u / 2304, v / 2304); for (let c = 0; c < 4; c++) { SI1.push(si.getComponent(i, c)); SW1.push(sw.getComponent(i, c)); } return k; };
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      const uu = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, vv = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
      if (maskAt(uu, vv) !== 0 || !(inTee(a) && inTee(b) && inTee(c))) continue;
      IX.push(vid(a), vid(b), vid(c));
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(P1, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(N1, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(U1, 2));
    tg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI1, 4)); tg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW1, 4)); tg.setIndex(IX);
    const tee = new THREE.SkinnedMesh(tg, P.mesh.material); tee.name = 'Dex_Tee'; tee.castShadow = tee.receiveShadow = true; tee.frustumCulled = false;
    body.parent.add(tee); tee.bind(body.skeleton, body.bindMatrix); tee.position.copy(body.position); tee.quaternion.copy(body.quaternion); tee.scale.copy(body.scale);
    info.teeTris = IX.length / 3;
  }
  // ---- his figure, reshaped in the bind pose so every mesh moves together:
  // narrower hips, a straighter waist, slimmer legs in the cargo pants, and flat-soled boots instead of her platforms
  {
    const SOLE = 0.09, DROP = 0.05;
    const bump = (y, a, b, c) => y <= a || y >= c ? 0 : y < b ? (y - a) / (b - a) : (c - y) / (c - b);
    const shape = (x, y, z) => {
      // straight sides: squeeze each height to his target width, measured against her outline below
      const kx = widthK(y), armless = 1 - (shape.aw || 0);
      if (y > 0.95) x *= 1 - (1 - kx) * armless;
      else { const c = 0.082, ax = Math.abs(x), b = Math.min(1, (0.95 - y) / 0.07);
        const kl = legK(y), xl = Math.sign(x) * (ax > c ? c + (ax - c) * kl : ax * (1 - (1 - kl) * 0.3)), xt = x * kx;
        x = (xt * (1 - b) + xl * b) * armless + x * (1 - armless); }
      // flat seat: pull everything behind the hips in, most at the buttocks
      const seat = bump(y, 0.72, 0.9, 1.08); if (z < -0.03) z = -0.03 + (z + 0.03) * (1 - 0.55 * seat);
      if (z > 0.06) z = 0.06 + (z - 0.06) * (1 - 0.25 * bump(y, 0.7, 0.9, 1.05));   // and the front of the pelvis
      y = y < SOLE ? y * (1 - DROP / SOLE) : y - DROP;                      // the thick platform sole becomes a normal boot sole
      return [x, y, z];
    };
    const meshes = []; P.model.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
    // her outline: the widest point at each height of the body and the pants (arms left out by their bone weights)
    const armSet = new Set(['Shoulder.L', 'UpperArm.L', 'Forearm.L', 'Hand.L', 'Fingers1.L', 'Fingers2.L', 'Shoulder.R', 'UpperArm.R', 'Forearm.R', 'Hand.R', 'Fingers1.R', 'Fingers2.R'].map(n => { let k = bones.indexOf(n); if (k < 0) k = bones.indexOf(n.replace('.', '')); return k; }));
    const WB = 0.02, outline = {};
    for (const m of meshes) { if (!['PunkCharacter', 'Bottom_Pants'].includes(m.name)) continue; const pp = m.geometry.attributes.position, msi = m.geometry.attributes.skinIndex, msw = m.geometry.attributes.skinWeight;
      for (let i = 0; i < pp.count; i++) { let aw = 0; for (let c = 0; c < 4; c++) if (armSet.has(msi.getComponent(i, c))) aw += msw.getComponent(i, c); if (aw > 0.2) continue;
        const b = Math.round(pp.getY(i) / WB), x = Math.abs(pp.getX(i)); if (!(outline[b] >= x)) outline[b] = x; } }
    // his width: a straight line from the ribs down past the hips, then straight legs, much narrower than her hips
    const ribW = outline[Math.round(1.24 / WB)] || 0.16;
    const TW = Math.max(0.135, ribW);
    const target = y => y > 1.24 ? 9 : y > 0.95 ? TW + (1.24 - y) * 0.03 : y > 0.3 ? 0.148 - (0.95 - y) * 0.04 : 9;
    const widthK = y => { const b = Math.round(y / WB), cur = Math.max(outline[b] || 0, outline[b - 1] || 0, outline[b + 1] || 0); if (!cur) return 1;
      const t = target(y); let k = Math.min(1, t / cur); const fadeTop = Math.min(1, Math.max(0, (1.3 - y) / 0.06)), fadeLow = Math.min(1, Math.max(0, (y - 0.26) / 0.08)); return 1 - (1 - k) * fadeTop * fadeLow; };
    const legK = y => { const b = Math.round(y / WB), cur = Math.max(outline[b] || 0, outline[b - 1] || 0, outline[b + 1] || 0), c = 0.082; if (cur <= c + 0.01) return 1;
      const k = Math.min(1, Math.max(0.3, (target(y) - c) / (cur - c))), fadeLow = Math.min(1, Math.max(0, (y - 0.26) / 0.08)); return 1 - (1 - k) * fadeLow; };
    info.outline = { rib: +ribW.toFixed(3), hip: +(outline[Math.round(0.95 / WB)] || 0).toFixed(3), thigh: +(outline[Math.round(0.7 / WB)] || 0).toFixed(3) };

    for (const m of meshes) { const pos = m.geometry.attributes.position, msi = m.geometry.attributes.skinIndex, msw = m.geometry.attributes.skinWeight; const isBody = m === body; for (let i = 0; i < pos.count; i++) { let px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      let aw = 0; for (let c = 0; c < 4; c++) if (armSet.has(msi.getComponent(i, c))) aw += msw.getComponent(i, c); shape.aw = Math.min(1, aw); if (isBody && py > 1.42 && py < 1.53 && Math.abs(px) < 0.07) { const k = 1 + 0.25 * bump(py, 1.42, 1.48, 1.53); px *= k; pz = 0.005 + (pz - 0.005) * k; } const [x, y, z] = shape(px, py, pz); pos.setXYZ(i, x, y, z); } pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
    info.dropped = DROP;
  }
  // ---- his build through the bones: flat chest, no hip curve, broader shoulders and chest, thicker arms, a little taller
  const B = n => P.model.getObjectByName(n) || P.model.getObjectByName(n.replace('.', ''));
  const REST = {};
  for (const n of ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'Shoulder.R', 'UpperArm.L', 'UpperArm.R', 'Forearm.L', 'Forearm.R', 'Hand.L', 'Hand.R', 'Fingers1.L', 'Fingers1.R', 'Thigh.L', 'Thigh.R', 'Shin.L', 'Shin.R', 'Foot.L', 'Foot.R']) { const b = B(n); if (b) REST[n] = b.quaternion.clone(); }
  info.build = () => {
    for (const n of ['Breast.L', 'Breast.R']) { const b = B(n); if (b) b.scale.setScalar(0.2); }
    for (const n of ['Glute.L', 'Glute.R']) { const b = B(n); if (b) b.scale.setScalar(0.55); }
    const sp = B('Spine'), ch = B('Chest'), nk = B('Neck');
    if (sp) sp.scale.set(1.05, 1, 1.04);
    if (ch) ch.scale.set(1.08, 1.03, 1.08);
    if (nk) nk.scale.set(1 / 1.07, 1 / 1.03, 1 / 1.07);
    for (const n of ['Shoulder.L', 'Shoulder.R']) { const b = B(n); if (b) { if (!b.userData.p0) b.userData.p0 = b.position.clone(); b.position.x = b.userData.p0.x * 1.06; } }
    const hd = B('Head'); if (hd) hd.scale.setScalar(1.06);
    for (const n of ['UpperArm.L', 'UpperArm.R', 'Forearm.L', 'Forearm.R']) { const b = B(n); if (b) b.scale.set(1.16, 1, 1.16); }
    P.g.scale.setScalar(1.04);
    P.model.updateMatrixWorld(true);
  };
  // ---- his own body language, posed bone by bone: a square, grounded stance and a heavier, longer walk
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), mq = new THREE.Quaternion(), pw = new THREE.Quaternion();
  const point = (bn, cn, dir) => { const b = B(bn), c = B(cn); if (!b || !c) return; P.model.updateMatrixWorld(true);
    P.model.getWorldQuaternion(mq); b.getWorldPosition(va); c.getWorldPosition(vb); vb.sub(va).normalize();
    qa.setFromUnitVectors(vb, dir.clone().normalize().applyQuaternion(mq)); b.getWorldQuaternion(qb); b.parent.getWorldQuaternion(pw);
    b.quaternion.copy(pw.invert().multiply(qa.multiply(qb))); b.updateMatrixWorld(true); };
  const turn = (bn, axis, ang) => { const b = B(bn); if (!b || !ang) return; P.model.updateMatrixWorld(true); P.model.getWorldQuaternion(mq);
    const ax = axis.clone().applyQuaternion(mq); b.parent.getWorldQuaternion(pw); const local = ax.applyQuaternion(pw.clone().invert()).normalize();
    b.quaternion.premultiply(qa.setFromAxisAngle(local, ang)); b.updateMatrixWorld(true); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  info.pose = (mode = 'idle', phase = 0, look = 0) => {
    for (const n in REST) B(n).quaternion.copy(REST[n]);
    const t = phase * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
    if (mode === 'walk') {
      // long strides, knees bending on the swing, arms swinging against the legs, a slight lean and shoulder roll
      turn('Spine', X, 0.06); turn('Chest', Y, -0.12 * s); turn('Hips', Y, 0.08 * s);
      for (const side of [1, -1]) {
        const L = side > 0 ? 'L' : 'R', ph = side > 0 ? s : -s, sw = side > 0 ? c : -c;
        const thigh = V(0.05 * side, -1, 0.42 * ph).normalize(), bend = Math.max(0, sw) * 0.75 + 0.08;
        point('Thigh.' + L, 'Shin.' + L, thigh);
        point('Shin.' + L, 'Foot.' + L, V(0.03 * side, -1, thigh.z - bend).normalize());
        point('UpperArm.' + L, 'Forearm.' + L, V(0.16 * side, -1, -0.34 * ph));
        point('Forearm.' + L, 'Hand.' + L, V(0.09 * side, -1, 0.2 - 0.3 * ph));
        point('Hand.' + L, 'Fingers1.' + L, V(0.04 * side, -1, 0.1 - 0.2 * ph));
      }
      P.model.position.y = -0.012 * Math.abs(c);
    } else {
      // feet planted under the shoulders, weight a little on his right leg, arms loose, chin slightly down
      const br = Math.sin(phase * Math.PI * 2) * 0.012;                       // breathing
      turn('Hips', Z, 0.025); turn('Chest', Z, -0.02); turn('Chest', X, br); turn('Head', X, 0.06 - br); turn('Neck', Y, look * 0.4); turn('Head', Y, look * 0.6);
      point('Thigh.L', 'Shin.L', V(0.1, -1, 0.0)); point('Shin.L', 'Foot.L', V(0.04, -1, -0.03));
      point('Thigh.R', 'Shin.R', V(-0.05, -1, 0.01)); point('Shin.R', 'Foot.R', V(-0.03, -1, -0.01));
      for (const side of [1, -1]) {
        const L = side > 0 ? 'L' : 'R';
        point('UpperArm.' + L, 'Forearm.' + L, V(0.2 * side, -1, -0.03));
        point('Forearm.' + L, 'Hand.' + L, V(0.1 * side, -1, 0.14));
        point('Hand.' + L, 'Fingers1.' + L, V(0.05 * side, -1, 0.1));
      }
      P.model.position.y = 0;
    }
    P.model.updateMatrixWorld(true);
  };
  // ---- glowing lenses: copies of the face triangles under each lens, lifted off the face, lit from inside
  {
    const lc = document.createElement('canvas'); lc.width = 32; lc.height = 28; const lx = lc.getContext('2d');
    for (let y = 0; y < 28; y++) for (let x = 0; x < 32; x++) {
      const dx = (x + 0.5 - 16) / 15.5, dy = (y + 0.5 - 14) / 13.5, r = dx * dx + dy * dy; if (r > 1) continue;
      const k = 0.55 + 0.45 * (1 - y / 28), scan = y % 3 === 0 ? 0.82 : 1;
      lx.fillStyle = `rgb(${(40 + 80 * k) * scan | 0},${(200 + 50 * k) * scan | 0},${(215 + 40 * k) * scan | 0})`; lx.fillRect(x, y, 1, 1);
    }
    lx.fillStyle = 'rgba(255,255,255,0.85)'; lx.fillRect(7, 6, 6, 2); lx.fillRect(7, 8, 2, 3);
    lx.fillStyle = 'rgba(255,90,200,0.9)'; lx.fillRect(20, 19, 6, 2); lx.fillRect(20, 22, 3, 2);
    const lt = new THREE.CanvasTexture(lc); lt.magFilter = lt.minFilter = THREE.NearestFilter; lt.generateMipmaps = false; lt.colorSpace = THREE.SRGBColorSpace;
    const lm = new THREE.MeshBasicMaterial({ map: lt, transparent: true, alphaTest: 0.5, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) });
    const g = body.geometry, idx = g.index.array, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const P1 = [], U1 = [], SI1 = [], SW1 = [];
    for (let t = 0; t < idx.length; t += 3) {
      const tri = [idx[t], idx[t + 1], idx[t + 2]];
      for (const [Lx, Ly, rx, ry] of LENS) {
        const inside = tri.some(i => Math.abs(uv.getX(i) * W - Lx) < rx + 14 && Math.abs(uv.getY(i) * H - Ly) < ry + 14);
        if (!inside || tri.some(i => pos.getZ(i) < 0.02)) continue;            // front of the head only
        for (const i of tri) { const off = 0.0028; P1.push(pos.getX(i) + nor.getX(i) * off, pos.getY(i) + nor.getY(i) * off, pos.getZ(i) + nor.getZ(i) * off);
          U1.push(0.5 + (uv.getX(i) * W - Lx) / (2 * rx), 0.5 - (uv.getY(i) * H - Ly) / (2 * ry)); for (let c = 0; c < 4; c++) { SI1.push(si.getComponent(i, c)); SW1.push(sw.getComponent(i, c)); } }
      }
    }
    lt.wrapS = lt.wrapT = THREE.ClampToEdgeWrapping;
    // outside the lens the texture is transparent; clamp so stretched edges stay clear
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P1, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(U1, 2));
    lg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI1, 4)); lg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW1, 4)); lg.computeVertexNormals();
    const lens = new THREE.SkinnedMesh(lg, lm); lens.name = 'Dex_Lenses'; lens.frustumCulled = false; body.parent.add(lens); lens.bind(body.skeleton, body.bindMatrix);
    lens.position.copy(body.position); lens.quaternion.copy(body.quaternion); lens.scale.copy(body.scale);
    info.lensTris = P1.length / 9;
  }
  // ---- a long Matrix-style trench coat in place of her cropped jacket: fitted over his chest and shoulders,
  // open at the front from the chest down, hanging to mid-shin, with long sleeves, an upturned collar and a belt.
  // It is skinned to his bones so it swings with his walk.
  {
    const bi = n => { let k = bones.indexOf(n); if (k < 0) k = bones.indexOf(n.replace('.', '')); return k; };
    const inv = new THREE.Matrix4().copy(body.bindMatrix).invert();
    const joint = n => { const k = bi(n); return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(body.skeleton.boneInverses[k]).invert()).applyMatrix4(inv); };
    // measure his reshaped body, jacket and pants around the torso, in angle bins
    const NA = 40, YS = 0.03, src = ['PunkCharacter', 'Bottom_Pants', 'Dex_Tee'].map(n => P.model.getObjectByName(n)).filter(Boolean);
    const core = new Set(['Hips', 'Spine', 'Chest', 'Neck'].map(n => bones.indexOf(n)));
    const rad = new Map(), cz = new Map();
    for (const m of src) { const pp = m.geometry.attributes.position, ix = m.geometry.index ? new Set(m.geometry.index.array) : null;
      const msi = m.geometry.attributes.skinIndex, msw = m.geometry.attributes.skinWeight;
      for (let i = 0; i < pp.count; i++) { if (ix && !ix.has(i)) continue; const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i); if (y < 0.85 || y > 1.5 || Math.abs(x) > 0.3) continue;
        let cw = 0; for (let c = 0; c < 4; c++) if (core.has(msi.getComponent(i, c))) cw += msw.getComponent(i, c); if (cw < 0.9) continue;   // torso only: no arms, breasts or legs
        if (y > 1.32 && Math.abs(x) > 0.2) continue;                                     // leave the arms out
        const sy = Math.round(y / YS), a = Math.atan2(x, z - 0.0), b = (Math.round((a / (Math.PI * 2) + 1) * NA)) % NA, key = sy * NA + b, r = Math.hypot(x, z);
        if (!rad.has(key) || rad.get(key) < r) rad.set(key, r); } }
    const ringR = (y, b) => { const sy = Math.round(Math.min(1.47, Math.max(0.86, y)) / YS); let r = rad.get(sy * NA + b);
      if (r === undefined) for (let k = 1; k < 8 && r === undefined; k++) r = rad.get((sy - k) * NA + b) ?? rad.get((sy + k) * NA + b) ?? rad.get(sy * NA + (b + k) % NA) ?? rad.get(sy * NA + (b - k + NA) % NA);
      return r ?? 0.15; };
    // smooth the measured radii around each ring
    const fit = (y) => { const raw = []; for (let b = 0; b < NA; b++) raw.push(ringR(y, b)); const out = []; for (let b = 0; b < NA; b++) { let m = 0; for (let k = -2; k <= 2; k++) m = Math.max(m, raw[(b + k + NA) % NA] * (1 - Math.abs(k) * 0.03)); out.push(m); } return out; };
    const HEM = 0.36, TOP = 1.47, NR = 34, NB = 56;
    const P1 = [], U1 = [], SI1 = [], SW1 = [], IX = [];
    const push = (x, y, z, u, v, w) => { P1.push(x, y, z); U1.push(u, v); const e = Object.entries(w).filter(([, q]) => q > 0.001).sort((p, q) => q[1] - p[1]).slice(0, 4); let t = 0; for (const [, q] of e) t += q;
      for (let c = 0; c < 4; c++) { SI1.push(e[c] ? +e[c][0] : 0); SW1.push(e[c] ? e[c][1] / t : 0); } return P1.length / 3 - 1; };
    const CH = bi('Chest'), SP = bi('Spine'), HP = bi('Hips'), TL = bi('Thigh.L'), TR = bi('Thigh.R'), SL = bi('Shin.L'), SR = bi('Shin.R');
    const torsoW = y => y > 1.3 ? { [CH]: 1 } : y > 1.12 ? { [CH]: (y - 1.12) / 0.18, [SP]: 1 - (y - 1.12) / 0.18 } : y > 0.97 ? { [SP]: (y - 0.97) / 0.15, [HP]: 1 - (y - 0.97) / 0.15 } : null;
    const hipRing = fit(0.97);
    const pantsR = {}; { const pm = P.model.getObjectByName('Bottom_Pants'), pp = pm.geometry.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i); if (y > 1.02 || y < 0.4) continue; const sy = Math.round(y / YS), a = Math.atan2(x, z), b = (Math.round((a / (Math.PI * 2) + 1) * NA)) % NA, r = Math.hypot(x, z); (pantsR[sy] ||= new Array(NA).fill(0)); if (pantsR[sy][b] < r) pantsR[sy][b] = r; }
      // carry the widest point down so the coat hangs straight past the thighs, and fill empty bins
      let prev = null; for (let sy = Math.round(1.02 / YS); sy >= Math.round(0.4 / YS); sy--) { const row = pantsR[sy] || new Array(NA).fill(0); for (let b = 0; b < NA; b++) { const n = Math.max(row[b], row[(b + 1) % NA], row[(b + NA - 1) % NA]); row[b] = prev ? Math.max(n, prev[b] * 0.985) : n; } pantsR[sy] = row; prev = row; } }
    // body rings
    const grid = [];
    for (let r = 0; r <= NR; r++) {
      const t = r / NR, y = TOP + (HEM - TOP) * t, row = [];
      const gap = y > 1.3 ? 0.05 : y > 1.2 ? 0.05 + (1.3 - y) * 0.5 : y > 1.02 ? 0.1 + (1.2 - y) / 0.18 * 0.08 : 0.18 + Math.pow((1.02 - y) / (1.02 - HEM), 1.2) * 0.45;   // the front opening widens below the belt
      const R = y >= 0.97 ? fit(y) : hipRing, tt = y < 0.97 ? (0.97 - y) / (0.97 - HEM) : 0;
      for (let j = 0; j <= NB; j++) {
        const a = gap + (Math.PI * 2 - 2 * gap) * j / NB, b = (Math.round((a / (Math.PI * 2)) * NA)) % NA;
        let rr = R[b] * (1 + 0.32 * tt) + 0.012 + 0.022 * tt;                              // flares as it falls
        if (y < 1.1) { const k = Math.min(1, (1.1 - y) / 0.12); rr = Math.max(rr, ((pantsR[Math.round(Math.max(0.42, Math.min(1.02, y)) / YS)]?.[b] ?? 0) * (1.06 + 0.1 * tt) + 0.02) * k + rr * (1 - k)); }   // and clears the wide cargo pants
        if (y > 1.22) { const k = Math.min(1, (y - 1.22) / 0.16), ex = 0.175, ez = 0.11, er = 1 / Math.sqrt(Math.pow(Math.sin(a) / ex, 2) + Math.pow(Math.cos(a) / ez, 2)); rr = Math.max(rr, er * k + rr * (1 - k)); }   // squared shoulders
        const x = Math.sin(a) * rr, z = Math.cos(a) * rr * (y < 0.97 ? 1 - 0.08 * tt : 1) - 0.01 * tt;
        let w = torsoW(y);
        if (!w) { const side = Math.max(-1, Math.min(1, x / 0.11)), k = Math.min(0.85, 0.25 + tt * 0.7) * Math.abs(side);
          w = { [HP]: 1 - k }; const kk = side > 0 ? TL : TR, ss = side > 0 ? SL : SR; w[kk] = k * (1 - Math.max(0, tt - 0.6) * 0.8); w[ss] = (w[ss] || 0) + k * Math.max(0, tt - 0.6) * 0.8; }
        row.push(push(x, y, z, j / NB, 0.04 + t * 0.92, w));
      }
      grid.push(row);
    }
    for (let r = 0; r < NR; r++) for (let j = 0; j < NB; j++) { const a = grid[r][j], b = grid[r][j + 1], c = grid[r + 1][j], d = grid[r + 1][j + 1]; IX.push(a, c, b, b, c, d); }
    // the top of the shoulders, closing the coat over the shoulder line
    { const top = grid[0], cy = TOP + 0.03, mid = []; for (let j = 0; j <= NB; j++) { const k = top[j] * 3; mid.push(push(P1[k] * 0.55, cy, P1[k + 2] * 0.55 - 0.01, j / NB, 0.02, { [CH]: 1 })); }
      for (let j = 0; j < NB; j++) IX.push(mid[j], top[j], mid[j + 1], mid[j + 1], top[j], top[j + 1]); }
    // upturned collar
    { const rows = []; for (let r = 0; r <= 3; r++) { const t = r / 3, y = TOP - 0.01 + t * 0.08, row = [];
        for (let j = 0; j <= 30; j++) { const a = 0.7 + (Math.PI * 2 - 1.4) * j / 30, rr = 0.1 + t * 0.045; row.push(push(Math.sin(a) * rr, y, Math.cos(a) * rr - 0.025, 0.1 + 0.8 * j / 30, 0.005 + t * 0.03, { [CH]: 1 })); } rows.push(row); }
      for (let r = 0; r < 3; r++) for (let j = 0; j < 30; j++) { const a = rows[r][j], b = rows[r][j + 1], c = rows[r + 1][j], d = rows[r + 1][j + 1]; IX.push(a, b, c, b, d, c); } }
    // long sleeves along each arm
    for (const L of ['L', 'R']) {
      const sh = joint('UpperArm.' + L), el = joint('Forearm.' + L), wr = joint('Hand.' + L), UA = bi('UpperArm.' + L), FA = bi('Forearm.' + L);
      sh.y += 0.015; sh.x *= 0.92;
      const pts = [sh, el, wr], len1 = sh.distanceTo(el), len2 = el.distanceTo(wr), tot = len1 + len2, rows = [], NS = 18, NC = 16;
      for (let r = 0; r <= NS; r++) {
        const d = (r / NS) * tot * 1.08, onUp = d < len1, k = onUp ? d / len1 : Math.min(1.15, (d - len1) / len2), A = onUp ? sh : el, Bp = onUp ? el : wr;
        const c = A.clone().lerp(Bp, k), dir = Bp.clone().sub(A).normalize(), side = new THREE.Vector3(0, 0, 1).cross(dir).normalize(), up = dir.clone().cross(side).normalize();
        const rr = (d < 0.06 ? 0.058 - d * 0.1 : 0.05 - (d / tot) * 0.01) + (r / NS > 0.85 ? 0.005 : 0);
        const wE = Math.max(0, Math.min(1, (d - (len1 - 0.035)) / 0.07)), wH = Math.max(0, Math.min(0.6, (d - tot) / 0.03)), row = [];
        for (let j = 0; j <= NC; j++) { const a = j / NC * Math.PI * 2, o = side.clone().multiplyScalar(Math.cos(a) * rr).add(up.clone().multiplyScalar(Math.sin(a) * rr * 0.92));
          row.push(push(c.x + o.x, c.y + o.y, c.z + o.z, 0.05 + 0.9 * j / NC, 0.97 - 0.0 + (r / NS) * 0.0 + 0.0, { [UA]: 1 - wE, [FA]: wE * (1 - wH), [bi('Hand.' + L)]: wE * wH })); U1[U1.length - 1] = 1.02 + 0.3 * (r / NS); U1[U1.length - 2] = j / NC; }
        rows.push(row);
      }
      for (let r = 0; r < NS; r++) for (let j = 0; j < NC; j++) { const a = rows[r][j], b = rows[r][j + 1], c = rows[r + 1][j], d = rows[r + 1][j + 1]; IX.push(a, b, c, b, d, c); }
    }
    // the coat's own painted texture, in her blocky style: charcoal wool with Net Guild cyan piping, a belt and cuffs.
    // v from 0 to 1 is the coat body (top to hem), v from 1.02 to 1.32 the sleeves, stored in the lower part of the canvas.
    const TW = 256, TH = 640, cc = document.createElement('canvas'); cc.width = TW; cc.height = TH; const g = cc.getContext('2d');
    for (let y = 0; y < TH; y += 4) for (let x = 0; x < TW; x += 4) { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, f = n - Math.floor(n), m = Math.sin(x * 0.07 + y * 0.03) * 0.5 + 0.5;
      const L = 26 + f * 10 + m * 6; g.fillStyle = `rgb(${L},${L + 4},${L + 8})`; g.fillRect(x, y, 4, 4); }
    const bodyY = v => v * 500, CY = 0x3fe6f0;
    g.fillStyle = '#2cc4ce'; g.fillRect(0, 0, 8, 500); g.fillRect(TW - 8, 0, 8, 500);                    // piping down the front edges
    g.fillRect(0, 488, TW, 8);                                                                             // the hem
    g.fillStyle = '#101216'; g.fillRect(0, bodyY(0.5), TW, 18); g.fillStyle = '#2cc4ce'; g.fillRect(0, bodyY(0.5) + 6, TW, 3);   // belt at the waist
    g.fillStyle = '#16181c'; for (const x of [TW * 0.25, TW * 0.5, TW * 0.75]) g.fillRect(x - 2, bodyY(0.52), 4, 230);   // seams and the back vent
    g.fillStyle = '#ff5cc4'; g.fillRect(TW * 0.5 - 6, bodyY(0.08), 12, 4);                                             // a small pink stitch between the shoulders
    g.fillStyle = '#20242a'; g.fillRect(0, 500, TW, 140); for (let y = 500; y < TH; y += 4) for (let x = 0; x < TW; x += 4) { const n = Math.sin(x * 4.1 + y * 9.7) * 999, f = n - Math.floor(n); const L = 26 + f * 10; g.fillStyle = `rgb(${L},${L + 4},${L + 8})`; g.fillRect(x, y, 4, 4); }
    g.fillStyle = '#2cc4ce'; g.fillRect(0, 624, TW, 6);                                                     // cuffs
    g.fillStyle = '#16181c'; g.fillRect(0, 500, TW, 3);
    const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; ct.magFilter = ct.minFilter = THREE.NearestFilter; ct.generateMipmaps = false;
    for (let i = 1; i < U1.length; i += 2) U1[i] = 1 - (U1[i] <= 1 ? U1[i] * 500 / TH : (500 + (U1[i] - 1.02) / 0.3 * 140) / TH);
    const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(0xffffff), emissiveMap: ct, emissiveIntensity: 0.16 });
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(P1, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(U1, 2));
    cg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI1, 4)); cg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW1, 4)); cg.setIndex(IX); cg.computeVertexNormals();
    const coat = new THREE.SkinnedMesh(cg, cm); coat.name = 'Dex_Coat'; coat.castShadow = coat.receiveShadow = true; coat.frustumCulled = false;
    body.parent.add(coat); coat.bind(body.skeleton, body.bindMatrix); coat.position.copy(body.position); coat.quaternion.copy(body.quaternion); coat.scale.copy(body.scale);
    // keep only the bare-arm skin of her jacket mesh (its forearms); the jacket fabric and the chest go
    const jk = P.model.getObjectByName('Top_Jacket');
    if (jk) { const jg = jk.geometry, ji = jg.index.array, ju = jg.attributes.uv, jp = jg.attributes.position, keep = [];
      for (let t = 0; t < ji.length; t += 3) { const a = ji[t], b = ji[t + 1], c = ji[t + 2], u = (ju.getX(a) + ju.getX(b) + ju.getX(c)) / 3, v = (ju.getY(a) + ju.getY(b) + ju.getY(c)) / 3;
        if (maskAt(u, v) !== 0) continue; if (Math.min(Math.abs(jp.getX(a)), Math.abs(jp.getX(b)), Math.abs(jp.getX(c))) < 0.15) continue; keep.push(a, b, c); }
      jg.setIndex(keep); info.armSkin = keep.length / 3; }
    info.coatTris = IX.length / 3;
  }
  return info;
}

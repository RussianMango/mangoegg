// The view out of her bedroom window: a small 3D city drawn into a texture every frame,
// so the window shows depth, haze and things moving (flying cars, a train, ad screens, rain).
import * as THREE from 'three';

function winTex(hue, seed) {
  let r = seed; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#0b0814'; x.fillRect(0, 0, 64, 128);
  for (let yy = 4; yy < 124; yy += 6) for (let xx = 3; xx < 62; xx += 5) {
    const v = R(); if (v < 0.55) continue;
    x.fillStyle = v < 0.75 ? `hsl(${hue},80%,${55 + R() * 20}%)` : v < 0.9 ? '#ffd8a0' : '#9ff4ff'; x.fillRect(xx, yy, 3, 3);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t;
}
function signTex(text, c) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 256, 64);
  x.font = '700 44px "Pixelify Sans", Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = c; x.shadowBlur = 14; x.fillStyle = c; x.fillText(text, 128, 34); x.fillStyle = '#fff'; x.shadowBlur = 0; x.globalAlpha = 0.6; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createCity(renderer, W = 512, H = 320) {
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 2 });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a1850, 0.0042);
  // sky: a tall gradient dome
  const skyCv = document.createElement('canvas'); skyCv.width = 4; skyCv.height = 256; { const x = skyCv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0a0618'); g.addColorStop(0.45, '#2a1040'); g.addColorStop(0.75, '#6a2a5a'); g.addColorStop(1, '#ff7a6a'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); }
  const skyT = new THREE.CanvasTexture(skyCv); skyT.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false })); scene.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0xffe8f0, fog: false })); moon.position.set(-80, 90, -300); scene.add(moon);
  scene.add(new THREE.HemisphereLight(0x9a7ad8, 0x200a20, 1.2));

  // buildings in rows: near ones big and detailed, far ones a dense wall of lights
  let seed = 9001; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const texes = [winTex(285, 11), winTex(190, 23), winTex(320, 37), winTex(30, 51)];
  const bodyMats = texes.map(t => new THREE.MeshStandardMaterial({ color: 0x2a2040, emissive: 0xffffff, emissiveMap: t, map: t, emissiveIntensity: 1.1, roughness: 0.8 }));
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const tops = [];
  // rows: [distance, count, lowest top, highest top, min width, max width]; she lives high up, so the near roofs sit below her
  for (const [z, n, tMin, tMax, wMin, wMax] of [[-36, 8, -16, -4, 7, 12], [-70, 12, -8, 12, 9, 15], [-120, 16, 0, 40, 10, 20], [-200, 20, 10, 70, 12, 24], [-300, 24, 5, 45, 16, 30]]) {
    for (let i = 0; i < n; i++) {
      if (R() < 0.25) continue;
      const hMin = tMin + 40, hMax = tMax + 40;
      const w = wMin + R() * (wMax - wMin), h = hMin + R() * (hMax - hMin), x = (i / (n - 1) - 0.5) * (Math.abs(z) * 2.2) + (R() - 0.5) * 10;
      const m = new THREE.Mesh(geo, bodyMats[i % 4].clone()); m.material.map = m.material.emissiveMap = texes[i % 4].clone(); m.material.map.needsUpdate = true;
      m.material.map.repeat.set(w / 8, h / 16); m.material.emissiveMap = m.material.map;
      m.scale.set(w, h, w * 0.8); m.position.set(x, h / 2 - 40 - 20, z + (R() - 0.5) * 12); m.scale.y = h + 40; scene.add(m);
      tops.push([x, h - 40 + 1, m.position.z]); m.position.y = h - 40 - (h + 40) / 2;
      if (R() < 0.3) { const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 8, 4), new THREE.MeshBasicMaterial({ color: 0x110a18 })); ant.position.set(x, h - 40 + 4, m.position.z); scene.add(ant); tops.push([x, h - 40 + 8, m.position.z]); }
    }
  }
  // neon signs and ad screens on the near buildings
  const signs = [['NOODLE', '#ff4fa8'], ['HELIX', '#3fe6f0'], ['ORBITAL', '#ffbf2e'], ['24H', '#8cff3a'], ['VANTA', '#a070ff']];
  signs.forEach(([t, c], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: signTex(t, c), transparent: true, depthWrite: false, fog: false })); m.position.set(-60 + i * 30 + (R() - 0.5) * 8, -2 + R() * 12, -64); scene.add(m); m.userData.flick = R() < 0.4; signs[i] = m; });
  const adCv = document.createElement('canvas'); adCv.width = 128; adCv.height = 72; const adT = new THREE.CanvasTexture(adCv); adT.colorSpace = THREE.SRGBColorSpace;
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(22, 12.4), new THREE.MeshBasicMaterial({ map: adT, fog: false })); ad.position.set(14, 4, -66); scene.add(ad);
  const ADS = [['DRINK NEON', '#ff4fa8', '#1a0420'], ['HELIX: YOUR LIFE, BETTER', '#3fe6f0', '#041820'], ['NIGHT RAID ARCADE', '#ffd060', '#1a1004'], ['RENT A DRONE', '#8cff3a', '#061a04']];
  function drawAd(i, t) { const x = adCv.getContext('2d'), [txt, fg, bg] = ADS[i]; x.fillStyle = bg; x.fillRect(0, 0, 128, 72); x.fillStyle = fg; x.globalAlpha = 0.25; for (let k = 0; k < 6; k++) x.fillRect(0, (k * 14 + t * 30) % 72, 128, 3); x.globalAlpha = 1; x.font = '700 13px "Pixelify Sans", Inter, sans-serif'; x.textAlign = 'center'; x.fillText(txt, 64, 40); x.strokeStyle = fg; x.strokeRect(2, 2, 124, 68); adT.needsUpdate = true; }
  // blinking red lights on the rooftops
  const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff2040, fog: false });
  const blinks = tops.filter(() => R() < 0.35).map(([x, y, z]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 4), blinkMat); m.position.set(x, y, z); m.userData.p = R() * 6; scene.add(m); return m; });
  // flying cars in lanes at different heights and depths, both directions
  const cars = [];
  const carBody = new THREE.MeshStandardMaterial({ color: 0x2a2a38, metalness: 0.7, roughness: 0.3 });
  const head = new THREE.MeshBasicMaterial({ color: 0xfff4d8 }), tail = new THREE.MeshBasicMaterial({ color: 0xff3050 });
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group(); c.add(new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 1.4), carBody));
    const dir = i % 2 ? 1 : -1;
    for (const s of [-0.5, 0.5]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.3), dir > 0 ? head : tail); h.position.set(1.55, 0, s); c.add(h); const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.3), dir > 0 ? tail : head); t2.position.set(-1.55, 0, s); c.add(t2); }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.2), new THREE.MeshBasicMaterial({ color: [0x3fe6f0, 0xff4fa8, 0xa070ff][i % 3], transparent: true, opacity: 0.7 })); under.rotation.x = Math.PI / 2; under.position.y = -0.5; c.add(under);
    const lane = i % 4, z = -22 - lane * 18 - R() * 6, y = -8 + lane * 6 + R() * 4;
    c.position.set((R() - 0.5) * 160, y, z); c.userData = { v: dir * (14 + R() * 10), span: 90 + Math.abs(z) }; scene.add(c); cars.push(c);
  }
  // an elevated train that crosses every so often
  const rail = new THREE.Mesh(new THREE.BoxGeometry(400, 0.6, 1.5), new THREE.MeshStandardMaterial({ color: 0x14101c })); rail.position.set(0, -18, -60); scene.add(rail);
  for (let i = -6; i <= 6; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 22, 1.2), rail.material); p.position.set(i * 30, -29, -60); scene.add(p); }
  const train = new THREE.Group(); const tw = winTex(50, 77); tw.repeat.set(10, 1);
  for (let k = 0; k < 5; k++) { const car = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 2.2), new THREE.MeshStandardMaterial({ color: 0xc8ccd8, emissive: 0xffffff, emissiveMap: tw, emissiveIntensity: 0.9, map: tw })); car.position.x = k * 11.5; train.add(car); }
  train.position.set(-300, -16.4, -60); scene.add(train); let trainT = 4;
  // drones: blinking specks drifting around
  const drones = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), new THREE.MeshBasicMaterial({ color: 0x9ff4ff })); m.position.set((R() - 0.5) * 80, -4 + R() * 30, -20 - R() * 40); m.userData = { a: R() * 6, r: 4 + R() * 8, p: R() * 6 }; m.userData.o = m.position.clone(); scene.add(m); return m; });
  // rain streaks right in front of the window
  const N = 260, pos = new Float32Array(N * 6), seeds = [];
  for (let i = 0; i < N; i++) seeds.push([(R() - 0.5) * 16, R() * 12 - 6, -3 - R() * 10, 18 + R() * 10]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc8b8ff, transparent: true, opacity: 0.35, fog: false })); rain.frustumCulled = false; scene.add(rain);
  // haze glow over the streets far below
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(600, 60), new THREE.MeshBasicMaterial({ color: 0xff4fa8, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); haze.position.set(0, -30, -120); scene.add(haze);

  const camera = new THREE.PerspectiveCamera(46, W / H, 0.5, 900);
  let t = 0, adI = 0, adT0 = 0, rainOn = true;
  function update(dt, ox = 0, oy = 0) {
    t += dt;
    camera.position.set(ox * 3, 2 + oy * 1.5, 0); camera.lookAt(ox * 1.5, 1, -100);
    for (const c of cars) { c.position.x += c.userData.v * dt; if (Math.abs(c.position.x) > c.userData.span) c.position.x = -Math.sign(c.userData.v) * c.userData.span; c.rotation.y = c.userData.v > 0 ? 0 : Math.PI; c.position.y += Math.sin(t * 1.3 + c.position.z) * 0.01; }
    for (const b of blinks) b.visible = Math.sin(t * 2.2 + b.userData.p) > 0.6;
    for (const d of drones) { const u = d.userData; d.position.set(u.o.x + Math.cos(t * 0.3 + u.a) * u.r, u.o.y + Math.sin(t * 0.7 + u.p) * 1.2, u.o.z + Math.sin(t * 0.3 + u.a) * u.r * 0.4); d.visible = Math.sin(t * 6 + u.p) > -0.3; }
    for (const s of signs) if (s.userData.flick) s.visible = Math.sin(t * 13 + s.position.x) > -0.85 || Math.sin(t * 0.6 + s.position.x) > 0;
    if (t - adT0 > 5) { adT0 = t; adI = (adI + 1) % ADS.length; }
    drawAd(adI, t);
    trainT -= dt; if (trainT <= 0) { train.position.x += 55 * dt; if (train.position.x > 300) { train.position.x = -320; trainT = 14 + Math.random() * 10; } }
    rain.visible = rainOn;
    if (rainOn) for (let i = 0; i < N; i++) { const s = seeds[i]; s[1] -= s[3] * dt; if (s[1] < -6) s[1] += 12; const k = i * 6; pos[k] = s[0] + camera.position.x; pos[k + 1] = s[1] + camera.position.y; pos[k + 2] = s[2]; pos[k + 3] = pos[k] - 0.05; pos[k + 4] = pos[k + 1] + 0.6; pos[k + 5] = s[2]; }
    rg.attributes.position.needsUpdate = true;
  }
  function render() {
    const prev = renderer.getRenderTarget(), tm = renderer.toneMapping;
    renderer.setRenderTarget(rt); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.render(scene, camera); renderer.setRenderTarget(prev); renderer.toneMapping = tm;
  }
  return { rt, scene, camera, texture: rt.texture, update, render, setRain: on => { rainOn = on; } };
}

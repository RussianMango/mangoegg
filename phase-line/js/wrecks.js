// What becomes of a destroyed vehicle: ammunition fires, turrets thrown into the air, paint and tyres burning
// away, and the parts that end up lying around it. The rules say how each one ends; the rest follows from its number,
// so everyone in the battle sees the same wreck.
import * as THREE from 'three';
import { UNITS, VENTS } from './data.js'; import { angDiff } from './sim.js'; import { loose, ring } from './vehicles.js';
const S = 1.18, G = 20, CAP = 170, TAU = Math.PI * 2, R = Math.random, rr = (a, b) => a + (b - a) * R(), ease = (a, b, t) => a + (b - a) * Math.min(1, t);
const dice = seed => { let s = Math.imul(seed + 77, 2654435761) >>> 0; const f = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; f(); f(); return f; };
const euler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

export class Wrecks {
  constructor(view, mat) { this.view = view; this.list = []; this.bits = {}; this.dirty = false;
    for (const k in loose) { const m = this.bits[k] = new THREE.InstancedMesh(loose[k](), mat, CAP); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; view.scene.add(m); } }
  clear() { for (const w of this.list) this.drop(w); this.list = []; this.dirty = true; }
  drop(w) { this.view.drop(w.o); if (w.T) this.view.scene.remove(w.o.turret); this.dirty = true; }

  // fresh: it has just been hit, so the whole end is played out. Otherwise it has been lying here for a while.
  add(e, fresh) { const { view, view: { fx, map } } = this, D = UNITS[e.type], air = !!D.alt, kind = air ? 0 : e.k | 0, r = dice(e.id), v = fresh && view.v.get(e.id), o = view.model(e.type, null, true), W = o.own.wear.value, y = map.surface(e.x, e.z);
    const w = { id: e.id, o, D, kind, r, air, fall: air && fresh, vy: 0, x: e.x, z: e.z, t: fresh ? 0 : 90, burn: fresh ? .1 : 9, goal: kind === 3 ? .36 : 1.12, bits: [], small: D.role === 'uav' }; this.list.push(w); this.dirty = true;
    o.g.position.set(e.x, air ? v?.y ?? y + D.alt : y - .12, e.z); if (air) o.g.rotation.y = -e.a; else view.pose(o.g.quaternion, e.a, view.normal(e.x, e.z)); if (o.turret) o.turret.rotation.y = -angDiff(e.a, e.ta); view.scene.add(o.g);
    if (v?.own) { for (const [a, b] of [[o.own, v.own], [o.own2, v.own2]]) if (a && b) a.marks.value.forEach((m, i) => m.copy(b.marks.value[i])); } else o.own.marks.value[0].set(r() * 2 - 1, 1.15, (r() < .5 ? -1 : 1) * view.wide(o), .6);
    if (air) { if (fresh) fx.boom(e.x, e.z, w.small ? 2.5 : 6, o.g.position.y); else this.crash(w, false); return; }
    const side = v?.own?.wear.value.z || (kind !== 3 && r() < (kind === 2 ? .9 : .5) || kind === 3 && r() < .7 ? (r() < .5 ? -1 : 1) : 0); if (D.move === 'track' && side && !D.fixed) { W.z = side; view.belt(o, side); }
    o.body.rotation.x = side * .045 + (r() - .5) * .07; o.body.rotation.z = (r() - .5) * .07; w.droop = kind === 1 ? 0 : .05 + r() * .09;
    const big = D.role === 'tank', wait = .7 + r() * 1.9; if (kind === 1 && o.turret) this.toss(w, fresh ? wait : 0); else if (kind === 2) { if (o.turret) { o.turret.position.x += (r() - .5) * 1.3; o.turret.position.z += (r() - .5) * 1.5; o.turret.rotation.set((r() - .5) * .5, o.turret.rotation.y + (r() - .5) * 2, (r() - .5) * .3); this.hole(w); } } if (kind !== 1) this.scatter(w, [3, 0, 11, 1][kind], fresh);
    if (!fresh) { fx.scorch(e.x, e.z, kind === 3 ? 3.5 : 6.5); return; }
    if (kind === 3) { fx.boom(e.x, e.z, 5); fx.fire(e.x, e.z, y, 14, .55); return; }
    fx.boom(e.x, e.z, kind === 2 ? 15 : kind === 1 ? 7 : big ? 11 : 9.5); fx.fire(e.x, e.z, y, 44, big ? 1.7 : 1.2); fx.scorch(e.x, e.z, 7);
    if (kind === 1) w.jet = { at: 0, end: wait, x: 0, k: 1.25 }; else if (kind === 0) { if (VENTS.has(D.look)) w.jet = { at: .5, end: 6.5, x: -2, k: 1.1 }; else if (big || r() < .4) w.jet = { at: .8, end: 3.4, x: 0, k: .8 };
      for (let i = 0, n = big ? 4 : 2; i < n; i++) fx.after(1 + i * (.6 + R() * 2.4), () => { fx.boom(e.x + rr(-1, 1), e.z + rr(-1, 1), big ? 4.5 : 3.2); view.cook?.(e.x, e.z, 'pop'); }); } }

  hole(w) { const m = new THREE.Mesh(ring(), w.o.mat); m.position.set(...w.o.L.seat); m.receiveShadow = true; w.o.body.add(m); }
  // The turret goes up with the ammunition, tumbles, and comes down somewhere close by.
  toss(w, wait) { const { o, r } = w, { map } = this.view, a = r() * TAU, d = 5 + r() * 5.5, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, u = r(), flip = u < .55 ? Math.PI + (r() - .5) * .3 : u < .8 ? (r() < .5 ? 1.8 : -1.8) : (r() - .5) * .4, roof = Math.min(1.5, Math.max(.65, (o.L.muzzle?.[1] || .4) * 2 + .1));
    w.T = { wait, turns: 1 + (r() * 2 | 0), axis: new THREE.Vector3(r() - .5, (r() - .5) * .6, r() - .5).normalize(), v: 15 + r() * 6, end: new THREE.Vector3(x, map.surface(x, z) + S * (u < .55 ? roof - .12 : u < .8 ? 1.05 : -.1), z), q1: euler(flip, r() * TAU, (r() - .5) * .16) };
    if (!wait) { this.launch(w); this.land(w, false); this.scatter(w, 6, false); } }
  launch(w) { const { scene } = this.view, T = w.T, t = w.o.turret; w.o.g.updateWorldMatrix(true, true); scene.attach(t); T.p0 = t.position.clone(); T.q0 = t.quaternion.clone(); T.t = 0; T.time = (T.v + Math.sqrt(T.v ** 2 + 2 * G * Math.max(0, T.p0.y - T.end.y))) / G; this.hole(w); }
  land(w, fresh) { const T = w.T, t = w.o.turret, { fx } = this.view; T.down = true; t.position.copy(T.end); t.quaternion.copy(T.q1); fx.scorch(T.end.x, T.end.z, 2.6); if (fresh) { fx.puff(T.end.x, T.end.z, 2.2); fx.kick(T.end.x, T.end.z, .5); fx.fire(T.end.x, T.end.z, T.end.y - .6, 16, .5); this.view.thud?.(T.end.x, T.end.z); } }
  // Wheels, plates and scrap thrown clear.
  scatter(w, n, fresh, only) { const { map } = this.view, { r } = w; for (let i = 0; i < n; i++) { const a = r() * TAU, d = 3.4 + r() * (w.kind === 2 ? 10 : 5.5), x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, k = only || (r() < .3 && !w.D.fixed ? 'wheel' : r() < .55 ? 'plate' : 'scrap'), v = 6 + r() * 9; w.bits.push({ k, x0: w.x, z0: w.z, y0: map.surface(w.x, w.z) + 1.4, x, z, y: map.surface(x, z), v, T: v * 2 / G + .12, t: fresh ? 0 : 9, yaw: r() * TAU, tilt: (r() - .5) * .3, spin: 1 + (r() * 3 | 0), s: only ? 1.15 : .8 + r() * .45 }); } this.dirty = true; }
  crash(w, fresh) { const { fx, map } = this.view, y = map.ground(w.x, w.z), { o } = w; w.fall = false; o.g.position.y = y + (w.small ? .1 : .2); o.body.rotation.z = -.12; o.body.rotation.x = (w.r() - .5) * .5; if (o.rotor) o.rotor.visible = false; if (o.tail) o.tail.visible = false; if (!w.small) { this.scatter(w, 3, fresh, 'blade'); this.scatter(w, 4, fresh); fx.scorch(w.x, w.z, 6); }
    if (fresh) { fx.boom(w.x, w.z, w.small ? 3 : 11); if (!w.small) { fx.fire(w.x, w.z, y, 45, 1.5); this.view.gore?.blast(w.x, w.z, 9); } this.view.cook?.(w.x, w.z, w.small ? 'pop' : 'fuel'); } }

  update(dt, sim, live) { const { view, view: { fx, map } } = this, known = new Map((sim.wrecks || []).map(w => [w.id, w])), have = new Set(this.list.map(w => w.id)); let airs = this.list.filter(w => w.air && !w.sink).length;
    for (const w of known.values()) if (!have.has(w.id) && !live.has(w.id)) this.add(w, false); // anyone joining late sees them too
    for (const w of this.list) { const { o } = w, g = o.g; w.t += dt; view.detail(o);
      if (w.fall) { w.vy -= 15 * dt; g.position.y += w.vy * dt; g.rotation.y += dt * (w.small ? 5 : 7); o.body.rotation.z -= dt * .4; if (o.rotor) o.rotor.rotation.y += dt * 14; if (R() < .7) fx.trail(g.position.x, g.position.y, g.position.z, w.small ? .7 : 1.5, true); if (g.position.y < map.ground(w.x, w.z) + .4) this.crash(w, true); }
      // Fire eats the paint, then the canvas and the tyres, and the wheels sink onto their rims.
      if (w.burn < w.goal && !w.fall) w.burn = Math.min(w.goal, w.burn + dt / (w.kind === 1 || w.kind === 2 ? 11 : w.kind === 3 ? 40 : 19)); else if (w.burn > 5) w.burn = w.goal; const done = w.burn >= w.goal && !w.fall, W = o.own.wear.value; W.x = w.burn; W.y = w.t < 60 ? Math.min(1, w.t * .5) * (1 - w.t / 60) : 0; o.own.droop.value = (w.droop || 0) * Math.min(1, w.burn / w.goal);
      if (w.kind !== 3) { if (!w.air) o.body.position.y = -o.L.sag * Math.min(1, Math.max(0, w.burn - .5) * 1.8); if (done && !o.bones) { o.bones = true; o.near = null; } }
      const T = w.T; if (T && !T.down) { if (T.t == null) { if ((T.wait -= dt) <= 0) { const y = map.surface(w.x, w.z); this.launch(w); fx.boom(w.x, w.z, 13, y + .8); fx.light(w.x, y + 4, w.z, 1500, .6); view.cook?.(w.x, w.z, 'ammo'); this.scatter(w, 6, true); w.jet = { at: w.t, end: w.t + 2.2, x: 0, k: 1 }; } }
        else { T.t += dt; const q = Math.min(1, T.t / T.time), t = o.turret; if (q >= 1) this.land(w, true); else { t.position.lerpVectors(T.p0, T.end, q); t.position.y = T.p0.y + T.v * T.t - G / 2 * T.t * T.t; t.quaternion.copy(T.q0).slerp(T.q1, q).premultiply(new THREE.Quaternion().setFromAxisAngle(T.axis, TAU * T.turns * q)); fx.trail(t.position.x, t.position.y, t.position.z, 1.5, true); } } }
      const J = w.jet; if (J && w.t > J.at) { if (w.t > J.end) w.jet = null; else { const y = map.surface(w.x, w.z) + 2.1, f = Math.min(1, (w.t - J.at) * 4, (J.end - w.t) * 2 + .25), c = new THREE.Vector3(J.x, 0, 0).applyQuaternion(g.quaternion).applyAxisAngle(new THREE.Vector3(0, 1, 0), J.x ? o.turret?.rotation.y || 0 : 0); for (let i = 0, n = Math.min(4, Math.ceil(dt * 55)); i < n; i++) fx.p(w.x + c.x + rr(-.4, .4), y, w.z + c.z + rr(-.4, .4), rr(-1.2, 1.2), rr(16, 30) * J.k * f, rr(-1.2, 1.2), rr(.25, .55), 1.1 * J.k, 3.1 * J.k * f, [4.2, 1.9, .5], [1.1, .18, .02], .62, 1, 1.6); if (R() < dt * 26) fx.p(w.x + c.x, y + 7, w.z + c.z, 1, rr(6, 11), .5, rr(2.5, 4), 2.2, 8, [.06, .05, .045], [.2, .18, .17], .45, 0, .5); if (R() < dt * 9) fx.light(w.x, y, w.z, 260 * f, .22); } }
      const at = known.get(w.id); if (at) { w.x = ease(w.x, at.x, dt * 8); w.z = ease(w.z, at.z, dt * 8); g.position.set(w.x, map.surface(w.x, w.z) - .12, w.z); } else if (w.id && !w.air && w.t > 6) w.sink = (w.sink || 0) + dt; if (w.air && airs > 14) { w.sink = (w.sink || 0) + dt; airs--; }
      if (w.sink) { const d = dt * .35 * (w.sink > .1 ? 1 : 0) * Math.min(1, w.sink); g.position.y -= d; if (T?.down) o.turret.position.y -= d; for (const b of w.bits) b.y -= d; this.dirty = true; }
      if (w.t > 12 && w.t < (w.kind === 3 ? 90 : 420) && !w.fall && !w.small && R() < dt * (w.t < 160 ? w.kind === 3 ? 1.2 : 2.6 : 1)) fx.p(w.x, map.surface(w.x, w.z) + 1.8, w.z, 1.2, 2.4, .5, 5, .9, 5.5, [.09, .085, .08], [.3, .28, .27], .3, 0, .2);
      for (const b of w.bits) if (b.t < b.T) { b.t += dt; this.dirty = true; } }
    this.list = this.list.filter(w => { if ((w.sink || 0) < 9) return true; this.drop(w); return false; }); if (this.dirty) this.lay(); }
  lay() { const M = new THREE.Matrix4(), P = new THREE.Vector3(), n = {}; this.dirty = false; for (const k in this.bits) n[k] = 0;
    for (const w of this.list) for (const b of w.bits) { if (n[b.k] >= CAP) continue; const q = Math.min(1, b.t / b.T), h = q < 1 ? b.v * b.t - G / 2 * b.t * b.t + (b.y0 - b.y) * (1 - q) : 0; P.set(b.x0 + (b.x - b.x0) * q, b.y + Math.max(0, h), b.z0 + (b.z - b.z0) * q); M.compose(P, euler(b.tilt + (1 - q) * TAU * b.spin, b.yaw, b.tilt * .7 + (1 - q) * 5), new THREE.Vector3(b.s, b.s, b.s)); this.bits[b.k].setMatrixAt(n[b.k]++, M); }
    for (const k in this.bits) { const m = this.bits[k]; m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; } }
}

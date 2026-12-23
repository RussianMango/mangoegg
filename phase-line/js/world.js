// The landscape: terrain, crops, trees, water, buildings, sky, plus the fog-of-war and front-line shading.
import * as THREE from 'three';
import { MAP, HALF, CELL, N, WORLD, WH, WN, WATER, BRIDGE, BASES, noise, smooth, lerp, clamp, rng } from './map.js';
import { FOG_N, LAND_N } from './sim.js';
import { house, trees, Kit } from './models.js'; import { MOODS } from './places.js';

export const shared = { fogMap: { value: null }, landMap: { value: null }, trenchMap: { value: null }, time: { value: 0 } };
export const BLUE = new THREE.Color('#3fa9ff'), RED = new THREE.Color('#ff4a38');

// Adds fog of war to a material; optionally camouflage, wind sway, terrain grain and the front line.
// `own` holds the values that differ per vehicle: how far each side has rolled, barrel recoil, paint scheme.
export const parts = (camo = 0) => ({ roll: { value: new THREE.Vector2() }, kick: { value: 0 }, scheme: { value: camo } }), still = parts();
export function dress(mat, { fow = true, camo = false, sway = false, ground = false, water = false } = {}, own = still) {
  mat.customProgramCacheKey = () => [fow, camo, sway, ground, water].join();
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { fogMap: shared.fogMap, landMap: shared.landMap, uTime: shared.time, trenchMap: shared.trenchMap, uRoll: own.roll, uKick: own.kick, uScheme: own.scheme });
    s.vertexShader = 'varying vec3 vW; varying vec3 vO; uniform float uTime;\n' + (camo ? 'attribute float camo; attribute vec4 part; uniform vec2 uRoll; uniform float uKick; varying float vCamo; varying vec3 vBelt;\n' : '') + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vO=position; ${camo ? `vCamo=camo; { float ro=position.z<0.?uRoll.x:uRoll.y; vBelt=vec3(0.);
        if(part.w>4.5){ float an=uTime*part.z; vec2 q=transformed.yz; transformed.yz=mat2(cos(an),sin(an),-sin(an),cos(an))*q; }
        else if(part.w>3.5){ float an=uTime*part.z; vec2 q=transformed.xz-part.xy; transformed.xz=part.xy+vec2(q.x*cos(an)-q.y*sin(an),q.x*sin(an)+q.y*cos(an)); }
        else if(part.w>2.5) transformed.x-=uKick*part.x;
        else if(part.w>1.5) vBelt=vec3(1.,position.y>part.x?-ro:ro,0.);
        else if(part.w>.5){ float an=-ro/part.z; vec2 q=transformed.xy-part.xy; transformed.xy=part.xy+vec2(q.x*cos(an)-q.y*sin(an),q.x*sin(an)+q.y*cos(an)); } }` : ''} ${sway ? `{ float ph=0.; \n#ifdef USE_INSTANCING\n ph=instanceMatrix[3][0]*.13+instanceMatrix[3][2]*.17;\n#endif\n float k=smoothstep(.5,7.,position.y); transformed.x+=sin(uTime*1.5+ph)*k*.22; transformed.z+=cos(uTime*1.1+ph)*k*.15; }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w=instanceMatrix*w;\n#endif\n vW=(modelMatrix*w).xyz; }`);
    s.fragmentShader = `varying vec3 vW; varying vec3 vO; uniform float uTime; uniform sampler2D fogMap; uniform sampler2D landMap; ${camo ? 'varying float vCamo; varying vec3 vBelt; uniform float uScheme;' : ''} uniform sampler2D trenchMap;
      float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${camo ? `vec3 emX=dFdx(vO),emY=dFdy(vO); if(vCamo>5.){ } else if(vCamo>.5){ vec2 q=vO.xz+vO.y*vec2(.8,.55); vec3 k=diffuseColor.rgb;
          if(uScheme>3.5&&uScheme<4.5){ float a=n2(q*vec2(.55,1.1)+3.),b=n2(q.yx*vec2(1.2,.6)+17.); k*=a>.62?vec3(.5,.52,.5):(b>.64?vec3(1.55,1.4,1.15):vec3(1.)); }
          else if(uScheme>2.5&&uScheme<4.5){ vec2 g=floor(q*4.5)/4.5; float a=n2(g*1.1+5.)+.18*h1(g),b=n2(g.yx*1.3+21.)+.18*h1(g+9.); k*=a>.72?vec3(.58,.6,.55):(b>.72?vec3(1.4,1.35,1.2):vec3(1.)); }
          else if(uScheme>1.5&&uScheme<4.5){ float a=n2(q*.8+3.),b=n2(q.yx*.9+17.); k=a>.7?vec3(.04,.043,.042):(b>.58?k*vec3(1.35,.86,.72):k); }
          if(uScheme>4.5){ vec3 nn=abs(cross(emX,emY)); vec2 e=nn.x>max(nn.y,nn.z)?vO.zy:nn.y>nn.z?vO.xz:vO.xy, g=floor(e/(uScheme>6.5?.025:uScheme>5.5?.034:.028)); float s=.34*h1(g+3.);
            float a=n2(g*vec2(.36,.27)+3.)+s,b=n2(g.yx*vec2(.4,.3)+31.)+s,c=n2(g*.43+57.)+s, f=smoothstep(.022,.08,length(abs(emX)+abs(emY)));
            vec3 m=c>.99?vec3(.09,.1,.11):(b>.9?vec3(.32,.26,.22):(a>.6?vec3(.31,.43,.31):vec3(1.))); vec3 av=vec3(.52,.57,.5); if(uScheme>5.5){ m=c>1.02?vec3(.15,.11,.1):(b>.86?vec3(.32,.27,.215):(a>.72?vec3(.36,.42,.28):(a>.5?vec3(.68,.72,.56):vec3(1.)))); av=vec3(.62,.6,.5); } if(uScheme>6.5){ m=c>1.03?vec3(.1,.095,.13):(b>.88?vec3(.41,.285,.26):(a>.68?vec3(.34,.48,.36):(c<.42?vec3(1.6,1.55,1.7):vec3(1.)))); av=vec3(.68,.71,.66); } if(uScheme>7.5&&uScheme<8.5){ vec2 w=e*vec2(8.,12.)+1.3*vec2(n2(e*19.),n2(e*19.+9.)); m=n2(w*1.15+57.)>.7?vec3(.08,.08,.14):(n2(w.yx*.95+31.)>.6?vec3(.52,.31,.32):(n2(w+3.)>.47?vec3(.3,.48,.4):vec3(1.))); av=vec3(.56,.57,.54); f=smoothstep(.05,.16,length(abs(emX)+abs(emY))); }
            if(uScheme>8.5&&uScheme<9.5){ vec2 w=e*vec2(6.,14.)+vec2(n2(e*17.),n2(e*17.+9.)); float p=n2(w+3.), q2=n2(w*1.7+57.), r=n2(w.yx*vec2(1.1,.8)+31.); m=mix(vec3(1.),vec3(.41,.5,.41),smoothstep(.4,.62,p)); if(r>.6) m=vec3(.59,.75,.64); if(q2>.68) m=vec3(.4,.28,.26); if(q2>.79) m=vec3(.14,.12,.15); if(q2<.2) m=vec3(1.55,1.62,1.85); av=vec3(.7,.74,.72); f=smoothstep(.04,.13,length(abs(emX)+abs(emY))); }
            if(uScheme>9.5){ vec2 y=e*24., i=floor(y), o=fract(y)-.5-.3*(vec2(h1(i+1.),h1(i+7.))-.5); bool d=dot(o,o)<.17; vec2 w=(d?i+.5:y)*.52; float j=d?.34*(h1(i+3.)-.5):0.; m=n2(w*1.2+57.)+j>.73?vec3(.06,.06,.1):(n2(w.yx*.9+31.)+j>.665?vec3(.42,.26,.27):(n2(w+3.)+j>.5?vec3(.15,.23,.23):(n2(w*.8+80.)+j>.42?vec3(.36,.57,.5):vec3(1.)))); av=vec3(.45,.49,.46); f=smoothstep(.03,.1,length(abs(emX)+abs(emY))); } k*=mix(m,av,f); }
          diffuseColor.rgb=k*(.84+.3*n2(vO.xz*7.+vO.y*6.)); float mud=smoothstep(1.3,.2,vO.y)*.35*n2(q*3.); if(uScheme>.5&&uScheme<4.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.15,.1),mud); }
          if(vBelt.x>.5) diffuseColor.rgb*=.55+1.1*step(.5,fract((vO.x+vBelt.y)*2.6));` : ''}
        ${ground ? `{ vec2 uvT=vW.xz/${MAP.toFixed(1)}+.5; if(all(greaterThan(uvT,vec2(0.)))&&all(lessThan(uvT,vec2(1.)))&&texture2D(trenchMap,uvT).r*4.<1.12) discard; } { float g=n2(vW.xz*2.6)*.5+n2(vW.xz*7.)*.3+n2(vW.xz*.6)*.2; diffuseColor.rgb*=.72+.56*g; }` : ''}
        ${water ? `{ vec2 q=vW.xz*vec2(.5,1.1); float a=n2(q*.35+vec2(uTime*.3,0.)),b=n2(q*1.3-vec2(uTime*.5,uTime*.15)),c=n2(q*3.7+vec2(uTime*.9,uTime*.3)); float r=a*.45+b*.33+c*.22; diffuseColor.rgb*=.8+.45*r; diffuseColor.rgb+=vec3(.5,.42,.3)*smoothstep(.66,.86,r)*.5; }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n ${camo ? 'if(vCamo>5.) totalEmissiveRadiance+=vec3(2.6,1.25,.38);' : ''}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { float cl=n2(vW.xz*.0075+vec2(uTime*.02,uTime*.008))*.7+n2(vW.xz*.019-vec2(uTime*.03,0.))*.3; gl_FragColor.rgb*=mix(.78,1.08,smoothstep(.36,.6,cl)); }
        vec2 uvF=vW.xz/${MAP.toFixed(1)}+.5; float inside=step(0.,uvF.x)*step(uvF.x,1.)*step(0.,uvF.y)*step(uvF.y,1.);
        ${fow ? `{ float f=smoothstep(.12,.85,texture2D(fogMap,uvF).r)*inside; float l=dot(gl_FragColor.rgb,vec3(.3,.55,.15)); gl_FragColor.rgb=mix(mix(vec3(l),gl_FragColor.rgb,.42)*vec3(.4,.47,.58),gl_FragColor.rgb,f); }` : ''}
        ${ground ? `{ float v=texture2D(landMap,uvF).r-.5; float w=max(fwidth(v),.0006); float e=abs(v)/w; float px=smoothstep(3.2,.8,e); float glow=exp(-abs(v)*13.);
          vec3 side=v>0.?vec3(.05,.42,1.):vec3(1.,.09,.04); float dash=.55+.45*step(.35,fract((vW.x+vW.z*.6)*.07-uTime*.25));
          gl_FragColor.rgb+=inside*(side*glow*.13+vec3(1.,.93,.82)*px*1.5*dash); gl_FragColor.rgb*=mix(.55,1.,inside); }` : ''}`);
  };
  return mat;
}

const CROPS = [['#a88f4e', '#c4a85d'], ['#4d3f33', '#5d4c3d'], ['#6d7f3c', '#7d9145'], ['#8a7a45', '#77703f'], ['#c19a35', '#8c8a35'], ['#7a7d4a', '#8a8751']];
export function paintGround(map) { const { fieldAt, riverDist, land: L } = map, snow = MOODS[L.mood].snow, town = L.paved ? map.buildings.filter(b => b.kind !== 'tank') : [];
  const S = 1024, T = 2048, a = document.createElement('canvas'); a.width = a.height = S; const c = a.getContext('2d'), img = c.createImageData(S, S), D = img.data, col = h => { const k = new THREE.Color(h); return [k.r, k.g, k.b].map(v => Math.pow(v, 1 / 2.2) * 255); };
  const crops = CROPS.map(p => p.map(col)), grass = col('#69703f'), mud = col('#6a5a44'), wood = col('#3c3c27'), rock = col('#8b8168'), white = col('#dfe5ec'), yard = col(L.soot ? '#4a4641' : '#6f6a60');
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i / S * WORLD - WH, z = j / S * WORLD - WH, f = fieldAt(x, z), n = noise(x * .09, z * .09), m = noise(x * .5, z * .5), pal = crops[Math.floor(f.crop * 5.99)], row = Math.sin(f.across * 2.1 + n) * .5 + .5; let r = [0, 1, 2].map(k => lerp(pal[0][k], pal[1][k], row * .8 + m * .2));
    const g = Math.max(1 - smooth(1.5, 5, f.edge), 1 - smooth(18, 40, riverDist(x, z)), smooth(9, 14, map.ground(x, z) + n * 3), ...BASES.map(b => 1 - smooth(45, 65, Math.hypot(x - b.x, z - b.z) + n * 14)), L.runway ? 1 - smooth(50, 80, Math.abs(z) + n * 14) : 1 - smooth(75, 100, Math.hypot(x, z) + n * 16));
    const mix = (p, t) => { for (let k = 0; k < 3; k++) r[k] = lerp(r[k], p[k], t); }; mix(grass, g * (.75 + .25 * n)); const sl = Math.hypot(map.ground(x + 3, z) - map.ground(x - 3, z), map.ground(x, z + 3) - map.ground(x, z - 3)) / 6; mix(rock, smooth(.3, .5, sl) * .7);
    mix(mud, (1 - smooth(7, 15 + n * 5, riverDist(x, z))) * .9); if (Math.abs(x) < HALF && Math.abs(z) < HALF && map.forest[map.cell(x, z)]) mix(wood, .65); if (town.length) { let q = 99; if (L.soot) q = Math.max(Math.abs(x) - 190, Math.abs(z) - 155); else for (const b of town) q = Math.min(q, Math.hypot(x - b.x, z - b.z)); mix(yard, (1 - smooth(20, 34, q + n * 8)) * .8); } if (snow) mix(white, snow * clamp(smooth(.2, .55, noise(x * .05 + 80, z * .05) * .6 + m * .35 + n * .15) * (1.2 - sl * 1.4) - (1 - smooth(9, 15, riverDist(x, z))) * .7, 0, .9));
    const v = .86 + .22 * noise(x * .025 + 5, z * .025) + .08 * m, q = (j * S + i) * 4; D[q] = r[0] * v; D[q + 1] = r[1] * v; D[q + 2] = r[2] * v; D[q + 3] = 255;
  }
  c.putImageData(img, 0, 0); const o = document.createElement('canvas'); o.width = o.height = T; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, T, T);
  const px = v => (v + WH) / WORLD * T, line = (p, w, s, dash = []) => { g.strokeStyle = s; g.lineWidth = w * T / WORLD; g.setLineDash(dash); g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), px(z))); g.stroke(); g.setLineDash([]); };
  const R = rng(4);
  if (L.runway) { const [[ax, az], [bx, bz], w] = L.runway, r = [[ax, az], [bx, bz]], flat = (p, wide, s, d) => { line(p, wide, s, d); }; g.lineCap = 'butt'; flat(r, w + 5, 'rgba(70,66,56,.6)'); flat(r, w, '#6d6e6c'); for (let x = ax; x < bx; x += 9) flat([[x, -w / 2], [x, w / 2]], .25, 'rgba(40,40,40,.5)'); for (let i = 0; i < 40; i++) flat([[ax + 20 + R() * 60, (R() - .5) * 12], [ax + 70 + R() * 110, (R() - .5) * 12]], .5, 'rgba(25,25,25,.25)'), flat([[bx - 20 - R() * 60, (R() - .5) * 12], [bx - 70 - R() * 110, (R() - .5) * 12]], .5, 'rgba(25,25,25,.25)'); flat([[ax + 26, 0], [bx - 26, 0]], .8, '#d9d9d0', [T / WORLD * 9, T / WORLD * 7]); for (const s of [-1, 1]) for (let q = -4; q <= 4; q++) if (q) flat([[s * (bx - 8), q * 2.5], [s * (bx - 20), q * 2.5]], 1.2, '#d9d9d0'); }
  const street = p => Math.max(...p.map(([x, z]) => Math.max(Math.abs(x) / 1.25, Math.abs(z)))) < 185;
  if (L.paved) for (const r of map.roads) { let run = []; const cut = () => { if (run.length > 2) { line(run, 13, '#77736a'); line(run, 9.4, '#4b4b4a'); line(run, 8.6, '#55554f'); line(run, .35, 'rgba(214,208,188,.7)', [T / WORLD * 3.4, T / WORLD * 4]); } run = []; }; for (const p of r) { if (street([p])) run.push(p); else cut(); } cut(); }
  for (const r of L.paved ? map.roads.flatMap(r => { const out = [[]]; for (const p of r) { if (!street([p])) out[out.length - 1].push(p); else if (out[out.length - 1].length) out.push([]); } return out.filter(q => q.length > 2); }) : map.roads) { line(r, 9, 'rgba(84,72,54,.55)'); line(r, 6.4, '#75685280'); line(r, 5, '#857a68'); for (const s of [-1, 1]) line(r.map(([x, z], i) => { const q = r[Math.min(i + 1, r.length - 1)], p = r[Math.max(0, i - 1)], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [x - (q[1] - p[1]) / L * s * 1.1, z + (q[0] - p[0]) / L * s * 1.1]; }), .7, 'rgba(66,56,44,.6)'); }
  for (const t of map.runs) { line(t, 9, 'rgba(112,92,64,.5)'); line(t, 6.4, 'rgba(132,108,74,.75)'); line(t, 4.6, '#8d7450'); }
  for (const b of map.buildings) { g.fillStyle = 'rgba(104,92,70,.55)'; g.beginPath(); g.ellipse(px(b.x), px(b.z), 24, 22, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 260; i++) { const x = (R() - .5) * 620, z = (R() - .5) * 300 + map.front(0), r = 1 + R() * 3.2, q = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), r * 3.4); q.addColorStop(0, 'rgba(30,24,18,.85)'); q.addColorStop(.42, 'rgba(48,38,28,.7)'); q.addColorStop(.55, 'rgba(126,106,78,.55)'); q.addColorStop(1, 'rgba(100,84,60,0)'); g.fillStyle = q; g.beginPath(); g.arc(px(x), px(z), r * 3.4, 0, 7); g.fill(); }
  return o;
}

export function buildWorld(scene, map, renderer) { const { fieldAt, riverDist, land: L } = map, mood = MOODS[L.mood], snow = mood.snow;
  for (const k of ['fogMap', 'landMap', 'trenchMap']) shared[k].value?.dispose();
  const paint = paintGround(map), tex = new THREE.CanvasTexture(paint); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const g = new THREE.PlaneGeometry(WORLD, WORLD, WN - 1, WN - 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, map.height[i]); g.computeVertexNormals();
  const land = new THREE.Mesh(g, dress(new THREE.MeshStandardMaterial({ map: tex, roughness: .96 }), { ground: true })); land.receiveShadow = true; scene.add(land);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(WORLD, 260).rotateX(-Math.PI / 2), dress(new THREE.MeshStandardMaterial({ color: '#3f5b58', roughness: .16, metalness: .25 }), { water: true })); river.position.y = WATER; river.receiveShadow = true; if (L.river) scene.add(river);

  const vc = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 });
  const solid = dress(vc(), { camo: true });
  const houses = map.buildings.map((b, i) => { const whole = house(b, i), m = new THREE.Mesh(whole, solid); m.position.set(b.x, map.ground(b.x, b.z), b.z); m.rotation.y = b.a; m.castShadow = m.receiveShadow = true; scene.add(m); const full = b.kind && b.kind !== 'tank' && b.kind !== 'church' ? 190 : 100; return { b, i, m, whole, broken: [], hp: full, full, stage: 0 }; });
  const flora = new Map(), k = new Kit(); for (const B of map.bridges) { const steel = !!L.paved, stone = steel ? '#7d8387' : '#a39a86', l = B.hl, n = Math.round(l / 11); k.box(12.6, .9, l * 2, B.x, BRIDGE.y - .45, B.z, steel ? '#777a7a' : '#8d8574').box(9, .06, l * 2, B.x, BRIDGE.y + .02, B.z, steel ? '#565855' : '#7c7263'); for (const s of [-1, 1]) { k.box(.7, steel ? .7 : 1.1, l * 2, B.x + 6.2 * s, BRIDGE.y + .5, B.z, stone); for (let q = 0; q <= n; q++) k.box(steel ? .5 : 1.2, steel ? 5.4 : 2.2, steel ? .5 : 1.6, B.x + 6.2 * s, BRIDGE.y + (steel ? 2.3 : .7), B.z - l + q * 2 * l / n, steel ? '#6b7175' : '#b5ac97'); if (steel) { k.box(.5, .5, l * 2, B.x + 6.2 * s, BRIDGE.y + 5, B.z, '#6b7175'); for (let q = 0; q < n; q++) k.box(.28, .28, Math.hypot(2 * l / n, 4.6), B.x + 6.2 * s, BRIDGE.y + 2.7, B.z - l + (q + .5) * 2 * l / n, '#6b7175', { rot: [(q % 2 ? 1 : -1) * Math.atan2(4.6, 2 * l / n), 0, 0] }); } } for (let q = 1; q < n; q++) k.box(12, 7, 2.4, B.x, -3, B.z - l + q * 2 * l / n, stone); }
  BASES.forEach((b, t) => { const s = t ? -1 : 1, y = (x, z) => map.ground(x, z), tent = (x, z) => k.side([[-3.4, -.5], [3.4, -.5], [3.4, 1.2], [0, 3.1], [-3.4, 1.2]], 9, 0, t ? '#8d7a54' : '#5f6a4a', { at: [x, y(x, z), z] }); tent(b.x - 26, b.z + 8 * s); tent(b.x - 38, b.z + 8 * s); tent(b.x + 27, b.z + 10 * s);
    k.cyl(.16, 17, b.x + 38, y(b.x + 38, b.z) + 8, b.z + 8 * s, '#777', { seg: 5 }).box(.1, 1.5, 2.2, b.x + 38, y(b.x + 38, b.z) + 13, b.z + 8 * s, '#c4c7c2'); for (let i = 0; i < 9; i++) k.box(2, 1.5, 1.6, b.x + 15 + (i % 3) * 2.3, y(b.x + 15, b.z) + .7 + (i > 5 ? 1.5 : 0), b.z + (16 + (i / 3 | 0) % 2 * 1.9) * s, i % 2 ? '#5a5a44' : '#726547'); });
  const R = rng(11), hedgehog = (x, z) => { const y = map.ground(x, z) + .7, a = R() * 3; for (const r of [[a, 0, .8], [a + 2, 0, .8], [a + 4, .6, .8]]) k.box(.22, 2.6, .22, x, y, z, '#6b4a38', { rot: r }); };
  for (const t of map.trenches) { const s = Math.sign(t[0][1]); t.forEach((a, i) => { if (i % 2) hedgehog(a[0], a[1] - 15 * s); }); }
  digTrenches(map, map.runs, k, scene, R);
  const props = new THREE.Mesh(k.done(), solid); props.castShadow = props.receiveShadow = true; scene.add(props);

  // Distance to the nearest trench, so the ground can be cut open along it.
  { const n = 1024, d = new Uint8Array(n * n).fill(255), at = v => (v + HALF) / MAP * n - .5; for (const r of map.runs) for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], [bx, bz] = r[i], ux = bx - ax, uz = bz - az, L2 = ux * ux + uz * uz;
      for (let j = Math.floor(at(Math.min(az, bz) - 4)); j <= at(Math.max(az, bz) + 4); j++) for (let q = Math.floor(at(Math.min(ax, bx) - 4)); q <= at(Math.max(ax, bx) + 4); q++) { const x = (q + .5) / n * MAP - HALF, z = (j + .5) / n * MAP - HALF, t = clamp(((x - ax) * ux + (z - az) * uz) / L2, 0, 1), e = Math.hypot(ax + ux * t - x, az + uz * t - z) / 4 * 255; if (e < d[j * n + q]) d[j * n + q] = e; } }
    const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; shared.trenchMap.value = t; }

  // Vegetation, one instanced mesh per species.
  const T = trees(), list = { pine: [], leaf: [], poplar: [], bush: [], thicket: [] }, tint = { pine: ['#ffffff', '#dfe8d0'], leaf: ['#7b8238', '#a8823a', '#b8672c', '#8d8c3d', '#c49a3c'], poplar: ['#a59a3c', '#87893a', '#c2a03e'], bush: ['#6f7238', '#8a7a3c', '#7f6a3a'], thicket: ['#5f6b34', '#6d7038', '#566330', '#7b7236'] };
  for (let k = 0; k < N * N; k++) if (map.brush[k]) for (let q = 0; q < 2; q++) list.thicket.push([(k % N + .15 + R() * .7) * CELL - HALF, ((k / N | 0) + .15 + R() * .7) * CELL - HALF, .95 + R() * .5]);
  for (let j = -30; j < N + 30; j++) for (let i = -30; i < N + 30; i++) { const x = i * CELL - HALF + CELL * R(), z = j * CELL - HALF + CELL * R(), In = i >= 0 && j >= 0 && i < N && j < N, f = fieldAt(x, z), out = !In && Math.abs(x) < WH - 4 && Math.abs(z) < WH - 4 && riverDist(x, z) > 20 && (f.belt || noise(x / 40, z / 40) > .66) && Math.abs(x) > 40;
    if (In ? map.forest[j * N + i] : out) { const kind = f.belt ? (R() < .6 ? 'poplar' : 'leaf') : L.pines || noise(x / 60 + 3, z / 60) > .5 ? 'pine' : 'leaf'; list[kind].push([x, z, .8 + R() * .55]); if (R() < .35) list.bush.push([x + R() * 3, z + R() * 3, .8 + R()]); }
    else if (In && f.edge < 2.4 && R() < .4 && !map.road[j * N + i] && !map.built[j * N + i] && riverDist(x, z) > 18) list.bush.push([x, z, .5 + R() * .6]); }
  const PALE = new THREE.Color('#cdd3da'), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), K = new THREE.Color(), green = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true }), { sway: true });
  // Planted in square tiles, so the graphics card can skip whatever is off screen.
  const plant = (kind, geo, items, place, shadow) => { const tiles = new Map(), out = []; for (const p of items) { const k = Math.floor(p[0] / 80) + ',' + Math.floor(p[1] / 80); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(p); }
    for (const L of tiles.values()) { const m = new THREE.InstancedMesh(geo, green, L.length); L.forEach((p, i) => { place(p); m.setMatrixAt(i, M4); m.setColorAt(i, K); const q = Math.floor(p[0] / 8) + ',' + Math.floor(p[1] / 8); if (!flora.has(q)) flora.set(q, []); flora.get(q).push({ kind, m, i, x: p[0], z: p[1], was: null }); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); out.push(m); } return out; };
  for (const [n, L] of Object.entries(list)) plant(n, T[n], L, ([x, z, s]) => { M4.compose(V.set(x, map.ground(x, z) - .15, z), Q.setFromAxisAngle(up, R() * 6.28), new THREE.Vector3(s, s * (.9 + R() * .3), s)); K.set(tint[n][R() * tint[n].length | 0]).multiplyScalar(.85 + R() * .3); if (snow) K.lerp(PALE, snow * (n === 'pine' ? .25 : .5 + R() * .3)); }, n !== 'bush');
  // Standing crops and grass give the ground some depth when zoomed in.
  const tuft = new Kit(); for (let i = 0; i < 3; i++) tuft.add(new THREE.ConeGeometry(.16, 1.25, 3), '#fff', { at: [Math.cos(i * 2.1) * .28, .5, Math.sin(i * 2.1) * .28], rot: [i, .22, .12] });
  const cr = [], tc = ['#d3b768', null, '#8ea34b', '#97894c', '#e0b437', '#949453']; for (let i = 0; i < 60000 && cr.length < (snow ? 22000 - 13000 * snow : 22000); i++) { const x = (R() - .5) * MAP, z = (R() - .5) * MAP, f = fieldAt(x, z), c = tc[Math.floor(f.crop * 5.99)], kk = map.cell(x, z); if (map.road[kk] || map.built[kk] || map.trench[kk] || map.brush[kk] || map.forest[kk] || riverDist(x, z) < 19 || Math.hypot(x, z) < 34 || (L.runway && Math.abs(z) < 17 && Math.abs(x) < 232) || (L.paved && map.urban[kk]) || (L.soot && Math.abs(x) < 212 && Math.abs(z) < 178)) continue; if (c && f.edge > 4) cr.push([x, z, c]); else if (R() < .25) cr.push([x, z, '#7f8648']); }
  // Sunflowers stand taller, all facing the morning.
  const sunny = cr.filter(q => q[2] === tc[4]); if (sunny.length) { const f = new Kit(); f.add(new THREE.ConeGeometry(.07, 1.7, 3), '#6f7f38', { at: [0, .8, 0] }); f.add(new THREE.ConeGeometry(.42, .16, 7), '#f2b71c', { at: [.1, 1.68, 0], rot: [0, 0, -1.05] }); f.add(new THREE.ConeGeometry(.2, .2, 6), '#4a2f17', { at: [.16, 1.71, 0], rot: [0, 0, -1.05] }); f.add(new THREE.ConeGeometry(.2, .5, 3), '#73863c', { at: [-.12, .8, .1], rot: [.9, 0, .7] });
    const row = sunny.flatMap(([x, z]) => [[x, z], [x + .9 + R() * .5, z + R() - .5], [x + R() - .5, z + 1 + R() * .5]]); plant('crop', f.done(), row, ([x, z]) => { const s = .85 + R() * .35; M4.compose(V.set(x, map.ground(x, z) - .1, z), Q.setFromAxisAngle(up, .5 + (R() - .5) * .7), new THREE.Vector3(s, s, s)); K.set('#ffffff').multiplyScalar(.85 + R() * .2); if (snow) K.lerp(PALE, snow * .45); }, false); }
  const tufts = plant('crop', tuft.done(), cr.filter(q => q[2] !== tc[4]), ([x, z, c]) => { const s = .6 + R() * .6; M4.compose(V.set(x, map.ground(x, z), z), Q.setFromAxisAngle(up, R() * 6), new THREE.Vector3(s, s, s)); K.set(c).multiplyScalar(.8 + R() * .35); if (snow) K.lerp(PALE, snow * .45); }, false);

  // Low evening sun, cool sky fill, warm haze.
  const sunDir = new THREE.Vector3(...mood.dir).normalize(), sun = new THREE.DirectionalLight(mood.sun, mood.power); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .35; scene.add(sun, sun.target); scene.add(new THREE.HemisphereLight(mood.sky, mood.soil, mood.fill));
  scene.fog = new THREE.Fog(mood.fog, 330, 1150);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { d: { value: sunDir }, lo: { value: new THREE.Vector3(...mood.low) }, hi: { value: new THREE.Vector3(...mood.high) }, gl: { value: new THREE.Vector3(...mood.glow) } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform vec3 d,lo,hi,gl;void main(){vec3 n=normalize(v);float h=max(n.y,0.),s=max(dot(n,d),0.);vec3 c=mix(lo,hi,pow(h,.45));c+=gl*pow(s,8.)*.6+gl*6.*pow(s,900.);gl_FragColor=vec4(c,1.);}' })); scene.add(sky);
  const tx = (n, d) => { const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const fogData = new Uint8Array(FOG_N * FOG_N), B = LAND_N * 4, landData = new Uint8Array(B * B); shared.fogMap.value = tx(FOG_N, fogData); shared.landMap.value = tx(B, landData);
  return { houses, flora, tufts, paint, sun, sunDir, sky, fogData, landData, landRes: B, solid };
}
// Smooth the coarse ownership grid so the front reads as a flowing line.
export function softenLand(land, out, B) { const w = (t, i) => i === 0 ? (1 - t) ** 3 / 6 : i === 1 ? (3 * t ** 3 - 6 * t * t + 4) / 6 : i === 2 ? (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6 : t ** 3 / 6, r = LAND_N / B;
  for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const u = (i + .5) * r - .5, v = (j + .5) * r - .5, a = Math.floor(u), b = Math.floor(v); let s = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += w(u - a, p) * w(v - b, q) * land[clamp(b + q - 1, 0, LAND_N - 1) * LAND_N + clamp(a + p - 1, 0, LAND_N - 1)]; out[j * B + i] = 127.5 + 127.5 * s; } }

// Trenches with real depth: a floor of duckboards, a firing step on the enemy side, planked walls and a sandbag lip.
export function digTrenches(map, runs, k, scene, R) {
  const p = [], c = [], idx = [], K = new THREE.Color(), soil = '#7d6544', wall = '#4e3c28', floor = '#3a2d20', lip = '#927750';
  for (const run of runs) { const s = Math.sign(run[0][1]), face = run.face || [0, -s], n = run.length, dir = i => { const a = run[Math.max(0, i - 1)], b = run[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, pts = run.map((q, i) => { const d = dir(i); return { x: q[0], z: q[1], dx: d[0], dz: d[1] }; });
    const A = pts[0], B = pts[n - 1]; pts.unshift({ ...A, x: A.x - A.dx * 2, z: A.z - A.dz * 2 }); pts.push({ ...B, x: B.x + B.dx * 2, z: B.z + B.dz * 2 }); let len = 0; pts.forEach((q, i) => { if (i) len += Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z); q.at = len; });
    // Cross-section from the enemy side (negative) to the rear: [offset, height, how much it sinks, colour]
    const cut = [[-3.1, -.3, 0, soil], [-2.1, .5, 0, lip], [-1.35, .42, 0, lip], [-1.1, .1, 0, wall], [-1.0, -.75, 1, wall], [-.42, -.78, 1, floor], [-.38, -1.55, 1, wall], [.95, -1.55, 1, floor], [1.1, .05, 0, wall], [1.4, .3, 0, lip], [2.0, .34, 0, lip], [2.9, -.3, 0, soil]], base = p.length / 3;
    pts.forEach(q => { let nx = -q.dz, nz = q.dx; if (nx * face[0] + nz * face[1] > 0) { nx = -nx; nz = -nz; } const ramp = smooth(1.2, 5, Math.min(q.at, len - q.at)); q.nx = nx; q.nz = nz; q.ramp = ramp; for (const [o, h, sink, col] of cut) { const x = q.x + nx * o, z = q.z + nz * o, y = map.ground(x, z) + (sink ? h * ramp + .04 : h < 0 ? h : h * (.35 + .65 * ramp)); p.push(x, y, z); K.set(col).multiplyScalar(.86 + R() * .28); c.push(K.r, K.g, K.b); } });
    const flip = pts[0].nx * -pts[0].dz + pts[0].nz * pts[0].dx < 0; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < cut.length - 1; j++) { const a = base + i * cut.length + j, b = a + 1, d = a + cut.length, e = d + 1; if (flip) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); }
    for (let t = 1.5; t < len - 1.5; t += .72) { let i = 1; while (pts[i].at < t) i++; const a = pts[i - 1], b = pts[i], f = (t - a.at) / (b.at - a.at), x = lerp(a.x, b.x, f), z = lerp(a.z, b.z, f), r = lerp(a.ramp, b.ramp, f), yaw = -Math.atan2(b.dz + a.dz, b.dx + a.dx), nx = a.nx, nz = a.nz, g = map.ground(x, z), n1 = Math.round(t / .72);
      if (r > .5) { k.box(.5, .06, 1.2, x + nx * .3, g - 1.5 * r + .09, z + nz * .3, n1 % 3 ? '#7a6345' : '#6a553a', { rot: [0, yaw, 0] }); if (n1 % 3 === 0) { k.box(.14, 1.5 * r + .2, .12, x - nx * .97, g - .72 * r, z - nz * .97, '#5b4630', { rot: [0, yaw, 0] }); k.box(.14, 1.5 * r + .15, .12, x + nx * .97, g - .74 * r, z + nz * .97, '#5b4630', { rot: [0, yaw, 0] }); } }
      if (n1 % 2 && r > .3) for (let h = 0; h < 2; h++) k.box(1.28, .27, .62, x - nx * (1.62 + h * .06), g + .55 + h * .25, z - nz * (1.62 + h * .06), (n1 >> 1) % 2 ? '#a08c66' : '#94815d', { rot: [(R() - .5) * .12, yaw + (R() - .5) * .16 + h * .1, 0] });
      if (r > .95 && n1 % 27 === 13) { for (let q = 0; q < 7; q++) k.cyl(.17, 3.4, x + Math.cos(yaw) * (q - 3) * .36, g + .32, z - Math.sin(yaw) * (q - 3) * .36, q % 2 ? '#5d4a34' : '#6b563c', { seg: 6, rot: [Math.PI / 2, Math.atan2(nx, nz), 0] }); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals();
  const m = new THREE.Mesh(flat, dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }))); m.receiveShadow = true; scene.add(m); return m; }

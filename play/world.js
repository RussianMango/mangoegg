// Shared helpers: base64 model decoding, collision against boxes, small canvas textures.
import * as THREE from 'three';

export function decodeB64(b64) {
  const bin = atob(b64), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

// Push a circle (x, z, r) out of axis-aligned boxes {x0,x1,z0,z1} and keep it inside bounds.
export function collide(x, z, r, boxes, b) {
  x = Math.min(b.maxX - r, Math.max(b.minX + r, x));
  z = Math.min(b.maxZ - r, Math.max(b.minZ + r, z));
  for (let pass = 0; pass < 3; pass++) {
    for (const o of boxes) {
      const cx = Math.max(o.x0, Math.min(x, o.x1)), cz = Math.max(o.z0, Math.min(z, o.z1));
      const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), k = (r - d) / d;
        x += dx * k; z += dz * k;
      } else {
        const opts = [[o.x0 - r - x, 0], [o.x1 + r - x, 0], [0, o.z0 - r - z], [0, o.z1 + r - z]];
        opts.sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
        x += opts[0][0]; z += opts[0][1];
      }
    }
  }
  return [x, z];
}

export function insideBox(x, z, boxes, pad = 0) {
  for (const o of boxes) if (x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad) return true;
  return false;
}

export function blobShadow(size = 0.7, alpha = 0.6) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const cx = cv.getContext('2d'); const g = cx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = g; cx.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
  return m;
}

export function canvasTex(w, h, draw, opts = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  if (opts.pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  t.anisotropy = 4;
  return t;
}

// Turn a greyscale canvas (bright = raised) into a normal map, for surface detail without extra geometry.
export function normalFromCanvas(src, strength = 2, repeat) {
  const w = src.width, h = src.height, g = src.getContext('2d').getImageData(0, 0, w, h).data;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'), out = cx.createImageData(w, h), o = out.data;
  const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; return (g[i] + g[i + 1] + g[i + 2]) / 765; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L(x + 1, y) - L(x - 1, y)) * strength, dy = (L(x, y + 1) - L(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  cx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat);
  return t;
}
// A ready-made panel-line texture for machines: seams, bolts and vents.
let _panel = null;
export function panelMaps() {
  if (_panel) return _panel;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#303030'; x.lineWidth = 3;
  for (const [a, b, c, d] of [[0, 64, 256, 64], [0, 176, 256, 176], [96, 0, 96, 64], [160, 64, 160, 176], [48, 176, 48, 256], [208, 176, 208, 256]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  x.fillStyle = '#c0c0c0'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 2.5, 0, 7); x.fill(); }
  x.fillStyle = '#404040'; for (let i = 0; i < 6; i++) x.fillRect(180, 90 + i * 12, 50, 5);
  const n = normalFromCanvas(cv, 4);
  const r = document.createElement('canvas'); r.width = r.height = 128; const rx = r.getContext('2d');
  rx.fillStyle = '#909090'; rx.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { rx.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},.08)`; rx.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); }
  const rt = new THREE.CanvasTexture(r); rt.wrapS = rt.wrapT = THREE.RepeatWrapping;
  return (_panel = { normalMap: n, roughnessMap: rt });
}

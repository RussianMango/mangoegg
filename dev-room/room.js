// The library behind the door: draws the room and stands the games on its shelf. Everything is drawn in code, one canvas pixel per art pixel.
// openRoom(games, play) shows it, where games is [{ id, title, cover }]. Add a game with publish.mjs and it gets its own place on the shelf.
(() => {
  const BOOKS = [['#a8323e', '#c9505a', '#7a2030'], ['#2f6d6a', '#4a918b', '#1f4a4c'], ['#c98a2d', '#e6b050', '#94601d'], ['#3f5597', '#6078bd', '#2a3a6d'],
    ['#7a3f86', '#9c5ea8', '#55295f'], ['#4b7a3c', '#6b9c55', '#335628'], ['#cdb98c', '#e8d9b4', '#9b8660'], ['#8a4b2c', '#ab6841', '#5f311d'], ['#d0607f', '#e88aa2', '#9a3f5a']];
  const WOOD = { deep: '#1d0f16', back: '#341a20', dark: '#4e2a28', mid: '#74402f', lit: '#965a3a', edge: '#bd7d4c' }, GOLD = ['#8f6423', '#d9a441', '#ffe08a'];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const BOX = { w: 42, h: 56, gap: 16 };   // a game's box, in art pixels

  function paint(cv, W, H, count) {
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }), lamps = [];
    let seed = 11;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const wide = W > H * 1.1, floor = H - Math.round(Math.max(46, Math.min(74, H * .24))), cx = Math.round(W / 2);
    const across = Math.max(1, Math.min(count, Math.floor(((wide ? W * .6 : W - 14) - 16 + BOX.gap) / (BOX.w + BOX.gap))));
    const bay = Math.max(wide ? 124 : Math.min(W - 44, 132), Math.min(W - 6, across * (BOX.w + BOX.gap) + 24)), left = Math.round(cx - bay / 2), right = left + bay;

    // ---- pieces
    function vase(x, y) { r(x + 2, y - 8, 5, 8, '#3f7f8c'); r(x + 1, y - 6, 7, 4, '#3f7f8c'); r(x + 2, y - 6, 1, 4, '#7cc0c4'); r(x + 3, y - 9, 3, 1, '#2a5a66'); }
    function plant(x, y) {
      r(x + 1, y - 6, 8, 6, '#b5613e'); r(x, y - 7, 10, 2, '#d17f55'); r(x + 7, y - 5, 2, 5, '#8a4430');
      for (const [a, b, w, h, c] of [[0, 13, 4, 3, '#3f7d45'], [3, 16, 4, 6, '#5a9c55'], [6, 13, 5, 3, '#3f7d45'], [-2, 10, 5, 2, '#5a9c55'], [8, 10, 4, 2, '#5a9c55'], [2, 11, 7, 4, '#3f7d45'], [4, 14, 2, 2, '#8cc474']]) r(x + a, y - b, w, h, c);
    }
    function globe(x, y) {
      r(x + 2, y - 2, 8, 2, GOLD[0]); r(x + 5, y - 4, 2, 2, GOLD[1]);
      r(x + 2, y - 14, 8, 10, '#3b7fae'); r(x + 1, y - 13, 10, 8, '#3b7fae'); r(x + 3, y - 13, 4, 3, '#6fae62'); r(x + 5, y - 10, 4, 4, '#6fae62'); r(x + 2, y - 12, 1, 4, '#8cc8e4'); r(x + 11, y - 12, 1, 7, GOLD[1]);
    }
    function pile(x, y) { let h = 0; for (let i = 0; i < 3; i++) { const [c, l, d] = pick(BOOKS), w = 15 - i * 2; r(x + i, y - h - 4, w, 4, c); r(x + i, y - h - 4, w, 1, l); r(x + i, y - h - 1, w, 1, d); r(x + i + w - 3, y - h - 3, 2, 2, '#efe3c4'); h += 4; } }
    function books(x0, x1, y, h) {
      let x = x0 + 1;
      while (x < x1 - 3) {
        const room = x1 - x, roll = rnd();
        if (roll < .05 && room > 17) { pile(x, y); x += 17; continue; }
        if (roll < .075 && room > 13) { vase(x + 1, y); x += 11; continue; }
        if (roll < .09 && room > 15 && h > 18) { globe(x + 1, y); x += 14; continue; }
        if (roll < .12 && room > 14 && h > 19) { plant(x + 2, y); x += 14; continue; }
        const [c, l, d] = pick(BOOKS), run = rnd() < .22 ? 3 + Math.floor(rnd() * 3) : 1, w = 3 + Math.floor(rnd() * 4), t = Math.round(h * (.62 + rnd() * .28));
        for (let i = 0; i < run && x + w <= x1; i++) {   // a run is a matching set
          r(x, y - t, w, t, c); r(x, y - t, 1, t, l); r(x + w - 1, y - t, 1, t, d); r(x, y - t, w, 1, l);
          const band = run > 1 ? GOLD[1] : pick([GOLD[1], l, d]);
          if (w > 3) { r(x + 1, y - t + 3, w - 2, 1, band); r(x + 1, y - 4, w - 2, 1, band); if (t > 14 && w > 4) r(x + 2, y - t + 6, w - 4, 3, band); }
          x += w;
        }
        if (rnd() < .08) x += 2;
      }
    }
    function bookcase(x, y, w, h, rows) {
      r(x, y, w, h, WOOD.deep); r(x + 1, y, w - 2, h, WOOD.dark); r(x + 1, y, 1, h, WOOD.edge); r(x + 2, y, 2, h, WOOD.mid); r(x + w - 4, y, 2, h, WOOD.mid); r(x + w - 4, y, 1, h, WOOD.lit);
      const n = rows || Math.max(1, Math.round(h / 27)), step = h / n;
      for (let i = 0; i < n; i++) {
        const top = Math.round(y + i * step), end = Math.round(y + (i + 1) * step);
        r(x + 4, top, w - 8, end - top, WOOD.back); r(x + 4, top, w - 8, 3, WOOD.deep);
        books(x + 4, x + w - 4, end - 3, end - top - 3);
        r(x + 4, end - 3, w - 8, 3, WOOD.mid); r(x + 4, end - 3, w - 8, 1, WOOD.edge); r(x + 4, end - 1, w - 8, 1, WOOD.deep);
      }
    }
    function arched(x, y, w, h) {   // the same pink moon and city as the front page
      const cut = i => i < w * .5 ? Math.max(0, Math.round(w * .5 - Math.sqrt(Math.max(0, w * w / 4 - (w / 2 - i) ** 2)))) : 0;
      const pane = (dx, c) => { for (let i = 0; i < h; i++) { const k = cut(i); if (w - 2 * k - 2 * dx > 0) r(x + k + dx, y + i + (dx && i < dx ? dx : 0), w - 2 * k - 2 * dx, 1, c); } };
      pane(0, WOOD.deep); pane(1, WOOD.lit); pane(3, WOOD.dark);
      g.save(); g.beginPath(); for (let i = 4; i < h - 4; i++) { const k = cut(i - 4 < 0 ? 0 : i - 3); g.rect(x + Math.max(4, k + 3), y + i, w - 2 * Math.max(4, k + 3), 1); } g.clip();
      for (let i = 0; i < h; i++) r(x, y + i, w, 1, ['#241046', '#2f1659', '#3b1b77', '#4a2390', '#5b2c9f'][Math.min(4, Math.floor(i / h * 5))]);
      for (let i = 0; i < w * h / 90; i++) r(x + rnd() * w, y + rnd() * h * .6, 1, 1, rnd() < .3 ? '#ffffff' : '#a98be0');
      const R = Math.round(Math.min(w * .26, 17)), mx = Math.round(x + w * .56), my = Math.round(y + h * .42);
      for (let i = -R; i <= R; i++) { const k = Math.round(Math.sqrt(R * R - i * i)); r(mx - k, my + i, 2 * k, 1, '#ff5cae'); }
      r(mx - R * .5, my - R * .4, R * .35, R * .3, '#f0489d'); r(mx + R * .2, my + R * .3, R * .4, R * .3, '#f0489d');
      for (const [c, lo, hi, lit] of [['#2c145a', .2, .42, '#8a58d6'], ['#160d26', .08, .26, '#4fe5ee']])
        for (let a = x; a < x + w;) { const bw = 6 + Math.floor(rnd() * 7), bh = Math.round(h * (lo + rnd() * (hi - lo))); r(a, y + h - 4 - bh, bw, bh, c); for (let q = y + h - 1 - bh; q < y + h - 6; q += 3) for (let p = a + 1; p < a + bw - 1; p += 2) if (rnd() < .3) r(p, q, 1, 1, lit); a += bw; }
      r(x + w / 2 - 1, y, 2, h, WOOD.mid); for (let i = Math.round(w * .5); i < h - 6; i += 22) r(x, y + i, w, 2, WOOD.mid);
      g.restore();
      r(x - 3, y + h - 4, w + 6, 4, WOOD.lit); r(x - 3, y + h - 4, w + 6, 1, WOOD.edge); r(x - 3, y + h - 1, w + 6, 1, WOOD.deep);
      lamps.push([x + w / 2, y + h * .55, Math.max(w, h) * 1.05, [.62, .34, .8]]);
    }

    // ---- wall and floor
    r(0, 0, W, floor, '#3d2250'); for (let y = 14; y < floor; y += 10) for (let x = (y / 10 | 0) % 2 * 5; x < W; x += 10) { r(x, y, 1, 3, '#4d2d62'); r(x - 1, y + 1, 3, 1, '#4d2d62'); }
    for (let y = floor, row = 0; y < H; row++) {
      const h = 5 + row * 2; r(0, y, W, h, row % 2 ? '#7a4431' : '#84492f'); r(0, y, W, 1, '#9c5d3d'); r(0, y + h - 1, W, 1, '#4f2a26');
      for (let x = (row * 37) % 60 - 10; x < W; x += 58 + row * 6) { r(x, y, 1, h, '#4f2a26'); r(x + 12, y + 2, 14, 1, '#6b3a2c'); }
      y += h;
    }

    // ---- shelves and windows round the walls
    if (wide) {
      const win = Math.min(56, Math.round((left - 8) * .5)), show = left > 78;
      if (show) { arched(left - win - 8, 24, win, floor - 24 - 30); r(left - win - 14, floor - 22, win + 14, 22, WOOD.dark); r(left - win - 14, floor - 22, win + 14, 2, WOOD.edge); for (let x = left - win - 10; x < left - 8; x += 14) { r(x, floor - 17, 11, 13, WOOD.mid); r(x, floor - 17, 11, 1, WOOD.lit); } }
      const end = show ? left - win - 14 : left; for (let x = end; x > 0; x -= 62) bookcase(x - 62, 12, 62, floor - 12);
      for (let x = right; x < W; x += 62) bookcase(x, 12, 62, floor - 12);
    } else { bookcase(left - 50, 12, 50, floor - 12); bookcase(right, 12, 50, floor - 12); }

    // ---- the display: books or a window above, the games' alcove below
    const lines = Math.ceil(count / across), alcove = lines * (BOX.h + 16) + 12, plank = floor - 24, top = plank - alcove;
    if (wide || top < 90) bookcase(left, 12, bay, top - 12, Math.max(1, Math.round((top - 12) / 26)));
    else { const ww = Math.min(bay - 34, 84), wh = Math.min(top - 46, 128); arched(cx - ww / 2, 26 + Math.max(0, (top - 46 - wh) / 2), ww, wh); }
    r(left, top, bay, floor - top, WOOD.deep); r(left + 1, top, bay - 2, floor - top, WOOD.mid); r(left + 1, top, 1, floor - top, WOOD.edge); r(left + bay - 3, top, 1, floor - top, WOOD.lit);
    r(left - 3, top - 4, bay + 6, 5, WOOD.lit); r(left - 3, top - 4, bay + 6, 1, WOOD.edge); r(left - 3, top, bay + 6, 1, WOOD.deep);
    r(left + 6, top + 4, bay - 12, alcove - 4, '#5b2f63'); for (let x = left + 12; x < right - 8; x += 8) r(x, top + 4, 1, alcove - 4, '#66386e'); r(left + 6, top + 4, bay - 12, 4, '#3a1c42');
    const slots = [];
    for (let l = 0; l < lines; l++) {
      const y = top + 12 + (l + 1) * (BOX.h + 16) - 0, n = Math.min(across, count - l * across), x0 = Math.round(cx - (n * (BOX.w + BOX.gap) - BOX.gap) / 2);
      r(left + 3, y, bay - 6, 5, WOOD.lit); r(left + 3, y, bay - 6, 1, '#e0a066'); r(left + 3, y + 4, bay - 6, 1, WOOD.deep);
      for (let i = 0; i < n; i++) { const x = x0 + i * (BOX.w + BOX.gap); slots.push({ x, y: y - BOX.h }); r(x + 2, y - 1, BOX.w + 3, 1, '#3a1c42'); }
      const free = x0 - left - 8; if (free > 22) { pile(left + 9, y); if (free > 30) vase(left + 26, y); plant(right - 22, y); }
      lamps.push([cx, y - BOX.h - 4, 58 + n * 16, [1.15, .82, .46]]);
    }
    r(cx - 15, top + 5, 30, 3, GOLD[1]); r(cx - 15, top + 5, 30, 1, GOLD[2]); r(cx - 13, top + 8, 26, 1, '#fff3c4'); r(cx - 1, top + 1, 2, 4, GOLD[0]);
    const doors = Math.max(2, Math.round(bay / 40)), dw = (bay - 8) / doors;   // the cupboard under it
    for (let i = 0; i < doors; i++) { const x = left + 5 + i * dw; r(x, plank + 8, dw - 2, 13, WOOD.dark); r(x + 1, plank + 9, dw - 4, 11, WOOD.lit); r(x + 3, plank + 11, dw - 8, 7, WOOD.mid); r(i % 2 ? x + 1 : x + dw - 5, plank + 13, 2, 2, GOLD[2]); }
    r(left, floor - 2, bay, 2, WOOD.deep);

    // ---- crown and skirting
    r(0, 0, W, 12, WOOD.dark); r(0, 9, W, 1, WOOD.edge); r(0, 10, W, 2, WOOD.lit); r(0, 12, W, 1, WOOD.deep); r(0, floor, W, 2, '#2a1420');

    // ---- rug, ladder, armchair and lamp
    const rw = Math.min(W * .46, 150), rh = Math.round((H - floor) * .62), ry = floor + Math.round((H - floor) * .54);
    for (const [k, c] of [[1, '#5c1f3f'], [.95, '#a83a63'], [.86, '#f0b8a0'], [.82, '#8c2f58'], [.56, '#a83a63'], [.5, '#f0b8a0'], [.46, '#6d2450']]) for (let i = -rh / 2 * k; i < rh / 2 * k; i++) { const q = Math.sqrt(Math.max(0, 1 - (i / (rh / 2 * k)) ** 2)) * rw / 2 * k; r(cx - q, ry + i, 2 * q, 1, c); }
    if (wide && W - right > 40) {
      const x = right + 14; r(right, 26, W - right, 2, GOLD[1]); r(right, 28, W - right, 1, GOLD[0]);
      for (let y = 24; y < floor + 10; y++) { const s = Math.round((y - 24) * .1); for (const d of [0, 17]) { r(x + d - s + 12, y, 3, 1, WOOD.lit); r(x + d - s + 12, y, 1, 1, '#e0a066'); r(x + d - s + 14, y, 1, 1, WOOD.dark); } }
      for (let y = 34; y < floor + 6; y += 11) { const s = Math.round((y - 24) * .1); r(x - s + 15, y, 14, 2, WOOD.edge); r(x - s + 15, y + 2, 14, 1, WOOD.deep); }
    }
    if (wide) {
      const ax = Math.max(6, Math.round(left - 74)), ay = floor + Math.round((H - floor) * .5), S = '#2c7a78', L = '#4aa39c', D = '#1c5055';
      for (let i = 0; i < 4; i++) r(ax - 2 + i, ay + i, 50 - 2 * i, 1, '#3f2220');
      r(ax + 6, ay - 42, 34, 34, S); r(ax + 8, ay - 44, 30, 2, S); r(ax + 8, ay - 44, 30, 1, L); r(ax + 6, ay - 42, 1, 26, L); r(ax + 38, ay - 42, 2, 26, D);
      for (const [a, b] of [[15, 36], [23, 36], [31, 36], [19, 29], [27, 29]]) { r(ax + a, ay - b, 1, 1, D); r(ax + a, ay - b - 1, 1, 1, L); }
      r(ax + 7, ay - 19, 32, 8, L); r(ax + 7, ay - 19, 32, 1, '#7cc9bd'); r(ax + 7, ay - 12, 32, 2, D);
      for (const a of [0, 36]) { r(ax + a, ay - 24, 10, 20, S); r(ax + a + 1, ay - 26, 8, 2, S); r(ax + a + 1, ay - 26, 8, 1, L); r(ax + a, ay - 24, 1, 20, L); r(ax + a + 9, ay - 24, 1, 20, D); r(ax + a + 3, ay - 21, 4, 4, D); r(ax + a + 4, ay - 20, 2, 2, S); }
      r(ax + 10, ay - 10, 26, 6, S); r(ax + 10, ay - 5, 26, 1, D); r(ax + 2, ay - 4, 5, 4, WOOD.dark); r(ax + 39, ay - 4, 5, 4, WOOD.dark);
      r(ax + 13, ay - 21, 13, 3, '#a8323e'); r(ax + 14, ay - 22, 11, 1, '#efe3c4');
      const lx = ax + (ax > 30 ? -14 : 52), ly = ay - 3;
      r(lx - 6, ly - 1, 13, 2, GOLD[0]); r(lx - 4, ly - 2, 9, 1, GOLD[1]); r(lx, ly - 58, 2, 56, GOLD[1]); r(lx, ly - 58, 1, 56, GOLD[2]);
      for (let i = 0; i < 16; i++) { const k = 5 + Math.round(i * .42); r(lx + 1 - k, ly - 72 + i, 2 * k, 1, i > 13 ? '#ffd27a' : '#f7b85c'); r(lx + 1 - k, ly - 72 + i, 2, 1, '#ffe3a6'); r(lx - 1 + k, ly - 72 + i, 2, 1, '#cf8436'); }
      lamps.push([lx + 1, ly - 56, 74, [1.2, .8, .4]]);
    }
    lamps.push([cx, floor + (H - floor) * .45, Math.max(90, bay * .8), [.75, .52, .34]]);   // light spilling over the rug

    // ---- light, in dithered steps
    const im = g.getImageData(0, 0, W, H), px = im.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      let a = .5, b = .42, c = .58; const t = (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;
      for (const [u, v, R, tint] of lamps) { const d = Math.hypot(x - u, (y - v) * .9) / R; if (d >= 1) continue; const f = Math.floor((1 - d) ** 1.3 * 7 + t) / 7; a += tint[0] * f; b += tint[1] * f; c += tint[2] * f; }
      const e = v => v < 1 ? v : 1 + (v - 1) * .28;
      px[i] *= e(a); px[i + 1] *= e(b); px[i + 2] *= e(c);
    }
    g.putImageData(im, 0, 0);
    return { slots, lamp: [cx, top + 10, bay] };
  }

  let stop = null;
  function openRoom(games, play) {
    const room = document.createElement('main'); room.id = 'room';
    room.innerHTML = '<canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><h1>Dev room</h1><a href="../">Back to MangoEgg</a><p id="tip" role="status">Pick a game to play</p>';
    const [wall, air] = room.querySelectorAll('canvas'), tip = room.querySelector('#tip');
    let busy = false, motes = [], scale = 1, frame = 0, W = 0, H = 0;
    const boxes = games.map(game => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'box'; b.setAttribute('aria-label', `Play ${game.title}`);
      const face = new Image(); face.alt = ''; face.draggable = false; face.src = game.cover; const bar = document.createElement('progress'); bar.max = 1; bar.value = 0; bar.hidden = true; bar.setAttribute('aria-label', 'Loading'); b.append(face, bar);
      const name = () => { if (!busy) tip.textContent = `Play ${game.title}`; }, rest = () => { if (!busy) tip.textContent = 'Pick a game to play'; };
      b.addEventListener('pointerenter', name); b.addEventListener('focus', name); b.addEventListener('pointerleave', rest); b.addEventListener('blur', rest);
      b.addEventListener('click', async () => {
        if (busy) return; busy = true; room.classList.add('busy'); b.classList.add('on'); bar.hidden = false; tip.className = ''; tip.textContent = `Loading ${game.title}`;
        try { await play(game, part => { bar.value = part; }); }
        catch (e) { console.error(e); busy = false; room.classList.remove('busy'); b.classList.remove('on'); bar.hidden = true; bar.value = 0; tip.className = 'bad'; tip.textContent = 'It didn\u2019t load. Check your connection and try again.'; }
      });
      room.append(b); return b;
    });
    function fit() {
      const w = innerWidth, h = innerHeight; scale = Math.max(1, Math.round(w > h * 1.1 ? Math.min(w / 300, h / 180) : w / 155) || 1); W = Math.ceil(w / scale); H = Math.ceil(h / scale);
      const { slots, lamp } = paint(wall, W, H, games.length); air.width = W; air.height = H;
      for (const c of [wall, air]) { c.style.width = W * scale + 'px'; c.style.height = H * scale + 'px'; }
      boxes.forEach((b, i) => { b.style.cssText = `left:${slots[i].x * scale}px;top:${slots[i].y * scale}px;width:${BOX.w * scale}px;height:${BOX.h * scale}px;--p:${scale}px`; });
      motes = Array.from({ length: Math.round(W / 11) }, () => ({ x: lamp[0] + (Math.random() - .5) * W * .8, y: lamp[1] + Math.random() * (H - lamp[1]) * .8, s: .04 + Math.random() * .07, t: Math.random() * 6 }));
    }
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    function drift(now) {
      const g = air.getContext('2d'); g.clearRect(0, 0, W, H);
      for (const m of motes) { m.y -= m.s; if (m.y < 16) m.y = H * .9; const a = .25 + .25 * Math.sin(now / 900 + m.t); g.fillStyle = `rgba(255,226,160,${a})`; g.fillRect(Math.round(m.x + Math.sin(now / 2600 + m.t) * 5), Math.round(m.y), 1, 1); }
      frame = requestAnimationFrame(drift);
    }
    document.body.replaceChildren(room); document.body.className = 'in-room'; fit(); addEventListener('resize', fit); if (!calm) frame = requestAnimationFrame(drift);
    stop = () => { cancelAnimationFrame(frame); removeEventListener('resize', fit); };
    return boxes;
  }
  window.devRoom = { openRoom, close: () => { stop?.(); stop = null; } };
})();

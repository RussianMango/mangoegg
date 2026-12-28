// The songs, their sleeves, and the picture above the player: a record player on a window ledge, with the city outside.
// sky = its colours from the top down, city = [far, middle, near] buildings, lit = how many windows are lit (0 to 1),
// sun or moon = [x, y, radius, colour], rain and lanterns move, label = the colour of the record's label. sleeve draws the 24 x 24 cover: r(x, y, w, h, colour), o(x, y, radius, colour).
const SONGS = [
  { id: 'title', name: 'City lights', about: 'The one that welcomes you in', time: 190, label: '#e8558a', sky: ['#33266b', '#5b3a92', '#a9509c', '#e8708a', '#ffb277'], city: ['#8a4a8e', '#6a3d86', '#3d2560'], lit: .4, sun: [128, 78, 26, '#fff0bd'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#5b3a92'); r(0, 9, 24, 15, '#e8708a'); o(12, 13, 6, '#fff0bd'); r(1, 13, 5, 11, '#3d2560'); r(7, 16, 5, 8, '#3d2560'); r(13, 11, 5, 13, '#3d2560'); r(19, 15, 4, 9, '#3d2560'); for (const [x, y] of [[2, 15], [4, 18], [8, 18], [10, 20], [14, 13], [16, 15], [14, 18], [20, 17], [20, 21]]) r(x, y, 1, 2, '#ffd98a'); } },
  { id: 'morning', name: 'Sunday morning', about: 'Coffee on, nowhere to be', time: 159, label: '#f0a03c', sky: ['#7cc4e4', '#a8dbe6', '#d8ecd8', '#ffe6b8', '#ffcf9a'], city: ['#c3c9d2', '#98a6c0', '#6d78a0'], lit: .06, sun: [350, 92, 20, '#fffbe0'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#e8834a'); r(0, 18, 24, 6, '#8a4632'); r(7, 11, 9, 8, '#f8f1e6'); r(16, 13, 3, 1, '#f8f1e6'); r(18, 13, 1, 4, '#f8f1e6'); r(16, 16, 3, 1, '#f8f1e6'); r(8, 11, 7, 1, '#6b3a26'); r(7, 17, 9, 2, '#dccbb8'); r(9, 6, 1, 3, '#ffd9a0'); r(10, 4, 1, 2, '#ffd9a0'); r(12, 7, 1, 2, '#ffd9a0'); r(13, 5, 1, 2, '#ffd9a0'); } },
  { id: 'day', name: 'Afternoon sun', about: 'A slow waltz around the flat', time: 111, label: '#3f9a8c', sky: ['#4a9fdc', '#6fb9e8', '#98d2ee', '#c4e8f0', '#e6f5ec'], city: ['#a9c6da', '#7f9fc4', '#56719f'], lit: .03, clouds: '#ffffff',
    sleeve: (r, o) => { r(0, 0, 24, 24, '#3f9a8c'); r(4, 3, 16, 16, '#f8f1e6'); r(5, 4, 14, 14, '#8fd0ee'); o(15, 8, 2, '#fff6d0'); r(6, 13, 4, 5, '#56719f'); r(11, 11, 4, 7, '#56719f'); r(16, 14, 3, 4, '#56719f'); r(11, 4, 1, 14, '#f8f1e6'); r(5, 10, 14, 1, '#f8f1e6'); r(2, 19, 20, 2, '#dccbb8'); } },
  { id: 'breeze', name: 'Open windows', about: 'Fresh air through every room', time: 144, label: '#3fa0b8', sky: ['#58b6dc', '#84cce4', '#b2e0e4', '#dcf0dc', '#fbeec4'], city: ['#b8d2d4', '#88b0bc', '#55809a'], lit: .03, clouds: '#ffffff', sun: [372, 52, 15, '#fffbe0'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#f6d9a8'); r(5, 3, 14, 16, '#fff6e6'); r(6, 4, 12, 14, '#84cce4'); r(8, 7, 5, 2, '#ffffff'); r(12, 11, 5, 2, '#ffffff'); r(6, 15, 12, 3, '#6cb06a'); for (let y = 2; y < 21; y++) { const w = Math.round(1.5 * Math.sin(y / 3)); r(2 + w, y, 5, 1, '#e8708a'); r(4 + w, y, 1, 1, '#f49aa8'); r(18 + w, y, 5, 1, '#e8708a'); r(20 + w, y, 1, 1, '#f49aa8'); } r(1, 1, 22, 1, '#8a4632'); } },
  { id: 'coffee', name: 'Second cup', about: 'No rush, the afternoon can wait', time: 157, label: '#b5683c', sky: ['#8aa6c4', '#b0bccb', '#d6cdc4', '#f0d6b0', '#f8c890'], city: ['#c2aea8', '#9c8488', '#6b5868'], lit: .1, clouds: '#fff4e2',
    sleeve: (r, o) => { r(0, 0, 24, 24, '#4f7f78'); o(12, 13, 9, '#f0dcc0'); o(12, 13, 6, '#fff6e6'); r(18, 11, 4, 1, '#fff6e6'); r(21, 12, 1, 3, '#fff6e6'); r(18, 15, 4, 1, '#fff6e6'); o(12, 13, 5, '#8a4a2c'); r(9, 11, 3, 2, '#f0c898'); r(13, 11, 3, 2, '#f0c898'); r(9, 13, 7, 1, '#f0c898'); r(10, 14, 5, 1, '#f0c898'); r(11, 15, 3, 1, '#f0c898'); r(12, 16, 1, 1, '#f0c898'); } },
  { id: 'bike', name: 'Bike weather', about: 'Downhill, with the wind behind you', time: 98, label: '#e8b020', sky: ['#3f9fe0', '#62b8ec', '#8cd0f2', '#b8e6f4', '#e0f6ee'], city: ['#a6cedc', '#78a8c8', '#4c76a4'], lit: .02, clouds: '#ffffff', sun: [112, 50, 14, '#fff6c0'], trees: ['#6cb45a', '#4a9650'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#ffd24a'); r(0, 19, 24, 5, '#5aa852'); for (const x of [6, 17]) { o(x, 15, 4, '#2c2438'); o(x, 15, 3, '#ffd24a'); r(x, 15, 1, 1, '#2c2438'); } for (let k = 0; k < 6; k++) { r(6 + k * .5, 15 - k, 1, 1, '#d8432f'); r(12 + k * .7, 15 - k, 1, 1, '#d8432f'); r(9 + k * .55, 10 + k, 1, 1, '#d8432f'); r(17 - k * .3, 15 - k * 1.3, 1, 2, '#d8432f'); } r(8, 10, 8, 1, '#d8432f'); r(7, 8, 4, 1, '#2c2438'); r(15, 7, 4, 1, '#2c2438'); } },
  { id: 'street', name: 'Down on the street', about: 'Out the door with a spring in your step', time: 137, label: '#d8573f', sky: ['#5c8fd0', '#86aedd', '#bcc9dc', '#f0d2b8', '#ffc48f'], city: ['#b59bb0', '#8b7299', '#584872'], lit: .15, clouds: '#fff0e0',
    sleeve: (r, o) => { r(0, 0, 24, 24, '#ffc48f'); r(0, 4, 7, 14, '#a64b3c'); r(17, 2, 7, 16, '#584872'); for (const y of [6, 10]) { r(1, y, 2, 2, '#ffe6b0'); r(4, y, 2, 2, '#ffe6b0'); r(19, y, 2, 2, '#ffe6b0'); } r(0, 18, 24, 6, '#4a4358'); r(3, 20, 4, 1, '#ffe6b0'); r(11, 20, 4, 1, '#ffe6b0'); r(19, 20, 4, 1, '#ffe6b0'); r(12, 7, 1, 11, '#2c2438'); r(10, 6, 5, 2, '#2c2438'); r(11, 8, 3, 1, '#fff0bd'); } },
  { id: 'park', name: 'Under the trees', about: 'A bench, some shade, a while to sit', time: 181, label: '#5a9c4a', sky: ['#69b4dc', '#93cde4', '#bfe2dc', '#e4efc8', '#f6eeb8'], city: ['#b4cdc8', '#8fb3ae', '#5e8a80'], lit: .03, clouds: '#ffffff', trees: ['#4c8f52', '#377346'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#a8dbe6'); r(0, 17, 24, 7, '#7dbb5c'); r(7, 11, 3, 9, '#7a4a32'); o(8, 8, 6, '#377346'); o(7, 6, 4, '#4c8f52'); r(14, 16, 8, 1, '#b9683e'); r(14, 13, 8, 2, '#b9683e'); r(15, 17, 1, 3, '#5a3426'); r(20, 17, 1, 3, '#5a3426'); } },
  { id: 'diner', name: 'Burgers and booths', about: 'Order up, extra pickles', time: 96, label: '#e2503c', sky: ['#3f4c96', '#7a5aa8', '#cc6a98', '#ff9a78', '#ffd088'], city: ['#a0608f', '#75457f', '#43295f'], lit: .4, clouds: '#ffb48f',
    sleeve: (r, o) => { for (let y = 0; y < 24; y += 4) for (let x = 0; x < 24; x += 4) r(x, y, 4, 4, (x + y) % 8 ? '#e2503c' : '#fff0dc'); r(3, 5, 18, 15, '#fff0dc'); r(6, 7, 12, 4, '#e8a24c'); r(7, 6, 10, 1, '#e8a24c'); r(8, 7, 1, 1, '#fff0dc'); r(12, 8, 1, 1, '#fff0dc'); r(15, 7, 1, 1, '#fff0dc'); r(5, 11, 14, 1, '#6cb04a'); r(6, 12, 12, 2, '#6b3422'); r(6, 14, 12, 1, '#ffd23c'); r(6, 15, 12, 3, '#d98f3c'); } },
  { id: 'store', name: 'Corner store', about: 'Humming coolers and midnight snacks', time: 116, label: '#2f8fa8', sky: ['#1c2456', '#34387c', '#5e4a94', '#96609e', '#d07c94'], city: ['#5a4684', '#40346e', '#231d48'], lit: .5, moon: [372, 48, 11, '#fff2cf'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#231d48'); r(2, 8, 20, 13, '#fff0c8'); for (let x = 2; x < 22; x += 4) { r(x, 5, 2, 5, '#e2503c'); r(x + 2, 5, 2, 5, '#fff6e6'); } r(4, 12, 7, 6, '#7fd0dc'); r(5, 15, 2, 3, '#e2503c'); r(8, 14, 2, 4, '#f0a03c'); r(14, 11, 5, 10, '#2f8fa8'); r(15, 12, 3, 5, '#bfeaf0'); r(0, 21, 24, 3, '#40346e'); } },
  { id: 'den', name: 'Next door', about: 'Little bleeps through the wall', time: 163, label: '#5ad07a', sky: ['#161a3e', '#262a5c', '#3a3a78', '#574c90', '#7a5e9e'], city: ['#454078', '#322f62', '#1b1a3e'], lit: .45, stars: 1, moon: [120, 44, 9, '#e8ecff'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#1b1a3e'); r(3, 4, 18, 13, '#c9c2b4'); r(5, 6, 14, 9, '#10241c'); for (const [x, y, w] of [[9, 7, 1], [14, 7, 1], [8, 8, 8], [7, 9, 2], [11, 9, 2], [15, 9, 2], [7, 10, 10], [8, 11, 1], [15, 11, 1], [9, 12, 2], [13, 12, 2]]) r(x, y, w, 1, '#5ad07a'); r(10, 17, 4, 2, '#9a9284'); r(6, 19, 12, 2, '#c9c2b4'); } },
  { id: 'club', name: 'One more song', about: 'You said that three songs ago', time: 135, label: '#ff4fb0', sky: ['#120c34', '#2a1458', '#561f80', '#962c94', '#e04a9c'], city: ['#5a2478', '#3c1a62', '#1c0e3a'], lit: .55, stars: 1, beams: ['#ff6cc0', '#5ce0ff'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#1c0e3a'); o(12, 9, 6, '#ff6cc0'); for (let y = 4; y < 16; y += 3) r(6, y, 13, 1, '#a02c8c'); for (let x = 8; x < 18; x += 3) r(x, 3, 1, 13, '#a02c8c'); r(12, 0, 1, 3, '#d9caf2'); r(9, 6, 2, 2, '#fff0fa'); for (const [x, c] of [[1, '#5ce0ff'], [5, '#ff6cc0'], [9, '#ffd98a'], [13, '#5ce0ff'], [17, '#ff6cc0'], [21, '#ffd98a']]) r(x, 19 + x % 2, 2, 3, c); } },
  { id: 'night', name: 'Lights out', about: 'Windows going dark, one by one', time: 192, label: '#5a78d8', sky: ['#0c1236', '#141d4e', '#202c68', '#303e80', '#465494'], city: ['#2e3a72', '#212a5a', '#111636'], lit: .3, stars: 1, moon: [352, 50, 16, '#f4f0dc'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#141d4e'); o(14, 9, 6, '#f4f0dc'); o(17, 7, 5, '#141d4e'); for (const [x, y] of [[3, 4], [6, 10], [2, 14], [21, 15], [20, 3]]) r(x, y, 1, 1, '#fff'); r(0, 19, 7, 5, '#0a0e28'); r(7, 17, 6, 7, '#0a0e28'); r(14, 20, 10, 4, '#0a0e28'); r(9, 19, 2, 2, '#ffd98a'); } },
  { id: 'lanterns', name: 'Paper lanterns', about: 'Little lights, drifting up and away', time: 169, label: '#f08a4a', sky: ['#1a1444', '#2c1e5e', '#4a2c74', '#743e80', '#a45880'], city: ['#4e3470', '#38245a', '#1e143c'], lit: .25, stars: 1, lanterns: 1,
    sleeve: (r, o) => { r(0, 0, 24, 24, '#2c1e5e'); for (const [x, y, w, c] of [[9, 7, 8, '#f08a4a'], [3, 3, 4, '#d8604a'], [18, 14, 4, '#ffb45c'], [3, 16, 3, '#f08a4a']]) { r(x + 1, y - 1, w - 2, 1, '#8a3428'); r(x, y, w, w, c); r(x + 1, y + 1, w - 2, w - 2, '#ffd27a'); r(x + 1, y + w, w - 2, 1, '#8a3428'); } r(12, 17, 2, 4, '#d8604a'); r(12, 10, 2, 3, '#fff6d0'); r(20, 5, 1, 1, '#fff'); r(1, 11, 1, 1, '#fff'); r(16, 2, 1, 1, '#fff'); } },
  { id: 'rain', name: 'Rain on the glass', about: 'Stay in, it can pour all it likes', time: 165, label: '#4a90b0', sky: ['#141c38', '#1e2a4c', '#2a3a60', '#3a4e74', '#506888'], city: ['#34486a', '#25344f', '#141d34'], lit: .35, rain: 1,
    sleeve: (r, o) => { r(0, 0, 24, 24, '#25344f'); r(0, 15, 24, 9, '#141d34'); o(6, 14, 2, '#c88a4a'); o(17, 17, 3, '#a85a6a'); o(12, 9, 1, '#ffd98a'); for (const [x, y, h] of [[3, 2, 6], [8, 5, 9], [13, 13, 6], [15, 1, 7], [20, 6, 8]]) { r(x, y, 1, h, '#6a90b4'); r(x - 1, y + h, 3, 2, '#a8d4ec'); r(x - 1, y + h, 1, 1, '#fff'); } } },
  { id: 'moon', name: 'Moon over the rooftops', about: 'A waltz for whoever is still awake', time: 133, label: '#c8b878', sky: ['#101840', '#1a2658', '#283870', '#3c5088', '#5a70a0'], city: ['#364a7c', '#26365f', '#131c3a'], lit: .16, stars: 1, moon: [350, 52, 32, '#fbf2cc'],
    sleeve: (r, o) => { r(0, 0, 24, 24, '#283870'); o(12, 9, 7, '#fbf2cc'); o(9, 7, 1, '#e4d6a4'); o(14, 11, 1, '#e4d6a4'); r(15, 6, 1, 1, '#e4d6a4'); for (let k = 0; k < 7; k++) { r(6 - k, 15 + k, k * 2 + 1, 1, '#131c3a'); r(18 - k, 17 + k, k * 2 + 1, 1, '#0c1228'); } r(0, 21, 24, 3, '#131c3a'); r(9, 14, 3, 8, '#131c3a'); r(5, 19, 2, 2, '#ffd98a'); r(17, 21, 2, 2, '#ffd98a'); } },
  { id: 'lull', name: 'Slow evenings', about: 'For a hot bath, or falling asleep', time: 91, label: '#6a4ac0', sky: ['#2a2260', '#443486', '#6a4aa4', '#9468b4', '#c894bc'], city: ['#7a5a9e', '#594486', '#33275c'], lit: .25, stars: 1,
    sleeve: (r, o) => { r(0, 0, 24, 24, '#6a4ac0'); o(8, 8, 3, '#b9a4ee'); o(16, 5, 2, '#b9a4ee'); o(15, 11, 2, '#d8caf8'); r(7, 7, 1, 1, '#fff'); r(15, 4, 1, 1, '#fff'); r(2, 14, 20, 2, '#fff6ee'); r(3, 16, 18, 4, '#f0dcd8'); r(5, 20, 14, 1, '#d0b4b8'); r(5, 21, 2, 1, '#ffd98a'); r(17, 21, 2, 1, '#ffd98a'); o(6, 13, 2, '#fff'); o(11, 13, 2, '#fff'); o(17, 13, 2, '#fff'); } },
];

const painter = g => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const e = (x, y, rx, ry, c) => { for (let k = -ry; k <= ry; k++) { const w = Math.round(rx * Math.sqrt(1 - (k / (ry + .5)) ** 2)); r(x - w, y + k, w * 2 + 1, 1, c); } };
  return { r, e, o: (x, y, s, c) => e(x, y, s, s, c) };
};
function sleeveOf(song) {
  if (song.cover) return song.cover;
  const c = document.createElement('canvas'); c.width = c.height = 24;
  const { r, o } = painter(c.getContext('2d')); song.sleeve(r, o); return song.cover = c;
}
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// Everything that stands still, painted once for each song.
const W = 480, H = 200, LEDGE = 152, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function backdrop(song) {
  if (song.view) return song.view;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), { r, e, o } = painter(g), rnd = dice(97), last = song.sky.length - 1; g.imageSmoothingEnabled = false;
  for (let y = 0; y < LEDGE; y++) for (let x = 0; x < W; x++) { const at = y / (LEDGE - 12) * last, k = Math.min(last, Math.floor(at) + (at % 1 > (BAYER[y % 4 * 4 + x % 4] + .5) / 16 ? 1 : 0)); g.fillStyle = song.sky[k]; g.fillRect(x, y, 1, 1); }
  if (song.stars) for (let i = 0; i < 90; i++) { const y = rnd() * 80; r(rnd() * W, y, 1, 1, rnd() < .3 ? '#ffffff' : '#a9b0e8'); }
  for (const [x, y, s, color] of [song.sun, song.moon].filter(Boolean)) { g.globalAlpha = .25; o(x, y, s + 4, color); g.globalAlpha = 1; o(x, y, s, color); }
  if (song.clouds) for (const [x, y, w] of [[40, 40, 70], [170, 26, 54], [330, 46, 84], [420, 24, 44], [250, 62, 50]]) { r(x, y, w, 3, song.clouds); r(x + 8, y - 3, w * .55, 3, song.clouds); g.globalAlpha = .4; r(x + 5, y + 3, w - 12, 1, song.clouds); g.globalAlpha = 1; }
  if (song.beams) song.beams.forEach((color, n) => { g.globalAlpha = .16; g.fillStyle = color; for (const [x, to] of n ? [[150, 90], [330, 420]] : [[100, 170], [390, 320]]) { g.beginPath(); g.moveTo(x, 130); g.lineTo(to - 16, 0); g.lineTo(to + 16, 0); g.fill(); } g.globalAlpha = 1; });
  song.city.forEach((color, row) => {   // far buildings first
    for (let x = -8; x < W;) {
      const w = 16 + Math.floor(rnd() * 22), h = [52, 40, 20][row] + Math.floor(rnd() * [34, 26, 18][row]), y = LEDGE - h; r(x, y, w, h, color);
      g.globalAlpha = .22; r(x, y, w, 1, '#fff0dc'); r(x + w - 4, y + 1, 4, h, '#160a2c'); g.globalAlpha = 1;
      if (row < 2 && rnd() < .3) r(x + w / 2, y - 8, 1, 8, color);
      for (let j = y + 4; j < LEDGE - 3; j += 5) for (let i = x + 3; i < x + w - 6; i += 4) if (rnd() < song.lit) r(i, j, 2, 2, rnd() < .15 ? '#8fe0ec' : '#ffd98a');
      x += w + (row === 2 ? Math.floor(rnd() * 5) : 0);
    }
  });
  if (song.trees) song.trees.forEach((color, row) => { for (let x = -4; x < W + 10; x += 15) o(x + rnd() * 9, LEDGE - 5 + row * 6, 11 + Math.floor(rnd() * 5), color); });
  // the string of lights
  for (let x = 0; x < W; x++) { const y = 5 + Math.round(9 * Math.sin(Math.PI * (x % 120) / 120)); r(x, y, 1, 1, '#2a1836'); if (x % 24 === 12) { const color = ['#ffd98a', '#ff9f8c', '#a8e4ff'][Math.floor(x / 24) % 3]; g.globalAlpha = .25; o(x, y + 4, 5, color); g.globalAlpha = 1; r(x - 1, y + 1, 3, 1, '#2a1836'); r(x - 1, y + 2, 3, 4, color); } }
  // the ledge
  r(0, LEDGE, W, H - LEDGE, '#8a4f3c'); r(0, LEDGE, W, 2, '#d08a5c'); r(0, LEDGE + 2, W, 1, '#b46c4a'); r(0, 190, W, 10, '#5e3130'); r(0, 189, W, 1, '#b46c4a');
  for (let i = 0; i < 60; i++) r(rnd() * W, LEDGE + 5 + rnd() * 32, 8 + rnd() * 26, 1, '#7c4436');
  // a plant at each end
  for (const px of [44, 436]) {
    e(px + 3, 178, 17, 3, '#6c3a32');
    for (const [dx, h, lean] of [[-3, 34, -13], [2, 42, -4], [4, 36, 9], [-5, 24, -20], [6, 25, 20], [0, 30, 3]]) for (let k = 0; k < h; k++) { const x = px + dx + lean * (k / h) ** 1.6, w = 4 * (1 - k / h) + 1; r(x - w / 2, 160 - k, w, 1, '#2f7a56'); r(x - w / 2, 160 - k, Math.max(1, w / 2), 1, '#57b37a'); }
    for (let k = 0; k < 18; k++) { r(px - 12 + k / 4, 160 + k, 24 - k / 2, 1, '#c46a42'); r(px + 7 - k / 4, 160 + k, 5, 1, '#9c4c34'); } r(px - 14, 158, 28, 4, '#e08e5c'); r(px + 8, 158, 6, 4, '#b8653f');
  }
  // the sleeve of the song, leaning on the window
  e(162, 180, 27, 2, '#6c3a32'); r(135, 129, 52, 52, '#2a1836'); r(136, 130, 50, 50, '#fff0dc'); g.drawImage(sleeveOf(song), 137, 131, 48, 48);
  // the record player
  e(248, 187, 56, 3, '#6c3a32'); r(196, 158, 104, 24, '#a85a3a'); r(196, 158, 104, 2, '#d98a5a'); r(290, 160, 10, 22, '#8a442f'); r(196, 180, 104, 3, '#6e3428'); r(200, 183, 8, 3, '#2a1836'); r(288, 183, 8, 3, '#2a1836');
  for (let k = 0; k < 22; k++) r(196 + (22 - k) / 2, 136 + k, 104 - (22 - k), 1, k ? '#c8764c' : '#eaa878');
  r(204, 165, 40, 11, '#4a2430'); for (let x = 206; x < 243; x += 3) r(x, 166, 1, 9, '#7a4450'); o(258, 170, 4, '#f2d9b0'); r(258, 167, 1, 3, '#4a2430'); o(272, 170, 4, '#f2d9b0'); r(274, 169, 2, 1, '#4a2430'); r(282, 169, 3, 3, song.label);
  e(243, 147, 37, 9, '#6e3428'); e(243, 146, 36, 9, '#d9cfe0');
  return song.view = c;
}

// turn = how far the record has gone round, arm = 0 (parked) to 1 (at the end of the song), beat = for the cat's tail
function paintScene(g, song, turn, arm, beat) {
  const { r, e, o } = painter(g); g.drawImage(backdrop(song), 0, 0);
  if (song.rain) for (let i = 0; i < 130; i++) {   // behind everything on the ledge, so not where something stands
    const x = i * 97 % W, y = (i * 61 + beat * (90 + i % 4 * 14)) % (LEDGE + 8) - 8; if (y > 108 && !(x > 74 && x < 132 || x > 356 && x < 406)) continue;
    r(x, y, 1, 5 + i % 3, i % 3 ? '#6d8cae' : '#a4c4dc');
  }
  if (song.lanterns) for (let i = 0; i < 11; i++) {   // rising from behind the city
    const s = 3 + i % 3 * 2, y = 100 - (i * 37 + beat * (1.2 + i % 3 * .5)) % 92, x = 24 + i * 43 + Math.sin(beat * .3 + i) * 5; if (y > 92) continue;
    g.globalAlpha = .22; o(x, y + s / 2, s + 2, '#ffb45c'); g.globalAlpha = 1; r(x - s / 2, y, s, s + 1, i % 2 ? '#f08a4a' : '#ffb45c'); r(x - s / 2 + 1, y + 1, s - 2, s, '#ffe2a0'); r(x - s / 2 + 1, y + s + 1, s - 2, 1, '#a8443a');
  }
  const cx = 243, cy = 144;
  e(cx, cy + 1, 34, 8, '#0c0814'); e(cx, cy, 34, 8, '#1a1424'); e(cx, cy, 28, 6, '#2b2338'); e(cx, cy, 26, 6, '#1a1424'); e(cx, cy, 20, 4, '#2b2338'); e(cx, cy, 18, 4, '#1a1424');
  for (const side of [0, Math.PI]) for (let d = 14; d < 32; d++) for (const w of [-.12, 0, .12]) r(cx + Math.cos(turn + side + w) * d, cy + Math.sin(turn + side + w) * d * .24, 1, 1, '#5a4e70');   // light on the grooves
  e(cx, cy, 11, 3, song.label); r(cx + Math.cos(turn) * 7 - 1, cy + Math.sin(turn) * 2, 3, 1, '#fff0dc'); r(cx, cy - 1, 1, 2, '#fff0dc');
  // the arm swings in from the right as the song goes on
  const px = 286, py = 141, tx = arm === null ? 285 : 273 - arm * 14, ty = arm === null ? 153 : 148 - arm * 2;
  o(px, py, 4, '#8f86a0'); o(px, py - 1, 3, '#e8e2ee'); for (let k = 0; k <= 20; k++) { r(px + (tx - px) * k / 20, py - 3 + (ty - py + 1) * k / 20, 2, 1, '#f4eef8'); r(px + (tx - px) * k / 20, py - 2 + (ty - py + 1) * k / 20, 2, 1, '#6a6080'); } r(tx - 2, ty - 2, 5, 3, '#2a1836');
  // the cat, looking out
  const x = 338, sway = Math.round(Math.sin(beat) * 5), fur = '#3a2c4a', lit = '#8470a0';
  e(x + 3, 181, 22, 2, '#6c3a32'); for (let k = 0; k < 24; k++) o(x + 13 + k * .8, 177 - (k / 23) ** 2 * 14 + (k / 23) ** 2 * sway, 2, fur);
  e(x, 166, 14, 15, fur); e(x, 156, 11, 12, fur); e(x, 141, 11, 9, fur);
  for (let k = 0; k < 8; k++) { r(x - 10, 135 - k, 7 - k * .8, 1, fur); r(x + 4 + k * .8, 135 - k, 7 - k * .8, 1, fur); }
  for (let k = 0; k < 16; k++) r(x - 13 + Math.abs(k - 9) / 4, 156 + k, 1, 1, lit); r(x - 10, 128, 1, 8, lit); r(x - 11, 138, 1, 6, lit); r(x + 11, 128, 1, 7, lit); r(x - 5, 148, 11, 2, song.label);
}

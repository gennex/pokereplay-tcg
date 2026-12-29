// Dibuja en píxeles las cartas de la portada: marco, paisaje, bolas de energía y golpe
const lienzo = (w, h, pinta) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); pinta((px, py, color, an = 1, al = 1) => { x.fillStyle = color; x.fillRect(px, py, an, al); }, x); return c.toDataURL(); };
// Trama de puntos: mezcla dos colores sin degradado
const TRAMA = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const tono = (colores, v, x, y) => { const n = Math.max(0, Math.min(.999, v)) * (colores.length - 1), i = Math.floor(n); return colores[i + (n - i > (TRAMA[y % 4 * 4 + x % 4] + .5) / 16 ? 1 : 0)]; };

export const ANCHO = 84, ALTO = 117;
const HUECO = { x: 6, y: 21, w: 72, h: 44 };
const ESTILOS = {
  geng: { cuerpo: ['#b679dc', '#9a59c4', '#7a41a5', '#5c2d84'], cielo: ['#140c30', '#2a1757', '#4a2a80', '#7440a4'], fondo: '#23123f', suelo: ['#1a0d2e', '#0e0719'] },
  nido: { cuerpo: ['#6f88a8', '#566e8f', '#415673', '#2e3e56'], cielo: ['#6fbdf0', '#9ad4f7', '#c9eafb', '#eef9ff'], fondo: '#4a9a58', suelo: ['#76c257', '#3f8a3c'] } };
const loma = (x, a, b, c) => Math.round(Math.sin(x / a + c) * b + Math.sin(x / (a * .43) + c * 2) * b * .4);

export const carta = sitio => lienzo(ANCHO, ALTO, p => { const e = ESTILOS[sitio], W = ANCHO, H = ALTO;
  const corte = [3, 2, 1], dentro = (x, y) => { const f = Math.min(y, H - 1 - y); return f > 2 || (x >= corte[f] && x < W - corte[f]); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dentro(x, y)) {
    const b = Math.min(x, y, W - 1 - x, H - 1 - y), luz = x === b || y === b;
    p(x, y, b === 0 ? '#23252e' : b === 1 ? (luz ? '#ffffff' : '#7d8494') : b === 2 ? ((x + y) % 34 < 5 ? '#ffffff' : '#ccd1da') : b === 3 ? (luz ? '#7d8494' : '#f2f4f7') : tono(e.cuerpo, (y - 4) / (H - 8) * .8 + x / W * .2, x, y)); }
  const { x: X, y: Y, w, h } = HUECO, suelo = Math.round(h * .7);
  p(X - 2, Y - 2, '#23252e', w + 4, h + 4); p(X - 1, Y - 1, '#f7f8fa', w + 2, h + 2); p(X, Y + h, '#9aa1af', w + 1, 1); p(X + w, Y, '#9aa1af', 1, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p(X + x, Y + y, tono(e.cielo, y / suelo, x, y));
  if (sitio === 'geng') {
    for (const [x, y] of [[5, 5], [13, 11], [22, 4], [33, 9], [42, 3], [8, 20], [27, 17], [68, 22], [47, 14], [65, 4]]) p(X + x, Y + y, '#e9d8ff');
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y < 54) p(X + 57 + x, Y + 10 + y, x * x + y * y > 38 && x + y > 3 ? '#d9c27a' : '#fff3c4');
    for (const [x, y, n] of [[54, 7, 3], [60, 11, 2], [55, 13, 2]]) p(X + x, Y + y, '#e6d08c', n, n);
  } else for (const [x, y, n] of [[5, 6, 15], [46, 4, 18], [28, 14, 11]]) { p(X + x, Y + y + 2, '#fff', n, 3); p(X + x + 3, Y + y, '#fff', n - 8, 2); p(X + x + 2, Y + y + 5, '#c3e2f5', n - 3, 1); }
  for (let x = 0; x < w; x++) { const s = suelo - 5 + loma(x, 9, 3, sitio === 'geng' ? 1 : 4); p(X + x, Y + s, e.fondo, 1, h - s); }
  for (let y = suelo; y < h; y++) for (let x = 0; x < w; x++) p(X + x, Y + y, tono(e.suelo, (y - suelo) / (h - suelo), x, y));
  if (sitio === 'geng') for (const x of [6, 60]) { p(X + x, Y + suelo - 7, '#6b5a86', 7, 9); p(X + x + 1, Y + suelo - 8, '#6b5a86', 5, 1); p(X + x + 6, Y + suelo - 6, '#43345c', 1, 8); p(X + x + 3, Y + suelo - 5, '#43345c', 1, 4); p(X + x + 2, Y + suelo - 4, '#43345c', 3, 1); }
  else for (const [x, y] of [[4, 3], [15, 8], [29, 4], [44, 9], [58, 3], [67, 8]]) { p(X + x, Y + suelo + y, '#2f6f33', 1, 2); p(X + x + 1, Y + suelo + y + 1, '#2f6f33'); p(X + x + 2, Y + suelo + y - 1, '#a4e07e', 1, 3); }
  for (const y of [86, 104]) { p(X, y, '#ffffff', w); p(X, y + 1, '#00000055', w); }
});

const BOLAS = {
  Psíquica: ['#a34fd0', '#74309c', '.......|..###..|.#...#.|#..#..#|.#...#.|..###..|.......'],
  Oscura: ['#34546e', '#1b3145', '..###..|.###...|###....|###....|###...#|.######|..####.'],
  Lucha: ['#cf6a34', '#96441b', '.#.#.#.|.#.#.#.|.#.#.#.|.######|.#...##|.######|..####.'],
  Incolora: ['#b9b0a2', '#8a8174', '...#...|...#...|#######|.#####.|..###..|.##.##.|.#...#.'] };
export const bola = tipo => { const [c, o, d] = BOLAS[tipo], f = d.split('|');
  return `<img class="bolita" alt="" src="${lienzo(11, 11, p => { for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const r = Math.hypot(x - 5, y - 5); if (r < 5.6) p(x, y, r > 4.4 ? '#1d1428' : f[y - 2]?.[x - 2] === '#' ? '#fff' : x + y > 11 ? o : c); } })}">`; };

export const destello = color => lienzo(27, 27, p => { for (let y = 0; y < 27; y++) for (let x = 0; x < 27; x++) { const dx = x - 13, dy = y - 13, r = Math.hypot(dx, dy), a = Math.abs(((Math.atan2(dy, dx) / Math.PI * 4 + 8.5) % 1) - .5) * 2, l = 13.5 - a * 8; if (r < l) p(x, y, r > l - 2 ? '#23252e' : r > l * .55 ? color : '#fff'); } });

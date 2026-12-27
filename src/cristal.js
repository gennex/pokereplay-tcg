// CRISTAL: curva lo que se ve tras el borde de los controles, como en Liquid Glass.
// Solo en Chromium (la app de Claude y Chrome). En el resto queda el desenfoque de estilo.css.
const NS = 'http://www.w3.org/2000/svg';
const puede = () => navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium') && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-transparency:reduce)').matches;
let svg, n = 0;
function mapa(w, H, r, borde) {
  const c = document.createElement('canvas'); c.width = w; c.height = H;
  const x = c.getContext('2d'), im = x.createImageData(w, H), d = im.data;
  for (let j = 0, p = 0; j < H; j++) for (let i = 0; i < w; i++, p += 4) {
    const px = i + .5 - w / 2, py = j + .5 - H / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - H / 2 + r;
    const mx = Math.max(qx, 0), my = Math.max(qy, 0), l = Math.hypot(mx, my), dentro = r - l - Math.min(Math.max(qx, qy), 0);
    let nx, ny; if (l > 0) { nx = mx / l; ny = my / l; } else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
    const t = Math.max(0, 1 - dentro / borde), f = t * t * t;
    d[p] = 128 - Math.sign(px) * nx * f * 127; d[p + 1] = 128 - Math.sign(py) * ny * f * 127; d[p + 2] = 128; d[p + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL();
}
export function lente(el, { borde = 22, fuerza = 46, blur = 7 } = {}) {
  if (!puede()) return;
  if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('style', 'position:absolute;width:0;height:0'); svg.setAttribute('aria-hidden', 'true'); document.body.append(svg); }
  const id = 'lente' + n++, f = document.createElementNS(NS, 'filter'); f.id = id; svg.append(f);
  for (const [k, v] of Object.entries({ x: 0, y: 0, width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
  let antes = '';
  const ro = new ResizeObserver(() => {
    const w = el.offsetWidth, H = el.offsetHeight, k = w + 'x' + H; if (!w || !H || k === antes) return; antes = k;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, H / 2, w / 2);
    f.innerHTML = `<feImage href="${mapa(w, H, r, borde)}" x="0" y="0" width="${w}" height="${H}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feDisplacementMap in="b" in2="m" scale="${fuerza}" xChannelSelector="R" yChannelSelector="G"/>`;
    el.style.backdropFilter = `url(#${id}) saturate(1.7)`;
  });
  ro.observe(el);
}

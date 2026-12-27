// IDIOMAS: traduce los textos de la página. El texto español es la clave; {0}, {1}… son los huecos.
// Lo que viene del historial (jugadas y nombres de cartas) no se traduce: se enseña tal como lo escribió el juego.
import { TEXTOS } from './textos.js';
export const IDIOMAS = ['es', 'en', 'ja', 'de'];
let actual = 'es';
const claves = new Map(TEXTOS.map(f => [f[0], f]));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const moldes = TEXTOS.filter(f => /\{\d\}/.test(f[0])).map(f => [new RegExp('^' + f[0].split(/\{\d\}/).map(esc).join('(.+?)') + '$'), f[0].match(/\{\d\}/g).map(x => +x[1]), f]);
const llenar = (s, a) => s.replace(/\{(\d)\}/g, (m, n) => a[n] ?? m);
// Admite la clave con sus huecos aparte, o un texto español ya montado (los avisos que calcula estado.js)
export function tx(clave, ...a) {
  const n = IDIOMAS.indexOf(actual), f = claves.get(clave);
  if (f) return llenar(f[n], a);
  if (n) for (const [re, orden, g] of moldes) { const m = String(clave).match(re); if (m) { const v = []; orden.forEach((o, k) => { v[o] = m[k + 1]; }); return llenar(g[n], v); } }
  return llenar(String(clave), a);
}
export const idioma = () => actual;
// 'auto': el primero que entienda el navegador; si no hay ninguno, inglés
export const elegir = (o, del = navigator.languages ?? [navigator.language]) => (IDIOMAS.includes(o) ? o : del.map(l => l.slice(0, 2)).find(l => IDIOMAS.includes(l)) ?? 'en');

// Textos fijos de index.html: se apuntan una vez, antes de que el visor escriba nada
let fijos = null;
function apuntar() {
  fijos = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) { const s = n.nodeValue.trim(); if (s && claves.has(s)) fijos.push(v => { n.nodeValue = v; }, s); }
    else for (const a of ['aria-label', 'title', 'placeholder']) { const s = n.getAttribute(a); if (s && claves.has(s)) fijos.push(v => n.setAttribute(a, v), s); }
  }
}
export function ponerIdioma(l) {
  if (!fijos) apuntar();
  actual = l; document.documentElement.lang = l;
  for (let k = 0; k < fijos.length; k += 2) fijos[k](tx(fijos[k + 1]));
}

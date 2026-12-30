// CARTAS REALES: imágenes de TCGdex, solo en la web abierta (claude.ai no deja cargar imágenes de otras webs).
// Con código en el historial sale esa carta. Sin él, la primera edición con ese nombre; si un Pokémon tiene
// versiones distintas, solo cuando sus ataques aclaran cuál es; si no, sale pixelado y marcado como dudoso.
import { idioma } from './idiomas.js';
import { enEspanol, codigoDe } from './nombres.js';
export const hayReales = !!globalThis.document?.querySelector('meta[name="cartas-reales"]');
const WEB = 'https://assets.tcgdex.net/', RESERVA = { es: ['es', 'en'], en: ['en', 'es'], de: ['de', 'en', 'es'], ja: ['ja', 'en', 'es'] };
let activas = false, D = null, pedido = null, avisar = () => {}, espera = 0, ultima = [];
let vistos = new Map();                                        // Pokémon sin código -> ataques y habilidades que ha usado
const hechas = new Map(), enCurso = new Set();                 // «idioma carta» -> dirección, o null si no hay imagen
export const alLlegar = f => { avisar = f; };
const avisa = () => { clearTimeout(espera); espera = setTimeout(() => avisar(), 120); };
// [expansión, número] de una carta, o null si no se puede saber
function cual(carta) {
  const c = codigoDe(carta); if (c) return D.sets[c[0]] && /^\d+$/.test(c[1]) ? [c[0], +c[1]] : null;
  const l = D.nombres[enEspanol(carta)]; if (!l) return null;
  const v = vistos.get(carta) ?? [], q = l[0][2] ? (v.length ? l.filter(x => v.every(a => x[2].includes(a))) : []) : l;
  return q.length === 1 && q[0][0] ? q[0] : null;
}
// Las Energías básicas corrientes son todas iguales: vale la imagen de cualquier expansión
const basica = carta => D.energias[enEspanol(carta).match(/^Energía (\S+?)( Básica)?$/)?.[1]];
function direcciones(carta) {
  const b = basica(carta), k = codigoDe(carta)?.[0]; if (b && (!k || /^(sve|mee)$/.test(k) || !D.sets[k])) return RESERVA[idioma()].map(l => b[l]).filter(Boolean);
  const c = cual(carta); if (!c) return [];
  const s = D.sets[c[0]], n = c[1];
  return RESERVA[idioma()].map(l => (l === 'ja' ? s.ja[n] && `ja/${s.ja[n]}` : !s.falta[l].includes(n) && `${l}/${s.r}/${String(n).padStart(s.cifras, '0')}`)).filter(Boolean);
}
const clave = c => `${idioma()} ${c}`;
function traer(carta) {
  const k = clave(carta); if (hechas.has(k) || enCurso.has(k)) return;
  const l = direcciones(carta); enCurso.add(k);
  const fin = (u, guardar = true) => { enCurso.delete(k); if (guardar) hechas.set(k, u); if (u) avisa(); };
  const prueba = n => {
    if (n >= l.length) return fin(null, !l.length || navigator.onLine !== false);   // sin conexión se vuelve a probar otro día
    const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onload = () => fin(WEB + l[n]); i.onerror = () => prueba(n + 1); i.src = `${WEB}${l[n]}/low.webp`;
  };
  prueba(0);
}
const datos = () => (pedido ??= fetch('datos/imagenes.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { D = d; }).catch(() => { pedido = null; }));
let pixelados = () => {};
const pedirTodas = async () => {
  if (!activas || !ultima.length) return; await datos(); if (!D || !activas) return;
  ultima.forEach(traer); const l = ultima.filter(sinVersion); if (l.length) { avisa(); await pixelados(l); avisa(); }
};
// El historial no dice qué carta es, y hay varias posibles. Solo tiene sentido preguntarlo de un Pokémon
export const sinVersion = carta => !!(activas && D && carta && !codigoDe(carta) && !cual(carta));
export function prepararReales(eventos, nombres, traerPixelados) {
  pixelados = traerPixelados;
  if (!hayReales) return;
  const v = new Map();
  for (const e of eventos) { const a = e.pokemon && (e.ataque ?? e.habilidad); if (a) v.set(e.pokemon, [...new Set([...(v.get(e.pokemon) ?? []), a])]); }
  vistos = v; ultima = nombres; for (const k of hechas.keys()) if (!k.includes('|')) hechas.delete(k);   // sin código depende de la partida
  pedirTodas();
}
export function ponerReales(si) { activas = hayReales && si; if (activas) pedirTodas(); avisa(); }
// Dirección de la imagen, o null. Las pequeñas ya están descargadas; la grande se pide al abrirla
export const real = carta => (activas && carta && hechas.get(clave(carta))) || null;

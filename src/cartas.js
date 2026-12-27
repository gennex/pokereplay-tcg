// CARTAS: datos (tipo, PS, animación) y dibujo de cada carta genérica.
import { tx } from './idiomas.js';
export const h = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TIPO = { Planta: 'planta', Fuego: 'fuego', Agua: 'agua', Rayo: 'rayo', 'Psíquico': 'psiquico', 'Psíquica': 'psiquico', Lucha: 'lucha', Oscura: 'oscura', 'Metálica': 'metalica', 'Dragón': 'dragon', Incolora: 'incolora', Hada: 'hada' };
const TRAZO = {
  planta: 'M20 4C10 4 4 9 4 16c0 2 1 4 1 4s2-7 9-10c-5 4-7 8-7 10 8 1 13-5 13-16z', fuego: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 4 1-2 2-5 1-9z',
  agua: 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z', rayo: 'M13 2 5 14h6l-1 8 9-13h-6z', psiquico: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zm10-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  lucha: 'M5 9h3V6h3v3h2V5h3v4h3v6l-4 5H8l-3-4z', oscura: 'M15 3a9 9 0 1 0 6 13A8 8 0 0 1 15 3z', metalica: 'M12 2l9 5v10l-9 5-9-5V7zm0 5-4.500 2.500v5L12 17l4.500-2.500v-5z',
  dragon: 'M4 4c8 0 10 4 10 8 2-1 4-1 6 0-2 6-8 8-14 8 3-2 4-4 3-7-2 0-4-1-5-3 2 0 3-1 3-2-1-2-2-3-3-4z', incolora: 'M12 2l2.900 6.600 7.100.7-5.400 4.700 1.600 7L12 17.300 5.800 21l1.600-7L2 9.300l7.100-.7z',
  hada: 'M12 21C5 16 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13z', Objeto: 'M8 8V6a4 4 0 0 1 8 0v2h4l-1 13H5L4 8zm2 0h4V6a2 2 0 0 0-4 0z',
  Partidario: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-9 10c0-6 4-8 9-8s9 2 9 8z', Estadio: 'M2 21V11l10-8 10 8v10h-6v-6a4 4 0 0 0-8 0v6z',
  Herramienta: 'M21 7a6 6 0 0 1-8 6l-7 8-3-3 8-7a6 6 0 0 1 7-8l-4 4 3 3z', nada: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' };
export const icono = t => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${TRAZO[t] ?? TRAZO.nada}"/></svg>`;

let CARTAS = {}, ANIM = {}, PAQ = {}, FOTO = {}, vistas = {};
const fotos = new Map();                                       // carta que no es Pokémon -> dirección de su ilustración
const enteras = new Map(), fijas = new Map(); let quietos = false;   // animación -> archivo; animación -> dibujo sin movimiento
const listas = new Map(), pedidos = new Map();                 // animación -> dirección; paquete -> descarga
export async function cargarDatos() {
  const pedir = f => fetch(f).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  const [c, a, f] = await Promise.all([pedir('datos/cartas.json'), pedir('datos/animaciones.json'), pedir('datos/dibujos.json')]);
  CARTAS = c; FOTO = f; ANIM = a.nombres ?? {}; PAQ = a.paquetes ?? {};
}
// Si un nombre tiene varias versiones, el tipo y los PS solo salen cuando un ataque de la partida lo aclara.
export function prepararCartas(eventos) {
  vistas = {};
  const nombres = new Set();
  for (const e of eventos) {
    const d = e.pokemon && CARTAS[e.pokemon]?.[2]?.[e.ataque ?? e.habilidad];
    if (d) vistas[e.pokemon] = d;
    [e.pokemon, e.objetivo, e.carta, ...(e.cartas ?? [])].forEach(n => n && nombres.add(n));
  }
  const sueltas = [...new Set([...nombres].map(n => FOTO[n]).filter(x => x !== undefined))].map(n => bajar(`dibujos/${n}.json`, fotos));
  return Promise.all([...sueltas, ...[...new Set([...nombres].map(clave).filter(Boolean).map(a => PAQ[a]))].map(n => bajar(`pokemon/${n}.json`, listas))]);
}
// Cada paquete trae 8 animaciones. Mientras llega, la carta enseña el símbolo de su tipo.
function bajar(n, donde) {
  if (!pedidos.has(n)) pedidos.set(n, fetch(n).then(r => { if (!r.ok) throw 0; return r.json(); }).then(async p => {
    const l = Object.entries(p).map(([a, b]) => [a, new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/webp' })]);
    if (donde === listas) { l.forEach(([a, b]) => enteras.set(a, b)); if (quietos) await Promise.all(l.map(([a]) => fijar(a))); }
    l.forEach(([a, b]) => donde.set(a, URL.createObjectURL(b)));
  }).catch(() => { pedidos.delete(n); }));
  return pedidos.get(n);
}
// Un Pokémon quieto es el primer dibujo de su animación
async function fijar(a) {
  if (fijas.has(a)) return;
  try {
    const m = await createImageBitmap(enteras.get(a)), c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.getContext('2d').drawImage(m, 0, 0);
    fijas.set(a, URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/png'))));
  } catch { /* se queda la animación */ }
}
export async function pokemonQuietos(si) { quietos = si; if (si) await Promise.all([...enteras.keys()].map(fijar)); }
const clave = n => ANIM[n] ?? ANIM[n.replace(/ ex$/, '')] ?? ANIM[n.split(' ')[0]] ?? null;
export const esEnergia = n => /^Energía /.test(n);
export function datos(n) {
  const c = CARTAS[n] ?? [];
  if (esEnergia(n)) { const t = Object.keys(TIPO).find(k => n.includes(k)); return { clase: t ? TIPO[t] : 'incolora', grupo: 'energia' }; }
  if (['Objeto', 'Partidario', 'Estadio', 'Herramienta'].includes(c[0])) return { clase: c[0].toLowerCase(), grupo: c[0] };
  const tipo = vistas[n]?.[0] ?? c[0] ?? null;
  return { tipo, ps: vistas[n]?.[1] ?? c[1] ?? null, clase: tipo ? TIPO[tipo] : 'nada', grupo: CARTAS[n] || ANIM[n] ? 'pokemon' : 'otra' };
}
const animacion = n => (quietos && fijas.get(clave(n))) || listas.get(clave(n)) || null;
const dibujo = n => { const a = animacion(n); return a ? `<img src="${a}" alt="" draggable="false">` : icono(datos(n).clase); };
// Para el inicio: dibujos sueltos de Pokémon, sin tocar la partida abierta
export const figura = dibujo;
export const traerFiguras = nombres => Promise.all([...new Set(nombres.map(clave).filter(Boolean).map(a => PAQ[a]))].map(n => bajar(`pokemon/${n}.json`, listas)));
export const orbe = c => { const d = datos(c); return `<i class="orbe t-${d.clase}" title="${h(c)}">${icono(d.clase)}</i>`; };

// Lo que va en el hueco del dibujo: el Pokémon, la ilustración de la carta, la bola de energía o un icono
export const ilustracion = n => fotos.get(n) ?? null;
const retrato = (n, d) => { const f = ilustracion(n);
  return d.grupo === 'pokemon' ? `<span class="arte">${dibujo(n)}</span>` : f ? `<span class="foto" style="background-image:url(${f})"></span>`
    : d.grupo === 'energia' ? `<span class="arte bola">${orbe(n)}</span>` : `<span class="arte sello">${icono(d.grupo)}</span>`; };
const RANGO = { Objeto: 'Objeto', Partidario: 'Partidario', Estadio: 'Estadio', Herramienta: 'Herramienta', energia: 'Energía', pokemon: 'Pokémon', otra: 'Carta' };

// Carta pequeña: mano, descartes y cartas que vuelan. Sin nombre = boca abajo.
export function mini(n) {
  if (!n) return '<span class="mini reverso" aria-hidden="true"></span>';
  const d = datos(n);
  return `<span class="mini t-${d.clase} g-${d.grupo.toLowerCase()}" title="${h(n)}">${retrato(n, d)}<span class="nom">${h(d.grupo === 'energia' ? n.replace(/^Energía /, '') : n)}</span></span>`;
}
export function grande(n) {
  const d = datos(n);
  return `<span class="grande t-${d.clase} g-${d.grupo.toLowerCase()}"><span class="pie">${tx(RANGO[d.grupo] ?? 'Carta')}</span><span class="nom">${h(n)}</span>${retrato(n, d)}</span>`;
}

// Carta de un Pokémon en juego. Se conserva el mismo elemento toda la partida para poder moverlo.
export function crearPokemon(uid) {
  const b = document.createElement('button');
  b.dataset.uid = uid;
  b.innerHTML = '<span class="nom"></span><span class="pie"></span><span class="arte"></span><span class="bajo"></span><span class="dano"></span><span class="duda"></span>';
  b.lastElementChild.textContent = tx('Dudoso');
  return b;
}
const poner = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
export function actualizarPokemon(b, x, { toca, dudoso }) {
  const d = datos(x.nombre), [nom, pie, arte, bajo, dano] = b.children;
  b.className = `carta t-${d.clase}${toca ? ' toca' : ''}${dudoso ? ' dudosa' : ''}`;
  poner(nom, h(x.nombre)); poner(pie, d.ps ? tx('{0} PS', d.ps) : ''); poner(arte, dibujo(x.nombre));
  poner(bajo, x.unidas.filter(esEnergia).map(orbe).join('') + x.unidas.filter(c => !esEnergia(c)).map(c => `<em title="${h(c)}">${ilustracion(c) ? `<i class="foto" style="background-image:url(${ilustracion(c)})"></i>` : icono('Herramienta')}<span>${h(c)}</span></em>`).join(''));
  poner(dano, x.dano ? String(x.dano) : '');
  b.setAttribute('aria-label', [x.nombre, d.tipo && tx('tipo {0}', tx(d.tipo)), x.dano && tx('{0} de daño', x.dano), x.unidas.length && tx('lleva {0}', x.unidas.join(', ')), dudoso && tx('Dudoso')].filter(Boolean).join(', '));
}

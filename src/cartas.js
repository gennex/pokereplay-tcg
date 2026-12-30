// CARTAS: datos (tipo, PS, animación) y dibujo de cada carta genérica.
import { tx } from './idiomas.js';
import { soloNombre, codigoDe, enEspanol, ponerNombres, hayNombres, esEnergia, plano } from './nombres.js';
import { real, sinVersion, prepararReales } from './reales.js';
export { soloNombre, esEnergia };
export const h = s => soloNombre(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TIPO = { Planta: 'planta', Fuego: 'fuego', Agua: 'agua', Rayo: 'rayo', 'Psíquico': 'psiquico', 'Psíquica': 'psiquico', Lucha: 'lucha', Oscura: 'oscura', 'Metálica': 'metalica', 'Dragón': 'dragon', Incolora: 'incolora', Hada: 'hada' };
// Una Energía que no esté en la tabla de nombres, en cualquier idioma del juego
const DE_ENERGIA = [[/grass|plant|pflanz|erba/, 'Planta'], [/\bfire|feu|fuoco|fogo/, 'Fuego'], [/water|\beau\b|wasser|acqua|agua/, 'Agua'], [/lightning|electri|elektro|lampo|\braio/, 'Rayo'], [/psych|psico|psiqu|\bpsy\b/, 'Psíquica'], [/fighting|combat|kampf|lotta|luta/, 'Lucha'], [/dark|obscur|finster|oscur|escur|noturn/, 'Oscura'], [/metal/, 'Metálica']];
const TRAZO = {
  planta: 'M20 4C10 4 4 9 4 16c0 2 1 4 1 4s2-7 9-10c-5 4-7 8-7 10 8 1 13-5 13-16z', fuego: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 4 1-2 2-5 1-9z',
  agua: 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z', rayo: 'M13 2 5 14h6l-1 8 9-13h-6z', psiquico: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zm10-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  lucha: 'M2 8.200C2 6.300 3 5.200 4.500 5.200S6.600 6.300 6.600 8V11.200H2zM7.700 5.800C7.700 4 8.600 3 10.100 3S12.300 4 12.300 5.800V11.200H7.700zM13.400 6C13.400 4.300 14.200 3.400 15.500 3.400S17.500 4.300 17.500 6V11.200H13.400zM18.600 8C18.600 6.400 19.300 5.600 20.300 5.600S22 6.400 22 8V13.500C22 18.200 19 21 14.600 21H9.400C4.800 21 2 18.300 2 14.200V12.400H11.800C13.300 12.400 14.100 13.200 14.100 14.300S13.300 16.200 11.900 16.200H8.400V17.500H12.200C14.300 17.500 15.600 16.200 15.600 14.300C15.600 13.500 15.400 12.900 15 12.400H18.600z', oscura: 'M15 3a9 9 0 1 0 6 13A8 8 0 0 1 15 3z', metalica: 'M12 2l9 5v10l-9 5-9-5V7zm0 5-4.500 2.500v5L12 17l4.500-2.500v-5z',
  dragon: 'M4 4c8 0 10 4 10 8 2-1 4-1 6 0-2 6-8 8-14 8 3-2 4-4 3-7-2 0-4-1-5-3 2 0 3-1 3-2-1-2-2-3-3-4z', incolora: 'M12 2l2.900 6.600 7.100.7-5.400 4.700 1.600 7L12 17.300 5.800 21l1.600-7L2 9.300l7.100-.7z',
  hada: 'M12 21C5 16 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13z', Objeto: 'M8 8V6a4 4 0 0 1 8 0v2h4l-1 13H5L4 8zm2 0h4V6a2 2 0 0 0-4 0z',
  Partidario: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-9 10c0-6 4-8 9-8s9 2 9 8z', Estadio: 'M2 21V11l10-8 10 8v10h-6v-6a4 4 0 0 0-8 0v6z',
  Herramienta: 'M21 7a6 6 0 0 1-8 6l-7 8-3-3 8-7a6 6 0 0 1 7-8l-4 4 3 3z', nada: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' };
export const icono = t => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${TRAZO[t] ?? TRAZO.nada}"/></svg>`;

let CODIGOS = {}, CARTAS = {}, ANIM = {}, PAQ = {}, FOTO = {}, vistas = {};
const fotos = new Map();                                       // carta que no es Pokémon -> dirección de su ilustración
const enteras = new Map(), fijas = new Map(); let quietos = false, pixel = false;   // animación -> archivo; animación -> dibujo sin movimiento
const parados = new Set();                                     // pixelados que no tienen animación
const listas = new Map(), pedidos = new Map();                 // animación -> dirección; paquete -> descarga
let avisarDatos; const datosListos = new Promise(r => { avisarDatos = r; });
export async function cargarDatos() {
  const pedir = f => fetch(f).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  const [c, a, f, k] = await Promise.all([pedir('datos/cartas.json'), pedir('datos/animaciones.json'), pedir('datos/dibujos.json'), pedir('datos/codigos.json')]);
  CODIGOS = k; CARTAS = c; FOTO = f; ANIM = a.nombres ?? {}; PAQ = a.paquetes ?? {}; avisarDatos();
}
// Los datos van por el nombre español. La tabla con los demás idiomas solo se descarga si hace falta.
let pidiendo;
const traerNombres = () => (hayNombres() ? null : (pidiendo ??= fetch('datos/nombres.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(ponerNombres).catch(() => { pidiendo = null; })));
const conNombres = l => (l.every(n => !n || conocida(n)) ? null : traerNombres());
const conocida = n => esEnergia(n) || !!(CARTAS[soloNombre(n)] || clave(n)) || FOTO[soloNombre(n)] !== undefined;
// Si un nombre tiene varias versiones, el tipo y los PS solo salen cuando un ataque de la partida lo aclara.
export async function prepararCartas(eventos, lengua = 'es') {
  if (lengua !== 'es') await traerNombres();
  vistas = {};
  const nombres = new Set();
  for (const e of eventos) {
    const d = e.pokemon && CARTAS[enEspanol(e.pokemon ?? '')]?.[2]?.[e.ataque ?? e.habilidad];
    if (d) vistas[e.pokemon] = d;
    [e.pokemon, e.objetivo, e.carta, ...(e.cartas ?? [])].forEach(n => n && nombres.add(n));
  }
  const sueltas = [...new Set([...nombres].map(n => FOTO[enEspanol(n)]).filter(x => x !== undefined))].map(n => bajar(`dibujos/${n}.json`, fotos));
  partida = [...nombres]; prepararReales(eventos, partida, traerPixelados); return Promise.all([...sueltas, traer(partida)]);
}
// Los dos estilos usan los mismos paquetes, cada uno en su carpeta. Los pixelados se guardan con «x:» delante.
let partida = [], inicio = [];
const traer = (nombres, px = pixel) => Promise.all([...new Set(nombres.map(clave).filter(Boolean).map(a => PAQ[a]))].map(n => bajar(`${px ? 'pixel' : 'pokemon'}/${n}.json`, listas)));
export const traerPixelados = nombres => datosListos.then(() => conNombres(nombres)).then(() => traer(nombres, true));
export const pixelado = n => { const a = animacion('x:' + clave(n)); return a ? `<img class="px" src="${a}" alt="" draggable="false">` : ''; };
export function estiloPokemon(pixelado) { pixel = pixelado; return traer([...partida, ...inicio]); }
// Cada paquete trae 8 animaciones. Mientras llega, la carta enseña el símbolo de su tipo.
function bajar(n, donde) {
  if (!pedidos.has(n)) pedidos.set(n, fetch(n).then(r => { if (!r.ok) throw 0; return r.json(); }).then(async p => {
    const px = n.startsWith('pixel/'), l = Object.entries(p).map(([a, b]) => {
      const d = Uint8Array.from(atob(b), c => c.charCodeAt(0)), k = px ? 'x:' + a : a;
      if (px && !(d[15] === 88 && d[20] & 2)) parados.add(k);   // WebP sin la marca de animado
      return [k, new Blob([d], { type: 'image/webp' })];
    });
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
// Edición y número tal como salen en las listas de mazo («TWM 17»). Vacío si el historial no lo dice.
export const edicion = c => { const [s, n] = codigoDe(c) ?? []; return s ? `${CODIGOS[s]?.siglas ?? s.toUpperCase()} ${n}` : ''; };
const exacta = c => { const [s, n] = codigoDe(c) ?? []; return CODIGOS[s]?.cartas[n]; };
const clave = x => { const n = enEspanol(x ?? ''); return ANIM[n] ?? ANIM[n.replace(/ ex$/, '')] ?? ANIM[n.split(' ')[0]] ?? null; };
export function datos(carta) {
  const n = enEspanol(carta), c = CARTAS[n] ?? [], x = exacta(carta) ?? vistas[carta];
  if (esEnergia(carta)) { const t = Object.keys(TIPO).find(k => n.includes(k)) ?? DE_ENERGIA.find(([r]) => r.test(plano(n)))?.[1]; return { clase: t ? TIPO[t] : 'incolora', grupo: 'energia' }; }
  if (['Objeto', 'Partidario', 'Estadio', 'Herramienta'].includes(c[0])) return { clase: c[0].toLowerCase(), grupo: c[0] };
  const tipo = x?.[0] ?? c[0] ?? null;
  return { tipo, ps: x?.[1] ?? c[1] ?? null, clase: tipo ? TIPO[tipo] : 'nada', grupo: CARTAS[n] || ANIM[n] ? 'pokemon' : 'otra' };
}
// PS que le quedan: los de la carta, más lo que suman las cartas unidas, menos el daño. Efectos comprobados en TCGdex.
// Si hay algo que los cambia y no se puede saber cuánto, no se dice nada.
const SUMAN = { 'Capa de Héroes': () => 100, 'Pesa Recia de Cintia': x => (/ de Cintia$/.test(enEspanol(x.nombre)) ? 70 : 0), 'Energía Planta Creciente': (x, d) => (d.clase === 'planta' ? 20 : 0) };
const CAMBIAN = new Set(['Amuleto de Bravura', 'Botas Pesadas', 'Capa de Dureza', 'Capa Suntuosa', 'Energía Fuego Calor', 'Escudo Oxidado', 'Faldón Furia Luchadora', 'Gran Amuleto', 'Insignia de Héroes', 'Insignia del Recorrido Insular', 'Pesas Culturismo', 'Protectores Acolchados', 'Tanque de Energía Potenciadora del Pasado']);
export function quedan(x, estadio) {
  const d = datos(x.nombre), l = x.unidas.map(enEspanol), e = estadio && enEspanol(estadio), sube = x.pila.length > 1;
  if (!d.ps || l.some(c => CAMBIAN.has(c)) || (e === 'Montaña Gravedad' && sube) || (e === 'Centro de Entrenamiento' && sube) || (e === 'Estadio Animado' && !sube)) return null;
  return Math.max(0, d.ps + l.reduce((a, c) => a + (SUMAN[c]?.(x, d) ?? 0), 0) - x.dano);
}
// Ancho de la palabra más larga, en letras: así un nombre se achica antes que partirse
let regla; const largos = new Map();
export const ancho = t => { if (!largos.has(t)) { regla ??= document.createElement('canvas').getContext('2d'); regla.font = `700 100px ${getComputedStyle(document.body).fontFamily}`; largos.set(t, regla.measureText(t).width / 98); } return largos.get(t); };
const largo = n => Math.max(...n.split(' ').map(ancho)).toFixed(2);
// En las cartas pequeñas, una palabra larga se parte por sílabas y con guion
const silabas = n => n.replace(/\p{L}{9,}/gu, p => p.replace(/(?<=\p{L}{3})(?<=[aeiouáéíóú])(?=[bcdfgjklmnñpqrstvz][aeiouáéíóú]\p{L}{2})/gu, '\u00ad'));
const animacion = k => (quietos && fijas.get(k)) || listas.get(k) || null;
const dibujo = (n, conPx = pixel || sinVersion(n)) => {
  const c = clave(n), k = 'x:' + c, px = conPx && animacion(k), a = px || animacion(c);   // hasta que llega el pixelado sigue el otro
  return a ? `<img src="${a}"${px ? ` class="px${parados.has(k) && !quietos ? ' bota' : ''}"` : ''} alt="" draggable="false">` : icono(datos(n).clase);
};
// Para el inicio: dibujos sueltos de Pokémon, sin tocar la partida abierta
export const figura = n => dibujo(n, pixel);
// Pokémon del que no se sabe qué carta es, con «Cartas reales» activada
export const versionDudosa = n => sinVersion(n) && datos(n).grupo === 'pokemon';
export const traerFiguras = nombres => { inicio = [...new Set([...inicio, ...nombres])]; return datosListos.then(() => conNombres(nombres)).then(() => traer(nombres)); };
export const orbe = c => { const d = datos(c); return `<i class="orbe t-${d.clase}" title="${h(c)}">${icono(d.clase)}</i>`; };

// Lo que va en el hueco del dibujo: el Pokémon, la ilustración de la carta, la bola de energía o un icono
export const ilustracion = n => fotos.get(enEspanol(n)) ?? null;
const retrato = (n, d) => { const f = ilustracion(n);
  return d.grupo === 'pokemon' ? `<span class="arte">${dibujo(n)}</span>` : f ? `<span class="foto" style="background-image:url(${f})"></span>`
    : d.grupo === 'energia' ? `<span class="arte bola">${orbe(n)}</span>` : `<span class="arte sello">${icono(d.grupo)}</span>`; };
// La carta real entera, si está activada y ha llegado
const entera = (r, alta) => `<span class="entera" style="background-image:${alta ? `url(${r}/high.webp),` : ''}url(${r}/low.webp)"></span>`;
const RANGO = { Objeto: 'Objeto', Partidario: 'Partidario', Estadio: 'Estadio', Herramienta: 'Herramienta', energia: 'Energía', pokemon: 'Pokémon', otra: 'Carta' };

// Carta pequeña: mano, descartes y cartas que vuelan. Sin nombre = boca abajo.
export function mini(n) {
  if (!n) return '<span class="mini reverso" aria-hidden="true"></span>';
  const d = datos(n), r = real(n);
  const v = versionDudosa(n);
  return `<span class="mini${r ? ' real' : ''} t-${d.clase} g-${d.grupo.toLowerCase()}" data-c="${String(n).replace(/"/g, '&quot;')}" title="${h(n)}${edicion(n) && ` (${edicion(n)})`}${v ? ` (${tx('Dudoso')})` : ''}">${v ? '<i class="cual">?</i>' : ''}${r ? entera(r) : retrato(n, d)}<span class="nom"><span>${h(silabas(soloNombre(d.grupo === 'energia' ? n.replace(/^(Energía|Énergie|Energia(?: base)?) |^Basis-|[ -]Energ(y|ie)$/g, '') : n)))}</span></span></span>`;
}
export function grande(n) {
  const d = datos(n), r = real(n); if (r) return `<span class="grande real" role="img" aria-label="${h(n)}">${entera(r, true)}</span>`;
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
export function actualizarPokemon(b, x, { toca, dudoso, estadio }) {
  dudoso ||= versionDudosa(x.nombre);
  const d = datos(x.nombre), ps = quedan(x, estadio), r = real(x.nombre), [nom, pie, arte, bajo, dano] = b.children;
  b.className = `carta${r ? ' real' : ''} t-${d.clase}${toca ? ' toca' : ''}${dudoso ? ' dudosa' : ''}${x.unidas.length > 1 ? ' llena' : ''}`;
  poner(nom, `<span style="--pl:${largo(soloNombre(x.nombre))}">${h(silabas(soloNombre(x.nombre)))}</span>`); poner(pie, ps === null ? '' : tx('{0} PS', `<b>${ps}</b>`)); poner(arte, r ? entera(r) : dibujo(x.nombre));
  poner(bajo, x.unidas.filter(esEnergia).map(orbe).join('') + x.unidas.filter(c => !esEnergia(c)).map(c => `<em title="${h(c)}">${ilustracion(c) ? `<i class="foto" style="background-image:url(${ilustracion(c)})"></i>` : icono('Herramienta')}<span>${h(c)}</span></em>`).join(''));
  poner(dano, x.dano ? String(x.dano) : '');
  b.setAttribute('aria-label', [soloNombre(x.nombre), d.tipo && tx('tipo {0}', tx(d.tipo)), x.dano && tx('{0} de daño', x.dano), ps !== null && tx('{0} PS', ps), x.unidas.length && tx('lleva {0}', x.unidas.map(soloNombre).join(', ')), dudoso && tx('Dudoso')].filter(Boolean).join(', '));
}

// LECTOR: convierte el historial de Pokémon TCG Live en una lista de eventos.
// Las reglas están escritas para el español de España. En otro idioma, cada línea se busca entre las frases del juego
// (frases.js), se reescribe en español con los mismos datos y pasa por las mismas reglas. Lo que se enseña es siempre
// la línea original, y los nombres de las cartas no se tocan. Lo que no encaja sale como "desconocida".
import { conCodigo, sinCodigos } from './nombres.js';
import { FRASES, LENGUAS } from './frases.js';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const num = s => (/^una?$/i.test(s) ? 1 : parseInt(s, 10));
// «3 cartas», «una carta» o el nombre de una sola
const cuales = s => { const m = s.match(/^(\d+|una) cartas?$/); return m ? { n: num(m[1]) } : { n: 1, cartas: [s] }; };
const zona = s => (/Activo/.test(s) ? 'activo' : 'banca');

function limpiar(s) {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/<sprite name="([a-z]+)_[^>]*>/g, (_, n) => (n === 'v' ? 'V' : n))
    .replace(/<[^>]*>/g, '')
    .replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').trim();
}

// Cada regla: [patrón, función(m) -> datos del evento]. J = nombre de un jugador.
const REGLAS = [
  ['Preparación', () => ({ tipo: 'preparacion' })],
  ['Turno de (J)', m => ({ tipo: 'turno', j: m[1] })],
  ['(J) ha elegido (cara|cruz) para el lanzamiento de moneda inicial\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha ganado el lanzamiento de moneda\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha decidido empezar en (primer|segundo) lugar\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha robado (\\d+) cartas de la mano inicial\\.', m => ({ tipo: 'manoInicial', j: m[1], n: num(m[2]) })],
  ['(\\d+) cartas robadas\\.', () => ({ tipo: 'detalleMano' })],
  ['(J) ha declarado un mulligan\\.', m => ({ tipo: 'mulligan', j: m[1] })],
  ['Cartas mostradas por el mulligan número (\\d+)', () => ({ tipo: 'info' })],
  ['(J) ha robado (\\d+) cartas más porque (J) ha declarado al menos un mulligan\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha robado una carta más porque (J) ha declarado al menos un mulligan\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha puesto en juego a (.+) en (el Puesto Activo|la Banca)\\.', m => ({ tipo: 'poner', j: m[1], carta: m[2], zona: zona(m[3]) })],
  ['(J) ha puesto en juego la carta de Estadio (.+)\\.', m => ({ tipo: 'estadio', j: m[1], carta: m[2] })],
  ['(J) ha robado (\\d+|una) cartas? y las? ha puesto en juego en la Banca\\.', m => ({ tipo: 'robarABanca', j: m[1], n: num(m[2]) })],
  ['(J) ha robado (\\d+|una) cartas?\\.', m => ({ tipo: 'robar', j: m[1], n: num(m[2]) })],
  ['(J) ha robado (.+) y l[oa] ha puesto en juego en la Banca\\.', m => ({ tipo: 'robarABanca', j: m[1], n: 1, cartas: [m[2]] })],
  ['(J) ha robado (.+)\\.', m => ({ tipo: 'robar', j: m[1], n: 1, cartas: [m[2]] })],
  ['(J) ha barajado su baraja\\.', m => ({ tipo: 'barajar', j: m[1] })],
  ['(J) ha puesto (\\d+|una) cartas? en su baraja y ha barajado todas las cartas\\.', m => ({ tipo: 'devolverMano', j: m[1], n: num(m[2]) })],
  ['(J) ha puesto (.+) en su baraja y ha barajado todas las cartas\\.', m => ({ tipo: 'devolverMano', j: m[1], n: 1, cartas: [m[2]] })],   // con una sola carta dice el nombre
  ['(J) ha barajado las cartas de su mano\\.', m => ({ tipo: 'info', j: m[1], que: 'manoBarajada' })],
  ['(J) ha puesto (\\d+|una) cartas? en la parte (?:inferior|superior) de su baraja\\.', m => ({ tipo: 'manoAlMazo', j: m[1], n: num(m[2]) })],
  ['(J) ha puesto (.+) en la parte (?:inferior|superior) de su baraja\\.', m => ({ tipo: 'manoAlMazo', j: m[1], n: 1, cartas: [m[2]] })],
  ['(J) ha jugado (.+)\\.', m => ({ tipo: 'jugar', j: m[1], carta: m[2] })],
  ['(J) ha descartado (\\d+|una) cartas?\\.', m => ({ tipo: 'descartar', j: m[1], n: num(m[2]) })],
  ['(J) ha descartado (.+)\\.', m => ({ tipo: 'descartar', j: m[1], n: 1, cartas: [m[2]] })],
  ['(J) ha unido (.+?) al (.+) en (el Puesto Activo|la Banca)\\.', m => ({ tipo: 'unir', j: m[1], carta: m[2], pokemon: m[3], zona: zona(m[4]) })],
  ['(J) ha hecho que el (.+) (del Puesto Activo|en Banca) evolucione a (.+)\\.', m => ({ tipo: 'evolucionar', j: m[1], pokemon: m[2], zona: zona(m[3]), carta: m[4] })],
  ['(J) ha retirado a (.+) a la Banca\\.', m => ({ tipo: 'retirar', j: m[1], pokemon: m[2] })],
  ['(J) ha movido (\\d+) cartas de (J) a su mano\\.', m => ({ tipo: 'recuperar', j: m[3], n: +m[2] })],
  ['(J) ha movido (.+) de (J) a su mano\\.', m => ({ tipo: 'recuperar', j: m[3], n: 1, carta: m[2] })],
  ['(J) ha movido (.+) de (J) a su baraja\\.', m => ({ tipo: 'devolverMano', j: m[3], ...cuales(m[2]) })],
  ['(J) ha movido (.+) de (J) a (la pila de descartes|la Zona Perdida|las cartas de Premio)\\.', m => ({ tipo: 'llevar', j: m[3], a: /descartes/.test(m[4]) ? 'descartes' : /Perdida/.test(m[4]) ? 'perdida' : 'premios', ...cuales(m[2]) })],
  ['(J) ha hecho que el (.+) de (J)(?: (en el Puesto Activo|en Banca))? involucione a (.+)\\.', m => ({ tipo: 'involucionar', j: m[3], pokemon: m[2], zona: m[4] ? zona(m[4]) : null, a: m[5] })],
  ['(J) ha lanzado una moneda y ha salido (cara|cruz)\\.', m => ({ tipo: 'moneda', j: m[1], resultado: m[2] })],
  ['(J) ha terminado su turno\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha elegido (.+)', m => ({ tipo: 'elegir', j: m[1], opcion: m[2] })],
  ['(J) ha cogido (\\d+|una) cartas? de Premio\\.', m => ({ tipo: 'premio', j: m[1], n: num(m[2]) })],
  ['Se ha añadido (.+) a la mano de (J)\\.', m => ({ tipo: 'cartaPremio', j: m[2], carta: /^una carta$/i.test(m[1]) ? null : m[1] })],
  ['El (.+) de (J) ha infligido (\\d+) puntos de daño usando (.+) contra el (.+) de (J)\\.(?: El .+ ha recibido (\\d+) puntos de daño más por su Debilidad al tipo .+\\.)?(?: El .+ ha recibido (?:\\d+) puntos de daño menos por su Resistencia al tipo .+\\.)?',
    m => ({ tipo: 'ataque', j: m[2], pokemon: m[1], dano: +m[3], ataque: m[4], objetivo: m[5], rival: m[6], debilidad: m[7] ? +m[7] : 0 })],
  ['El (.+) de (J) ha usado (.+)\\.', m => ({ tipo: 'usar', j: m[2], pokemon: m[1], habilidad: m[3] })],
  ['El (.+) de (J) ha recibido (\\d+|un) contador(?:es)? de daño de (.+)\\.', m => ({ tipo: 'contadores', j: m[2], pokemon: m[1], n: num(m[3]), por: m[4] })],
  ['(?:Se han colocado (\\d+) contadores|Se ha colocado un contador) de daño en el (.+) de (J) por estar afectado por la Condición Especial (.+)\\.', m => ({ tipo: 'contadores', j: m[3], pokemon: m[2], n: num(m[1] ?? 'un'), condicion: m[4] })],
  ['.+ ha movido (\\d+|un) contador(?:es)? de daño del (.+) de (J) al (.+) de (J)\\.', m => ({ tipo: 'moverContadores', n: num(m[1]), de: m[2], deQuien: m[3], pokemon: m[4], j: m[5] })],
  ['El (.+) de (J) ha recibido (\\d+) puntos de daño\\.(?: El .+ ha recibido (\\d+) puntos de daño más por su Debilidad al tipo .+\\.)?(?: El .+ ha recibido (?:\\d+) puntos de daño menos por su Resistencia al tipo .+\\.)?', m => ({ tipo: 'contadores', j: m[2], pokemon: m[1], n: +m[3] / 10, directo: true })],
  ['Se han curado (\\d+) puntos de daño al (.+) de (J)\\.', m => ({ tipo: 'curar', j: m[3], pokemon: m[2], n: +m[1] })],
  ['¡El (.+) de (J) ha quedado Fuera de Combate!', m => ({ tipo: 'ko', j: m[2], pokemon: m[1] })],
  ['Se han descartado (\\d+) cartas del (.+) de (J)\\.', m => ({ tipo: 'descartarUnidas', j: m[3], pokemon: m[2], n: +m[1] })],
  ['Se ha descartado (.+?) del (.+) de (J)\\.', m => ({ tipo: 'descartarUnidas', j: m[3], pokemon: m[2], n: 1, cartas: [m[1]] })],
  ['El (.+) de (J) pasa a estar en el Puesto Activo\\.', m => ({ tipo: 'pasarActivo', j: m[2], pokemon: m[1] })],
  ['El (.+) de (J) se ha intercambiado con el (.+) de (J) y pasa a ser el Pokémon Activo\\.', m => ({ tipo: 'intercambiar', j: m[2], pokemon: m[1], sale: m[3] })],
  ['Se ha activado (.+)\\.', m => ({ tipo: 'activar', carta: m[1] })],
  ['Los efectos de (.+) no han afectado a (.+)\\.', m => ({ tipo: 'info' })],
  ['(.+) no puede verse afectado por las Condiciones Especiales\\.', () => ({ tipo: 'info' })],
  ['Se han curado (\\d+) puntos de daño del (.+) de (J)\\.', m => ({ tipo: 'curar', j: m[3], pokemon: m[2], n: +m[1] })],
  ['(J) ha declarado (\\d+) mulligan(?:s|\\(s\\))\\.', m => ({ tipo: 'mulligan', j: m[1], n: +m[2] })],
  ['(J) ha barajado sus cartas de Premio\\.', m => ({ tipo: 'info', j: m[1], que: 'premiosBarajados' })],
  // Lo que no cambia el tablero, o no dice lo bastante para cambiarlo
  ['El (.+) de (J) (?:pasa a estar|ya no está|se ha recuperado de) .+\\.', m => ({ tipo: 'info', j: m[2] })],
  ['(J) ha (?:mostrado .+|enseñado \\d+ cartas|barajado sus cartas|realizado una acción|sacado .+ en .+ de los .+ lanzamientos de moneda|perdido la conexión y se ha reconectado al servidor|ganado en piedra, papel o tijera)\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) (?:ya no puede usar .+|no ha actuado a tiempo|no ha podido seleccionar)\\.', m => ({ tipo: 'info', j: m[1] })],
  ['Chequeo Pokémon|Piedra, papel o tijera: .+', () => ({ tipo: 'info' })],
  ['Se ha evitado (?:el daño infligido a .+|el efecto)\\.|No (?:afecta a|se ha (?:movido a|curado a|movido ninguna carta)).*\\.|.+ no se puede recuperar de la Condición Especial .+\\.|Se ha usado el efecto Teracristal .+\\.', () => ({ tipo: 'info' })],
  ['(J) ha unido (.+?) a (.+)\\.', m => ({ tipo: 'unir', j: m[1], carta: m[2], pokemon: m[3], zona: null })],
  ['(J) ha hecho que (.+) evolucione a (.+)\\.', m => ({ tipo: 'evolucionar', j: m[1], pokemon: m[2], zona: null, carta: m[3] })],
  ['(J) ha movido el (.+) de (J) al Puesto Activo\\.', m => ({ tipo: 'pasarActivo', j: m[3], pokemon: m[2] })],
  ['Empezando la muerte súbita\\.', () => ({ tipo: 'info' })],
  ['Resumen del daño:', () => ({ tipo: 'resumen' })],
  ['(.+)\\. (J) ha ganado\\.', m => ({ tipo: 'victoria', j: m[2], motivo: m[1] })],
];


// --- Otros idiomas ---
// Lo que un nombre de carta nunca contiene: si aparece, la frase se ha leído a medias
const VERBO = {
  es: / (ha|han|se ha|pasa) /, la: / (robó|jugó|unió|usó|puso|movió|descartó|se) /, en: / (drew|played|used|attached|evolved|moved|put|discarded|was|took|and played) /,
  fr: / (a|ont|est) \p{L}+(é|u|is|it|ées?|és)(?= )| fait /u, de: / (hat|wurde|wurden|ist jetzt) /, it: / (ha|è|sono) /, pt: / (comprou|jogou|usou|ligou|evoluiu|moveu|colocou|descartou|foi|agora|recebeu) /,
};
const recto = s => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u00a0\u202f]/g, ' ');
const CABECERA = /^Turn #\s*\d+\s*-\s*/;                 // «Turn # 3 - Zug von…»: así salía en versiones anteriores del juego
const MOTIVO = [
  [/rendu|concede|conced|concéd|aufgegeben|concess|rendeu|rendi|rindi/i, 'El rival se ha rendido'],
  [/Prize|Premio|Prêmio|Récompense|Preiskarte/i, 'Todas las cartas de Premio cogidas'],
];
// Frases que ya no están en el juego, pero salen en historiales reales de versiones anteriores
const ANTIGUAS = {
  la: { coin_flip_single: '{J1} lanzó una moneda y salió {T0}.', promote_to_active: 'El {T0} de {J1} pasa a estar en el Puesto Activo.' },
  en: { switched_active: FRASES.switched_active[2].replace('Pokémon', 'Pokemon') },
};
for (const k in FRASES) if (/ mazo\b/.test(FRASES[k][1])) ANTIGUAS.la[k] ??= FRASES[k][1].replace(' mazo', ' baraja').replace(' el baraja', ' la baraja');   // antes decía «baraja»
const n = i => LENGUAS.indexOf(i);
const patron = (f, J) => new RegExp('^' + recto(f).split(/(\{[JNT]\d\})/).map(x => (/^\{J/.test(x) ? `(${J})` : /^\{N/.test(x) ? '(\\d+)' : /^\{T/.test(x) ? '(.+)' : esc(x))).join('') + '$');
const huecos = f => (f.match(/\{[JNT]\d\}/g) ?? []);
const largoFijo = f => f.replace(/\{[JNT]\d\}/g, '').length;
const porTamano = {};                                    // cada idioma, de la frase más concreta a la más general
const frasesDe = l => (porTamano[l] ??= Object.keys(FRASES).filter(k => FRASES[k][n(l)] && !k.startsWith('damage_detail')).sort((a, b) => largoFijo(FRASES[b][n(l)]) - largoFijo(FRASES[a][n(l)])));
const NOMBRE = '.+';

function quienJuega(lineas, l) {
  const js = [], res = ['draw_opening_hand', 'phase_turn'].map(k => patron(FRASES[k][n(l)], NOMBRE));
  for (const x of lineas) { const t = recto(x).replace(CABECERA, ''), m = t.match(res[0]) ?? t.match(res[1]); if (m) { const j = m.slice(1).find(v => !/^\d+$/.test(v)) ?? m[1]; if (!js.includes(j)) js.push(j); } }
  return js;
}
const unir = js => (js.length ? [...js].sort((a, b) => b.length - a.length).map(esc).join('|') : '(?!)');

// Devuelve una función que reescribe una línea en español, o null si no es una frase conocida
function traductor(l, J) {
  const una_ = (k, f) => ({ k, re: patron(f, J), h: huecos(f) });
  const res = [...Object.entries(ANTIGUAS[l] ?? {}).map(([k, f]) => una_(k, f)), ...frasesDe(l).map(k => una_(k, FRASES[k][n(l)]))];
  const de = k => recto(FRASES[k][n(l)]), una = de('a_card').toLowerCase(), varias = patron(FRASES.number_of_cards[n(l)], J);
  const fijos = new Map([[una, 'una carta'], [de('heads'), 'cara'], [de('tails'), 'cruz']]);
  const valor = v => { const f = fijos.get(v.toLowerCase()) ?? fijos.get(v); if (f) return f; const m = v.match(varias); return m ? (m[1] === '1' ? 'una carta' : `${m[1]} cartas`) : v; };
  const f = t => {
    for (const { k, re, h } of res) {
      const m = t.match(re); if (!m) continue;
      const v = {}; h.forEach((x, i) => { v[x] = x[1] === 'T' ? valor(m[i + 1]) : m[i + 1]; });
      if (h.some(x => x[1] === 'T' && k !== 'selected_option' && k !== 'end_game' && VERBO[l].test(v[x]))) continue;
      if (k === 'end_game') for (const x of h) if (x[1] === 'T') v[x] = MOTIVO.find(([r]) => r.test(v[x]))?.[1] ?? v[x];
      return { k, es: FRASES[k][0].replace(/\{[JNT]\d\}/g, x => v[x] ?? x) };
    }
    return null;
  };
  return f;
}
// Se prueba con las primeras líneas de la partida y gana el idioma que más reconoce
function elegirLengua(lineas) {
  const muestra = lineas.filter(x => x && !x.startsWith('•')).slice(0, 60).map(x => recto(x.replace(/^[-*–]\s+/, '')).replace(CABECERA, ''));
  let mejor = ['es', 0];
  for (const l of LENGUAS) {
    const js = quienJuega(lineas, l); if (!js.length) continue;
    const f = traductor(l, unir(js)), c = muestra.filter(t => f(t)).length;
    if (c > mejor[1]) mejor = [l, c];
  }
  return mejor[0];
}
// Cuántos Pokémon en Banca o cartas en la mano dice el desglose del daño
const CUENTAS = [['banca', 'damage_detail_count_benched'], ['banca', 'damage_detail_count_benched_s'], ['mano', 'damage_detail_count_cards_in_hand'], ['mano', 'damage_detail_count_cards_in_hand_s']];
function contador(l) {
  const res = CUENTAS.filter(([, k]) => FRASES[k][n(l)]).map(([q, k]) => [q, patron(FRASES[k][n(l)], ''), huecos(FRASES[k][n(l)]).length]);
  return (d, ev) => { for (const [q, re, h] of res) { const m = recto(d).match(re); if (m) (ev.cuentas ??= {})[q] = h > 1 ? +m[1] : 1; } };
}

// Cuando una carta afecta a los dos jugadores, el juego firma a veces las dos líneas con el nombre de quien la jugó.
// Se sabe de quién es cada una por la línea de antes («X ha barajado las cartas de su mano») o por la lista de cartas,
// que solo la ve quien exporta el historial.
function corregirFirmas(eventos, yo, rival) {
  const firmar = (e, j) => { if (j && e.j !== j) { e.firma = e.j; e.j = j; return true; } return false; }, grupos = new Map();
  eventos.forEach((e, i) => { if (e.sub && e.padre !== null) (grupos.get(e.padre) ?? grupos.set(e.padre, []).get(e.padre)).push([e, eventos[i - 1]]); });
  for (const [padre, g] of grupos) {
    const mia = l => { if (l.length !== 2 || l[0].j !== l[1].j || !!l[0].cartas === !!l[1].cartas) return false; return l.map(e => firmar(e, e.cartas ? yo : rival)).some(Boolean); };
    let mal = false; const dev = [];
    for (const [e, antes] of g) if (['manoAlMazo', 'devolverMano'].includes(e.tipo)) { dev.push(e); if (antes?.que === 'manoBarajada' && firmar(e, antes.j)) mal = true; }
    if (!mal) mal = mia(dev);
    if (mal) mia(g.map(([e]) => e).filter(e => e.tipo === 'robar'));
    // Un Estadio que busca en el mazo lo usa quien baraja después, aunque la línea diga el nombre del otro
    g.forEach(([e], n) => { const q = g[n + 1]?.[0]; if (e.tipo === 'robarABanca' && q?.tipo === 'barajar' && q.j === eventos[padre].j) firmar(e, q.j); });
  }
}

export const EMPIEZA = new RegExp(`^(?=[ \\t]*(?:${[...new Set(FRASES.phase_setup)].map(esc).join('|')})[ \\t]*$)`, 'm');

export function leer(texto) {
  const lineas = String(texto).split(/\r\n|\r|\n/).map(limpiar);
  const lengua = elegirLengua(lineas), jugadores = quienJuega(lineas, lengua), J = unir(jugadores);
  const reglas = REGLAS.map(([p, f]) => [new RegExp('^' + p.replace(/\(J\)/g, `(${J})`) + '$'), f]);
  const aEs = lengua === 'es' ? null : traductor(lengua, J), contar = contador(lengua);

  const eventos = [];
  let turno = 0, padre = null;
  lineas.forEach((l, i) => {
    if (!l) return;
    const linea = i + 1;
    if (l.startsWith('•')) {                       // detalle: cartas o desglose del daño
      const d = l.slice(1).trim(), ult = eventos[eventos.length - 1];
      if (ult?.tipo === 'resumen') { (ult.desglose ??= []).push(sinCodigos(d)); contar(d, ult); }
      else if (ult && ult.tipo !== 'desconocida') (ult.cartas ??= []).push(...(aEs ? recto(d) : d).split(', ').map(conCodigo));
      else eventos.push({ tipo: 'desconocida', texto: sinCodigos(d), linea, turno, padre: padre?.id ?? null, id: eventos.length });
      if (ult) (ult.lineasDetalle ??= []).push(linea);
      return;
    }
    const sub = /^[-*–]\s/.test(l), t = sub ? l.slice(1).trim() : l;
    let datos = null; const frase = (aEs ? aEs(recto(t).replace(CABECERA, ''))?.es ?? '' : t.replace(CABECERA, ''));
    for (const [re, f] of reglas) { const m = frase.match(re); if (m) { datos = f(m); break; } }
    if (datos) { for (const c of ['carta', 'pokemon', 'objetivo', 'sale', 'de']) if (typeof datos[c] === 'string') datos[c] = conCodigo(datos[c]); if (datos.cartas) datos.cartas = datos.cartas.map(conCodigo); if (datos.opcion) datos.opcion = sinCodigos(datos.opcion); }
    // Un nombre de carta nunca contiene un verbo: si lo hay, es una frase nueva que se ha leído a medias
    if (datos && [datos.carta, datos.pokemon, datos.objetivo, ...(datos.cartas ?? [])].some(c => VERBO.es.test(c ?? ''))) datos = null;
    // El mismo detalle, copiado sin el punto de la lista
    const ult = eventos[eventos.length - 1];
    if (!datos && ult?.tipo === 'resumen') { (ult.desglose ??= []).push(sinCodigos(t)); contar(t, ult); (ult.lineasDetalle ??= []).push(linea); return; }
    if (!datos && ult && !ult.cartas && ult.tipo !== 'desconocida' && t.split(', ').length === (ult.tipo === 'detalleMano' ? 7 : ult.n > 1 ? ult.n : -1)) { ult.cartas = (aEs ? recto(t) : t).split(', ').map(conCodigo); (ult.lineasDetalle ??= []).push(linea); return; }
    datos ??= { tipo: 'desconocida' };
    if (datos.tipo === 'turno') turno++;
    const ev = { ...datos, id: eventos.length, linea, texto: sinCodigos(t), turno, sub, padre: sub && padre ? padre.id : null };
    if (!sub) padre = ev;
    eventos.push(ev);
  });
  // Quien exporta el historial es el único cuya mano inicial viene detallada.
  let yo = null;
  eventos.forEach((e, i) => { if (e.tipo === 'manoInicial' && eventos[i + 1]?.cartas) { e.cartas = eventos[i + 1].cartas; yo = yo === null ? e.j : ''; } });
  if (yo) corregirFirmas(eventos, yo, jugadores.find(j => j !== yo));
  return { jugadores, yo: yo || null, lengua, eventos, noReconocidas: eventos.filter(e => e.tipo === 'desconocida') };
}

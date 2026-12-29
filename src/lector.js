// LECTOR: convierte el historial de Pokémon TCG Live (español) en una lista de eventos.
// Solo contiene formatos vistos en historiales reales. Lo demás sale como "desconocida".
import { conCodigo, sinCodigos } from './nombres.js';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const num = s => (/^una?$/i.test(s) ? 1 : parseInt(s, 10));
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
  ['(J) ha barajado las cartas de su mano\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha puesto (\\d+|una) cartas? en la parte (?:inferior|superior) de su baraja\\.', m => ({ tipo: 'manoAlMazo', j: m[1], n: num(m[2]) })],
  ['(J) ha jugado (.+)\\.', m => ({ tipo: 'jugar', j: m[1], carta: m[2] })],
  ['(J) ha descartado (\\d+|una) cartas?\\.', m => ({ tipo: 'descartar', j: m[1], n: num(m[2]) })],
  ['(J) ha descartado (.+)\\.', m => ({ tipo: 'descartar', j: m[1], n: 1, cartas: [m[2]] })],
  ['(J) ha unido (.+?) al (.+) en (el Puesto Activo|la Banca)\\.', m => ({ tipo: 'unir', j: m[1], carta: m[2], pokemon: m[3], zona: zona(m[4]) })],
  ['(J) ha hecho que el (.+) (del Puesto Activo|en Banca) evolucione a (.+)\\.', m => ({ tipo: 'evolucionar', j: m[1], pokemon: m[2], zona: zona(m[3]), carta: m[4] })],
  ['(J) ha retirado a (.+) a la Banca\\.', m => ({ tipo: 'retirar', j: m[1], pokemon: m[2] })],
  ['(J) ha movido (.+) de (J) a su mano\\.', m => ({ tipo: 'recuperar', j: m[1], carta: m[2] })],
  ['(J) ha lanzado una moneda y ha salido (cara|cruz)\\.', m => ({ tipo: 'moneda', j: m[1], resultado: m[2] })],
  ['(J) ha terminado su turno\\.', m => ({ tipo: 'info', j: m[1] })],
  ['(J) ha elegido (.+)', m => ({ tipo: 'elegir', j: m[1], opcion: m[2] })],
  ['(J) ha cogido (\\d+|una) cartas? de Premio\\.', m => ({ tipo: 'premio', j: m[1], n: num(m[2]) })],
  ['Se ha añadido (.+) a la mano de (J)\\.', m => ({ tipo: 'cartaPremio', j: m[2], carta: m[1] === 'Una carta' ? null : m[1] })],
  ['El (.+) de (J) ha infligido (\\d+) puntos de daño usando (.+) contra el (.+) de (J)\\.(?: El .+ ha recibido (\\d+) puntos de daño más por su Debilidad al tipo .+\\.)?',
    m => ({ tipo: 'ataque', j: m[2], pokemon: m[1], dano: +m[3], ataque: m[4], objetivo: m[5], rival: m[6], debilidad: m[7] ? +m[7] : 0 })],
  ['El (.+) de (J) ha usado (.+)\\.', m => ({ tipo: 'usar', j: m[2], pokemon: m[1], habilidad: m[3] })],
  ['El (.+) de (J) ha recibido (\\d+) contador(?:es)? de daño de (J)\\.', m => ({ tipo: 'contadores', j: m[2], pokemon: m[1], n: +m[3], por: m[4] })],
  ['El (.+) de (J) ha recibido (\\d+) puntos de daño\\.', m => ({ tipo: 'contadores', j: m[2], pokemon: m[1], n: +m[3] / 10, directo: true })],
  ['Se han curado (\\d+) puntos de daño al (.+) de (J)\\.', m => ({ tipo: 'curar', j: m[3], pokemon: m[2], n: +m[1] })],
  ['¡El (.+) de (J) ha quedado Fuera de Combate!', m => ({ tipo: 'ko', j: m[2], pokemon: m[1] })],
  ['Se han descartado (\\d+) cartas del (.+) de (J)\\.', m => ({ tipo: 'descartarUnidas', j: m[3], pokemon: m[2], n: +m[1] })],
  ['Se ha descartado (.+?) del (.+) de (J)\\.', m => ({ tipo: 'descartarUnidas', j: m[3], pokemon: m[2], n: 1, cartas: [m[1]] })],
  ['El (.+) de (J) pasa a estar en el Puesto Activo\\.', m => ({ tipo: 'pasarActivo', j: m[2], pokemon: m[1] })],
  ['El (.+) de (J) se ha intercambiado con el (.+) de (J) y pasa a ser el Pokémon Activo\\.', m => ({ tipo: 'intercambiar', j: m[2], pokemon: m[1], sale: m[3] })],
  ['Se ha activado (.+)\\.', m => ({ tipo: 'activar', carta: m[1] })],
  ['Los efectos de (.+) no han afectado a (.+)\\.', m => ({ tipo: 'info' })],
  ['(.+) no puede verse afectado por las Condiciones Especiales\\.', () => ({ tipo: 'info' })],
  ['Resumen del daño:', () => ({ tipo: 'resumen' })],
  ['(Te has rendido|El rival se ha rendido)\\. (J) ha ganado\\.', m => ({ tipo: 'victoria', j: m[2], motivo: m[1] })],
  ['(Todas las cartas de Premio cogidas)\\. (J) ha ganado\\.', m => ({ tipo: 'victoria', j: m[2], motivo: m[1] })],
];

export function leer(texto) {
  const lineas = String(texto).split(/\r\n|\r|\n/).map(limpiar);
  const jugadores = [];
  for (const l of lineas) {
    const m = l.match(/^(.+) ha robado \d+ cartas de la mano inicial\.$/) || l.match(/^Turno de (.+)$/);
    if (m && !jugadores.includes(m[1])) jugadores.push(m[1]);
  }
  const J = jugadores.length ? [...jugadores].sort((a, b) => b.length - a.length).map(esc).join('|') : '(?!)';
  const reglas = REGLAS.map(([p, f]) => [new RegExp('^' + p.replace(/\(J\)/g, `(${J})`) + '$'), f]);

  const eventos = [];
  let turno = 0, padre = null;
  lineas.forEach((l, i) => {
    if (!l) return;
    const linea = i + 1;
    if (l.startsWith('•')) {                       // detalle: cartas o desglose del daño
      const d = l.slice(1).trim(), ult = eventos[eventos.length - 1];
      if (ult?.tipo === 'resumen') (ult.desglose ??= []).push(sinCodigos(d));
      else if (ult && ult.tipo !== 'desconocida') (ult.cartas ??= []).push(...d.split(', ').map(conCodigo));
      else eventos.push({ tipo: 'desconocida', texto: sinCodigos(d), linea, turno, padre: padre?.id ?? null, id: eventos.length });
      if (ult) (ult.lineasDetalle ??= []).push(linea);
      return;
    }
    const sub = /^[-*–]\s/.test(l), t = sub ? l.slice(1).trim() : l;
    let datos = null;
    for (const [re, f] of reglas) { const m = t.match(re); if (m) { datos = f(m); break; } }
    if (datos) { for (const c of ['carta', 'pokemon', 'objetivo', 'sale']) if (datos[c]) datos[c] = conCodigo(datos[c]); if (datos.cartas) datos.cartas = datos.cartas.map(conCodigo); if (datos.opcion) datos.opcion = sinCodigos(datos.opcion); }
    // Un nombre de carta nunca contiene un verbo: si lo hay, es una frase nueva que se ha leído a medias
    if (datos && [datos.carta, datos.pokemon, datos.objetivo, ...(datos.cartas ?? [])].some(c => / (ha|han|se ha|pasa) /.test(c ?? ''))) datos = null;
    datos ??= { tipo: 'desconocida' };
    if (datos.tipo === 'turno') turno++;
    const ev = { ...datos, id: eventos.length, linea, texto: sinCodigos(t), turno, sub, padre: sub && padre ? padre.id : null };
    if (!sub) padre = ev;
    eventos.push(ev);
  });
  // Quien exporta el historial es el único cuya mano inicial viene detallada.
  let yo = null;
  eventos.forEach((e, i) => { if (e.tipo === 'manoInicial' && eventos[i + 1]?.cartas) { e.cartas = eventos[i + 1].cartas; yo = yo === null ? e.j : ''; } });
  return { jugadores, yo: yo || null, eventos, noReconocidas: eventos.filter(e => e.tipo === 'desconocida') };
}

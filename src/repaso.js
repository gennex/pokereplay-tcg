// REPASO: junta las partidas guardadas. Notas de todas ellas y victorias y derrotas contra cada mazo.
// Solo cuenta lo que hay en los historiales; con pocas partidas lo avisa y nunca da porcentajes.
import { notasDe } from './almacen.js';
export const POCAS = 10;                                 // con menos partidas no se pueden sacar conclusiones
// El historial no dice el mazo: se nombra por el Pokémon que más daño hizo, salvo que se haya corregido a mano
export const mazosDe = p => [0, 1].map(n => p.mazos?.[n] || p.pokemon?.[n] || '');
const igual = (a, b) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');
const recientes = partidas => [...partidas].sort((a, b) => String(b[1].creada).localeCompare(String(a[1].creada)));
// Nombres distintos de una lista, sin repetir los que solo cambian en mayúsculas
export const distintos = l => l.filter((x, n) => x && l.findIndex(y => igual(x, y)) === n).sort((a, b) => a.localeCompare(b, 'es'));
const cumple = (p, { mio, rival }) => { const [a, b] = mazosDe(p); return (!mio || igual(a, mio)) && (!rival || igual(b, rival)); };
export function reunirNotas(partidas, filtro) {
  const todas = recientes(partidas).filter(([, p]) => cumple(p, filtro)).flatMap(([k, p]) => notasDe(p).filter(n => n.clase !== 'error').map(n => ({ k, p, n, clase: ['duda', 'acierto'].includes(n.clase) ? n.clase : 'fallo' })));
  const cuenta = { '': todas.length, fallo: 0, duda: 0, acierto: 0 }; for (const x of todas) cuenta[x.clase]++;
  return { cuenta, lista: todas.filter(x => !filtro.clase || x.clase === filtro.clase) };
}
export function reunirDuelos(partidas, { mio }) {
  const filas = [], total = { ganadas: 0, perdidas: 0, sinFinal: 0 };
  for (const [k, p] of recientes(partidas)) {
    if (!cumple(p, { mio })) continue; const b = mazosDe(p)[1];
    let f = filas.find(x => igual(x.mazo, b)); if (!f) filas.push(f = { mazo: b, ganadas: 0, perdidas: 0, sinFinal: 0, partidas: [] });
    const q = p.gana === true ? 'ganadas' : p.gana === false ? 'perdidas' : 'sinFinal'; f[q]++; total[q]++; f.partidas.push([k, p]);
  }
  for (const f of filas) f.pocas = f.ganadas + f.perdidas < POCAS;
  return { filas: filas.sort((a, b) => b.partidas.length - a.partidas.length || a.mazo.localeCompare(b.mazo, 'es')), total };
}

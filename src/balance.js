// BALANCE: resume la partida turno a turno a partir de los eventos y los estados ya calculados.
// Solo cuenta lo que dice el historial. No juzga si una jugada fue buena.
import { h, esEnergia, soloNombre } from './cartas.js';
import { tx } from './idiomas.js';

export function calcularBalance(P, R, [rival, yo]) {
  const n = Math.max(0, ...P.eventos.map(e => e.turno)), cogidos = j => R.pasos.map(s => (s.estado.jugadores[j].premios === undefined ? 0 : 6 - s.estado.jugadores[j].premios));
  const total = { [yo]: cogidos(yo), [rival]: cogidos(rival) }, turnos = [];
  for (let t = 1; t <= n; t++) {
    const l = P.eventos.map((e, k) => [e, k]).filter(([e]) => e.turno === t), ini = l[0][1], fin = l[l.length - 1][1], j = l[0][0].j;
    const ev = l.map(([e]) => e), ataques = ev.filter(e => e.tipo === 'ataque' && e.j === j), acaba = ev.some(e => e.tipo === 'victoria');
    turnos.push({ t, j, ini, ataques, acaba, ko: ev.filter(e => e.tipo === 'ko').map(e => ({ j: e.j, pokemon: e.pokemon })),
      premios: { [yo]: total[yo][fin], [rival]: total[rival][fin] }, gana: { [yo]: total[yo][fin] - total[yo][ini], [rival]: total[rival][fin] - total[rival][ini] },
      // Quien empieza no puede atacar en el turno 1, y el turno final puede quedar a medias
      sinAtaque: t > 1 && !acaba && !ataques.length, sinEnergia: !acaba && !ev.some(e => e.tipo === 'unir' && !e.sub && e.j === j && esEnergia(e.carta)) });
  }
  const dano = j => { const m = new Map(); P.eventos.forEach(e => { if (e.tipo === 'ataque' && e.j === j) m.set(soloNombre(e.pokemon), (m.get(soloNombre(e.pokemon)) ?? 0) + e.dano); }); return [...m].sort((a, b) => b[1] - a[1]); };
  const v = P.eventos.find(e => e.tipo === 'victoria');
  return { yo, rival, turnos, gana: v?.j ?? null, motivo: v?.motivo ?? '', dano: { [yo]: dano(yo), [rival]: dano(rival) }, perdidos: j => P.eventos.filter(e => e.tipo === 'ko' && e.j === j).length };
}

const cuantos = (n, uno, varios) => tx(n === 1 ? uno : varios, n);
const golpes = a => { const m = []; for (const e of a) { const u = m[m.length - 1]; if (u && u.e.ataque === e.ataque && u.e.objetivo === e.objetivo) u.d.push(e.dano); else m.push({ e, d: [e.dano] }); } return m.map(({ e, d }) => tx('{0}: {1} a {2}', e.ataque, d.join(' + '), e.objetivo)); };
// Línea escalonada de premios cogidos. Cada columna es un turno y se puede pulsar.
function grafica(B, ancho) {
  const N = B.turnos.length, izq = 26, der = 34 + 8.2 * Math.max(...[B.yo, B.rival].map(j => Math.min(j.length, 9) + 1)), arr = 12, alto = 150, W = ancho, paso = (W - izq - der) / Math.max(1, N), y = v => arr + alto - v / 6 * alto, x = t => izq + t * paso;
  const linea = (j, dy) => { let d = `M${x(0)} ${y(0) + dy}`, a = 0; for (const q of B.turnos) { const m = x(q.t) - paso / 2; if (q.premios[j] !== a) { d += `H${m}V${y(q.premios[j]) + dy}`; a = q.premios[j]; } } return [d + `H${x(N)}`, y(a) + dy, a]; };
  const L = [[B.yo, 'mio', linea(B.yo, -1.5)], [B.rival, 'rival', linea(B.rival, 1.5)]], ys = L.map(l => l[2][1]);
  if (Math.abs(ys[0] - ys[1]) < 17) { const c = (ys[0] + ys[1]) / 2, s = ys[0] <= ys[1] ? -1 : 1; ys[0] = Math.min(Math.max(c, arr + 9), arr + alto - 9) + 9 * s; ys[1] = ys[0] - 18 * s; }
  const cada = Math.max(1, Math.ceil(26 / paso));
  return `<svg width="${W}" height="${arr + alto + 26}" role="img" aria-label="${tx('Premios cogidos')}: ${h(B.yo)} ${L[0][2][2]}, ${h(B.rival)} ${L[1][2][2]}">
${[0, 2, 4, 6].map(v => `<line class="reja" x1="${izq}" x2="${x(N)}" y1="${y(v)}" y2="${y(v)}"/><text x="${izq - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
${B.turnos.filter(q => q.t === 1 || q.t % cada === 0).map(q => `<text x="${x(q.t) - paso / 2}" y="${arr + alto + 19}" text-anchor="middle">${q.t}</text>`).join('')}
${L.slice().reverse().map(([, c, l]) => `<path class="${c}" d="${l[0]}"/>`).join('')}
${L.map(([j, c, l], k) => `<circle class="${c}" cx="${x(N) + 9}" cy="${ys[k]}" r="4"/><text class="fin" x="${x(N) + 18}" y="${ys[k] + 4}">${h(j.length > 9 ? j.slice(0, 8) + '…' : j)} ${l[2]}</text>`).join('')}
${B.turnos.map(q => `<rect class="col" data-q="${q.t}" x="${x(q.t) - paso}" y="${arr - 6}" width="${paso}" height="${alto + 12}" rx="6"><title>${tx('Turno {0}: {1}', q.t, h(q.j))}. ${h(B.yo)} ${q.premios[B.yo]}, ${h(B.rival)} ${q.premios[B.rival]}</title></rect>`).join('')}</svg>`;
}
const barras = (B, j, c) => { const l = B.dano[j], max = Math.max(1, ...[B.yo, B.rival].flatMap(x => B.dano[x].map(d => d[1])));
  return `<div class="${c}"><h4><i></i>${h(j)}</h4>${l.map(([n, d]) => `<div class="tb"><span>${h(n)}</span><span class="tr"><i style="width:${d / max * 100}%"></i></span><b>${d}</b></div>`).join('') || `<p>${tx('Ningún ataque con daño.')}</p>`}</div>`; };

export function pintarBalance(B, ancho) {
  const mios = B.turnos.filter(q => q.j === B.yo), u = B.turnos[B.turnos.length - 1], botones = l => (l.length ? l.map(q => `<button type="button" data-q="${q.t}" aria-label="${tx('Ir al turno {0}', q.t)}">${q.t}</button>`).join('') : `<span>${tx('ninguno')}</span>`);
  const fila = q => { const ko = q.ko.length, marcas = [...(ko ? [cuantos(ko, '{0} KO', '{0} KO')] : []), ...[q.j, q.j === B.yo ? B.rival : B.yo].filter(j => q.gana[j]).map(j => (j === q.j ? cuantos(q.gana[j], '{0} premio', '{0} premios') : tx(q.gana[j] === 1 ? '{0} premio para {1}' : '{0} premios para {1}', q.gana[j], h(j))))];
    const falta = [q.sinAtaque && tx('Sin ataque con daño'), q.sinEnergia && tx('No unió Energía')].filter(Boolean);
    return `<li><button type="button" class="${q.j === B.yo ? 'mio' : 'rival'}" data-q="${q.t}"><b class="num">${q.t}</b><span class="que"><strong>${h(q.j)}</strong>${golpes(q.ataques).map(g => `<span>${h(g)}</span>`).join('')}${falta.length ? `<em>${falta.join(' · ')}</em>` : ''}</span><span class="saldo">${marcas.map(m => `<b>${m}</b>`).join('')}<small>${q.premios[B.yo]}-${q.premios[B.rival]}</small></span></button></li>`; };
  const otro = B.gana === B.yo ? B.rival : B.yo, n = B.turnos.length;
  const fin = B.gana ? tx(/rendido/.test(B.motivo) ? '{0} gana {1} en {2} turnos, por rendición.' : '{0} gana {1} en {2} turnos.', `<strong>${h(B.gana)}</strong>`, `<strong>${u.premios[B.gana]}-${u.premios[otro]}</strong>`, n) : tx('Sin final tras {0} turnos.', n);
  return `<p class="titular">${fin} ${tx('Pokémon perdidos')}: ${h(B.yo)} ${B.perdidos(B.yo)}, ${h(B.rival)} ${B.perdidos(B.rival)}.</p>
<h3>${tx('Premios cogidos en cada turno')}</h3><div class="grafica">${grafica(B, ancho)}</div>
<h3>${tx('Tus turnos para revisar')}</h3><div class="mirar"><div><span>${tx('Sin ataque con daño')}</span>${botones(mios.filter(q => q.sinAtaque))}</div><div><span>${tx('Sin unir Energía de la mano')}</span>${botones(mios.filter(q => q.sinEnergia))}</div></div>
<h3>${tx('Turno a turno')}</h3><ol class="tt">${B.turnos.map(fila).join('')}</ol>
<h3>${tx('Daño de los ataques')}</h3><div class="danos">${barras(B, B.yo, 'mio')}${barras(B, B.rival, 'rival')}</div>
<p class="ayuda">${tx('Los datos salen del texto. Un ataque que no hace daño se escribe igual que una habilidad, así que no se puede contar. El daño es el que dice el texto, aunque sobre para el KO.')}</p>`;
}

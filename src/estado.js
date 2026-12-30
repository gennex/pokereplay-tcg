// ESTADO: calcula el tablero completo después de cada evento del lector.
//
// Cuando hay varios Pokémon iguales y el texto no distingue cuál actúa, se siguen todas las
// posibilidades a la vez. Las que chocan con algo que se revela después (por ejemplo, las cartas
// que se descartan en un KO) cuestan mucho y se abandonan. Al final se elige el camino de menor
// coste, y se marca como dudosa toda elección con una alternativa casi igual de buena.

import { igual, soloNombre, plano, esEnergia } from './nombres.js';

const CHOQUE = 100;      // contradice el texto
const RARO = 5;          // posible, pero muy poco probable
const MARGEN = 5;        // alternativas a menos de esta distancia del mejor camino = duda
const MAX_CAMINOS = 400;
const BARAJA = 60, PREMIOS = 6;

// «Bosque Vitalidad» en todos los idiomas: deja evolucionar en el turno en que el Pokémon entra en juego
const BOSQUE = new Set(['bosque vitalidad', 'bosque de vitalidad', 'forest of vitality', 'foret de vitalite', 'wald der vitalitat', 'bosco della vitalita', 'floresta da vitalidade']);
const quitar = (lista, x) => { let i = lista.indexOf(x); if (i < 0) i = lista.findIndex(c => igual(c, x)); if (i < 0) return false; lista.splice(i, 1); return true; };
// Cuántas cartas de `a` faltan en `b`, y cuántas sobran
function diferencia(a, b) { const r = [...b]; let faltan = 0; for (const c of a) if (!quitar(r, c)) faltan++; return faltan + r.length; }

function clonar(e) {
  const jugadores = {};
  for (const j in e.jugadores) {
    const p = e.jugadores[j], pk = x => x && { ...x, pila: [...x.pila], unidas: [...x.unidas], usadas: [...x.usadas] };
    jugadores[j] = { ...p, activo: pk(p.activo), banca: p.banca.map(pk), mano: [...p.mano], descartes: [...p.descartes], perdida: [...p.perdida], aparte: [...p.aparte] };
  }
  return { ...e, estadio: e.estadio && { ...e.estadio }, jugadores };
}
const enJuego = p => (p.activo ? [p.activo, ...p.banca] : p.banca);
const buscar = (e, uid) => { for (const j in e.jugadores) for (const x of enJuego(e.jugadores[j])) if (x.uid === uid) return x; };
// Dos Pokémon con la misma firma son intercambiables: elegir uno u otro no cambia nada.
const firma = (x, t, z) => JSON.stringify([z, x.nombre, x.pila, [...x.unidas].sort(), x.dano, x.entro === t, x.evoluciono === t, [...x.usadas].sort()]);
const clave = e => JSON.stringify(Object.values(e.jugadores).map(p => [p.activo && [p.activo.uid, firma(p.activo, e.turno)], p.banca.map(x => x.uid + firma(x, e.turno)).sort(), p.retirado, p.descartes.length]));
// Cartas que descartan lo que sobra de mirar el mazo, y no de la mano: Guía de Exploración
const GUIA = new Set(['explorer s guidance', 'fuhrung des entdeckers', 'guia de exploracion', 'guida dell esploratore', 'guide d exploration', 'lideranca do explorador']);

export function calcular(partida) {
  const { jugadores: J, eventos, yo } = partida;
  const avisos = [], comprobaciones = [];
  const rivalDe = j => J.find(x => x !== j);

  // --- Preparación: relaciones entre eventos que hacen falta por adelantado ---
  const hijos = new Map(), info = eventos.map(() => ({}));
  eventos.forEach(e => { if (e.padre !== null) (hijos.get(e.padre) ?? hijos.set(e.padre, []).get(e.padre)).push(e); });
  eventos.forEach((e, i) => {
    const k = info[i];
    if (e.tipo === 'ko') {                                   // cartas unidas que cayeron con él
      k.unidas = [];
      for (let n = i + 1; n < eventos.length && !['premio', 'turno', 'ko', 'victoria'].includes(eventos[n].tipo); n++) {
        const s = eventos[n];
        if (s.tipo === 'descartarUnidas' && s.j === e.j && igual(s.pokemon, e.pokemon)) { k.unidas.push(...(s.cartas ?? [])); info[n].deKO = true; }
      }
    }
    if (e.tipo === 'usar') k.esAtaque = (hijos.get(e.id) ?? []).some(h => h.tipo === 'ataque');
    if (e.tipo === 'unir' && e.sub) {                        // ¿de dónde sale? Si después se baraja, del mazo
      k.efecto = true;
      k.delMazo = (hijos.get(e.padre) ?? []).some(h => h.tipo === 'barajar' && h.j === e.j && h.id > e.id);
    }
    // Evolucionar por el efecto de otra carta: si después se baraja, la evolución sale del mazo
    if (e.tipo === 'evolucionar' && e.sub) k.delMazo = (hijos.get(e.padre) ?? []).some(h => h.tipo === 'barajar' && h.j === e.j && h.id > e.id);
    // ¿Va toda la mano al mazo, o solo algunas cartas?
    if (e.tipo === 'manoAlMazo') k.todaLaMano = eventos[i - 1]?.que === 'manoBarajada' && eventos[i - 1].j === e.j;
    // Billete de Canje: baraja los premios, los pone bajo el mazo y coge otros tantos
    if (e.tipo === 'manoAlMazo') k.dePremios = eventos[i - 1]?.que === 'premiosBarajados' && eventos[i + 1]?.a === 'premios';
    if (e.tipo === 'descartar' && e.padre !== null && GUIA.has(plano(soloNombre(eventos[e.padre].carta ?? '')))) k.delMazo = true;
    if (e.tipo === 'descartar' && e.padre !== null && eventos[e.padre].tipo === 'estadio') k.esEstadio = true;
    // Una carta que cura y devuelve Energías a la mano las quita de ese Pokémon, no de los descartes
    if (e.tipo === 'recuperar') k.delPremio = (hijos.get(e.padre) ?? []).some(h => h.tipo === 'llevar' && h.a === 'premios' && h.id > e.id);
    if (e.tipo === 'recuperar') k.buscada = (hijos.get(e.padre) ?? []).some(h => h.tipo === 'barajar' && h.id > e.id);
    if (e.tipo === 'recuperar') k.curado = (hijos.get(e.padre) ?? []).find(h => h.tipo === 'curar' && h.j === e.j && h.id < e.id)?.pokemon;
    if (e.tipo === 'contadores') {                           // el texto a veces se equivoca de dueño
      const act = e.padre !== null && eventos[e.padre].tipo === 'activar';
      for (let n = i - 1; act && n >= 0 && eventos[n].tipo !== 'turno'; n--)
        if (eventos[n].tipo === 'poner') { if (igual(eventos[n].carta, e.pokemon)) { k.uid = 'p' + n; k.dueno = eventos[n].j; } break; }
    }
  });

  // --- Un evento sobre un estado: devuelve los estados posibles ---
  function aplicar(e0, ev, k, inicialYo) {
    const sale = [];
    const uno = (f, coste = 0, uid = null, opciones = null) => {
      const e = clonar(e0), notas = [];
      // Lo que quedó suelto al irse un Pokémon, si el texto no dice nada más, va a los descartes
      if (!ev.sub) for (const q of Object.values(e.jugadores)) if (q.aparte.length) q.descartes.push(...q.aparte.splice(0));
      f(e, notas); sale.push({ e, coste, uid, notas, opciones });
    };
    const T = e0.turno, P = e => e.jugadores[ev.j];
    const nota = (notas, tipo, texto) => notas.push({ tipo, texto, linea: ev.linea });
    // Saca una carta de la mano. Si no se sabía que estaba, sale de las desconocidas.
    const deMano = (e, notas, c) => {
      const p = P(e);
      if (c && quitar(p.mano, c)) return;
      if (p.oculta > 0) { p.oculta--; if (c && ev.j === yo) e.reveladas = [...(e.reveladas ?? []), c]; return; }
      if (!c && p.mano.length) { p.mano.pop(); return; }
      nota(notas, 'incoherencia', `${ev.j} usa ${c ?? 'una carta'}, pero según la cuenta no la tiene en la mano.`);
    };
    const aMano = (e, n, cartas) => { const p = P(e); if (cartas) { p.mano.push(...cartas); p.oculta += Math.max(0, n - cartas.length); } else p.oculta += n; };
    const nuevo = (c, uid) => ({ uid, nombre: c, pila: [c], unidas: [], dano: 0, entro: T, evoluciono: -1, usadas: [] });

    // Prueba cada Pokémon posible, una vez por cada grupo de intercambiables.
    const elegir = (jug, nombre, donde, costeDe, f) => {
      const p = e0.jugadores[jug], vistos = new Set(), op = [];
      for (const x of enJuego(p)) {
        const z = x === p.activo ? 'activo' : 'banca';
        if (!igual(x.nombre, nombre) || (donde && z !== donde)) continue;
        const s = firma(x, T, z); if (vistos.has(s)) continue;
        vistos.add(s); op.push([x, costeDe ? costeDe(x, z) : 0]);
      }
      if (!op.length) return uno((e, n) => nota(n, 'incoherencia', `No encuentro a ${nombre} de ${jug}${donde ? ' en ' + (donde === 'activo' ? 'el Puesto Activo' : 'la Banca') : ''}.`), CHOQUE);
      for (const [x, c] of op) uno((e, n) => f(buscar(e, x.uid), e, n), c, x.uid);
    };
    const sacarDeJuego = (p, x) => { if (p.activo?.uid === x.uid) p.activo = null; else p.banca = p.banca.filter(b => b.uid !== x.uid); };

    switch (ev.tipo) {
      case 'turno': uno(e => {
        e.turno = ev.turno; e.deQuien = ev.j;
        for (const j in e.jugadores) { e.jugadores[j].retirado = null; for (const x of enJuego(e.jugadores[j])) x.usadas = []; }
      }); break;
      case 'manoInicial': uno(e => { const p = P(e); p.mazo -= ev.n + PREMIOS; p.premios = PREMIOS; aMano(e, ev.n, ev.cartas); }); break;
      case 'mulligan': uno(e => {                            // baraja la mano y roba otra que el texto no enseña
        const p = P(e), n = p.mano.length + p.oculta;
        p.mano = ev.j === yo ? [...inicialYo] : []; p.oculta = n - p.mano.length;
      }); break;
      case 'poner': uno((e, n) => {
        deMano(e, n, ev.carta); const x = nuevo(ev.carta, 'p' + ev.id);
        if (ev.zona === 'activo') P(e).activo = x; else P(e).banca.push(x);
      }, 0, 'p' + ev.id); break;
      case 'robarABanca': uno(e => { const p = P(e); p.mazo -= ev.n; (ev.cartas ?? []).forEach((c, i) => p.banca.push(nuevo(c, 'p' + ev.id + '.' + i))); }); break;
      case 'robar': uno(e => { P(e).mazo -= ev.n; aMano(e, ev.n, ev.cartas); }); break;
      case 'devolverMano': uno((e, n) => {
        const p = P(e), total = p.mano.length + p.oculta, m = [...p.mano], d = [...p.descartes];
        // Ceniza Sagrada usa la misma frase para cartas que salen de los descartes
        if (ev.cartas?.length === ev.n && (total !== ev.n || (!p.oculta && !ev.cartas.every(c => quitar(m, c)))) && ev.cartas.every(c => quitar(d, c))) { p.descartes = d; p.mazo += ev.n; return; }
        for (const c of ev.cartas ?? []) deMano(e, n, c);
        if (total !== ev.n) nota(n, 'incoherencia', `${ev.j} devuelve ${ev.n} cartas y la cuenta daba ${total}.`);
        p.mano = []; p.oculta = 0; p.mazo += ev.n;
      }); break;
      case 'manoAlMazo': uno((e, n) => {
        const p = P(e), total = p.mano.length + p.oculta;
        if (k.dePremios) { p.premios -= ev.n; p.mazo += ev.n; return; }
        for (let i = 0; i < ev.n; i++) deMano(e, n, ev.cartas?.[i]);
        if (k.todaLaMano) { if (total !== ev.n) nota(n, 'incoherencia', `${ev.j} devuelve ${ev.n} cartas y la cuenta daba ${total}.`); p.mano = []; p.oculta = 0; }
        p.mazo += ev.n;
      }); break;
      case 'jugar': uno((e, n) => {
        if (igual(e.estadio?.carta, ev.carta)) return;           // usa el Estadio que ya está en juego: no sale de la mano
        deMano(e, n, ev.carta); P(e).descartes.push(ev.carta); }); break;
      case 'estadio': uno((e, n) => {
        deMano(e, n, ev.carta);
        if (e.estadio) e.jugadores[e.estadio.j].descartes.push(e.estadio.carta);
        e.estadio = { carta: ev.carta, j: ev.j };
      }); break;
      case 'descartar': uno((e, n) => {
        if (k.esEstadio) { const q = P(e), x = ev.cartas?.length === 1 && !q.descartes.some(c => igual(c, ev.cartas[0])) && enJuego(q).find(y => igual(y.nombre, ev.cartas[0]));
          if (x) { q.descartes.push(x.nombre); q.aparte.push(...x.pila.slice(0, -1), ...x.unidas); sacarDeJuego(q, x); return; }   // Estadio que hace descartar Pokémon
          if (!Object.values(e.jugadores).some(p => p.descartes.some(c => igual(c, ev.cartas?.[0])))) nota(n, 'incoherencia', 'El Estadio descartado no coincide.'); return; }
        for (let i = 0; i < ev.n; i++) { const c = ev.cartas?.[i]; if (k.delMazo) P(e).mazo--; else deMano(e, n, c); P(e).descartes.push(c ?? 'Carta desconocida'); }
      }); break;
      case 'curar': elegir(ev.j, ev.pokemon, null, x => (x.dano >= ev.n ? 0 : CHOQUE), x => { x.dano = Math.max(0, x.dano - ev.n); }); break;
      case 'recuperar': if (k.curado) {
        elegir(ev.j, k.curado, null, x => (x.unidas.some(c => igual(c, ev.carta)) ? 0 : CHOQUE), (x, e, n) => { if (!quitar(x.unidas, ev.carta)) nota(n, 'incoherencia', `${k.curado} no tenía ${ev.carta}.`); P(e).mano.push(ev.carta); });
      } else uno((e, n) => {
        const p = P(e);
        for (const c of ev.carta ? [ev.carta] : ev.cartas ?? []) {
          if (quitar(p.descartes, c) || quitar(p.aparte, c)) { p.mano.push(c); continue; }
          const x = enJuego(p).find(y => igual(y.nombre, c));                // un Pokémon que vuelve a la mano: su texto solo lo nombra a él
          if (x && !k.delPremio) { p.mano.push(x.pila[x.pila.length - 1]); p.aparte.push(...x.pila.slice(0, -1), ...x.unidas); if (enJuego(p).filter(y => igual(y.nombre, c)).length > 1) nota(n, 'dudoso', `Pudo ser otro ${c}.`); sacarDeJuego(p, x); continue; }
          const y = enJuego(p).find(z => z.unidas.some(u => igual(u, c)));
          if (y && !k.delPremio) { quitar(y.unidas, c); p.mano.push(c); continue; }
          if (k.delPremio) p.premios--; else { p.mazo--; if (!k.buscada) nota(n, 'dudoso', `No se sabe de dónde sale ${c}; supongo que del mazo.`); }
          p.mano.push(c);
        }
      }); break;
      case 'llevar': uno((e, n) => {                          // a los descartes, a la Zona Perdida o a los premios
        const p = P(e), cs = ev.cartas ?? [], poner = c => { if (ev.a === 'premios') p.premios++; else p[ev.a].push(c ?? 'Carta desconocida'); };
        for (let i = 0; i < ev.n; i++) {
          const c = cs[i];
          if (ev.a === 'premios' && c && quitar(p.descartes, c)) { poner(c); continue; }
          if (ev.a === 'perdida' && c) {
            const y = enJuego(p).find(z => z.unidas.some(u => igual(u, c)));
            if (y) { quitar(y.unidas, c); poner(c); continue; }
            if (e.estadio && igual(e.estadio.carta, c)) { e.estadio = null; poner(c); continue; }
            const x = enJuego(p).find(z => igual(z.nombre, c));
            if (x) { p.perdida.push(...x.pila, ...x.unidas); sacarDeJuego(p, x); continue; }
            if (quitar(p.mano, c) || quitar(p.descartes, c)) { poner(c); continue; }
          }
          p.mazo--; poner(c);                                  // lo normal es que salga del mazo
        }
      }); break;
      case 'involucionar': elegir(ev.j, ev.pokemon, ev.zona, x => (x.pila.length > 1 ? 0 : CHOQUE), (x, e) => {
        if (x.pila.length > 1) { do P(e).aparte.push(x.pila.pop()); while (x.pila.length > 1 && !igual(x.pila[x.pila.length - 1], ev.a)); x.nombre = x.pila[x.pila.length - 1]; }
      }); break;
      case 'moverContadores': {
        // El texto a veces se equivoca de dueño: si no tiene ese Pokémon, es del otro
        const vistos = new Set(), T10 = ev.n * 10, duenoDe = (j, c) => (enJuego(e0.jugadores[j]).some(x => igual(x.nombre, c)) ? j : rivalDe(j) ?? j), ja = duenoDe(ev.deQuien, ev.de), jb = duenoDe(ev.j, ev.pokemon);
        for (const a of enJuego(e0.jugadores[ja])) for (const b of enJuego(e0.jugadores[jb])) {
          if (a.uid === b.uid || !igual(a.nombre, ev.de) || !igual(b.nombre, ev.pokemon)) continue;
          const f = firma(a, T, a === e0.jugadores[ja].activo ? 'activo' : 'banca') + firma(b, T, b === e0.jugadores[jb].activo ? 'activo' : 'banca'); if (vistos.has(f)) continue; vistos.add(f);
          uno(e => { const x = buscar(e, a.uid); x.dano = Math.max(0, x.dano - T10); buscar(e, b.uid).dano += T10; }, a.dano >= T10 ? 0 : CHOQUE, b.uid);
        }
        if (!sale.length) uno((e, n) => nota(n, 'incoherencia', `No encuentro a ${ev.de} o a ${ev.pokemon}.`), CHOQUE);
        break;
      }
      case 'unir': elegir(ev.j, ev.pokemon, ev.zona,
        x => (!esEnergia(ev.carta) && x.unidas.some(c => !esEnergia(c)) ? CHOQUE : 0),   // con una herramienta puesta no cabe otra, así que fue a otro igual
        (x, e, n) => {
          x.unidas.push(ev.carta);
          if (!k.efecto) deMano(e, n, ev.carta);
          else if (k.delMazo) P(e).mazo--;
          else if (!quitar(P(e).descartes, ev.carta)) { deMano(e, n, ev.carta); nota(n, 'dudoso', `No se sabe de dónde sale ${ev.carta}; supongo que de la mano.`); }
        }); break;
      case 'evolucionar': elegir(ev.j, ev.pokemon, ev.zona,
        x => (x.entro !== T && x.evoluciono !== T ? 0 : BOSQUE.has(plano(soloNombre(e0.estadio?.carta ?? ''))) ? 1 : RARO),
        (x, e, n) => { if (k.delMazo) P(e).mazo--; else deMano(e, n, ev.carta); x.pila.push(ev.carta); x.nombre = ev.carta; x.evoluciono = T; x.usadas = []; }); break;
      case 'usar': elegir(ev.j, ev.pokemon, k.esAtaque ? 'activo' : null,
        x => (x.usadas.includes(ev.habilidad) ? RARO : 0),
        x => { if (!x.usadas.includes(ev.habilidad)) x.usadas.push(ev.habilidad); }); break;
      case 'ataque': {
        const r = e0.jugadores[ev.rival], sinEnergia = e0.jugadores[ev.j].activo?.unidas.some(esEnergia) ? 0 : 2;
        const malo = e0.jugadores[ev.j].activo && igual(e0.jugadores[ev.j].activo.nombre, ev.pokemon) ? 0 : CHOQUE;
        elegir(ev.rival, ev.objetivo, r.activo && igual(r.activo.nombre, ev.objetivo) ? 'activo' : 'banca', () => sinEnergia + malo, x => { x.dano += ev.dano; });
        break;
      }
      case 'contadores':
        if (k.uid && buscar(e0, k.uid)) uno((e, n) => {
          buscar(e, k.uid).dano += ev.n * 10;
          if (k.dueno !== ev.j) nota(n, 'correccion', `El texto dice que ${ev.pokemon} es de ${ev.j}, pero es de ${k.dueno}.`);
        }, 0, k.uid);
        else {                                               // si su dueño no tiene ese Pokémon, el texto se ha equivocado de jugador
          const tiene = j => enJuego(e0.jugadores[j]).some(x => igual(x.nombre, ev.pokemon)), r = rivalDe(ev.j), otro = !tiene(ev.j) && r && tiene(r);
          elegir(otro ? r : ev.j, ev.pokemon, null, (x, z) => (ev.directo && ev.padre !== null && eventos[ev.padre].tipo === 'ataque' && z !== 'activo' ? RARO : 0), (x, e, n) => {
            x.dano += ev.n * 10; if (otro) nota(n, 'correccion', `El texto dice que ${ev.pokemon} es de ${ev.j}, pero es de ${r}.`);
          });
        }
        break;
      case 'ko': elegir(ev.j, ev.pokemon, null,
        (x, z) => CHOQUE * diferencia(k.unidas, [...x.pila.slice(0, -1), ...x.unidas]) + (x.dano > 0 ? 0 : 20) + (z === 'activo' ? 0 : 1),
        (x, e, n) => {
          if (diferencia(k.unidas, [...x.pila.slice(0, -1), ...x.unidas])) nota(n, 'incoherencia', `Las cartas descartadas con ${ev.pokemon} no coinciden con las que tenía unidas.`);
          P(e).descartes.push(x.nombre); sacarDeJuego(P(e), x);
        }); break;
      case 'descartarUnidas':
        if (k.deKO) { uno(e => P(e).descartes.push(...(ev.cartas ?? []))); break; }
        // Las cartas de un Pokémon que acaba de volver a la mano
        if (ev.cartas?.length && ev.sub && (l => ev.cartas.every(c => quitar(l, c)))([...e0.jugadores[ev.j].aparte])) { uno(e => { for (const c of ev.cartas) { quitar(P(e).aparte, c); P(e).descartes.push(c); } }); break; }
        // Puede descartar cartas de varios Pokémon iguales a la vez: el texto solo nombra a uno
        if (ev.cartas?.length > 1) {
          const e = clonar(e0), iguales = enJuego(P(e)).filter(x => igual(x.nombre, ev.pokemon)), restan = [...ev.cartas], bastan = iguales.length && (iguales.forEach(x => x.unidas.forEach(u => quitar(restan, u))), !restan.length), ig = bastan ? iguales : enJuego(P(e)), tocados = new Set();
          const cabe = ev.cartas.every(c => { const x = ig.find(y => (!bastan || !tocados.has(y)) && y.unidas.some(u => igual(u, c))); return x && (bastan ? tocados.add(x) : true) && quitar(x.unidas, c) && tocados.add(x); });
          if (cabe) {
            P(e).descartes.push(...ev.cartas);
            const llevan = enJuego(e0.jugadores[ev.j]).filter(x => igual(x.nombre, ev.pokemon) && ev.cartas.some(c => x.unidas.some(u => igual(u, c)))).length;
            sale.push({ e, coste: 0, uid: null, notas: [{ tipo: llevan > tocados.size ? 'dudoso' : 'correccion', linea: ev.linea, texto: `El texto habla de un solo ${ev.pokemon}, pero las cartas descartadas eran de ${tocados.size}.` }] });
          }
        }
        elegir(ev.j, ev.pokemon, null,
          (x, z) => { const u = [...x.unidas]; return CHOQUE * (ev.cartas ?? []).filter(c => !quitar(u, c)).length + (x.uid === e0.jugadores[ev.j].retirado || (z === 'activo' && !e0.jugadores[ev.j].retirado) ? 0 : 2); },
          (x, e, n) => { for (const c of ev.cartas ?? []) { if (!quitar(x.unidas, c)) nota(n, 'incoherencia', `${ev.pokemon} no tenía ${c}.`); P(e).descartes.push(c); } }); break;
      case 'retirar': elegir(ev.j, ev.pokemon, 'activo', null, (x, e) => { const p = P(e); p.retirado = x.uid; p.activo = null; p.banca.push(x); }); break;
      case 'pasarActivo': {
        const a = e0.jugadores[ev.j].activo;
        if (a && igual(a.nombre, ev.pokemon)) { uno(() => {}, 0, a.uid); break; }    // ya lo hizo la línea anterior
        elegir(ev.j, ev.pokemon, 'banca', x => (x.uid === e0.jugadores[ev.j].retirado ? CHOQUE : x.unidas.some(esEnergia) ? 0 : 1),
          (x, e) => { const p = P(e); sacarDeJuego(p, x); if (p.activo) p.banca.push(p.activo); p.activo = x; }); break;
      }
      case 'intercambiar': elegir(ev.j, ev.pokemon, 'banca', () => (igual(e0.jugadores[ev.j].activo?.nombre, ev.sale) ? 0 : CHOQUE),
        (x, e) => { const p = P(e); sacarDeJuego(p, x); if (p.activo) p.banca.push(p.activo); p.activo = x; }); break;
      case 'premio': uno((e, n) => { const p = P(e); p.premios -= ev.n; p.oculta += ev.n; if (p.premios < 0) nota(n, 'incoherencia', 'Más premios cogidos de los que había.'); }); break;
      case 'cartaPremio': uno(e => { if (ev.carta && P(e).oculta > 0) { P(e).oculta--; P(e).mano.push(ev.carta); } }); break;
      case 'victoria': uno(e => { e.ganador = ev.j; }); break;
      default: uno(() => {});
    }
    return sale;
  }

  // --- Recorrido de todas las posibilidades ---
  function recorrer(inicialYo) {
    const inicio = { turno: 0, deQuien: null, estadio: null, ganador: null, jugadores: {} };
    for (const j of J) inicio.jugadores[j] = { activo: null, banca: [], mano: [], oculta: 0, mazo: BARAJA, descartes: [], perdida: [], aparte: [], premios: 0, retirado: null };
    const capas = [[{ e: inicio, ida: 0, padres: [] }]];
    let recortado = false;
    eventos.forEach((ev, i) => {
      const mapa = new Map();
      for (const nodo of capas[i]) for (const s of aplicar(nodo.e, ev, info[i], inicialYo)) {
        const c = clave(s.e), total = nodo.ida + s.coste, arista = { nodo, coste: s.coste, uid: s.uid, notas: s.notas };
        const ya = mapa.get(c);
        if (!ya) mapa.set(c, { e: s.e, ida: total, padres: [arista], mejor: arista });
        else { ya.padres.push(arista); if (total < ya.ida) { ya.ida = total; ya.mejor = arista; ya.e = s.e; } }
      }
      let capa = [...mapa.values()].sort((a, b) => a.ida - b.ida);
      if (capa.length > MAX_CAMINOS) { capa = capa.slice(0, MAX_CAMINOS); recortado = true; }
      capas.push(capa);
    });
    return { capas, recortado };
  }

  let { capas, recortado } = recorrer([]);
  // Mano inicial propia tras un mulligan: el texto no la enseña, pero como todos tus robos sí salen,
  // cualquier carta que uses sin haberla robado tenía que estar en ella.
  let deducidas = [];
  if (yo && eventos.some(e => e.tipo === 'mulligan' && e.j === yo) && !eventos.some(e => e.tipo === 'robar' && e.j === yo && !e.cartas)) {
    const hasta = eventos.findIndex(e => (e.tipo === 'devolverMano' || e.tipo === 'manoAlMazo' || (e.tipo === 'robar' && e.n > 7)) && e.j === yo);
    const fin = capas[hasta < 0 ? capas.length - 1 : Math.min(hasta + 1, capas.length - 1)][0];
    deducidas = (fin.e.reveladas ?? []).slice(0, 7);
    if (deducidas.length) ({ capas, recortado } = recorrer(deducidas));
  }

  // --- Vuelta atrás: camino elegido y elecciones con alternativa ---
  for (const capa of capas) for (const n of capa) n.vuelta = Infinity;
  const ultima = capas[capas.length - 1], mejorFinal = ultima[0];
  for (const n of ultima) n.vuelta = 0;
  for (let i = capas.length - 1; i > 0; i--) for (const n of capas[i]) for (const a of n.padres) a.nodo.vuelta = Math.min(a.nodo.vuelta, n.vuelta + a.coste);
  const camino = []; for (let n = mejorFinal; n.mejor; n = n.mejor.nodo) camino.unshift(n);

  // Un Pokémon está en duda mientras haya otra versión creíble del tablero en la que lleva cosas distintas.
  const aspecto = e => { const m = new Map(); for (const p of Object.values(e.jugadores)) for (const x of enJuego(p)) m.set(x.uid, JSON.stringify([x === p.activo, x.pila, [...x.unidas].sort(), x.dano])); return m; };
  const dudasEn = (capa, elegido) => {
    const base = aspecto(elegido.e), d = new Set();
    for (const m of capa) if (m !== elegido && m.ida + m.vuelta < mejorFinal.ida + MARGEN) {
      const otro = aspecto(m.e);
      for (const [u, a] of base) if (otro.get(u) !== a) d.add(u);
    }
    return [...d];
  };
  const pasos = eventos.map((ev, i) => {
    const n = camino[i], uid = n.mejor.uid, otras = new Set();
    for (const m of capas[i + 1]) for (const a of m.padres)
      if (a.uid !== uid && a.nodo.ida + a.coste + m.vuelta < mejorFinal.ida + MARGEN) otras.add(a.uid);
    const dudoso = otras.size > 0;
    if (dudoso) {
      // Quién usó una habilidad no cambia el tablero: es una duda menor.
      avisos.push({ tipo: ev.tipo === 'usar' ? 'menor' : 'dudoso', linea: ev.linea, texto: ev.tipo === 'usar'
        ? `${ev.habilidad} pudo usarla otro ${ev.pokemon}.` : `Pudo ser otro ${ev.objetivo ?? ev.pokemon}: hay ${otras.size + 1} opciones. Se muestra la más probable.` });
    }
    if (ev.firma) avisos.push({ tipo: 'correccion', linea: ev.linea, texto: `El texto dice que esto lo hace ${ev.firma}, pero es de ${ev.j}.` });
    avisos.push(...n.mejor.notas);
    const estado = n.e;
    return { evento: ev, estado, uid, dudoso, alternativas: [...otras], enDuda: dudasEn(capas[i + 1], n) };
  });
  if (recortado) avisos.push({ tipo: 'dudoso', linea: null, texto: 'Había demasiadas posibilidades y se descartaron las menos probables.' });

  for (const a of avisos) a.texto = soloNombre(a.texto);

  // --- Comprobaciones contra el propio texto ---
  const comprobar = (nombre, dice, calculado) => comprobaciones.push({ nombre, dice, calculado, ok: dice === calculado });
  const fin = mejorFinal.e, vic = eventos.find(e => e.tipo === 'victoria');
  comprobar('Ganador', vic?.j ?? 'no consta', fin.ganador ?? 'no consta');
  for (const j of J) {
    const cogidos = eventos.filter(e => e.tipo === 'premio' && e.j === j).reduce((s, e) => s + e.n, 0);
    const cartas = eventos.filter(e => e.tipo === 'cartaPremio' && e.j === j).length;
    comprobar(`Premios de ${j}`, cartas, PREMIOS - fin.jugadores[j].premios);
    if (vic?.j === j && /Premio/.test(vic.motivo)) comprobar(`Premios que le quedan a ${j}`, 0, PREMIOS - cogidos);
    if (!rivalDe(j)) continue;                               // texto cortado antes de salir el rival
    const kos = eventos.filter(e => e.tipo === 'ko' && e.j === rivalDe(j)).length;
    // KO calculados: Pokémon que entraron en juego menos los que siguen en él
    const entraron = eventos.reduce((s, e) => s + (e.j !== rivalDe(j) ? 0 : e.tipo === 'poner' ? 1 : e.tipo === 'robarABanca' ? (e.cartas?.length ?? 0) : 0), 0);
    comprobar(`KO de ${j}`, kos, entraron - enJuego(fin.jugadores[rivalDe(j)]).length);
    // Las 60 cartas tienen que seguir estando en algún sitio
    const p = fin.jugadores[j];
    comprobar(`Cartas totales de ${j}`, BARAJA, p.mazo + p.premios + p.mano.length + p.oculta + p.descartes.length + p.perdida.length + p.aparte.length
      + enJuego(p).reduce((s, x) => s + x.pila.length + x.unidas.length, 0) + (fin.estadio?.j === j ? 1 : 0));
  }
  let bancas = 0, bien = 0;
  pasos.forEach(({ evento: e, estado }) => {
    if (e.tipo !== 'resumen') return;
    const m = e.cuentas?.banca;
    const atac = e.padre !== null && eventos[e.padre].j;
    if (m !== undefined && atac) { bancas++; if (estado.jugadores[atac].banca.length === m) bien++; }
  });
  if (bancas) comprobar('Tamaño de la Banca en los ataques', bancas, bien);
  // Rencor Contenido hace 50 por cada carta en la mano del rival, y el texto dice cuántas son
  let rencor = 0, clavadas = 0;
  pasos.forEach(({ evento: e, estado }) => {
    const m = e.tipo === 'resumen' && e.padre !== null && eventos[e.padre].ataque === 'Rencor Contenido' && e.cuentas?.mano;
    if (m) { const p = estado.jugadores[eventos[e.padre].rival]; rencor++; if (p.mano.length + p.oculta === m) clavadas++; }
  });
  if (rencor) comprobar('Tamaño de la mano según los ataques', rencor, clavadas);
  const manos = eventos.filter((e, i) => e.tipo === 'devolverMano' || info[i].todaLaMano).length;
  if (manos) comprobar('Tamaño de la mano al devolverla', manos, manos - avisos.filter(a => /devuelve \d+ cartas/.test(a.texto)).length);
  comprobar('Incoherencias', 0, avisos.filter(a => a.tipo === 'incoherencia').length);
  comprobar('Líneas no reconocidas', 0, partida.noReconocidas.length);

  return { pasos, avisos, comprobaciones, deducidas, maxCaminos: Math.max(...capas.map(c => c.length)) };
}

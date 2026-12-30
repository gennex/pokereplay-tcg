// VISOR: dibuja el estado de cada jugada y maneja los controles. No calcula nada de la partida.
import { carta, bola, destello } from './pixeles.js';
import { leer } from './lector.js';
import { calcular } from './estado.js';
import { h, cargarDatos, prepararCartas, datos, mini, grande, quedan, ancho, ilustracion, edicion, versionDudosa, soloNombre, pokemonQuietos, estiloPokemon, pixelado, traerPixelados, orbe, figura, traerFiguras, crearPokemon, actualizarPokemon } from './cartas.js';
import { crearAnimador } from './animar.js';
import { lente } from './cristal.js';
import { separar, abrirArchivo, nombreDe, descargar, hacerCopia, leerCopia } from './archivos.js';
import { tx, ponerIdioma, elegir, idioma } from './idiomas.js';
import { hayReales, ponerReales, alLlegar, real } from './reales.js';
import { DE_FABRICA, leerOpciones, limpiar, recordar, crearPanel } from './opciones.js';
import { calcularBalance, pintarBalance } from './balance.js';
import { prepararApp } from './app.js';
import { POCAS, mazosDe, distintos, reunirNotas, reunirDuelos } from './repaso.js';
import { claveDe, crearAlmacen, notasDe } from './almacen.js';

const $ = i => document.getElementById(i);
const enInicio = () => document.body.classList.contains('enInicio');
const quieto = matchMedia('(prefers-reduced-motion:reduce)');
let P = null, R = null, jugadas = [], i = 0, fuente = '', reproduciendo = false, reloj = null, turnoAnim = 0;
let opc = leerOpciones();
let zonas = {}, fichas = new Map(), id = '', notas = new Map();   // notas: jugada -> nota

// --- Agrupar líneas en jugadas: cada línea principal con las que cuelgan de ella ---------------
function agrupar(eventos) {
  const g = [];
  eventos.forEach((e, k) => {
    const junto = g.length && (e.sub || e.tipo === 'cartaPremio' || (e.tipo === 'info' && eventos[k - 1].tipo === 'info')
      || (e.tipo === 'pasarActivo' && ['jugar', 'retirar'].includes(eventos[g[g.length - 1][0]].tipo)));
    if (junto) g[g.length - 1].push(k); else g.push([k]);
  });
  return g;
}

// --- Tablero: se monta una vez por partida y después solo cambia lo necesario --------------------
const orden = () => { const mio = opc.nombre.toLowerCase(), yo = (mio && P.jugadores.find(j => j.toLowerCase() === mio)) || (P.yo ?? P.jugadores[0]); return [P.jugadores.find(j => j !== yo), yo]; };
function montar() {
  const [rival, yo] = orden(); zonas = {}; fichas = new Map();
  const uno = (j, mio) => {
    const mano = '<div class="mano" data-z="mano"></div>', banca = '<div class="banca" data-z="banca"></div>', activo = '<div class="activo" data-z="activo"></div>';
    return `<section class="lado ${mio ? 'mio' : 'rival'}" data-j="${h(j)}" aria-label="${tx('Lado de {0}', h(j))}"><div class="info"><h2>${h(j)}</h2><span class="turno"></span><div class="premios" data-z="premios" role="img">${'<i></i>'.repeat(6)}</div><small class="np"></small></div>
<div class="campo">${mio ? activo + banca + mano : mano + banca + activo}</div>
<div class="pilas"><div class="mazo" data-z="mazo"><b></b><small>${tx('Mazo')}</small></div><button class="descartes" data-z="descartes"><span></span><small></small></button></div></section>`;
  };
  $('tablero').innerHTML = uno(rival, false) + '<div id="estadio" class=""></div>' + uno(yo, true);
  $('tablero').querySelectorAll('.lado').forEach(s => { const z = zonas[s.dataset.j] = { lado: s }; s.querySelectorAll('[data-z]').forEach(e => { z[e.dataset.z] = e; }); });
}
const pk = uid => fichas.get(uid);
const hueco = t => { const s = document.createElement('span'); s.className = 'hueco'; s.textContent = t; return s; };
const cambiar = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
// Coloca los hijos sin tocar los que ya están en su sitio, para no reiniciar sus animaciones
function colocar(caja, hijos) {
  const antes = [...caja.children];
  if (antes.length === hijos.length && antes.every((e, n) => e === hijos[n] || (e.className === 'hueco' && hijos[n].className === 'hueco'))) return;
  caja.replaceChildren(...hijos);
}
function pintar(k, toca = new Set(R.pasos[k].uid ? [R.pasos[k].uid] : [])) {
  const s = R.pasos[k], e = s.estado, duda = new Set(s.enDuda);
  if (s.uid && s.dudoso) duda.add(s.uid);
  const [rival, yo] = orden();
  for (const j of [rival, yo]) {
    const p = e.jugadores[j], z = zonas[j], n = p.mano.length + p.oculta;
    z.lado.classList.toggle('juega', e.deQuien === j && !e.ganador); z.lado.classList.toggle('gana', e.ganador === j);
    z.lado.querySelector('.turno').textContent = e.ganador === j ? tx('Ha ganado') : tx('Turno {0}', e.turno);
    const carta = x => { let b = fichas.get(x.uid); if (!b) fichas.set(x.uid, b = crearPokemon(x.uid)); actualizarPokemon(b, x, { toca: toca.has(x.uid), dudoso: duda.has(x.uid), estadio: e.estadio?.carta }); return b; };
    colocar(z.activo, [p.activo ? carta(p.activo) : hueco(tx('Activo'))]);
    z.banca.style.setProperty('--n', Math.max(5, p.banca.length));
    colocar(z.banca, [...p.banca.map(carta), ...Array.from({ length: Math.max(0, 5 - p.banca.length) }, () => hueco(''))]);
    z.mano.style.setProperty('--k', n); z.mano.setAttribute('aria-label', tx('Mano de {0}: {1} cartas', j, n));
    cambiar(z.mano, `<b class="cuantas">${n}</b>` + p.mano.map(mini).join('') + mini(null).repeat(p.oculta));
    [...z.premios.children].forEach((x, q) => x.classList.toggle('fuera', q >= p.premios));
    z.premios.setAttribute('aria-label', cuantas(p.premios, '{0} premio', '{0} premios')); z.lado.querySelector('.np').textContent = cuantas(p.premios, '{0} premio', '{0} premios');
    z.mazo.firstChild.textContent = p.mazo;
    cambiar(z.descartes.firstChild, p.descartes.length ? mini(p.descartes[p.descartes.length - 1]) : '<span class="hueco"></span>');
    z.descartes.lastChild.textContent = `${tx('Descartes')} ${p.descartes.length}`;
    const t = p.activo && datos(p.activo.nombre).clase;
    if (t) $('fondo').style.setProperty(j === yo ? '--fb' : '--fa', `var(--${t})`);
  }
  const lugar = e.estadio && ilustracion(e.estadio.carta); $('estadio').classList.toggle('conFoto', !!lugar); $('estadio').style.backgroundImage = lugar ? `url(${lugar})` : '';
  cambiar($('estadio'), e.estadio ? `<b>${h(e.estadio.carta)}</b><span>${tx('Estadio de {0}', h(e.estadio.j))}</span>` : `<span>${tx('Sin Estadio')}</span>`);
}
const carril = $('tira').firstElementChild, [cuerpo, gota] = ['fondoGota', 'burbuja'].map(c => { const g = document.createElement('i'); g.className = c; g.ariaHidden = 'true'; return g; });
// La burbuja de la tira va al turno actual. La primera vez, y al cambiar el ancho, sin deslizarse.
function burbuja(deslizar = true) {
  const x = $('tira').querySelector('[aria-current]'); if (!x || !x.offsetWidth) return;
  const va = deslizar && carril.style.getPropertyValue('--bx') && !sinAnimar();
  // Al moverse se levanta y se estira, como una gota
  if (va) for (const g of [cuerpo, gota]) g.animate([{ scale: 1 }, { scale: '1.22 1.1', offset: .35 }, { scale: '.96 1.02', offset: .75 }, { scale: 1 }], { duration: 520, easing: 'ease-out' });
  gota.className = `burbuja ${x.className}${va ? ' va' : ''}`;
  carril.style.setProperty('--bx', `${x.offsetLeft}px`); carril.style.setProperty('--bw', `${x.offsetWidth}px`);
}
new ResizeObserver(() => burbuja(false)).observe($('tira'));
function pintarJugada() { pintar(jugadas[i][jugadas[i].length - 1], new Set(jugadas[i].map(k => R.pasos[k].uid).filter(Boolean))); }

// --- Texto y posición ----------------------------------------------------------------------------
function decir(k) {
  const g = jugadas[i], e = P.eventos[k], cab = P.eventos[g[0]];
  $('frase').textContent = cab.texto; $('notaVista').textContent = ''; $('subfrase').textContent = k === g[0] ? '' : e.texto + (e.lineasDetalle && e.cartas ? `: ${e.cartas.map(soloNombre).join(', ')}` : '');
}
// Donde no cabe la tira de turnos hay un botón con el turno que se ve, que abre todos los demás
function enseñarTurno(t) {
  const e = P.eventos.find(x => x.tipo === 'turno' && x.turno === t), b = $('turnos'), dice = e ? `T${t}: ${soloNombre(e.j)}` : tx('Inicio');
  b.firstElementChild.innerHTML = e ? `T${t}<i>: ${h(e.j)}</i>` : tx('Inicio'); b.className = e ? (e.j === orden()[1] ? 'mio' : 'rival') : ''; b.setAttribute('aria-label', `${tx('Ir a un turno')}. ${dice}`);
  $('panelTurnos').querySelectorAll('[data-t]').forEach(x => x.toggleAttribute('aria-current', +x.dataset.t === t));
}
function marcar() {
  const T = $('texto'), b = T.children[i];
  T.querySelectorAll('.ya').forEach(x => { x.classList.remove('ya'); x.removeAttribute('aria-current'); });
  b.classList.add('ya'); b.setAttribute('aria-current', 'true'); T.scrollTop = b.offsetTop - T.clientHeight / 3;
  const turno = P.eventos[jugadas[i][0]].turno; enseñarTurno(turno);
  for (const x of carril.querySelectorAll('button')) { const si = +x.dataset.t === turno; if (si !== x.hasAttribute('aria-current')) { x.toggleAttribute('aria-current', si); if (si) { carril.scrollLeft = x.offsetLeft - carril.clientWidth / 2; burbuja(); } } } $('barra').value = i; $('barra').style.setProperty('--p', `${i / (jugadas.length - 1) * 100}%`);
  $('barra').setAttribute('aria-valuetext', tx('Jugada {0} de {1}', i + 1, jugadas.length)); $('pos').textContent = `${i + 1} / ${jugadas.length}`;
  $('ant').disabled = i === 0; $('sig').disabled = i === jugadas.length - 1;
  $('anotar').classList.toggle('con', notas.has(i)); $('anotar').setAttribute('aria-label', notas.has(i) ? tx('Editar la nota de esta jugada') : tx('Escribir una nota en esta jugada'));
  window.claude?.hot?.snapshot?.(() => ({ fuente, i, vel: $('vel').value, borrador: $('entrada').value }));
}
const animador = crearAnimador({ capa: $('capa'), zona: (j, z) => zonas[j]?.[z], pk, pintar, vel: () => +$('vel').value * (opc.anim === 'rapidas' ? 2.5 : 1), lado: j => (j === orden()[1] ? 'mio' : 'rival') });

// --- Controles -----------------------------------------------------------------------------------
function saltar(k) {                                    // sin animar
  turnoAnim++; animador.cancelar(); delete document.body.dataset.anima; i = Math.max(0, Math.min(k, jugadas.length - 1));
  pintarJugada(); decir(jugadas[i][0]); marcar(); enseñarNota();
}
const sinAnimar = () => quieto.matches || opc.anim === 'no';
// Dónde se para sola la reproducción, según las opciones
const PARAR = { turno: k => P.eventos[jugadas[k][0]].tipo === 'turno', ko: k => jugadas[k].some(q => P.eventos[q].tipo === 'ko'), nota: k => notas.has(k) };
async function avanzar() {                              // animando
  if (i >= jugadas.length - 1) return true;
  const yo = ++turnoAnim; animador.cancelar(); pintarJugada(); i++; marcar(); document.body.dataset.anima = '1';
  if (!sinAnimar() && !document.hidden) { const bien = await animador.jugada(jugadas[i], R.pasos, decir); if (!bien || yo !== turnoAnim) return false; }
  else decir(jugadas[i][0]);
  pintarJugada(); enseñarNota(); delete document.body.dataset.anima; return true;
}
function parar() { reproduciendo = false; clearTimeout(reloj); $('play').classList.remove('on'); $('play').setAttribute('aria-label', tx('Reproducir')); }
function ir(k) { if (R) { parar(); saltar(k); } }
async function bucle() {
  if (!reproduciendo) return;
  const bien = await avanzar(); if (!reproduciendo || !bien) return;
  if (i >= jugadas.length - 1 || PARAR[opc.pausa]?.(i)) return parar();
  const letras = P.eventos[jugadas[i][0]].texto.length + (notas.get(i)?.texto.length ?? 0) * 8;   // más tiempo para leer tus notas
  reloj = setTimeout(bucle, (sinAnimar() ? 1100 + letras * 10 : 260 + letras * 4) / +$('vel').value);
}
function alternar() {
  if (!R) return; if (reproduciendo) return parar();
  if (i >= jugadas.length - 1) saltar(0);
  reproduciendo = true; $('play').classList.add('on'); $('play').setAttribute('aria-label', tx('Pausa')); bucle();
}
const siguiente = () => { if (R) { parar(); avanzar(); } };
const irTurno = t => ir(t ? jugadas.findIndex(g => P.eventos[g[0]].tipo === 'turno' && P.eventos[g[0]].turno === t) : 0);

const contar = l => { const m = new Map(); l.forEach(c => m.set(c, (m.get(c) || 0) + 1)); return `<div class="lista">${[...m].map(([c, k]) => `<div>${mini(c)}<span>${h(c)}${edicion(c) && ` <small>${edicion(c)}</small>`}</span>${k > 1 ? `<b>×${k}</b>` : ''}</div>`).join('')}</div>`; };
function hoja(titulo, html) { parar(); $('fichaT').textContent = titulo; $('fichaC').innerHTML = html; $('ficha').showModal(); $('ficha').scrollTop = $('fichaC').scrollTop = 0; }
const actual = () => R.pasos[jugadas[i][jugadas[i].length - 1]];
const version = n => (versionDudosa(n) ? `<p>${tx('Dudoso: el historial no dice qué versión de esta carta es. Por eso sale el Pokémon pixelado y no la carta real.')}</p>` : '');
function fichaPokemon(uid) {
  const x = Object.values(actual().estado.jugadores).flatMap(p => [p.activo, ...p.banca]).find(p => p?.uid === uid); if (!x) return;
  const { tipo, ps } = datos(x.nombre);
  hoja(soloNombre(x.nombre), `${real(x.nombre) ? `<div class="unaCarta">${grande(x.nombre)}</div>` : ''}<p>${edicion(x.nombre) && `${tx('Carta: {0}.', edicion(x.nombre))} `}${tipo ? tx('Tipo: {0}.', tx(tipo)) : tx('Hay versiones de varios tipos y la partida no aclara cuál es.')} ${ps ? `${tx('{0} PS', ps)}. ` : ''}${x.dano ? tx('Lleva {0} de daño.', x.dano) : tx('Sin daño.')}${quedan(x, actual().estado.estadio?.carta) === null ? '' : ` ${tx('Le quedan {0} PS.', quedan(x, actual().estado.estadio?.carta))}`}</p>`
    + (actual().enDuda.includes(uid) ? `<p>${tx('Dudoso: el texto no distingue entre varios Pokémon iguales. Se muestra lo más probable.')}</p>` : '')
    + version(x.nombre) + (x.unidas.length ? `<h3>${tx('Cartas unidas')}</h3>${contar(x.unidas)}` : '') + (x.pila.length > 1 ? `<h3>${tx('Evolucionó desde')}</h3>${contar(x.pila.slice(0, -1))}` : ''));
}

// En pantallas pequeñas, si los dos nombres no caben con una letra legible, sale solo el del rival
const compacta = matchMedia('(max-width:640px),(max-width:759px) and (max-height:750px),(max-height:599px)');
let nombres2 = null;
function titular(yo, rival) {
  nombres2 = [yo, rival]; const t = $('titulo').title = tx('{0} contra {1}', yo, rival), w = $('titulo').clientWidth;
  const s = compacta.matches && w && ancho(t) * 14 > w ? tx('Contra {0}', rival) : t;
  cambiar($('titulo'), `<span style="--tl:${ancho(s).toFixed(2)}">${h(s)}</span>`);
}
new ResizeObserver(() => { if (nombres2) titular(...nombres2); }).observe($('titulo'));
// --- Carga de una partida --------------------------------------------------------------------------
function cargar(t, en = 0) {
  const p = leer(t);
  if (p.jugadores.length !== 2) { $('msg').textContent = t.trim() ? tx('No reconozco este texto como un historial de Pokémon TCG Live.') : tx('Pega primero un historial.'); return false; }
  parar(); animador.cancelar(); P = p; R = calcular(p); fuente = t; id = claveDe(t); notas = new Map(); jugadas = agrupar(p.eventos);
  prepararCartas(p.eventos, p.lengua).then(() => { if (P !== p) return; if (!document.body.dataset.anima) pintarJugada(); if (enInicio()) pintarInicio(); }); $('msg').textContent = '';
  const [rival, yo] = orden(); titular(yo, rival); montar();
  const cuantos = (t, tipo, uno, varios) => { const n = p.eventos.filter(e => e.turno === t && e.tipo === tipo).reduce((a, e) => a + (tipo === 'premio' ? e.n : 1), 0); return n ? [cuantas(n, uno, varios)] : []; };
  const balance = t => { const b = [...cuantos(t, 'ko', '{0} KO', '{0} KO'), ...cuantos(t, 'premio', '{0} premio', '{0} premios')]; return b.length ? `<small>${b.join(', ')}</small>` : ''; };
  $('texto').innerHTML = jugadas.map((g, k) => { const e = p.eventos[g[0]];
    return `<button data-i="${k}" class="${e.tipo === 'turno' ? `t ${e.j === yo ? 'mio' : 'rival'}` : e.tipo === 'preparacion' ? 't' : ''}">${g.map(q => { const v = p.eventos[q], d = v.desglose ?? (v.lineasDetalle ? v.cartas : null);
      if (v.tipo === 'turno') return `<span class="cab"><b>${tx('Turno {0}', v.turno)}</b> ${h(v.j)}</span>${balance(v.turno)}`;
      return `<span class="${v.sub ? 'sub' : ''}">${h(v.texto)}${d ? `<small>${d.map(h).join(', ')}</small>` : ''}</span>`; }).join('')}<em class="nota"></em></button>`; }).join('');
  $('panelTurnos').innerHTML = `<p><b class="mio">${h(yo)}</b><b class="rival">${h(rival)}</b></p><div><button data-t="0">${tx('Inicio')}</button>${p.eventos.filter(e => e.tipo === 'turno').map(e => `<button data-t="${e.turno}" class="${e.j === yo ? 'mio' : 'rival'}" aria-label="${tx('Turno {0}: {1}', e.turno, h(e.j))}">${e.turno}</button>`).join('')}</div>`;
  carril.innerHTML = `<button data-t="0" aria-label="${tx('Inicio de la partida')}">${tx('Inicio')}</button>` + p.eventos.filter(e => e.tipo === 'turno').map(e => `<button data-t="${e.turno}" class="${e.j === yo ? 'mio' : 'rival'}" aria-label="${tx('Turno {0}: {1}', e.turno, h(e.j))}" title="${tx('Turno {0}: {1}', e.turno, h(e.j))}">${e.turno}</button>`).join(''); carril.prepend(cuerpo); carril.append(gota);
  $('barra').max = jugadas.length - 1;
  const ver = l => { const k = p.eventos.findIndex(e => e.linea === l || e.lineasDetalle?.includes(l)); return k < 0 ? '' : `<button data-i="${jugadas.findIndex(g => g.includes(k))}">${tx('Ver')}</button>`; };
  const lista = a => a.map(x => `<li><span>${h(tx(x.texto))}</span>${ver(x.linea)}</li>`).join('');
  $('raras').innerHTML = lista(p.noReconocidas) || `<li>${tx('Ninguna. Se han entendido todas.')}</li>`;
  const men = R.avisos.filter(a => a.tipo === 'menor'), mal = R.comprobaciones.filter(c => !c.ok).length;
  $('dudas').innerHTML = ((R.deducidas.length ? `<li><span>${tx('El texto no enseña tu mano tras el mulligan. Por lo que jugaste después, tenías: {0}.', R.deducidas.map(h).join(', '))}</span></li>` : '') + lista(R.avisos.filter(a => a.tipo !== 'menor'))) || `<li>${tx('Ninguna.')}</li>`;
  $('menores').innerHTML = men.length ? `<summary>${tx('Dudas menores ({0}): qué copia usó una habilidad', men.length)}</summary><ul>${lista(men)}</ul>` : '';
  $('pruebas').innerHTML = R.comprobaciones.map(c => `<li><span>${h(tx(c.nombre))}</span><b class="${c.ok ? 'bien' : 'mal'}">${c.ok ? tx('{0}, coincide', h(tx(String(c.dice)))) : tx('texto {0}, cálculo {1}', h(tx(String(c.dice))), h(tx(String(c.calculado))))}</b></li>`).join('');
  $('resumen').textContent = `${tx('Líneas no reconocidas')}: ${p.noReconocidas.length}. ${mal ? tx('Comprobaciones que no coinciden: {0}.', mal) : tx('Todas las comprobaciones coinciden.')}`;
  const av = p.noReconocidas.length + mal; $('aviso').textContent = $('avisoM').textContent = av || ''; $('verMenu').setAttribute('aria-label', av ? `${tx('Menú')}. ${tx('Revisión: {0} avisos', av)}` : tx('Menú')); $('revisar').setAttribute('aria-label', av ? tx('Revisión: {0} avisos', av) : tx('Revisión de la lectura'));
  ponerNotas(); saltar(en);
  const g = almacen.partidas.get(id), { gana, premios, pokemon } = resumir(), igual = g && JSON.stringify([g.gana, g.premios, g.pokemon]) === JSON.stringify([gana, premios, pokemon]);
  if (g && !igual) almacen.corregir(id, { gana, premios, pokemon });
  return true;
}
// --- Notas ---------------------------------------------------------------------------------------
const CLASE = { fallo: 'Fallo', duda: 'Duda', acierto: 'Acierto', error: 'Error de lectura' };
const AYUDA = { fallo: 'Una jugada tuya que harías distinta.', duda: 'Algo que quieres pensar con calma.', acierto: 'Una jugada tuya que salió bien.', error: 'El simulador enseña algo mal. Di qué ves y qué debería pasar.' };
const ayudaClase = () => { $('claseX').textContent = tx(AYUDA[document.querySelector('[name=clase]:checked').value]); };
const claseDe = n => (CLASE[n.clase] ? n.clase : 'fallo');
function ponerNotas() {                                 // de la partida guardada al panel y a la barra
  notas = new Map();
  for (const n of notasDe(almacen.partidas.get(id))) { const k = jugadas.findIndex(g => g.some(q => P.eventos[q].linea === n.linea)); if (k >= 0) notas.set(k, n); }
  [...$('texto').children].forEach((b, k) => { const n = notas.get(k), e = b.lastElementChild; b.classList.toggle('anotada', !!n); e.className = `nota ${n ? `n-${claseDe(n)}` : ''}`; e.textContent = n ? `${tx(CLASE[claseDe(n)])}${claseDe(n) === 'error' && n.arreglado ? ` (${tx('arreglado')})` : ''}: ${n.texto}` : ''; });
  $('marcas').innerHTML = [...notas].map(([k, n]) => `<i class="n-${claseDe(n)}" style="--x:${k / Math.max(1, jugadas.length - 1)}"></i>`).join('');
  $('verNotas').textContent = notas.size ? `${tx('Notas')} (${notas.size})` : tx('Notas'); $('lateral').classList.toggle('vacio', !notas.size);
}
function enseñarNota() {
  const n = notas.get(i), v = $('notaVista'); v.className = n ? `n-${claseDe(n)}` : ''; v.textContent = n ? `${tx(CLASE[claseDe(n)])}${claseDe(n) === 'error' && n.arreglado ? ` (${tx('arreglado')})` : ''}: ${n.texto}` : '';
}
let anotando = null;
function abrirNota(clase) {
  if (!R) return; if (document.body.dataset.anima) saltar(i); parar();
  const n = notas.get(i); anotando = { id, linea: n?.linea ?? P.eventos[jugadas[i][0]].linea, resumen: resumir(), texto: fuente, jugada: P.eventos[jugadas[i][0]].texto };
  $('notaJ').textContent = P.eventos[jugadas[i][0]].texto; $('notaX').value = n?.texto ?? ''; $('msgNota').textContent = ''; $('notaNo').hidden = !n;
  document.querySelector(`[name=clase][value=${n ? claseDe(n) : clase === 'error' ? 'error' : 'fallo'}]`).checked = true; ayudaClase(); $('nota').showModal(); $('notaX').focus();
}
async function guardarNota(texto) {
  const a = anotando, b = [$('notaOk'), $('notaNo')]; b.forEach(x => { x.disabled = true; }); $('msgNota').textContent = '';
  try { await almacen.anotar(a.id, a.linea, { c: document.querySelector('[name=clase]:checked').value, t: texto, j: a.jugada, ok: false }, a.resumen, a.texto); if (anotando === a) $('nota').close(); }
  catch (e) { $('msgNota').textContent = tx(e.message); } finally { b.forEach(x => { x.disabled = false; }); }
}

// --- Mis partidas ----------------------------------------------------------------------------------
function resumir() {
  const [rival, yo] = orden(), fin = R.pasos[R.pasos.length - 1].estado;
  // El Pokémon que más daño ha hecho a la otra parte: ataques y contadores que ponen sus ataques o habilidades
  const m = { [yo]: {}, [rival]: {} }, suma = (j, x, d) => { const n = soloNombre(x); if (m[j]) m[j][n] = (m[j][n] ?? 0) + d; };
  P.eventos.forEach((e, k) => {
    if (e.tipo === 'ataque') suma(e.j, e.pokemon, e.dano);
    const q = e.tipo === 'contadores' && e.padre !== null && P.eventos[e.padre]; if (!q || !['ataque', 'usar'].includes(q.tipo)) return;
    const uid = R.pasos[k].uid, js = R.pasos[k].estado.jugadores, de = Object.keys(js).find(j => [js[j].activo, ...js[j].banca].some(x => x?.uid === uid)); if (de && de !== q.j) suma(q.j, q.pokemon, e.n * 10);
  });
  // Quien no llega a hacer daño sale con el Pokémon que más tiempo estuvo de Activo
  const principal = j => { let l = m[j]; if (!Object.keys(l).length) { l = {}; R.pasos.forEach(({ estado: s }) => { const a = s.jugadores[j].activo; if (a) { const n = soloNombre(a.nombre); l[n] = (l[n] ?? 0) + 1; } }); } return Object.keys(l).sort((a, b) => l[b] - l[a])[0] ?? ''; };
  return { yo, rival, gana: fin.ganador ? fin.ganador === yo : null, premios: [yo, rival].map(j => 6 - fin.jugadores[j].premios), pokemon: [principal(yo), principal(rival)], creada: new Date().toISOString(), notas: {} };
}
const LUGAR = { conectando: 'Buscando tus partidas guardadas…', cuenta: 'Se guardan en tu cuenta y solo las ves tú.', navegador: 'Se guardan solo en este navegador.', cortado: 'Se ha perdido la conexión con tus partidas guardadas. Recarga la página.', ninguno: 'Este navegador no permite guardar partidas.' };
let quitar = null;                                       // partida pendiente de confirmar que se elimina
const dia = f => f.toLocaleDateString(idioma(), { day: 'numeric', month: 'long' });
// Los dos Pokémon de una partida, en pequeño: el tuyo, un guion y el del rival
// Si el mazo se ha corregido con el nombre de un Pokémon, sale ese; si no, el que más daño hizo
const caras = p => mazosDe(p).map((m, n) => (datos(m).grupo === 'pokemon' ? m : p.pokemon?.[n] ?? ''));
const pareja = (p, dibujar = figura) => { const uno = x => (x ? `<i class="t-${datos(x).clase}">${dibujar(x)}</i>` : ''), [a, b] = caras(p); return a || b ? `<span class="pareja" aria-hidden="true">${uno(a)}${a && b ? '<span>-</span>' : ''}${uno(b)}</span>` : ''; };
// Al eliminar se dice cuál es: el rival y el día en que se añadió (el historial no trae fecha)
const preguntaQuitar = (p, n, f) => [isNaN(f) ? tx('¿Eliminar la partida contra {0}?', `<strong>${h(p.rival)}</strong>`) : tx('¿Eliminar la partida contra {0}, añadida el {1}?', `<strong>${h(p.rival)}</strong>`, dia(f)), n ? cuantas(n, 'También se elimina su nota.', 'También se eliminan sus {0} notas.') : '', tx('No se puede deshacer.')].filter(Boolean).join(' ');
let figurasLista = '';
function listar() {
  $('lugar').textContent = tx(LUGAR[almacen.lugar]);
  const l = [...almacen.partidas].sort((a, b) => String(b[1].creada).localeCompare(String(a[1].creada)));
  $('ejemplos').hidden = l.length > 0; $('todas').hidden = l.length < 2; $('iniLista').hidden = $('iniRepaso').hidden = $('bibRepaso').hidden = !l.length; if ($('repaso').open) pintarRepaso();
  $('lista').innerHTML = l.map(([k, p]) => { const n = notasDe(p).length, f = new Date(p.creada), r = p.gana === true ? [tx('Ganada'), 'bien'] : p.gana === false ? [tx('Perdida'), 'mal'] : [tx('Sin final'), ''];
    return `<li class="${k === id ? 'esta' : ''}">${k === quitar ? `${pareja(p)}<span>${preguntaQuitar(p, n, f)}</span><button data-si="${h(k)}">${tx('Eliminar')}</button><button data-no>${tx('No')}</button>`
      : `<button class="abre" data-abre="${h(k)}">${pareja(p)}<strong>${tx('Contra {0}', h(p.rival))}${k === id ? ` <em>(${tx('abierta')})</em>` : ''}</strong><small><b class="${r[1]}">${r[0]}</b> ${h(p.premios?.join('-') ?? '')}${mazosDe(p)[1] ? `, ${tx('{0} contra {1}', h(mazosDe(p)[0] || p.yo), h(mazosDe(p)[1]))}` : ''}</small><small>${isNaN(f) ? '' : tx('Añadida el {0}', dia(f))}${n ? `, ${cuantas(n, '{0} nota', '{0} notas')}` : ''}</small></button><button class="saca" data-saca="${h(k)}" aria-label="${tx('Exportar en .txt la partida contra {0}', h(p.rival))}">${tx('Exportar .txt')}</button><button class="saca" data-mazos="${h(k)}" aria-label="${tx('Corregir los mazos de la partida contra {0}', h(p.rival))}">${tx('Mazos')}</button><button class="quita" data-quita="${h(k)}" aria-label="${tx('Eliminar partida contra {0}', h(p.rival))}">${tx('Eliminar')}</button>`}</li>`; }).join('');
  const nombres = l.flatMap(x => caras(x[1])).filter(Boolean), marca = nombres.join();
  if ($('biblioteca').open && marca !== figurasLista) { figurasLista = marca; traerFiguras(nombres).then(listar); }
}
// --- Opciones ------------------------------------------------------------------------------------
const cuantas = (n, una, varias) => tx(n === 1 ? una : varias, n);
const PAUSA = { nunca: 'La partida se reproduce de principio a fin.', turno: 'Se para al empezar cada turno.', ko: 'Se para después de cada KO.', nota: 'Se para en las jugadas que tienen una nota tuya.' };
const panel = crearPanel($('opF'), (o, cual) => { aplicar(o, cual); recordar(o); almacen.opciones(o); });
const ponerTexto = si => { document.body.classList.toggle('sinTexto', !si); $('verTexto').setAttribute('aria-pressed', String(si)); };
// Con una animación a medias, se espera a que acabe
const repintar = () => { if (document.body.dataset.anima) setTimeout(repintar, 150); else pintarJugada(); };
$('opReales').hidden = !hayReales; alLlegar(() => { if (R) repintar(); });
function aplicar(o, cual = '') {                         // cual: la que se acaba de tocar; vacío al abrir la página
  const antes = opc; opc = o; panel.enseñar(o); const R0 = document.documentElement;
  R0.dataset.tema = o.tema; document.body.classList.toggle('sinDudas', !o.dudas); document.body.classList.toggle('cartasG', o.cartas === 'grande');
  const nuevo = elegir(o.idioma), otro = nuevo !== idioma() || !cual; if (otro) ponerIdioma(nuevo); $('iniIdioma').value = nuevo;
  $('pausaX').textContent = tx(PAUSA[o.pausa]); $('cartasX').textContent = o.cartas === 'grande' ? tx('El texto original empieza oculto y los controles van en una sola línea.') : '';
  if (!cual || antes.vel !== o.vel) $('vel').value = o.vel;
  if (cual ? antes.cartas !== o.cartas : o.cartas === 'grande') ponerTexto(o.cartas !== 'grande' && innerWidth >= 1100);
  if (!cual || antes.mueve !== o.mueve || antes.dibujo !== o.dibujo) Promise.all([pokemonQuietos(!o.mueve), estiloPokemon(o.dibujo === 'pixel')]).then(() => { if (R) repintar(); listar(); if (enInicio()) pintarInicio(); });
  if (cual ? antes.reales !== o.reales : o.reales) ponerReales(o.reales);
  for (const e of ['duelo', 'escena']) $(e).classList.toggle('quieta', sinAnimar());
  if (cual && otro) listar();
  if (R && (antes.nombre !== o.nombre || otro)) cargar(fuente, i);
  if (enInicio()) pintarInicio();
}
const almacen = crearAlmacen(() => { listar(); if (enInicio()) pintarInicio(); if (R) { ponerNotas(); $('anotar').classList.toggle('con', notas.has(i)); if (!document.body.dataset.anima) enseñarNota(); } },
  o => { const n = limpiar(o); if (JSON.stringify(n) !== JSON.stringify(opc)) { recordar(n); aplicar(n, 'cuenta'); } });
async function abrirGuardada(k) { const t = await almacen.texto(k).catch(() => null); if (t && cargar(t)) return true; $('msgBib').textContent = tx('No se ha podido abrir la partida. Inténtalo de nuevo.'); return false; }
const ejemplo = (k, en) => fetch(`ejemplo${k}.txt`).then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { if (cargar(t, en)) { $('biblioteca').close(); return true; } })
  .catch(() => { $('msg').textContent = tx('No se ha podido abrir el ejemplo. Pega el historial en la caja.'); if (!$('abrir').open) $('abrir').showModal(); });

$('partidas').onclick = () => { parar(); $('msgBib').classList.remove('neutro'); quitar = null; $('msgBib').textContent = ''; $('biblioteca').showModal(); listar(); };
$('nueva').onclick = () => { $('biblioteca').close(); $('abrir').showModal(); };
$('lista').onclick = async e => { const d = e.target.closest('button')?.dataset; if (!d) return; $('msgBib').textContent = '';
  if (d.abre) { if (await abrirGuardada(d.abre)) { $('biblioteca').close(); verInicio(false); } }
  else if (d.saca) sacar([d.saca]);
  else if (d.mazos) abrirMazos(d.mazos);
  else if (d.si) { quitar = null; await almacen.borrar(d.si).catch(() => { $('msgBib').textContent = tx('No se ha podido eliminar. Inténtalo de nuevo.'); }); listar(); }
  else { quitar = d.quita ?? null; listar(); } };
document.querySelector('.clases').onchange = ayudaClase; $('anotar').onclick = () => abrirNota(); $('notaVista').onclick = () => abrirNota(); $('marcarError').onclick = () => abrirNota('error'); $('notaNo').onclick = () => guardarNota('');
$('notaOk').onclick = () => { const t = $('notaX').value.trim(); if (t) guardarNota(t); else $('msgNota').textContent = tx('Escribe algo en la nota.'); };
const pestaña = n => { $('lateral').classList.toggle('soloNotas', n); $('verNotas').setAttribute('aria-pressed', String(n)); $('verTodo').setAttribute('aria-pressed', String(!n)); if (R && !n) marcar(); };
$('verTodo').onclick = () => pestaña(false); $('verNotas').onclick = () => pestaña(true);
$('revisar').onclick = () => { parar(); $('revision').showModal(); };
$('verTexto').onclick = () => ponerTexto(document.body.classList.contains('sinTexto'));
// --- Resumen de la partida -------------------------------------------------------------------------
function abrirBalance() {
  if (!R) return; parar(); $('balC').innerHTML = ''; $('balance').showModal(); const e = getComputedStyle($('balance'));
  $('balC').innerHTML = pintarBalance(calcularBalance(P, R, orden()), $('balance').clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight));
  const t = P.eventos[jugadas[i][0]].turno; $('balC').querySelectorAll(`.tt [data-q="${t}"],.col[data-q="${t}"]`).forEach(x => x.classList.add('aqui')); $('balance').scrollTop = 0;
}
$('verBalance').onclick = abrirBalance;
$('balC').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { $('balance').close(); irTurno(+b.dataset.q); } };
const abrirOpciones = () => { parar(); $('msgOp').textContent = ''; $('copia').disabled = !almacen.partidas.size; $('opciones').showModal(); $('opciones').scrollTop = 0; };
$('verOpciones').onclick = $('iniOpc').onclick = abrirOpciones;
$('fabrica').onclick = () => { const o = { ...DE_FABRICA }; aplicar(o, 'fabrica'); recordar(o); almacen.opciones(o); };
const decirOp = (t, bien) => { $('msgOp').textContent = t; $('msgOp').classList.toggle('neutro', !!bien); };
$('copia').onclick = async () => {
  decirOp('');
  try {
    const l = await Promise.all([...almacen.partidas].map(async ([k, p]) => [p, await almacen.texto(k)])); if (l.some(x => !x[1])) throw new Error('No se ha podido leer alguna partida. Inténtalo de nuevo.');
    await descargar(`Pokereplay TCG ${new Date().toLocaleDateString('sv')}.json`, hacerCopia(l), 'application/json');
  } catch (e) { decirOp(tx(e.message)); }
};
$('recuperar').onclick = () => $('copiaF').click();
$('copiaF').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; decirOp('');
  const l = leerCopia(await abrirArchivo(f).catch(() => '')); if (!l) return decirOp(tx('Este archivo no es una copia de Pokereplay TCG.'));
  const volver = R && [fuente, i]; let nuevas = 0, malas = 0;
  try {
    for (const c of l) {
      if (!cargar(c.texto)) { malas++; continue; }
      const r = resumir(); if (await almacen.reponer(id, { ...r, creada: c.creada || r.creada, notas: c.notas, ...(c.mazos ? { mazos: c.mazos } : {}) }, c.texto)) nuevas++;
    }
    const ya = l.length - malas - nuevas;
    decirOp([nuevas || !ya ? cuantas(nuevas, '{0} partida recuperada.', '{0} partidas recuperadas.') : '', ya ? cuantas(ya, '{0} ya estaba guardada.', '{0} ya estaban guardadas.') : '', malas ? cuantas(malas, '{0} no se reconoce.', '{0} no se reconocen.') : ''].filter(Boolean).join(' '), true);
  } catch (x) { decirOp(tx(x.message)); }
  if (volver) cargar(...volver); $('msg').textContent = ''; $('copia').disabled = !almacen.partidas.size;
};
// --- Importar y exportar ---------------------------------------------------------------------------
async function sacar(claves) {
  const l = claves.map(k => [k, almacen.partidas.get(k)]); $('msgBib').textContent = '';
  try {
    const t = await Promise.all(claves.map(k => almacen.texto(k))); if (t.some(x => !x)) throw new Error('No se ha podido leer la partida. Inténtalo de nuevo.');
    await descargar(l.length === 1 ? nombreDe(l[0][1]) : `${tx('Partidas de TCG Live')}, ${l.length}.txt`, t.map(x => x.trim()).join('\n\n') + '\n');
  } catch (e) { $('msgBib').classList.remove('neutro'); $('msgBib').textContent = tx(e.message); }
}
// Uno o varios textos, cada uno con una o más partidas. Una sola se abre; con varias se enseña la lista.
async function importar(textos) {
  const trozos = textos.flatMap(separar), buenas = trozos.filter(t => leer(t).jugadores.length === 2);
  if (!buenas.length) { cargar(''); $('msg').textContent = trozos.length ? tx('No reconozco este texto como un historial de Pokémon TCG Live.') : tx('Pega primero un historial o elige un archivo.'); $('iniMsg').textContent = $('msg').textContent; return; }
  $('msg').textContent = $('iniMsg').textContent = ''; const b = [$('cargar'), $('elegir'), $('iniCargar'), $('iniElegir')]; b.forEach(x => { x.disabled = true; });
  let nuevas = 0, error = ''; const vistas = new Set();
  try {
    for (const t of buenas) {
      if (!cargar(t)) continue; const antes = almacen.partidas.has(id) || vistas.has(id); vistas.add(id);
      try { await almacen.guardar(id, resumir(), t); if (!antes) nuevas++; } catch (e) { error = e.message; break; }
    }
  } finally { b.forEach(x => { x.disabled = false; }); }
  $('entrada').value = $('iniTexto').value = ''; $('abrir').close(); const malas = trozos.length - buenas.length, rep = vistas.size - nuevas;
  const dice = error ? `${tx('La partida se ve, pero no está guardada.')} ${tx(error)}` : [nuevas ? cuantas(nuevas, '{0} partida añadida.', '{0} partidas añadidas.') : '', rep > 0 ? cuantas(rep, '{0} ya estaba guardada.', '{0} ya estaban guardadas.') : '', malas ? cuantas(malas, '{0} texto no se reconoce como historial.', '{0} textos no se reconocen como historial.') : ''].filter(Boolean).join(' ');
  if (error || buenas.length > 1 || malas) { if (!$('biblioteca').open) $('biblioteca').showModal(); listar(); $('msgBib').textContent = dice; $('msgBib').classList.toggle('neutro', !error && !malas); } else verInicio(false);
}
const importarArchivos = async fs => { try { importar(await Promise.all([...fs].map(abrirArchivo))); } catch { $('msg').textContent = $('iniMsg').textContent = tx('No se ha podido leer el archivo.'); } };
$('cargar').onclick = () => importar([$('entrada').value]);
$('elegir').onclick = () => $('archivo').click(); $('archivo').onchange = e => { importarArchivos(e.target.files); e.target.value = ''; };
$('todas').onclick = () => sacar([...almacen.partidas].sort((a, b) => String(a[1].creada).localeCompare(String(b[1].creada))).map(x => x[0]));
document.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); parar(); if (!enInicio() && !document.querySelector('dialog[open]')) $('abrir').showModal(); importarArchivos(e.dataTransfer.files); });

// --- Inicio ----------------------------------------------------------------------------------------
function verInicio(si) { document.body.classList.toggle('enInicio', si); if (si) { parar(); pintarInicio(); } else { revisando = true; titular(orden()[1], orden()[0]); } }
function pintarInicio() { escena(); reciente(); tarjetas(); errores(); }
// En el móvil, la última partida guardada va arriba del todo, pixelada como la portada: pesa tres veces menos. En pantallas grandes no sale (estilo.css)
let figurasReciente = '';
function reciente() {
  const u = ultima(); $('reciente').hidden = !u; $('portada').classList.toggle('conPartidas', !!u); if (!u) return;
  const p = u[1], r = p.gana === true ? tx('Ganada') : p.gana === false ? tx('Perdida') : tx('Sin final'), n = caras(p).filter(Boolean);
  cambiar($('recAbre'), `${pareja(p, x => pixelado(x) || figura(x))}<span><small class="ult">${tx('Última partida')}</small><strong style="--tl:${ancho(tx('Contra {0}', p.rival)).toFixed(2)}">${tx('Contra {0}', h(p.rival))}</strong><small>${r} ${h(p.premios?.join('-') ?? '')}</small></span>`);
  if (n.join() !== figurasReciente && $('reciente').offsetHeight) { figurasReciente = n.join(); traerPixelados(n).then(() => { if (enInicio()) reciente(); }); }
}
// Portada: Gengar contra Nidorino hasta que se abre una partida. Datos de sus cartas de «151»; el movimiento está en estilo.css
const LUCHAN = [
  { sitio: 'geng', pk: 'Gengar', fase: 'Fase 2', ps: 130, tipo: 'Psíquica', ataques: [['Poltergeist', '50×', ['Psíquica']], ['Embestida Hueca', '110', ['Psíquica', 'Incolora']]], debil: 'Oscura', retirada: 0 },
  { sitio: 'nido', pk: 'Nidorino', fase: 'Fase 1', ps: 90, tipo: 'Oscura', ataques: [['Colmillo Afilado', '30', ['Oscura']], ['Cuernos Superpoderosos', '100', ['Oscura', 'Oscura', 'Incolora']]], debil: 'Lucha', retirada: 2 }];
const lucha = traerPixelados(LUCHAN.map(c => c.pk)); let revisando = false;
const orbes = l => l.map(bola).join('');
function duelo() {
  for (const c of LUCHAN) cambiar(document.querySelector(`.luchador.${c.sitio}`), `<div class="ficha" style="background-image:url(${carta(c.sitio)})"><div class="dentro"><div class="alto"><small>${tx(c.fase)}</small><b>${tx(c.pk)}</b><em>${tx('{0} PS', c.ps)}</em>${orbes([c.tipo])}</div>
    ${c.ataques.map(([n, d, e]) => `<div class="ataque"><span>${orbes(e)}</span><b>${tx(n)}</b><em>${d}</em></div>`).join('')}<div class="pieC"><span>${tx('Debilidad')} ${orbes([c.debil])} ×2</span><span>${tx('Retirada')} ${orbes(Array(c.retirada).fill('Incolora')) || '–'}</span></div></div></div><span class="arte"></span><span class="impacto" style="background-image:url(${destello(c.sitio === 'geng' ? '#ffd23f' : '#c77dff')})"></span>`);
  lucha.then(() => LUCHAN.forEach(c => cambiar(document.querySelector(`.luchador.${c.sitio} .arte`), pixelado(c.pk))));
}
let buscadas = false;                                    // ya se sabe si hay partidas guardadas
const ultima = () => [...almacen.partidas].sort((a, b) => String(b[1].creada).localeCompare(String(a[1].creada)))[0];
async function seguir() {
  if (R) return verInicio(false);
  const u = ultima(); $('iniVer').disabled = true; $('iniMsg').textContent = '';
  try { if (u ? await abrirGuardada(u[0]) : await ejemplo(1, 0)) verInicio(false); else if (u) $('iniMsg').textContent = tx('No se ha podido abrir la partida. Inténtalo de nuevo.'); }
  finally { $('iniVer').disabled = false; }
}
function escena() {
  $('duelo').hidden = revisando; $('escena').hidden = $('iniCerrar').hidden = !revisando; if (!revisando) $('escenaT').textContent = '';
  if (revisando) golpe(); else { duelo(); for (const v of ['--pa', '--pb']) $('portada').style.removeProperty(v); }
  // La partida no se abre hasta pulsar: el nombre del rival sale del resumen guardado
  const u = R ? null : ultima(); $('iniVer').hidden = !R && !buscadas;
  $('iniVer').textContent = R && almacen.partidas.has(id) ? tx('Seguir contra {0}', orden()[0]) : u ? tx('Seguir contra {0}', u[1].rival) : tx('Ver un ejemplo');
}
// Con una partida abierta: el golpe más fuerte de la partida abierta, con el tablero tal como estaba justo antes
function golpe() {
  const [rival, yo] = orden(), g = P.eventos.filter(e => e.tipo === 'ataque').sort((a, b) => b.dano - a.dano)[0], e = g && R.pasos[Math.max(0, g.id - 1)].estado;
  $('escenaT').textContent = g ? tx('Turno {0}: {1}, {2} de daño', g.turno, g.ataque, g.dano) : '';
  if (!g) { $('escena').replaceChildren(); return; }
  const carta = (x, clase = '') => { const b = crearPokemon(''); actualizarPokemon(b, x, { estadio: e.estadio?.carta }); const d = document.createElement('div'); d.className = `${b.className} ${clase}`; d.innerHTML = b.innerHTML; return d; };
  const fila = (clase, l) => { const d = document.createElement('div'); d.className = `fila ${clase}`; d.append(...l); return d; }, mia = g.j === yo, a = e.jugadores;
  const n = document.createElement('b'); n.className = `rotulo golpe ${mia ? 'arriba' : 'abajo'}`; n.textContent = `−${g.dano}`;
  const activo = (j, mio) => (a[j].activo ? [carta(a[j].activo, mio === mia ? `pega ${mio ? 'sube' : 'baja'}` : 'recibe')] : []);
  $('escena').replaceChildren(fila('banq', a[rival].banca.map(x => carta(x))), fila('act', activo(rival, false)), fila('act', activo(yo, true)), fila('banq', a[yo].banca.map(x => carta(x))), n);
  const color = j => (a[j].activo ? `var(--${datos(a[j].activo.nombre).clase})` : 'var(--nada)');
  $('portada').style.setProperty('--pa', color(yo)); $('portada').style.setProperty('--pb', color(rival));
}
// Las últimas partidas, cada una con los dos Pokémon que más daño hicieron
const EJEMPLOS = [{ ej: 1, rival: 'Leo', gana: true, premios: [3, 2], pokemon: ['Dipplin', 'Garchomp ex de Cintia'] }];   // lleva los ID: se sabe qué carta es cada una
let vistasInicio = '';
// Los dibujos de las fichas se piden cuando asoman en la pantalla
let fichasVistas = false;
const vigia = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { fichasVistas = true; vigia.disconnect(); tarjetas(); } });
function tarjetas() {
  const l = [...almacen.partidas].sort((a, b) => String(b[1].creada).localeCompare(String(a[1].creada))).slice(0, 6), hay = l.length > 0;
  $('sinPartidas').hidden = hay; $('tuyas').classList.toggle('pocas', l.length < 3);
  const una = ([k, p]) => { const f = new Date(p.creada), n = notasDe(p).length, [a, b] = caras(p), clase = x => (x ? datos(x).clase : 'nada');
    const r = p.gana === true ? tx('Ganada') : p.gana === false ? tx('Perdida') : tx('Sin final');
    return `<button ${p.ej ? `data-ej="${p.ej}"` : `data-abre="${h(k)}"`} style="--pa:var(--${clase(a)});--pb:var(--${clase(b)})"><span class="duelo" aria-hidden="true"><span class="arte">${a ? figura(a) : ''}</span><span class="arte">${b ? figura(b) : ''}</span></span><span class="dato"><strong>${tx('Contra {0}', h(p.rival))}</strong><b>${r} ${h(p.premios?.join('-') ?? '')}</b><small>${[isNaN(f) ? '' : dia(f), n ? cuantas(n, '{0} nota', '{0} notas') : ''].filter(Boolean).join(' · ')}</small></span></button>`; };
  const todas = hay ? l : EJEMPLOS.map(p => ['', p]); $('tarjetas').innerHTML = todas.map(una).join('');
  const nombres = todas.flatMap(x => caras(x[1])).filter(Boolean), marca = nombres.join();
  if (fichasVistas && marca !== vistasInicio) { vistasInicio = marca; traerFiguras(nombres).then(() => { if (enInicio()) tarjetas(); }); }
}
$('tarjetas').onclick = async e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.ej ? await ejemplo(+d.ej, 0) : await abrirGuardada(d.abre)) verInicio(false); };

// --- Errores marcados: para poder contarlos y arreglarlos --------------------------------------------
const REPO = document.querySelector('meta[name=repositorio]')?.content ?? '';
const marcados = () => [...almacen.partidas].flatMap(([k, p]) => notasDe(p).filter(n => n.clase === 'error').map(n => ({ k, p, n }))).sort((a, b) => a.n.arreglado - b.n.arreglado);
function errores() {
  const l = marcados(), faltan = l.filter(x => !x.n.arreglado);
  $('fallosX').textContent = faltan.length ? (REPO ? tx('Envíalos a GitHub o copia el informe, que lleva tus explicaciones y los historiales.') : tx('Copia el informe y pégalo en el chat con Claude. Lleva tus explicaciones y los historiales.')) : tx('No hay ninguno. Si ves algo mal en el tablero, pulsa la bandera o la tecla E en esa jugada.');
  $('informe').hidden = !faltan.length; $('aGithub').hidden = !(REPO && faltan.length);
  $('listaErrores').innerHTML = l.map(({ k, p, n }) => `<li><b class="${n.arreglado ? 'ok' : ''}">${tx(n.arreglado ? 'Arreglado' : 'Pendiente')}</b><span><strong>${h(n.texto)}</strong><small>${tx('Contra {0}', h(p.rival))}${n.jugada ? `: ${h(n.jugada)}` : ''}</small></span><button data-k="${h(k)}" data-l="${n.linea}">${tx('Ver')}</button></li>`).join('');
  if (!$('aGithub').hidden) informe(false).then(t => { $('aGithub').href = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`Error: ${faltan[0].n.texto.slice(0, 60)}`)}&body=${encodeURIComponent(t.slice(0, 1800))}`; }).catch(() => {});
}
// Siempre en español: es para quien arregla la página
async function informe(enteros) {
  const l = marcados().filter(x => !x.n.arreglado), textos = new Map(); for (const k of new Set(l.map(x => x.k))) textos.set(k, await almacen.texto(k) ?? '');
  const cerca = ({ k, n }) => textos.get(k).split(/\r\n|\r|\n/).slice(Math.max(0, n.linea - 4), n.linea + 3).map((x, q) => `   ${Math.max(0, n.linea - 4) + q + 1}: ${x}`).join('\n');
  return `Errores de Pokereplay TCG\n\n${l.map((x, q) => `${q + 1}. ${x.p.yo} contra ${x.p.rival}, línea ${x.n.linea}\n   Qué pasa: ${x.n.texto}\n${cerca(x)}`).join('\n\n')}\n`
    + (enteros ? [...textos].map(([k, t]) => `\n=== Historial contra ${almacen.partidas.get(k).rival} ===\n${t.trim()}\n`).join('') : '');
}
async function copiar(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* sin permiso: se prueba a la antigua */ }
  const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); const bien = document.execCommand('copy'); a.remove(); return bien;
}
$('informe').onclick = async () => { const bien = await informe(true).then(copiar).catch(() => false); $('msgInf').textContent = bien ? tx('Informe copiado. Pégalo en el chat.') : tx('No se ha podido copiar. Inténtalo de nuevo.'); };
// Abre una partida guardada en la jugada de una línea del historial
async function abrirEn(clave, linea) { if (!(await abrirGuardada(clave))) return false; const k = jugadas.findIndex(g => g.some(q => P.eventos[q].linea === linea)); verInicio(false); if (k >= 0) ir(k); return true; }
$('listaErrores').onclick = e => { const d = e.target.closest('button')?.dataset; if (d) abrirEn(d.k, +d.l); };

// --- Repaso de todas las partidas ------------------------------------------------------------------
const TIPOS = [['', 'Todas'], ['fallo', 'Fallos'], ['duda', 'Dudas'], ['acierto', 'Aciertos']];
const filtro = { vista: 'notas', clase: '', mio: '', rival: '' }, abiertos = new Set();
const turnosDe = new Map();                               // partida -> turno de cada línea; sale del historial guardado
async function buscarTurnos(claves) {
  const faltan = [...new Set(claves)].filter(k => !turnosDe.has(k)); if (!faltan.length) return false;
  for (const k of faltan) { const t = await almacen.texto(k).catch(() => null); turnosDe.set(k, new Map(t ? leer(t).eventos.map(e => [e.linea, e.turno]) : [])); }
  return true;
}
const resultado = p => `${p.gana === true ? tx('Ganada') : p.gana === false ? tx('Perdida') : tx('Sin final')} ${h(p.premios?.join('-') ?? '')}`;
const fechaDe = p => { const f = new Date(p.creada); return isNaN(f) ? '' : dia(f); };
let figurasRepaso = '';
function pintarRepaso() {
  const l = almacen.partidas, notasV = filtro.vista === 'notas', todos = [...l.values()].map(mazosDe);
  $('repNotas').setAttribute('aria-pressed', String(notasV)); $('repDuelos').setAttribute('aria-pressed', String(!notasV));
  for (const [i, cual, n] of [['repMio', 'mio', 0], ['repRival', 'rival', 1]]) {
    const op = distintos(todos.map(m => m[n])); if (filtro[cual] && !op.includes(filtro[cual])) filtro[cual] = '';
    cambiar($(i), `<option value="">${tx('Todos')}</option>${op.map(x => `<option value="${h(x)}">${h(x)}</option>`).join('')}`); $(i).value = filtro[cual];
  }
  $('repTipos').hidden = $('repRivalL').hidden = !notasV;
  if (notasV) {
    const { cuenta, lista } = reunirNotas(l, filtro);
    cambiar($('repTipos'), TIPOS.map(([c, t]) => `<button data-c="${c}" class="${c ? `n-${c}` : ''}" aria-pressed="${filtro.clase === c}">${tx(t)} (${cuenta[c]})</button>`).join(''));
    cambiar($('repC'), lista.length ? `<ul>${lista.map(({ k, p, n, clase }) => { const t = turnosDe.get(k)?.get(n.linea), v = h(mazosDe(p)[1] || p.rival);
      return `<li><button class="irNota n-${clase}" data-k="${h(k)}" data-l="${n.linea}">${pareja(p)}<span><b class="et">${tx(CLASE[clase])}</b><strong>${h(n.texto)}</strong>${n.jugada ? `<small>${h(n.jugada)}</small>` : ''}<small>${[t > 0 ? tx('Contra {0}, turno {1}', v, t) : tx('Contra {0}', v), fechaDe(p)].filter(Boolean).join(' · ')}</small></span></button></li>`; }).join('')}</ul>`
      : `<p>${cuenta[''] || filtro.mio || filtro.rival ? tx('No hay notas con estos filtros.') : tx('Aún no has escrito ninguna nota. Abre una partida, ve a una jugada y pulsa el lápiz.')}</p>`);
    buscarTurnos(lista.map(x => x.k)).then(si => { if (si && $('repaso').open) pintarRepaso(); });
  } else {
    const { filas, total } = reunirDuelos(l, filtro), claras = filas.filter(f => !f.pocas).length;
    cambiar($('repC'), (claras ? '' : `<p class="ojo"><b>${tx('Todavía no se pueden sacar conclusiones.')}</b> ${tx('Hay menos de {0} partidas contra cada mazo.', POCAS)}</p>`)
      + `<p class="colR">${tx('Victorias - derrotas')}</p>` + filas.map(f => { const cual = f.mazo || tx('Mazo sin identificar');
        return `<details data-m="${h(f.mazo)}"${abiertos.has(f.mazo) ? ' open' : ''}><summary>${pareja({ pokemon: ['', caras(f.partidas[0][1])[1]] })}<span><strong>${h(cual)}</strong><small>${cuantas(f.partidas.length, '{0} partida', '{0} partidas')}${f.sinFinal ? `, ${tx('{0} sin final', f.sinFinal)}` : ''}${f.pocas ? ` · <b class="faltan">${tx('Pocas partidas')}</b>` : ''}</small></span><b class="marca2" aria-label="${cuantas(f.ganadas, '{0} victoria', '{0} victorias')}, ${cuantas(f.perdidas, '{0} derrota', '{0} derrotas')}">${f.ganadas} - ${f.perdidas}</b></summary>
<ul>${f.partidas.map(([k, p]) => `<li><span><strong>${tx('Contra {0}', h(p.rival))}</strong><small>${[resultado(p), fechaDe(p)].filter(Boolean).join(' · ')}</small></span><button data-k="${h(k)}">${tx('Ver')}</button><button data-mazos="${h(k)}">${tx('Corregir mazos')}</button></li>`).join('')}</ul></details>`; }).join('')
      + `<p class="ayuda">${tx('En total: {0}, {1} y {2}.', cuantas(total.ganadas + total.perdidas + total.sinFinal, '{0} partida', '{0} partidas'), cuantas(total.ganadas, '{0} victoria', '{0} victorias'), cuantas(total.perdidas, '{0} derrota', '{0} derrotas'))} ${tx('El historial no dice el mazo: se nombra por el Pokémon que más daño hizo. Si no acierta, puedes corregirlo.')}</p>`);
  }
  const n = [...l.values()].flatMap(caras).filter(Boolean), marca = n.join();
  if (marca !== figurasRepaso) { figurasRepaso = marca; traerFiguras(n).then(() => { if ($('repaso').open) pintarRepaso(); }); }
}
const abrirRepaso = () => { parar(); $('msgRep').textContent = ''; if ($('biblioteca').open) $('biblioteca').close(); $('repaso').showModal(); pintarRepaso(); $('repaso').scrollTop = 0; };
$('iniRepaso').onclick = $('bibRepaso').onclick = abrirRepaso;
$('repNotas').onclick = () => { filtro.vista = 'notas'; pintarRepaso(); }; $('repDuelos').onclick = () => { filtro.vista = 'duelos'; pintarRepaso(); };
$('repMio').onchange = e => { filtro.mio = e.target.value; pintarRepaso(); }; $('repRival').onchange = e => { filtro.rival = e.target.value; pintarRepaso(); };
$('repTipos').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { filtro.clase = b.dataset.c; pintarRepaso(); $('repTipos').querySelector(`[data-c="${filtro.clase}"]`).focus(); } };
$('repC').addEventListener('toggle', e => { if (e.target.dataset.m !== undefined) abiertos[e.target.open ? 'add' : 'delete'](e.target.dataset.m); }, true);
$('repC').onclick = async e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; if (d.mazos) return abrirMazos(d.mazos);
  $('msgRep').textContent = ''; const bien = d.l ? await abrirEn(d.k, +d.l) : await abrirGuardada(d.k);
  if (bien) { $('repaso').close(); verInicio(false); } else $('msgRep').textContent = tx('No se ha podido abrir la partida. Inténtalo de nuevo.');
};
// Corregir los mazos de una partida. Se sugieren los Pokémon que salieron y los nombres ya usados
let conMazos = '';
async function abrirMazos(k) {
  const p = almacen.partidas.get(k); if (!p) return; conMazos = k; $('msgMaz').textContent = '';
  $('mazP').textContent = [tx('Contra {0}', p.rival), fechaDe(p)].filter(Boolean).join(' · ');
  const poner = salen => ['mazL0', 'mazL1'].forEach((i, n) => { $(i).innerHTML = distintos([...(salen[n] ?? []), ...[...almacen.partidas.values()].map(x => mazosDe(x)[n])]).map(x => `<option value="${h(x)}"></option>`).join(''); });
  ['mazMio', 'mazRival'].forEach((i, n) => { $(i).value = p.mazos?.[n] ?? ''; $(i).placeholder = tx('Automático: {0}', p.pokemon?.[n] || '–'); }); poner([]); $('mazos').showModal();
  const t = await almacen.texto(k).catch(() => null); if (!t || conMazos !== k) return;
  const salen = {}; for (const { estado: s } of calcular(leer(t)).pasos) for (const [j, x] of Object.entries(s.jugadores)) for (const q of [x.activo, ...x.banca]) if (q) (salen[j] ??= new Set()).add(soloNombre(q.nombre));
  poner([p.yo, p.rival].map(j => [...(salen[j] ?? [])]));
}
$('mazF').onsubmit = async e => {
  e.preventDefault(); $('mazOk').disabled = true; $('msgMaz').textContent = '';
  try { await almacen.mazos(conMazos, [$('mazMio').value.trim(), $('mazRival').value.trim()]); $('mazos').close(); listar(); } catch (x) { $('msgMaz').textContent = tx(x.message); } finally { $('mazOk').disabled = false; }
};

$('recAbre').onclick = async () => { const u = ultima(); if (!u) return; if ((R && id === u[0]) || await abrirGuardada(u[0])) verInicio(false); else $('iniMsg').textContent = tx('No se ha podido abrir la partida. Inténtalo de nuevo.'); };
$('recLista').onclick = () => $('partidas').click();
// Menú de la cabecera y panel de turnos: se cierran al elegir, al tocar fuera o con Escape
const PANELES = [['verMenu', 'conMenu'], ['turnos', 'conTurnos']];
const desplegar = (boton, si) => PANELES.forEach(([b, c]) => { const abre = !!si && b === boton; document.body.classList.toggle(c, abre); $(b).setAttribute('aria-expanded', String(abre)); });
for (const [b, c] of PANELES) $(b).onclick = () => { if (b === 'turnos') parar(); desplegar(b, !document.body.classList.contains(c)); if (b === 'turnos') $('panelTurnos').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); };
document.addEventListener('click', e => { if (!PANELES.some(([b]) => e.target.closest(`#${b}`))) desplegar(); });
document.addEventListener('keydown', e => { const p = e.key === 'Escape' && PANELES.find(([, c]) => document.body.classList.contains(c)); if (p) { desplegar(); $(p[0]).focus(); } });
$('irInicio').onclick = () => verInicio(true); $('iniVer').onclick = seguir;
$('iniCerrar').onclick = () => { revisando = false; pintarInicio(); $('iniVer').focus(); };   // vuelve el combate de la portada
$('iniLista').onclick = () => $('partidas').click(); $('iniCargar').onclick = () => importar([$('iniTexto').value]); $('iniElegir').onclick = () => $('archivo').click();
$('iniIdioma').onchange = e => { const o = { ...opc, idioma: e.target.value }; aplicar(o, 'idioma'); recordar(o); almacen.opciones(o); };
$('ej1').onclick = () => ejemplo(1, 0).then(() => R && verInicio(false));
// Deslizar el dedo sobre el tablero: jugada siguiente o anterior
let dedo = null;
$('tablero').addEventListener('touchstart', e => { dedo = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
$('tablero').addEventListener('touchend', e => { if (!dedo || !R) return; const x = e.changedTouches[0].clientX - dedo[0], y = e.changedTouches[0].clientY - dedo[1]; dedo = null; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) { if (x < 0) siguiente(); else ir(i - 1); } }, { passive: true });
$('ant').onclick = () => ir(i - 1); $('sig').onclick = siguiente; $('play').onclick = alternar;
$('tira').onclick = e => { const b = e.target.closest('[data-t]'); if (b) irTurno(+b.dataset.t); };
$('panelTurnos').onclick = e => { const b = e.target.closest('[data-t]'); if (b) irTurno(+b.dataset.t); };
$('barra').oninput = e => ir(+e.target.value);
$('tablero').addEventListener('click', e => { const c = e.target.closest('[data-uid]'), d = e.target.closest('.descartes');
  const m = e.target.closest('.mano .mini[data-c]');
  if (m) hoja(soloNombre(m.dataset.c), `<div class="unaCarta">${grande(m.dataset.c)}${edicion(m.dataset.c) && `<p>${tx('Carta: {0}.', edicion(m.dataset.c))}</p>`}${version(m.dataset.c)}</div>`);
  else if (c) fichaPokemon(c.dataset.uid); else if (d) { const j = d.closest('.lado').dataset.j, l = actual().estado.jugadores[j].descartes; hoja(tx('Descartes de {0}', j), l.length ? contar(l) : `<p>${tx('No hay cartas.')}</p>`); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; ir(+b.dataset.i); $('revision').close(); if (innerWidth < 1100) document.body.classList.add('sinTexto'); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.cerrar')) d.close(); }));
// Cada animación tiene su tamaño: se agranda en proporción a la carta, así un Dreepy sigue siendo menor que un Dragapult
document.addEventListener('load', e => { if (e.target.tagName === 'IMG' && e.target.closest('.arte')) e.target.style.setProperty('--nw', e.target.naturalWidth); }, true);
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
addEventListener('keydown', e => {
  if (!R || document.body.classList.contains('enInicio') || document.querySelector('dialog[open]') || /TEXTAREA|SELECT|INPUT/.test(e.target.tagName)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = P.eventos[jugadas[i][0]].turno, cab = jugadas.findIndex(g => P.eventos[g[0]].tipo === 'turno' && P.eventos[g[0]].turno === t);
  if (e.key === 'ArrowRight') siguiente(); else if (e.key === 'ArrowLeft') ir(i - 1);
  else if (e.key === 'ArrowDown') { e.preventDefault(); if ([...carril.querySelectorAll('button')].some(x => +x.dataset.t === t + 1)) irTurno(t + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); irTurno(i > cab && cab >= 0 ? t : Math.max(0, t - 1)); }   // primero al principio de este turno
  else if (e.key.toLowerCase() === 'n') { e.preventDefault(); abrirNota(); }
  else if (e.key.toLowerCase() === 'e') { e.preventDefault(); abrirNota('error'); }
  else if (e.key.toLowerCase() === 'r') { e.preventDefault(); abrirBalance(); }
  else if (e.key.toLowerCase() === 'o') { e.preventDefault(); abrirOpciones(); }
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); alternar(); }
});

prepararApp($('iniApp'), t => tx(t));
const arrancar = async d => {
  if (innerWidth < 1100) ponerTexto(false);
  aplicar(opc); await cargarDatos();
  if (d?.vel) $('vel').value = d.vel;
  if (d?.borrador) $('entrada').value = d.borrador;
  if (d?.fuente) { cargar(d.fuente, d.i ?? 0); verInicio(false); }
  else {                                                // la portada no abre ninguna partida: espera a que se pida
    pintarInicio();
    await Promise.race([almacen.algo, new Promise(r => setTimeout(r, 5000))]);
    buscadas = true; if (enInicio()) pintarInicio();
  }
  vigia.observe($('tarjetas'));
  document.querySelectorAll('.cristal').forEach(e => lente(e)); lente(gota, { borde: 15, fuerza: 24, blur: 0 });
};
if (window.claude?.hot?.ready) window.claude.hot.ready(arrancar); else arrancar(window.claude?.hot?.data);

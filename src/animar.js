// ANIMAR: mueve las piezas de un estado al siguiente. Nunca decide el tablero: al acabar o al
// interrumpirse, el visor pinta el estado exacto que ha calculado estado.js.
import { igual, soloNombre } from './nombres.js';
import { tx } from './idiomas.js';
import { mini, grande, orbe, datos, esEnergia } from './cartas.js';

export function crearAnimador({ capa, zona, pk, pintar, vel, lado }) {
  let ficha = null;                                    // jugada en curso
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const rect = el => el?.getBoundingClientRect();
  const SUAVE = 'cubic-bezier(.3,.7,.2,1)', MUELLE = 'cubic-bezier(.3,1.45,.5,1)';

  function mover(el, frames, ms, op = {}) {
    if (!el || ficha?.fin) return Promise.resolve();
    const a = el.animate(frames, { duration: ms / vel(), easing: SUAVE, fill: 'none', ...op, delay: (op.delay ?? 0) / vel() });
    ficha?.vivas.add(a);
    return a.finished.catch(() => {}).then(() => ficha?.vivas.delete(a));
  }
  const esperar = ms => new Promise(ok => { const f = ficha; if (f?.fin) return ok(); const t = setTimeout(ok, ms / vel()); f?.avisos.push(() => { clearTimeout(t); ok(); }); });
  const suelto = (html, clase = 'suelto') => { const d = document.createElement('div'); d.className = clase; d.innerHTML = html; capa.append(d); return d; };

  // Una pieza vuela de un sitio a otro en arco
  async function volar(html, de, a, { ms = 420, delay = 0, s0 = 1, s1 = 1, giro = 0 } = {}) {
    if (!de || !a) return;
    const p = centro(de), q = centro(a), d = suelto(html), alto = Math.min(60, Math.hypot(q.x - p.x, q.y - p.y) * .18);
    const t = (x, y, s, r) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s}) rotate(${r}deg)`;
    await mover(d, [{ transform: t(p.x, p.y, s0, 0), opacity: delay ? 0 : 1 }, { transform: t(p.x, p.y, s0, 0), opacity: 1, offset: .02 },
      { transform: t((p.x + q.x) / 2, (p.y + q.y) / 2 - alto, (s0 + s1) / 2 * 1.12, giro), offset: .5 }, { transform: t(q.x, q.y, s1, 0), opacity: 1 }], ms, { delay, fill: 'both' });
    d.remove();
  }
  // La carta que sale de la mano deja de verse en ella mientras vuela
  const sacar = (j, cartas) => { for (const c of cartas ?? []) { const m = [...zona(j, 'mano').querySelectorAll('.mini')].find(x => x.dataset.c === c && x.style.visibility !== 'hidden'); if (m) m.style.visibility = 'hidden'; } };
  const varias = (n, cartas, de, a, op = {}) => Promise.all(Array.from({ length: Math.min(n, 10) }, (_, k) => volar(mini(cartas?.[k]), de, a, { delay: k * 70, giro: 6, ...op })));

  // Al repintar, lo que ha cambiado de sitio se desliza desde donde estaba
  function deslizar(k, origen) {
    const antes = new Map([...document.querySelectorAll('#tablero .carta')].map(e => [e.dataset.uid, rect(e)]));
    pintar(k);
    const p = [];
    document.querySelectorAll('#tablero .carta').forEach(e => {
      const r = rect(e), a = antes.get(e.dataset.uid) ?? origen; if (!a) return;
      const nuevo = !antes.has(e.dataset.uid), x = a.left + a.width / 2 - r.left - r.width / 2, y = a.top + a.height / 2 - r.top - r.height / 2;
      if (!nuevo && Math.hypot(x, y) < 3) return;
      e.style.zIndex = 3;
      p.push(mover(e, [{ transform: `translate(${x}px,${y}px) scale(${nuevo ? .4 : a.width / r.width})`, opacity: nuevo ? .3 : 1 }, { transform: `translate(${x * .4}px,${y * .4 - 14}px) scale(1.08)`, opacity: 1, offset: .55 }, { transform: 'none' }], 520).then(() => { e.style.zIndex = ''; }));
    });
    return Promise.all(p);
  }
  function chispas(r, clase, n = 14, lejos = 90) {
    const c = centro(r);
    for (let k = 0; k < n; k++) {
      const d = suelto('', `chispa t-${clase}`), an = k / n * 6.283 + Math.random() * .4, l = lejos * (.5 + Math.random() * .6);
      mover(d, [{ transform: `translate(${c.x}px,${c.y}px) scale(1.2)`, opacity: 1 }, { transform: `translate(${c.x + Math.cos(an) * l}px,${c.y + Math.sin(an) * l}px) scale(0)`, opacity: .6 }], 560, { fill: 'both' }).then(() => d.remove());
    }
  }
  function onda(r, clase) {
    const c = centro(r), d = suelto('', `onda t-${clase}`);
    return mover(d, [{ transform: `translate(${c.x}px,${c.y}px) translate(-50%,-50%) scale(.3)`, opacity: .9 }, { transform: `translate(${c.x}px,${c.y}px) translate(-50%,-50%) scale(1.9)`, opacity: 0 }], 620, { fill: 'both' }).then(() => d.remove());
  }
  async function rotulo(r, texto, clase, ms = 850) {
    const c = centro(r), d = suelto('', `rotulo ${clase}`); d.textContent = texto;
    const y = Math.max(c.y, 70), t = (dy, s) => `translate(${c.x}px,${y + dy}px) translate(-50%,-50%) scale(${s})`;
    await mover(d, [{ transform: t(10, .4), opacity: 0 }, { transform: t(-14, 1.15), opacity: 1, offset: .22 }, { transform: t(-18, 1), opacity: 1, offset: .75 }, { transform: t(-44, .95), opacity: 0 }], ms, { fill: 'both' }); d.remove();
  }
  async function cartel(texto, clase = '', ms = 950) {
    const d = suelto('', `cartel ${clase}`); d.textContent = texto;
    await mover(d, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .25 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.06)' }], ms, { fill: 'both' }); d.remove();
  }
  const temblar = (el, f = 9) => mover(el, [0, -f, f, -f * .7, f * .5, 0].map(x => ({ transform: `translateX(${x}px)` })), 380, { easing: 'linear' });
  // Una carta de Entrenador se enseña en el centro y luego va a su sitio
  async function ensenar(carta, de, a) {
    if (!de || !a) return;
    const m = rect(document.getElementById('tablero')), c = { x: m.left + m.width / 2, y: m.top + m.height / 2 }, p = centro(de), q = centro(a), d = suelto(grande(carta));
    const t = (o, s) => `translate(${o.x}px,${o.y}px) translate(-50%,-50%) scale(${s})`;
    await mover(d, [{ transform: t(p, .3), opacity: .4 }, { transform: t(c, 1), opacity: 1 }], 380, { easing: MUELLE, fill: 'both' });
    await esperar(620);
    await mover(d, [{ transform: t(c, 1) }, { transform: t(q, .3), opacity: .5 }], 320, { fill: 'both' }); d.remove();
  }

  async function efecto(ev, k, previo, paso) {
    const Z = z => rect(zona(ev.j, z)), el = paso.uid ? pk(paso.uid) : null, repintar = () => pintar(k);
    switch (ev.tipo) {
      case 'turno': repintar(); return cartel(tx('Turno {0}: {1}', ev.turno, ev.j), `de-${lado(ev.j)}`, 1150);
      case 'manoInicial': await varias(ev.n, ev.cartas, Z('mazo'), Z('mano')); return repintar();
      case 'robar': await varias(ev.n, ev.cartas, Z('mazo'), Z('mano')); return repintar();
      case 'mulligan': await varias(7, null, Z('mano'), Z('mazo')); repintar(); return cartel(tx('Mulligan'));
      case 'devolverMano': case 'manoAlMazo': {
        const antes = previo?.estado.jugadores[ev.j].descartes.length, deDescartes = antes > paso.estado.jugadores[ev.j].descartes.length;   // Ceniza Sagrada
        if (!deDescartes) sacar(ev.j, ev.cartas);
        await varias(ev.n, ev.cartas, Z(deDescartes ? 'descartes' : 'mano'), Z('mazo')); return repintar();
      }
      case 'barajar': return mover(zona(ev.j, 'mazo'), [0, -9, 8, -6, 5, 0].map(r => ({ transform: `rotate(${r}deg) translateX(${r * .6}px)` })), 380);
      case 'poner': return deslizar(k, Z('mano'));
      case 'robarABanca': return deslizar(k, Z('mazo'));
      case 'pasarActivo': case 'retirar': case 'intercambiar': return deslizar(k);
      case 'descartar': {
        const deEstadio = paso.evento.padre !== null && previo?.evento.tipo === 'estadio';
        if (!deEstadio) { sacar(ev.j, ev.cartas); await varias(ev.n, ev.cartas, Z('mano'), Z('descartes')); }
        return repintar();
      }
      case 'recuperar': await volar(mini(ev.carta), el ? rect(el) : Z('descartes'), Z('mano'), { ms: 520 }); return repintar();
      case 'jugar': if (igual(previo?.estado.estadio?.carta, ev.carta)) return mover(document.getElementById('estadio'), [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 460);
        sacar(ev.j, [ev.carta]); await ensenar(ev.carta, Z('mano'), Z('descartes')); return repintar();
      case 'estadio': sacar(ev.j, [ev.carta]); await ensenar(ev.carta, Z('mano'), rect(document.getElementById('estadio'))); repintar(); return onda(rect(document.getElementById('estadio')), 'entrenador');
      case 'activar': if (!igual(previo?.estado.estadio?.carta, ev.carta)) return repintar(); return mover(document.getElementById('estadio'), [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 460);
      case 'unir': {
        const delMazo = ev.sub && previo && paso.estado.jugadores[ev.j].mazo < previo.estado.jugadores[ev.j].mazo;
        const deDesc = ev.sub && previo && paso.estado.jugadores[ev.j].descartes.length < previo.estado.jugadores[ev.j].descartes.length;
        if (!ev.sub) sacar(ev.j, [ev.carta]);
        await volar(esEnergia(ev.carta) ? `<span class="orbeG">${orbe(ev.carta)}</span>` : mini(ev.carta), Z(delMazo ? 'mazo' : deDesc ? 'descartes' : 'mano'), rect(el), { ms: 520, s1: .6 });
        repintar(); if (el) onda(rect(el), datos(ev.carta).clase);
        return mover(el, [{ transform: 'none' }, { transform: 'scale(1.07)' }, { transform: 'none' }], 300);
      }
      case 'evolucionar': {
        if (!el) return repintar();
        await mover(el, [{ filter: 'brightness(1)', transform: 'none' }, { filter: 'brightness(3) saturate(0)', transform: 'scale(1.14)' }], 380, { fill: 'forwards' });
        el.getAnimations().forEach(a => a.effect?.getTiming().fill === 'forwards' && a.cancel());
        repintar(); const r = rect(el); onda(r, datos(ev.carta).clase); chispas(r, datos(ev.carta).clase, 12, 80);
        return mover(el, [{ filter: 'brightness(3) saturate(0)', transform: 'scale(1.14)' }, { filter: 'brightness(1)', transform: 'none' }], 460);
      }
      case 'usar': repintar(); if (!el) return; onda(rect(el), datos(ev.pokemon).clase);
        return Promise.all([mover(el, [{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.05)' }, { transform: 'none' }], 520), rotulo(rect(el), ev.habilidad, 'habilidad', 900)]);
      case 'ataque': {
        const uid = previo?.estado.jugadores[ev.j].activo?.uid, at = uid && pk(uid);
        if (!at || !el) return repintar();
        const a = centro(rect(at)), b = centro(rect(el)), x = (b.x - a.x) * .62, y = (b.y - a.y) * .62, cl = datos(ev.pokemon).clase;
        at.style.zIndex = 4;
        const golpe = mover(at, [{ transform: 'none', easing: 'ease-out' }, { transform: `translate(${-x * .16}px,${-y * .16}px) scale(1.05)`, offset: .32, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: `translate(${x}px,${y}px) scale(1.1)`, offset: .52 }, { transform: 'none' }], 820);
        rotulo(rect(at), ev.ataque, 'habilidad', 800);
        await esperar(820 * .52); if (ficha?.fin) { at.style.zIndex = ''; return; }
        repintar(); chispas(rect(el), cl, 18, 110); onda(rect(el), cl);
        await Promise.all([golpe, temblar(el), rotulo(rect(el), `−${ev.dano}`, 'golpe', 950)]);
        at.style.zIndex = ''; return;
      }
      case 'curar': repintar(); return el && rotulo(rect(el), `+${ev.n}`, 'golpe cura', 900);
      case 'contadores': repintar(); if (!el) return; return Promise.all([temblar(el, 5), rotulo(rect(el), `−${ev.n * 10}`, 'golpe', 800)]);
      case 'ko': {
        if (el) {
          const r = rect(el); rotulo(r, tx('Fuera de Combate'), 'ko', 1100);
          await mover(el, [{ filter: 'none', transform: 'none', opacity: 1 }, { filter: 'grayscale(1) brightness(1.5)', transform: 'scale(1.05)', opacity: 1, offset: .3 }, { filter: 'grayscale(1)', transform: 'translateY(26px) rotate(7deg) scale(.7)', opacity: 0 }], 900);
          pintar(k); return volar(mini(ev.pokemon), r, Z('descartes'), { ms: 380 });
        }
        return repintar();
      }
      case 'descartarUnidas': {
        const de = el ? rect(el) : rect(zona(ev.j, 'activo'));
        await Promise.all((ev.cartas ?? []).slice(0, 8).map((c, n) => volar(esEnergia(c) ? `<span class="orbeG">${orbe(c)}</span>` : mini(c), de, Z('descartes'), { delay: n * 70, ms: 400 }))); return repintar();
      }
      case 'premio': await varias(ev.n, null, Z('premios'), Z('mano'), { ms: 640, s0: .7 }); return repintar();
      case 'cartaPremio': repintar(); return ev.carta ? rotulo(Z('mano'), soloNombre(ev.carta), 'habilidad', 700) : undefined;
      case 'moneda': return cartel(ev.resultado === 'cara' ? tx('Moneda: cara') : tx('Moneda: cruz'), 'moneda', 1100);
      case 'victoria': repintar(); for (let n = 0; n < 5; n++) setTimeout(() => !ficha?.fin && chispas(Z('activo'), ['planta', 'fuego', 'agua', 'rayo', 'psiquico'][n], 18, 260), n * 130 / vel()); return cartel(tx('Gana {0}', ev.j), 'gana', 2000);
      default: return repintar();
    }
  }

  function cancelar() {
    if (!ficha) return;
    const f = ficha; f.fin = true; f.avisos.forEach(a => a()); f.vivas.forEach(a => a.cancel()); capa.replaceChildren();
    document.querySelectorAll('#tablero .carta').forEach(e => { e.style.zIndex = ''; });
    document.querySelectorAll('.mano .mini').forEach(e => { e.style.visibility = ''; }); ficha = null;
  }
  // Anima las líneas de una jugada, una tras otra. Devuelve false si se ha interrumpido.
  async function jugada(ks, pasos, alEmpezar) {
    cancelar(); const f = ficha = { fin: false, vivas: new Set(), avisos: [] };
    for (const k of ks) {
      alEmpezar(k); await efecto(pasos[k].evento, k, pasos[k - 1], pasos[k]);
      if (f.fin) return false;
    }
    capa.replaceChildren(); ficha = null; return true;
  }
  return { jugada, cancelar };
}

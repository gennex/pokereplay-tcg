// ALMACÉN: guarda las partidas y las notas. En claude.ai van a la cuenta de quien mira, en un espacio
// privado; en cualquier otro sitio se quedan en el navegador.
// Cada partida son dos fichas: el resumen con las notas (ligera, sirve para la lista) y el texto completo.

// La misma partida da siempre la misma clave: pegarla dos veces no la duplica.
export function claveDe(texto) {
  const t = texto.split(/\r\n|\r|\n/).map(l => l.trim()).filter(Boolean).join('\n');
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let k = 0; k < t.length; k++) { const c = t.charCodeAt(k); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 'p' + (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}

function enNavegador(avisar) {
  const LISTA = 'simulador:partidas', TEXTO = 'simulador:texto:';   // las opciones del navegador las lleva opciones.js
  const leer = () => JSON.parse(localStorage.getItem(LISTA) || '{}');
  const cambiar = f => { const l = leer(); f(l); localStorage.setItem(LISTA, JSON.stringify(l)); avisar(new Map(Object.entries(l))); };
  avisar(new Map(Object.entries(leer())));
  return {
    texto: async id => localStorage.getItem(TEXTO + id),
    crear: async (id, resumen, texto) => { localStorage.setItem(TEXTO + id, texto); cambiar(l => { l[id] = resumen; }); },
    nota: async (id, linea, nota) => cambiar(l => { (l[id].notas ??= {})[linea] = nota; }),
    resumen: async (id, r) => cambiar(l => { Object.assign(l[id], r); }),
    borrar: async id => { cambiar(l => { delete l[id]; }); localStorage.removeItem(TEXTO + id); },
    opciones: async () => {},
  };
}

const OPCIONES = 'opciones';                             // ficha aparte, junto a las partidas
function enCuenta(db, yo, avisar, fallo, alOpciones) {
  const caja = db.collection(`data/users/${yo}`), texto = id => caja.doc(id).collection('texto').doc('t');
  caja.onSnapshot(s => {
    const o = s.docs.find(d => d.id === OPCIONES); if (o) alOpciones(o.data());
    avisar(new Map(s.docs.filter(d => d.id !== OPCIONES).map(d => [d.id, d.data()])), s.metadata.fromCache);
  }, fallo);
  return {
    texto: async id => (await texto(id).get()).data()?.texto ?? null,
    crear: async (id, resumen, t) => { await texto(id).set({ texto: t }); await caja.doc(id).set(resumen); },
    // Solo se manda la nota cambiada, para no pisar otra escrita desde otro dispositivo
    nota: (id, linea, nota) => caja.doc(id).update({ notas: { [linea]: nota } }),
    resumen: (id, r) => caja.doc(id).update(r),
    borrar: async id => { await caja.doc(id).delete(); await texto(id).delete(); },
    opciones: o => caja.doc(OPCIONES).set(o),
  };
}

const MOTIVO = { quota_exceeded: 'No queda sitio. Elimina alguna partida antigua.', revoked: 'Se ha perdido la conexión. Recarga la página.' };
const conLimite = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no({ code: 'lento' }), 10000); })]).finally(() => clearTimeout(t)); };

export function crearAlmacen(alCambiar, alOpciones = () => {}) {
  let fondo = null, cola = Promise.resolve(), listo, vista;
  const confirmado = new Promise(r => { listo = r; }), algo = new Promise(r => { vista = r; });
  const A = { partidas: new Map(), lugar: 'conectando', algo };
  const avisar = (mapa, provisional = false) => { A.partidas = mapa; if (!provisional) listo(); if (!provisional || mapa.size) vista(); alCambiar(); };
  const local = () => { try { fondo = enNavegador(avisar); A.lugar = 'navegador'; } catch { A.lugar = 'ninguno'; listo(); vista(); } alCambiar(); };
  (async () => {
    await null;                                          // que la página termine de prepararse
    if (!window.claude?.use) return local();
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), yo = db && await user?.id();
      if (!yo) return local();
      A.lugar = 'cuenta'; fondo = enCuenta(db, yo, avisar, () => { A.lugar = 'cortado'; listo(); vista(); alCambiar(); }, alOpciones); alCambiar(); rescatar();
    } catch { local(); }
  })();
  // Los cambios van de uno en uno y nunca antes de saber qué hay ya guardado
  const encolar = f => {
    const p = cola.then(() => confirmado).then(() => { if (!fondo) throw { code: 'ninguno' }; return f(); }); cola = p.catch(() => {});
    return conLimite(p).catch(e => { throw new Error(MOTIVO[e?.code] ?? 'No se ha podido guardar. Inténtalo de nuevo.'); });
  };
  // Si alguna partida se quedó solo en el navegador, se sube a la cuenta. La copia del navegador no se toca.
  const rescatar = () => {
    let l = {}; try { l = JSON.parse(localStorage.getItem('simulador:partidas') || '{}'); } catch { return; }
    for (const [id, p] of Object.entries(l)) {
      const t = localStorage.getItem('simulador:texto:' + id); if (!t || localStorage.getItem('simulador:subida:' + id)) continue;
      encolar(() => asegurar(id, p, t)).then(() => localStorage.setItem('simulador:subida:' + id, '1')).catch(() => {});
    }
  };
  const asegurar = (id, resumen, texto) => (A.partidas.has(id) ? null : fondo.crear(id, resumen, texto));
  A.guardar = (id, resumen, texto) => encolar(() => asegurar(id, resumen, texto));
  A.anotar = (id, linea, nota, resumen, texto) => encolar(async () => { await asegurar(id, { ...resumen, notas: { [linea]: nota } }, texto) ; await fondo.nota(id, linea, nota); });
  // El resultado se calculó con una versión anterior del lector: se corrige al abrir la partida
  A.corregir = (id, r) => encolar(() => (A.partidas.has(id) ? fondo.resumen(id, r) : null)).catch(() => {});
  // Nombres de mazo puestos a mano: [el mío, el del rival]; vacío = el automático
  A.mazos = (id, m) => encolar(() => (A.partidas.has(id) ? fondo.resumen(id, { mazos: m }) : null));
  A.opciones = o => encolar(() => fondo.opciones({ ...o })).catch(() => {});
  // Recupera una partida de una copia. Las notas que ya había no se tocan.
  A.reponer = (id, resumen, texto) => encolar(async () => {
    const ya = A.partidas.get(id); if (!ya) { await fondo.crear(id, resumen, texto); return true; }
    for (const [l, n] of Object.entries(resumen.notas)) if (!ya.notas?.[l]) await fondo.nota(id, l, n);
    return false;
  });
  A.borrar = id => encolar(() => fondo.borrar(id));
  A.texto = id => conLimite(Promise.resolve(fondo?.texto(id)));
  return A;
}
// Una nota borrada queda como texto vacío, y aquí se descarta
export const notasDe = p => Object.entries(p?.notas ?? {}).filter(([, n]) => n?.t).map(([linea, n]) => ({ linea: +linea, clase: n.c, texto: n.t, jugada: n.j ?? '', arreglado: n.ok === true })).sort((a, b) => a.linea - b.linea);

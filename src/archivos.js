// ARCHIVOS: leer y descargar partidas en .txt. El archivo es el historial tal cual, sin nada añadido.
// Cada historial empieza por la línea «Preparación» (o como se diga en su idioma), así que un texto puede traer varios seguidos.
import { tx } from './idiomas.js';
import { EMPIEZA } from './lector.js';
export function separar(texto) {
  const t = String(texto).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  return t.split(EMPIEZA).map(x => x.trim()).filter(Boolean);
}
// Acepta también archivos guardados con el Bloc de notas en formatos antiguos
export async function abrirArchivo(f) {
  const b = new Uint8Array(await f.arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
export function nombreDe(p) {
  const f = new Date(p.creada), dia = isNaN(f) ? '' : `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')} `;
  return `${dia}${tx('{0} contra {1}', p.yo, p.rival)}`.replace(/[\\/:*?"<>|]/g, '_') + '.txt';
}
// Copia de seguridad: todas las partidas con sus notas en un solo archivo
export const hacerCopia = l => JSON.stringify({ simulador: 'copia', version: 1, partidas: l.map(([p, texto]) => ({ texto, creada: p.creada ?? '', notas: p.notas ?? {}, ...(p.mazos ? { mazos: p.mazos } : {}) })) }, null, 1);
export function leerCopia(t) {
  let d; try { d = JSON.parse(t); } catch { return null; }
  if (d?.simulador !== 'copia' || !Array.isArray(d.partidas)) return null;
  return d.partidas.filter(p => typeof p?.texto === 'string').map(p => ({ texto: p.texto, creada: isNaN(new Date(p.creada)) ? '' : String(p.creada),
    ...(Array.isArray(p.mazos) ? { mazos: [0, 1].map(n => (typeof p.mazos[n] === 'string' ? p.mazos[n].slice(0, 40) : '')) } : {}),
    notas: Object.fromEntries(Object.entries(p.notas && typeof p.notas === 'object' ? p.notas : {}).filter(([l, n]) => /^\d+$/.test(l) && typeof n?.t === 'string' && n.t).map(([l, n]) => [l, { c: ['fallo', 'duda', 'acierto', 'error'].includes(n.c) ? n.c : 'fallo', t: n.t.slice(0, 2000), ...(typeof n.j === 'string' ? { j: n.j.slice(0, 400) } : {}), ...(n.ok === true ? { ok: true } : {}) }])) }));
}
const permiso = globalThis.window?.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
const MOTIVO = { declined: '', rate_limited: 'Espera unos segundos y vuelve a exportar.', host_unavailable: 'Esta aplicación no permite descargar archivos. Abre la página en un navegador.' };
export async function descargar(nombre, texto, tipo = 'text/plain') {
  if (!permiso) {                                        // fuera de claude.ai: descarga normal del navegador
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: `${tipo};charset=utf-8` })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return;
  }
  const d = await permiso; if (!d) throw new Error('Aquí no se pueden descargar archivos. Abre la página en claude.ai desde un navegador.');
  try { await d.save({ filename: nombre, data: texto }); } catch (e) { throw new Error(MOTIVO[e?.code] ?? 'No se ha podido descargar. Inténtalo de nuevo.'); }
}

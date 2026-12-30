// OPCIONES: preferencias de quien usa la página. Aquí solo se guardan y se enseñan en el panel;
// el visor decide qué hacer con cada una.
export const DE_FABRICA = { vel: '1', anim: 'completas', pausa: 'nunca', tema: 'sistema', cartas: 'normal', dibujo: '3d', mueve: true, dudas: true, reales: false, nombre: '', idioma: 'auto' };
const VALE = { vel: ['0.5', '1', '2', '4'], anim: ['completas', 'rapidas', 'no'], pausa: ['nunca', 'turno', 'ko', 'nota'], tema: ['sistema', 'claro', 'oscuro'], cartas: ['normal', 'grande'], dibujo: ['3d', 'pixel'], idioma: ['auto', 'es', 'en', 'ja', 'de'] };
const SITIO = 'simulador:opciones';

// Lo guardado puede venir de una versión anterior: lo que no se entiende vuelve a su valor de fábrica
export function limpiar(o) {
  const r = { ...DE_FABRICA };
  for (const k in VALE) if (VALE[k].includes(o?.[k])) r[k] = o[k];
  for (const k of ['mueve', 'dudas', 'reales']) if (typeof o?.[k] === 'boolean') r[k] = o[k];
  if (typeof o?.nombre === 'string') r.nombre = o.nombre.trim().slice(0, 40);
  return r;
}
export const leerOpciones = () => { try { return limpiar(JSON.parse(localStorage.getItem(SITIO))); } catch { return { ...DE_FABRICA }; } };
export const recordar = o => { try { localStorage.setItem(SITIO, JSON.stringify(o)); } catch { /* sin almacenamiento: valen hasta cerrar la página */ } };

// Une el formulario con las opciones. alCambiar recibe las opciones nuevas y el nombre de la que ha cambiado.
export function crearPanel(form, alCambiar) {
  let o = { ...DE_FABRICA };
  const enseñar = n => {
    o = n;
    for (const e of form.elements) {
      if (!(e.name in DE_FABRICA)) continue;
      if (e.type === 'radio') e.checked = e.value === o[e.name]; else if (e.type === 'checkbox') e.checked = o[e.name]; else if (document.activeElement !== e) e.value = o[e.name];
    }
  };
  form.addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); });
  form.addEventListener('change', e => {
    const c = e.target; if (!(c.name in DE_FABRICA)) return;
    o = limpiar({ ...o, [c.name]: c.type === 'checkbox' ? c.checked : c.value }); alCambiar(o, c.name);
  });
  return { enseñar };
}

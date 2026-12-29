// NOMBRES: algunos historiales dicen qué edición es cada carta, como «(sv6_17) Applin».
// Por dentro se guarda como «Applin|sv6_17», así dos cartas con el mismo nombre no se confunden.
const COD = '[a-z][a-z0-9-]*_\\w+';
const EN_TEXTO = new RegExp(`\\((${COD})\\) `, 'g'), DELANTE = new RegExp(`^\\((${COD})\\) (.+)$`), DETRAS = new RegExp(`\\|${COD}`, 'g');
export const conCodigo = s => { const m = s?.match(DELANTE); return m ? `${m[2]}|${m[1]}` : s; };
export const sinCodigos = t => t.replace(EN_TEXTO, '');
export const soloNombre = c => String(c).replace(DETRAS, '');
// [expansión, número] de una carta, o null. Lo que va detrás del número («_ph») solo cambia el brillo.
export const codigoDe = c => { const m = String(c).split('|')[1]?.match(/^([a-z0-9-]+)_([a-z0-9]+)/i); return m ? [m[1], m[2]] : null; };
// La misma carta. Si una de las dos no lleva código, basta con el nombre.
export const igual = (a, b) => a === b || (a != null && b != null && (!a.includes('|') || !b.includes('|')) && soloNombre(a) === soloNombre(b));

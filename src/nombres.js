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

// --- Otros idiomas: la web guarda sus datos por el nombre español. datos/nombres.json traduce los demás ---
export const plano = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let TABLA = null;
export const ponerNombres = t => { TABLA = t; };
export const hayNombres = () => !!TABLA;
export const enEspanol = c => { const n = soloNombre(c); return TABLA?.[plano(n)] ?? TABLA?.[plano(n.replace(/ \([^)]*\)$/, ''))] ?? n; };   // «Befehl vom Boss (G-Cis)» se busca también sin el paréntesis
// Una Energía, en cualquiera de los idiomas del juego. «Energie-Umschalter» o «Energy Switch» no lo son.
export const esEnergia = c => { const n = soloNombre(c); return /^(Energía|Énergie|Energia|Neoenergia|Néo-Énergie) |[ -]Energ(y|ie)$|^[A-ZÄÖÜ][a-zäöüß]+energie$/.test(n) && !/: |^Scaccia/.test(n); };

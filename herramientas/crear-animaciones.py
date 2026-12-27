# Descarga las animaciones 3D de Pokémon Showdown y las guarda como WebP pequeños.
# Uso: python3 crear-animaciones.py es_en.json lista_ani.html carpeta_gif carpeta_webp indice.json [solo nombres...]
import json, re, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
from PIL import Image, ImageSequence
MAPA, LISTA, GIF, WEBP, IND = sys.argv[1:6]
HAY = set(re.findall(r'([^"/]+)\.gif"', open(LISTA).read()))
REG = {'Alolan': 'alola', 'Galarian': 'galar', 'Hisuian': 'hisui', 'Paldean': 'paldea', 'Origin Forme': 'origin'}
FORMAS = {'Wellspring Mask Ogerpon': 'ogerpon-wellspring', 'Hearthflame Mask Ogerpon': 'ogerpon-hearthflame', 'Cornerstone Mask Ogerpon': 'ogerpon-cornerstone', 'Teal Mask Ogerpon': 'ogerpon', 'Black Kyurem': 'kyurem-black', 'White Kyurem': 'kyurem-white', 'Bloodmoon Ursaluna': 'ursaluna-bloodmoon', 'Wash Rotom': 'rotom-wash', 'Heat Rotom': 'rotom-heat', 'Frost Rotom': 'rotom-frost', 'Fan Rotom': 'rotom-fan', 'Mow Rotom': 'rotom-mow', 'Paldean Tauros': 'tauros-paldeacombat', 'Paldean Wooper': 'wooper-paldea', 'Nidoran♀': 'nidoranf', 'Nidoran♂': 'nidoranm'}
def plano(s): return re.sub(r'[^a-z0-9]', '', s.lower().replace('é', 'e'))
def archivo(en):
    n = re.sub(r"^.*?'s (?=[A-Z])", '', en) if "'s " in en else en
    n = re.sub(r'\b(ex|EX|GX|V|VMAX|VSTAR|V-UNION|BREAK|Tera|Radiant|Origin Forme)\b\.?', '', n).strip()
    n = re.sub(r'\s+', ' ', n)
    if n in FORMAS and FORMAS[n] in HAY: return FORMAS[n]
    m = re.match(r'(?:Mega|Primal) (.+?)( [XYZ])?$', n)
    if m:
        for c in (plano(m[1]) + ('-primal' if n.startswith('Primal') else '-mega') + (m[2] or '').strip().lower(), plano(m[1])):
            if c in HAY: return c
    for r, suf in REG.items():
        if n.startswith(r + ' '):
            for c in (plano(n[len(r):]) + '-' + suf, plano(n[len(r):])):
                if c in HAY: return c
    for c in (plano(n), plano(n.split(' ')[0]), plano(n.split(' ')[-1])):
        if c in HAY: return c
def bajar(a):
    d = f'{GIF}/{a}.gif'
    if not os.path.exists(d): subprocess.run(['curl', '-sSf', '-m', '40', '-o', d, f'https://play.pokemonshowdown.com/sprites/ani/{a}.gif'])
def convertir(a, alto=120, maxf=36):
    d = f'{WEBP}/{a}.webp'
    try:
        im = Image.open(f'{GIF}/{a}.gif'); fr = [(f.convert('RGBA'), f.info.get('duration', 50) or 50) for f in ImageSequence.Iterator(im)]
    except Exception as e: return a, str(e)
    total = sum(x[1] for x in fr); caja = None
    for f, _ in fr:
        b = f.getbbox()
        if b: caja = b if caja is None else (min(caja[0], b[0]), min(caja[1], b[1]), max(caja[2], b[2]), max(caja[3], b[3]))
    if not caja: return a, 'vacío'
    paso = max(1, -(-len(fr) // maxf)); sel = [f for f, _ in fr[::paso]]
    w, h = caja[2] - caja[0], caja[3] - caja[1]; k = min(1, alto / h, 150 / w)
    out = [f.crop(caja).resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS) if k < 1 else f.crop(caja) for f in sel]
    out[0].save(d, save_all=True, append_images=out[1:], duration=max(20, round(total / len(out))), loop=0, quality=62, method=3)
    return a, None
if __name__ == '__main__':
    M = json.load(open(MAPA)); solo = set(sys.argv[6:])
    ind = {es: archivo(en) for es, en in M.items() if not re.search(r'^Energía|Energy', es + en) and (not solo or es in solo)}
    print('sin animación:', sorted(k for k, v in ind.items() if not v))
    ind = {k: v for k, v in ind.items() if v}; A = sorted(set(ind.values())); print(len(ind), 'nombres,', len(A), 'animaciones')
    with ThreadPoolExecutor(6) as ex: list(ex.map(bajar, A))
    with ProcessPoolExecutor() as ex:
        for a, e in ex.map(convertir, [a for a in A if not os.path.exists(f'{WEBP}/{a}.webp')], chunksize=4):
            if e: print('error', a, e)
    json.dump({k: v for k, v in ind.items() if os.path.exists(f'{WEBP}/{v}.webp')}, open(IND, 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)

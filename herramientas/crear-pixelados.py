# Descarga los Pokémon pixelados de Pokémon Showdown (con movimiento si lo hay) y los junta en los mismos paquetes que pokemon/.
# Uso: python3 crear-pixelados.py animaciones.json lista_gen5ani.html carpeta_descargas carpeta_salida
import base64, io, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
from PIL import Image, ImageSequence
IND, LISTA, BAJ, SAL = sys.argv[1:5]
PAQ = json.load(open(IND))['paquetes']
MUEVE = set(re.findall(r'([^"/]+)\.gif"', open(LISTA).read()))
WEB = 'https://play.pokemonshowdown.com/sprites/'
ruta = lambda a: f'{BAJ}/{a}.' + ('gif' if a in MUEVE else 'png')
def bajar(a):
    d = ruta(a)
    if not os.path.exists(d): subprocess.run(['curl', '-sSf', '--retry', '3', '-m', '30', '-o', d, WEB + ('gen5ani/' if a in MUEVE else 'gen5/') + os.path.basename(d)])
def convertir(a, maxf=30):
    try:
        im = Image.open(ruta(a)); fr = [(f.convert('RGBA'), f.info.get('duration', 100) or 100) for f in ImageSequence.Iterator(im)]
        cajas = [b for f, _ in fr if (b := f.getbbox())]; caja = (min(b[0] for b in cajas), min(b[1] for b in cajas), max(b[2] for b in cajas), max(b[3] for b in cajas))
        paso = max(1, -(-len(fr) // maxf)); out = [f.crop(caja) for f, _ in fr[::paso]]; s = io.BytesIO()
        out[0].save(s, 'WEBP', save_all=len(out) > 1, append_images=out[1:], duration=max(20, round(sum(t for _, t in fr) / len(out))), loop=0, lossless=True, quality=60, method=4)
        return a, len(out) > 1, base64.b64encode(s.getvalue()).decode()
    except Exception as e: return a, None, str(e)
if __name__ == '__main__':
    os.makedirs(BAJ, exist_ok=True); os.makedirs(SAL, exist_ok=True)
    with ThreadPoolExecutor(6) as ex: list(ex.map(bajar, PAQ))
    P, fijos, mal = {}, [], []
    with ProcessPoolExecutor() as ex:
        for a, m, b in ex.map(convertir, sorted(PAQ), chunksize=8):
            if m is None: mal.append((a, b)); continue
            P.setdefault(PAQ[a], {})[a] = b
            if not m: fijos.append(a)
    for n, p in P.items(): json.dump(p, open(f'{SAL}/{n}.json', 'w'), indent=0)
    print(len(PAQ) - len(mal), 'pixelados,', len(fijos), 'sin movimiento; fallos:', mal)

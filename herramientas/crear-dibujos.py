# Descarga la ilustración de cada carta que no es Pokémon (TCGdex) y la guarda en paquetes de 12.
# Uso: python3 crear-dibujos.py CARPETA_SIMULADOR CARPETA_TEMPORAL
import base64, io, json, os, re, subprocess, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
sim, tmp = sys.argv[1:3]; os.makedirs(tmp, exist_ok=True)
def baja(u):
    for _ in range(3):
        r = subprocess.run(['curl', '-sSfL', '-m', '30', u], capture_output=True)
        if r.returncode == 0: return r.stdout
cartas = json.load(open(f'{sim}/datos/cartas.json'))
nombres = [n for n, v in cartas.items() if v[0] in ('Objeto', 'Partidario', 'Estadio', 'Herramienta')]
sets = {}
def total(s):
    if s not in sets: sets[s] = json.loads(baja(f'https://api.tcgdex.net/v2/es/sets/{s}') or '{}').get('cardCount', {}).get('official', 0)
    return sets[s]
def busca(n):
    l = json.loads(baja('https://api.tcgdex.net/v2/es/cards?' + urllib.parse.urlencode({'name': 'eq:' + n})) or '[]')
    if not l: l = json.loads(baja('https://api.tcgdex.net/v2/es/cards?' + urllib.parse.urlencode({'name': 'eq:' + n.replace("'", '\u2019')})) or '[]')
    ok = []
    for c in l:
        s, num = c['id'].rsplit('-', 1)
        if c.get('image') and re.match(r'(sv|me)', s) and num.isdigit(): ok.append((int(num) > (total(s) or 999), s, int(num), c['image']))   # la versión normal, no la de arte completo
    return n, (sorted(ok)[0][3] if ok else None)
energias = json.loads(baja('https://api.tcgdex.net/v2/es/cards?category=Energ%C3%ADa&pagination:itemsPerPage=1000') or '[]')
esp = sorted({c['name'] for c in energias if re.match(r'(sv|me)', c['id']) and not re.search(r'Básica', c['name'])})
with ThreadPoolExecutor(8) as ex: urls = dict(ex.map(busca, nombres + esp))
def foto(n):
    u = urls[n]
    if not u: return n, None
    b = baja(u + '/high.webp') or baja(u + '/low.webp')
    if not b: return n, None
    f = os.path.join(tmp, re.sub(r'\W+', '_', n) + '.webp'); open(f, 'wb').write(b); return n, f
with ThreadPoolExecutor(8) as ex: fs = dict(ex.map(foto, urls))
json.dump({'urls': urls, 'archivos': fs}, open(f'{tmp}/lista.json', 'w'), ensure_ascii=False)
print(len(fs), 'cartas;', 'sin imagen:', [n for n, f in fs.items() if not f])

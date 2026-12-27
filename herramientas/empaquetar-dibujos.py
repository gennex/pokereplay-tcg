# Recorta la ilustración de cada carta descargada y crea dibujos/N.json y datos/dibujos.json.
# Uso: python3 empaquetar-dibujos.py CARPETA_SIMULADOR CARPETA_TEMPORAL
import base64, io, json, os, sys
from PIL import Image
sim, tmp = sys.argv[1:3]; os.makedirs(f'{sim}/dibujos', exist_ok=True)
fs = {n: f for n, f in json.load(open(f'{tmp}/lista.json'))['archivos'].items() if f}
# TCGdex deja el tipo en inglés en las Energías especiales; el historial lo escribe en español
TIPOS = {'Grass': 'Planta', 'Fire': 'Fuego', 'Water': 'Agua', 'Lightning': 'Rayo', 'Psychic': 'Psíquica', 'Fighting': 'Lucha', 'Darkness': 'Oscura', 'Metal': 'Metálica'}
def es(n):
    p = n.split(' ')
    return ' '.join([p[0], TIPOS[p[1]], *p[2:]]) if p[0] == 'Energía' and len(p) > 2 and p[1] in TIPOS else n
fs = {es(n): f for n, f in fs.items()}
indice, paq = {}, {}
for i, n in enumerate(sorted(fs)):
    im = Image.open(fs[n]).convert('RGB'); w, h = im.size
    im = im.crop((int(w * .08), int(h * .155), int(w * .92), int(h * .50))); im.thumbnail((420, 420))
    b = io.BytesIO(); im.save(b, 'WEBP', quality=80)
    indice[n] = i // 12; paq.setdefault(i // 12, {})[n] = base64.b64encode(b.getvalue()).decode()
for k, v in paq.items(): json.dump(v, open(f'{sim}/dibujos/{k}.json', 'w'), ensure_ascii=False)
json.dump(indice, open(f'{sim}/datos/dibujos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(indice), 'dibujos en', len(paq), 'paquetes')

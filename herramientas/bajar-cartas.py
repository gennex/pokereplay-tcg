# Descarga de TCGdex los datos de todas las cartas de las series sv y me (y sus expansiones japonesas). Lo usa crear-imagenes.py.
# Uso: python3 bajar-cartas.py CARPETA   (guarda un archivo por expansión e idioma; si se corta, sigue donde estaba)
import json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]; os.makedirs(D, exist_ok=True)
def g(q):
    for n in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request('https://api.tcgdex.net/v2/' + q, headers={'User-Agent': 'curl/8'}), timeout=40) as r: return json.load(r)
        except Exception as e: err = e; time.sleep(1 + n)
    raise SystemExit(f'No responde: {q} {err}')
def corta(c): return {k: c.get(k) for k in ('id', 'image', 'name', 'category', 'illustrator', 'hp', 'types', 'dexId', 'attacks', 'abilities', 'retreat', 'stage', 'trainerType', 'energyType', 'effect', 'rarity', 'regulationMark')}
with ThreadPoolExecutor(12) as ex:
    for l in ('de', 'es', 'en', 'ja'):
        for s in g(l + '/sets'):
            if not re.match(r'(SV|M\d)' if l == 'ja' else r'(sv|me)', s['id']): continue
            f = f"{D}/{l}_{s['id']}.json"
            if os.path.exists(f): continue
            d = g(f"{l}/sets/{s['id']}")
            cartas = [{'id': c['id'], 'image': c.get('image')} for c in d['cards']] if l == 'de' else [corta(c) for c in ex.map(lambda c: g(f"{l}/cards/{urllib.parse.quote(c['id'])}"), d['cards'])]
            json.dump({'id': s['id'], 'oficial': d['cardCount']['official'], 'fecha': d.get('releaseDate'), 'siglas': (d.get('abbreviation') or {}).get('official'), 'cartas': cartas}, open(f + '.tmp', 'w'), ensure_ascii=False); os.rename(f + '.tmp', f)
            print(f, len(cartas), flush=True)

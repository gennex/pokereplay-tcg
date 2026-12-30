# Crea datos/nombres.json: nombre de una carta en otro idioma -> su nombre en español, con la API de TCGdex.
# Une las cartas por su número de colección, que es el mismo en todos los idiomas. Solo guarda las que usa la web.
# Uso: python3 crear-nombres.py ../datos   (repetir cuando salga una expansión, después de crear-cartas.py)
import json, re, subprocess, sys, unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]
# TCGdex deja a veces el tipo en inglés dentro del nombre («Energía Grass Creciente»); el juego lo traduce
TIPOS = {'es': 'Planta Fuego Agua Rayo Psíquica Lucha Oscura Metálica Hada Incolora', 'es-mx': 'Planta Fuego Agua Rayo Psíquica Lucha Oscura Metálica Hada Incolora',
  'fr': 'Plante Feu Eau Électrique Psy Combat Obscurité Métal Fée Incolore', 'de': 'Pflanze Feuer Wasser Elektro Psycho Kampf Finsternis Metall Feen Farblos',
  'it': 'Erba Fuoco Acqua Lampo Psico Lotta Oscurità Metallo Folletto Incolore', 'pt': 'Planta Fogo Água Raios Psíquica Luta Noturna Metálica Fada Incolor'}
INGLES = 'Grass Fire Water Lightning Psychic Fighting Darkness Metal Fairy Colorless'.split()
def g(l):
    for _ in range(3):
        r = subprocess.run(['curl', '-sSf', '-m', '50', f'https://api.tcgdex.net/v2/{l}/cards'], capture_output=True, text=True)
        if r.returncode == 0: break
    else: raise SystemExit('No responde: ' + l + ' ' + r.stderr)
    t, sal = dict(zip(INGLES, TIPOS.get(l.split('-br')[0], '').split())), {}
    for c in json.loads(r.stdout):
        n = (c.get('name') or '').strip().replace('\u2019', "'")
        if re.search('energ|énerg', n, re.I): n = re.sub(r'\b(' + '|'.join(INGLES) + r')\b', lambda m: t.get(m[1], m[1]), n)
        if n: sal[c['id']] = n
    return sal
# La misma forma que «plano» en src/nombres.js
def plano(s): return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))).strip()
otros = ['en', 'fr', 'de', 'it', 'pt', 'pt-br', 'es-mx']
with ThreadPoolExecutor(4) as ex: T = dict(zip(['es'] + otros, ex.map(g, ['es'] + otros)))
conocidas = set(json.load(open(f'{D}/cartas.json'))) | set(json.load(open(f'{D}/dibujos.json'))) | set(json.load(open(f'{D}/animaciones.json'))['nombres'])
votos, formas = defaultdict(Counter), defaultdict(set)
for l in otros:
    suyos = defaultdict(Counter)
    for k, n in T[l].items():
        e = T['es'].get(k)
        if e and (e in conocidas or e.startswith('Energía ')):
            formas[plano(n)].add(n); suyos[plano(n)][e] += 5 if re.match('sv|me', k) else 1
    for n, v in suyos.items(): votos[n][v.most_common(1)[0][0]] += 1
propios = {plano(e) for e in conocidas}
sal = {n: v.most_common(1)[0][0] for n, v in sorted(votos.items()) if n and (n not in propios or formas[n] - {v.most_common(1)[0][0]})}   # «Mew-ex» también, aunque solo cambie el guion
json.dump(sal, open(f'{D}/nombres.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(sal), 'nombres. Iguales en dos idiomas con distinta carta:', [(n, dict(v)) for n, v in votos.items() if len(v) > 1 and n not in propios])

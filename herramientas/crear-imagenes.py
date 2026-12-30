# Crea datos/imagenes.json: dónde está en TCGdex la imagen de cada carta, en español, inglés, alemán y japonés.
# Uso: python3 bajar-cartas.py CARPETA && python3 crear-imagenes.py CARPETA ../datos/imagenes.json   (repetir con cada expansión)
# Las expansiones japonesas son otras y llevan otros números. Una carta japonesa solo se da por igual si coinciden
# ilustrador, PS, tipo, ataques, retirada y número de Pokédex; en las que no son Pokémon, si la pareja de nombres es la única posible.
import glob, json, os, re, sys
from collections import Counter, defaultdict
D, SAL = sys.argv[1:3]
S = defaultdict(dict)
for f in glob.glob(D + '/*.json'):
    l, s = os.path.basename(f)[:-5].split('_', 1); S[l][s] = json.load(open(f))
def juego(i): m = re.match(r'([a-z]+)(\d*)(?:\.(\w+))?$', i); return m[1] + (str(int(m[2])) if m[2] else '') + (f'-{m[3]}' if m[3] else '')
num = lambda c: c['id'].rsplit('-', 1)[1]
def secreta(c, d): n = num(c); return n.isdigit() and bool(d['oficial']) and int(n) > d['oficial']
limpio = lambda t: re.sub(r'[×x*]', '×', str(t or '')).replace('−', '-').strip()
pokemon = lambda c: c['category'] in ('Pokemon', 'Pokémon')
def firma(c):                                                       # lo que no depende del idioma
    return (c['hp'], tuple(c['types'] or []), c['retreat'] or 0, len(c['abilities'] or []), tuple((tuple(a.get('cost') or []), limpio(a.get('damage'))) for a in c['attacks'] or []))
ilus = lambda c: re.sub(r'\W', '', (c['illustrator'] or '')).lower()
en = {c['id']: (c, s, d) for s, d in S['en'].items() for c in d['cartas']}
ja = {c['id']: (c, s, d) for s, d in S['ja'].items() for c in d['cartas'] if c.get('image')}
grupos = defaultdict(list)
for i, (c, s, d) in ja.items():
    if pokemon(c) and ilus(c): grupos[firma(c), ilus(c)].append(i)
par, votos = {}, Counter()
orden = lambda i: (ja[i][2]['fecha'] or '9', i)
for i, (c, s, d) in en.items():
    if not pokemon(c) or not ilus(c) or not c['dexId']: continue
    l = grupos.get((firma(c), ilus(c)), []); m = [x for x in l if secreta(*ja[x][::2]) == secreta(c, d)]
    m = [x for x in m if not ja[x][0]['dexId'] or ja[x][0]['dexId'] == c['dexId']]
    if len({ja[x][0]['name'] for x in l if not ja[x][0]['dexId'] or ja[x][0]['dexId'] == c['dexId']}) > 1: continue            # dos Pokémon distintos con los mismos números
    if m: par[i] = min(m, key=orden); votos.update({(s, ja[x][1]) for x in m})
# Las demás: ilustrador y clase, en expansiones que ya comparten Pokémon
clase = lambda c: (c['category'][:3], (c['trainerType'] or c['energyType'] or '').lower())
nombres, rev = defaultdict(Counter), defaultdict(Counter)
otras = [i for i, (c, *_) in en.items() if not pokemon(c) and ilus(c)]; jotras = [i for i, (c, *_) in ja.items() if not pokemon(c) and ilus(c)]
def candidatas(i):
    c, s, d = en[i]; return [j for j in jotras if votos[s, ja[j][1]] >= 5 and ilus(ja[j][0]) == ilus(c) and clase(ja[j][0]) == clase(c) and secreta(*ja[j][::2]) == secreta(c, d)]
cand = {i: candidatas(i) for i in otras}; al = defaultdict(set)
for i, l in cand.items():
    for j in l: al[j].add(en[i][0]['name'])
for i, l in cand.items():
    if len({ja[j][0]['name'] for j in l}) == 1 and all(len(al[j]) == 1 for j in l): nombres[en[i][0]['name']][ja[l[0]][0]['name']] += 1; rev[ja[l[0]][0]['name']][en[i][0]['name']] += 1
for _ in range(4):                                                   # por descarte: lo ya emparejado deja de ser candidato
    fijo = {n: v.most_common(1)[0][0] for n, v in nombres.items() if len(v) == 1 and len(rev[next(iter(v))]) == 1}; usados = set(fijo.values())
    for i, l in cand.items():
        n = en[i][0]['name']
        if n in fijo: continue
        q = [j for j in l if ja[j][0]['name'] not in usados and all(x == n or x in fijo for x in al[j])]
        if len({ja[j][0]['name'] for j in q}) == 1: x = ja[q[0]][0]['name']; nombres[n][x] += 1; rev[x][n] += 1
fijo = {n: next(iter(v)) for n, v in nombres.items() if len(v) == 1 and len(rev[next(iter(v))]) == 1}
fijo.update(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nombres-en-ja.json'))))   # las que no salen solas, traducidas y revisadas a mano
sinPar = [n for n in fijo.values() if not any(ja[j][0]['name'] == n for j in jotras + list(ja))]
if sinPar: raise SystemExit(f'No existen en japonés: {sinPar}')
porNombre = defaultdict(list)
for i, (c, s, d) in ja.items(): porNombre[c['name']].append(i)
for i, (c, s, d) in en.items():
    if pokemon(c) or c['name'] not in fijo: continue
    l = porNombre[fijo[c['name']]]; l = [j for j in l if clase(ja[j][0])[0] == clase(c)[0]]
    if l: par[i] = min(l, key=lambda j: (secreta(*ja[j][::2]) != secreta(c, d), ilus(ja[j][0]) != ilus(c), orden(j)))
# Pokémon sin la misma ilustración en japonés: vale la misma carta con otro dibujo, si no hay ninguna otra con esos números
gen, gja = defaultdict(list), defaultdict(list); movs = lambda c: tuple(a['name'] for a in (c['abilities'] or []) + (c['attacks'] or []) if a.get('name'))
for o, g in ((en, gen), (ja, gja)):
    for i, (c, *_) in o.items():
        if pokemon(c) and c['dexId']: g[firma(c), tuple(c['dexId'])].append(i)
otro = 0
for k, l in gen.items():
    q = gja.get(k, [])
    if not q or len({(en[i][0]['name'], movs(en[i][0])) for i in l}) != 1 or len({(ja[j][0]['name'], movs(ja[j][0])) for j in q}) != 1: continue
    for i in l:
        if i not in par: otro += 1; par[i] = min(q, key=lambda j: (secreta(*ja[j][::2]) != secreta(*en[i][::2]), orden(j)))
print('con otro dibujo:', otro)
sets = {}
for s, d in sorted(S['en'].items()):
    im = {l: {c['id']: c['image'] for c in S[l].get(s, {'cartas': []})['cartas'] if c.get('image')} for l in ('es', 'en', 'de')}
    todas = [c['id'] for c in d['cartas']]; una = next((u for l in im.values() for u in l.values()), None)
    if not una: continue
    r = una.split('.net/')[1].split('/'); assert r[2] == s, una
    for l in im:
        for i, u in im[l].items(): assert u == f'https://assets.tcgdex.net/{l}/{r[1]}/{s}/{num({"id": i})}', u
    sets[juego(s)] = {'r': f'{r[1]}/{s}', 'cifras': len(num({'id': todas[0]})), 'falta': {l: [int(num({'id': i})) for i in todas if i not in im[l]] for l in im},
        'ja': {str(int(num({'id': i}))): '/'.join(ja[par[i]][0]['image'].split('/')[4:]) for i in todas if i in par}}
# Energías básicas corrientes: TCGdex no tiene su imagen en las expansiones sve y mee. Vale la misma Energía de otra expansión.
JA_E = ['SV2D/099', 'SV3/141', 'SV2P/099', 'SV1V/108', 'SV2a/210', 'SV1S/108', 'SV4K/095', 'SV4M/095']
energias = {n: {**{l: f'{l}/swsh/swsh12.5/{152 + i}' for l in ('es', 'en', 'de')}, 'ja': 'ja/SV/' + JA_E[i]} for i, n in enumerate(['Planta', 'Fuego', 'Agua', 'Rayo', 'Psíquica', 'Lucha', 'Oscura', 'Metálica'])}
# Historiales sin códigos: por nombre. Un Pokémon con versiones distintas solo sale si sus ataques aclaran cuál es.
por = defaultdict(lambda: defaultdict(list))
for s, d in S['es'].items():
    if juego(s) not in sets: continue
    for c in d['cartas']:
        n = c['name'].replace('\u2019', "'").strip()
        for a, b in {'Grass': 'Planta', 'Fire': 'Fuego', 'Water': 'Agua', 'Lightning': 'Rayo', 'Psychic': 'Psíquica', 'Fighting': 'Lucha', 'Darkness': 'Oscura', 'Metal': 'Metálica'}.items(): n = re.sub(rf'^Energía {a}\b', f'Energía {b}', n)   # TCGdex deja el tipo en inglés
        if juego(s) in ('sve', 'mee') or re.match(r"Energía (Planta|Fuego|Agua|Rayo|Psíquica|Lucha|Oscura|Metálica)( Básica)?$", n): continue   # las Energías básicas corrientes no tienen imagen
        fr = tuple(sorted({a['name'] for a in (c['attacks'] or []) + (c['abilities'] or []) if a.get('name')}))
        por[n][(c['hp'], tuple(c['types'] or []), fr) if pokemon(c) else ()].append((not (c.get('image') or c['id'] in en and en[c['id']][0].get('image')), secreta(c, d), s in ('svp', 'mep'), c['id'] not in par, d['fecha'] or '9', c['id'], juego(s)))   # la edición corriente antes que las especiales y las promocionales
sal = {}
for n, v in sorted(por.items()):
    f = []
    for k, l in v.items():
        b = min(l)
        if not b[0]: f.append([b[6], int(num({'id': b[5]}))] + ([list(k[2])] if len(v) > 1 else []))
        elif len(v) > 1: f.append([None, 0, list(k[2])])             # existe otra versión sin imagen: también cuenta para dudar
    if any(x[0] for x in f): sal[n] = f
json.dump({'sets': sets, 'energias': energias, 'nombres': sal}, open(SAL, 'w'), ensure_ascii=False, separators=(',', ':'))
tot = Counter(); con = Counter(); sin = []
for i, (c, s, d) in en.items(): k = 'pk' if pokemon(c) else 'otra'; tot[k] += 1; con[k] += i in par
print(con, tot, os.path.getsize(SAL)); print('sin pareja de nombre:', sorted({en[i][0]['name'] for i in otras} - set(fijo)))
json.dump(fijo, open(D + '/../parejas.json', 'w'), ensure_ascii=False, indent=0)

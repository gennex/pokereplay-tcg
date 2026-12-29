# Crea datos/cartas.json (nombre -> tipo y PS) con la API de TCGdex, para las series sv y me.
# y datos/codigos.json (código de la carta -> tipo y PS exactos, y siglas de cada expansión).
# Uso: python3 crear-cartas.py ../datos/cartas.json ../datos/codigos.json   (repetir cuando salga una expansión)
import json, re, subprocess, sys, urllib.parse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
B = 'https://api.tcgdex.net/v2/es/'
def g(q):
    for _ in range(3):
        r = subprocess.run(['curl', '-sSf', '-m', '40', B + q], capture_output=True, text=True)
        if r.returncode == 0: return json.loads(r.stdout)
    raise SystemExit('No responde: ' + q + ' ' + r.stderr)
val = lambda k, v: 'cards?' + urllib.parse.urlencode({k: v})
tipos, pss, clases = g('types'), g('hp'), g('trainer-types')
trabajos = [('t', t, val('types', t)) for t in tipos] + [('h', h, val('hp', f'eq:{h}')) for h in pss] + [('c', c, val('trainerType', c)) for c in clases]
with ThreadPoolExecutor(6) as ex: res = list(ex.map(lambda x: g(x[2]), trabajos))
D = defaultdict(lambda: {'ids': [], 't': set(), 'h': set(), 'c': set()})
for (k, v, _), cartas in zip(trabajos, res):
    print(k, v, len(cartas), file=sys.stderr)
    for c in cartas:
        if re.match(r'(sv|me|30th)', c['id']): D[c['name'].replace('\u2019', "'").strip()][k].add(v); (k == 't') and D[c['name'].replace('\u2019', "'").strip()]['ids'].append(c['id'])
# Los historiales nuevos dicen qué carta es: (sv8-5_174) es la 174 de sv08.5. Se guarda como sets[sv8-5].cartas[174]
porId = defaultdict(dict)
for (k, v, _), cartas in zip(trabajos, res):
    for c in cartas:
        if k != 'c' and re.match(r'(sv|me)', c['id']): porId[c['id']][k] = v
def juego(ident): m = re.match(r'([a-z]+)(\d*)(?:\.(\w+))?$', ident); return m[1] + (str(int(m[2])) if m[2] else '') + (f'-{m[3]}' if m[3] else '')
sets = {}
for x in g('sets'):
    if re.match(r'(sv|me)', x['id']): sets[x['id']] = {'siglas': (g('sets/' + x['id']).get('abbreviation') or {}).get('official'), 'cartas': {}}
for i, d in sorted(porId.items()):
    s, n = i.rsplit('-', 1)
    if 't' in d and s in sets: sets[s]['cartas'][n.lstrip('0')] = [d['t'], int(d['h']) if 'h' in d else None]
json.dump({juego(s): d for s, d in sets.items()}, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
sal = {}
for n in sorted(D):
    d = D[n]
    if d['c'] and not d['t']: sal[n] = [sorted(d['c'])[0]]
    elif d['t']: sal[n] = [sorted(d['t'])[0] if len(d['t']) == 1 else None] + ([next(iter(d['h']))] if len(d['h']) == 1 else [])
# Si un nombre tiene cartas distintas, se guardan tipo y PS por ataque o habilidad: así la partida aclara cuál es.
dudas = [n for n in sal if D[n]['t'] and (len(D[n]['t']) > 1 or len(D[n]['h']) > 1)]
def detalle(n):
    m = defaultdict(set)
    for i in sorted(set(D[n]['ids'])):
        c = g('cards/' + urllib.parse.quote(i))
        for a in (c.get('attacks') or []) + (c.get('abilities') or []):
            if a.get('name'): m[a['name']].add(((c.get('types') or [None])[0], c.get('hp')))
    return {a: list(next(iter(v))) for a, v in m.items() if len(v) == 1}
with ThreadPoolExecutor(8) as ex:
    for n, m in zip(dudas, ex.map(detalle, dudas)):
        if m: sal[n] = [sal[n][0], sal[n][1] if len(sal[n]) > 1 else None, m]
json.dump(sal, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(sal), file=sys.stderr)

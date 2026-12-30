# Crea src/frases.js: las frases con las que Pokémon TCG Live escribe el historial, en sus siete idiomas.
# Son textos del propio juego, sacados del paquete @dierkens.dev/ptcgl-battle-log-parser (cdierkens y PokeDojo).
# Uso: npm pack @dierkens.dev/ptcgl-battle-log-parser && tar xzf *.tgz && python3 crear-frases.py package/dist/templates ../src/frases.js
import json, re, sys
L = {'es': 'es', 'la': 'es_la', 'en': 'en', 'fr': 'fr', 'de': 'de', 'it': 'it', 'pt': 'ptbr'}
T = {l: json.load(open(f'{sys.argv[1]}/blog-templates.{f}.json')) for l, f in L.items()}
FUERA = re.compile(r'damage_detail|battle_log|condition_(?!damage)|export_copied|^gx_|hidden|paper|rock|scissors|settings|vstar|unspecified|_an?_a(bility|ction|ttack)$|loc_an_|another|battle_draw')
DENTRO = {'blog_loc_damage_detail_count_benched', 'blog_loc_damage_detail_count_benched_s', 'blog_loc_damage_detail_count_cards_in_hand', 'blog_loc_damage_detail_count_cards_in_hand_s'}
# Huecos: J jugador, N número, lo demás texto. El número del final distingue los que se repiten.
def hueco(n): return 'J' if re.search('player', n, re.I) and not re.search('card', n, re.I) or n == 'opponentName' else 'N' if n.startswith('num') and n != 'numMulligans' else 'T'
sal = {}
for k in T['en']:
    if FUERA.search(k) and k not in DENTRO: continue
    nombres = sorted(T['es'][k]['placeholders'])
    corto = {n: hueco(n) + str(i) for i, n in enumerate(nombres)}
    fila = [re.sub(r'<[^>]*>', '', re.sub(r'\[(\w+)\]', lambda m: '{' + corto[m[1]] + '}', T[l][k]['template'])).strip() for l in L]
    if fila not in sal.values(): sal[re.sub('^blog_loc_', '', k)] = fila
with open(sys.argv[2], 'w') as f:
    f.write('// FRASES del historial en cada idioma del juego: [' + ', '.join(L) + ']. {J0} es un jugador, {N0} un número y {T0} otro texto.\n')
    f.write('// Son textos de Pokémon TCG Live. Este archivo sale de herramientas/crear-frases.py: no editar a mano.\n')
    f.write("export const LENGUAS = " + json.dumps(list(L)).replace('"', "'") + ";\nexport const FRASES = {\n")
    for k, v in sal.items(): f.write(f'  {k}: {json.dumps(v, ensure_ascii=False)},\n')
    f.write('};\n')
print(len(sal), 'frases')

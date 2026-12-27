# Junta las animaciones de 8 en 8, por orden de Pokédex, para que la web cargue solo las que usa.
# Uso: python3 empaquetar.py pokedex.json carpeta_webp nombres.json carpeta_paquetes animaciones.json
import base64, json, re, sys, os
DEX, WEBP, NOM, SAL, IND = sys.argv[1:6]
dex = {re.sub(r'[^a-z0-9]', '', k): v['num'] for k, v in json.load(open(DEX)).items() if 'num' in v}
num = lambda s: (dex.get(s.replace('-', '')) or dex.get(s.split('-')[0]) or 9999, s)
S = sorted((f[:-5] for f in os.listdir(WEBP) if f.endswith('.webp')), key=num); os.makedirs(SAL, exist_ok=True); p = {}
print('sin número:', [s for s in S if num(s)[0] == 9999])
for k in range(0, len(S), 8):
    n = k // 8
    json.dump({s: base64.b64encode(open(f'{WEBP}/{s}.webp', 'rb').read()).decode() for s in S[k:k + 8]}, open(f'{SAL}/{n}.json', 'w'), indent=0)
    p.update({s: n for s in S[k:k + 8]})
json.dump({'nombres': json.load(open(NOM)), 'paquetes': p}, open(IND, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n + 1, 'paquetes')

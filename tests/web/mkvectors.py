"""Generate KeymanWeb test vectors: random key sequences and the text the macOS layout types.

Usage: mkvectors.py <out dir>   (writes <out dir>/tests.json; run by scripts/build-web.sh)
"""
import json, random, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
sys.path.insert(0, os.path.join(ROOT, 'tests'))
import keylayout as KL, to_keyman as TK, verify as V
S=sys.argv[1]
os.makedirs(S,exist_ok=True)
VK={'K_SPACE':(32,'Space'),'K_COLON':(186,'Semicolon'),'K_EQUAL':(187,'Equal'),'K_COMMA':(188,'Comma'),'K_HYPHEN':(189,'Minus'),'K_PERIOD':(190,'Period'),'K_SLASH':(191,'Slash'),'K_BKQUOTE':(192,'Backquote'),'K_LBRKT':(219,'BracketLeft'),'K_BKSLASH':(220,'Backslash'),'K_RBRKT':(221,'BracketRight'),'K_QUOTE':(222,'Quote'),'K_oE2':(226,'IntlBackslash'),'K_NPSTAR':(106,'NumpadMultiply'),'K_NPPLUS':(107,'NumpadAdd'),'K_NPMINUS':(109,'NumpadSubtract'),'K_NPDOT':(110,'NumpadDecimal'),'K_NPSLASH':(111,'NumpadDivide')}
for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ': VK['K_'+c]=(ord(c),'Key'+c)
for d in range(10): VK[f'K_{d}']=(48+d,f'Digit{d}'); VK[f'K_NP{d}']=(96+d,f'Numpad{d}')
LAYOUTS={'bharati':os.path.join(ROOT,'layouts','bharati.keylayout'),'sharada':os.path.join(ROOT,'build','sharada.keylayout')}
out={}
for kid in ['bharati','sharada']:
    kb=KL.load(LAYOUTS[kid]); rules=TK.build_rules(kb)
    rng=random.Random(7); codes=sorted(TK.MAC_TO_VK); tests=[]
    combos=[(False,False,False)]*6+[(True,False,False)]*3+[(False,True,False),(False,False,True),(True,False,True)]
    while len(tests)<800:
        seq=[(rng.choice(codes),)+rng.choice(combos) for _ in range(rng.randint(1,8))]
        if any(V._unmapped(kb,rules,k) for k in seq): continue
        tests.append({'keys':[[*VK[TK.MAC_TO_VK[c]],s,cp,o] for c,s,cp,o in seq],'expect':V.mac_type(kb,seq),'model':V.keyman_type(rules,seq)})
    out[kid]=tests
json.dump(out,open(S+'/tests.json','w'),ensure_ascii=False)
print({k:(len(v), sum(t['expect']!=t['model'] for t in v)) for k,v in out.items()}, '(count, model mismatches)')

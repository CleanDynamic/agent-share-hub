# CS-16: search the built bundle for out words in string literals. Run after `npm run build`:
#   python3 -I design/audits/connected/scan-bundle.py dist/assets
import re, os, sys, collections
ROOT=sys.argv[1]
WORDS=["proof","evidence","reproduction","reproductions","reproduced","re-confirm","reconfirm","still works","verified","completeness","streak","badge","badges","trophy","trophies","bounty","bounties","reward","rewards","prize","donate","donation","maker","makers","publish","published","publishing","anatomy"]
wre=re.compile(r"(?<![\w-])("+"|".join(re.escape(w) for w in sorted(WORDS,key=len,reverse=True))+r")(?![\w-])",re.I)
strre=re.compile(r'"((?:[^"\\\n]|\\.){3,200})"|`((?:[^`\\]|\\.){3,200})`')
hits=collections.Counter()
for f in sorted(os.listdir(ROOT)):
  if not f.endswith(".js"): continue
  src=open(os.path.join(ROOT,f),encoding="utf-8",errors="ignore").read()
  for m in strre.finditer(src):
    s=m.group(1) or m.group(2)
    if not re.match(r"[A-Z]",s): continue   # on-screen text starts with a capital
    if re.search(r"[{};=]|https?:|\\n|select |insert ",s): continue
    if wre.search(s): hits[s]+=1
for s,n in sorted(hits.items()): print(f"{n}\t{s}")

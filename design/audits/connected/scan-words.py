# CS-00: the scanner behind table 7 of inventory.md. Run: python3 -I design/audits/connected/scan-words.py src
import re, os, sys, collections
ROOT=sys.argv[1]
WORDS=["proof","evidence","run","runs","ran","reproduction","reproductions","reproduced","re-confirm","reconfirm","re-confirmed","still works","verified","score","completeness","xp","level","levels","streak","badge","badges","trophy","trophies","challenge","challenges","bounty","bounties","reward","rewards","prize","tip","tips","donate","donation","price","earn","earned","maker","makers","publish","published","publishing","anatomy","topic","topics"]
wre=re.compile(r"(?<![\w-])("+"|".join(re.escape(w) for w in sorted(WORDS,key=len,reverse=True))+r")(?![\w-])",re.I)
strre=re.compile(r'"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|\'((?:[^\'\\\n]|\\.)*)\'')
jsxre=re.compile(r">([^<>{}\n]*[A-Za-z][^<>{}\n]*)<")
copyre=re.compile(r"^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*COPY[A-Z0-9_]*)\b")
out=[]
for d,_,fs in os.walk(ROOT):
  if any(x in d for x in ("/dev","__tests__","/integrations","/content/legal")): continue
  for f in fs:
    if not re.search(r"\.(tsx?)$",f) or re.search(r"\.(test|spec|fixtures)\.",f): continue
    p=os.path.join(d,f); lines=open(p,encoding="utf-8").read().split("\n")
    cur=None; depth=0; incomment=False
    for i,l in enumerate(lines,1):
      s=l.strip()
      m=copyre.match(l)
      if m: cur=m.group(1); depth=0
      if cur: depth+=l.count("{")-l.count("}")
      if incomment:
        if "*/" in s: incomment=False
        continue
      if s.startswith("/*") and "*/" not in s: incomment=True; continue
      if s.startswith("//") or s.startswith("*") or s.startswith("/*") or s.startswith("import ") : 
        if cur and depth<=0 and not m: cur=None
        continue
      code=re.sub(r"//.*$","",l)
      cands=[]
      for sm in strre.finditer(code):
        t=next(g for g in sm.groups() if g is not None)
        t=re.sub(r"\$\{[^}]*\}"," ",t)
        # on-screen-ish: has a space or starts uppercase, not a key/testid/path
        if not (" " in t or re.match(r"[A-Z][a-z]",t)): continue
        if re.search(r"(data-testid|queryKey|\.from\(|select\(|eq\(|kind ===|type ===|import\()",code[max(0,sm.start()-25):sm.start()]): continue
        cands.append(t)
      cands+= [m2.group(1) for m2 in jsxre.finditer(code)]
      for t in cands:
        for wm in wre.finditer(t):
          out.append((p,i,wm.group(1).lower(),cur or "",t.strip()[:110]))
      if cur and depth<=0 and not m: cur=None
for r in out: print("\t".join(map(str,r)))

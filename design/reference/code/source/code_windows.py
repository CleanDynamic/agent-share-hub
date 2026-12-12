import sys, html as H, json
import os; sys.path.insert(0,os.path.join(os.path.dirname(__file__),'../../step-windows/source'))
from proposed import *
GREEN_BG="#16301F"; RED_BG="#3A1F18"; RED="#F0997B"
def smart(n): return f'<div style="display:flex;justify-content:center"><span style="height:32px;display:inline-flex;align-items:center;padding:0 16px;border-radius:6px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(13,500)}">Hide {n} optional</span></div>'
def hide(): return f'<span style="{s(13,500,LB)}">Hide</span>'
def osec(title, body, count=None):
    c=f'<span style="{s(13,400,LB)}">· {count}</span>' if count is not None else ''
    return f'<section style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:baseline"><h4 style="margin:0;display:flex;gap:6px;align-items:baseline;{s(17,500)}">{title}{c}</h4>{hide()}</div>{body}</section>'
def choice_grid(opts,on):
    cells="".join(f'<span style="display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:6px;background:{"#323833" if a==on else CTL};box-shadow:inset 0 0 0 1px {EDGE if a==on else "transparent"}"><span style="{s(15,500)}">{a}</span><span style="{s(13,400,LB)}">{b}</span></span>' for a,b in opts)
    return f'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">{cells}</div>'
def q(label, inner, hint=None):
    h=f'<span style="{s(13,400,LB)}">{hint}</span>' if hint else ''
    return f'<div style="display:flex;flex-direction:column;gap:8px"><label style="{s(13,500,T2)}">{label}</label>{inner}{h}</div>'
def editor(lines, ro=False):
    rows="".join(f'<div style="display:grid;grid-template-columns:28px 1fr;gap:12px"><span style="{s(12,400,"#5A615C",lh=20,fam=MONO)};text-align:right">{i+1}</span><span style="{s(13,400,TX,lh=20,fam=MONO)};white-space:pre">{H.escape(l)}</span></div>' for i,l in enumerate(lines))
    edge = "transparent" if ro else EDGE
    return f'<div style="padding:8px 12px 8px 4px;border-radius:6px;background:{WELL};box-shadow:inset 0 0 0 1px {edge};overflow-x:auto">{rows}</div>'
def diff(lines):
    out=""
    for k,l in lines:
        bg = GREEN_BG if k=="+" else RED_BG if k=="-" else "transparent"
        col = ACC if k=="+" else RED if k=="-" else T2
        out+=f'<div style="display:grid;grid-template-columns:16px 1fr;gap:8px;background:{bg};padding:0 8px"><span style="{s(13,400,col,lh=20,fam=MONO)}">{k if k!=" " else ""}</span><span style="{s(13,400,TX if k!=" " else T2,lh=20,fam=MONO)};white-space:pre">{H.escape(l)}</span></div>'
    return f'<div style="padding:8px 0;border-radius:6px;background:{WELL};overflow-x:auto">{out}</div>'
def scan(): return f'<p style="margin:0;{s(13,400,LB)}">No supported secret patterns found. Other private information may still be present.</p>'
def textlinks(*a): return '<div style="display:flex;gap:16px;flex-wrap:wrap">'+"".join(f'<span style="{s(13,500,T2)};text-decoration:underline;text-underline-offset:3px">{x}</span>' for x in a)+'</div>'
def made_rows(): return kv([("Harness","Claude Code · from Session 1",False),("Model","Opus 5.5 · from Session 1",False),("Prompt","Step 7 · Add a search box",False),("Changed after the AI wrote it?","Not recorded",True)],key=150,builder=True)
SEARCH=["import { useState } from 'react';","","export function Search({ items }: Props) {","  const [text, setText] = useState('');","  const shown = items.filter((i) =>","    i.name.toLowerCase().includes(text.toLowerCase()));","  return <input value={text} onChange={(e) => setText(e.target.value)} />;","}"]

# A. adding, paste
def code_new():
    src = q("Where is the code from?", choice_grid([("Paste code","Type or paste it here"),("Upload files","Text files, kept together in this step"),("Earlier step","A file a step in this build made"),("Repository file","A file at a fixed version"),("Describe without sharing code","Say what it did; readers can't copy it")],"Paste code"))
    purpose = q("What does this code do in your build?", f'<div style="min-height:32px;box-sizing:border-box;padding:5px 12px;border-radius:6px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(15,400)}">Adds a search box that filters the product list</div>')
    what = q("What are you sharing?", seg(["Whole file","Part of a file","Changes to a file","Not sure"],"Whole file",wrap=True))
    codeb = section("Code","8 lines", editor(SEARCH)+scan())
    lang = kv([("Language","TypeScript · suggested from the code",False)],key=96,builder=True)
    made = section("How it was made",None, made_rows())
    req = src+purpose+what+codeb+'<div style="margin-top:-20px">'+lang+'</div>'+made
    opt = osec("Use this code", kv([("File name and location","Not recorded",True),("What else does it need?","Not recorded",True),("How did you use it?","Not recorded",True),("What happened when you used it?","Not recorded",True)],key=150,builder=True))
    opt += osec("Source and permissions", kv([("Based on","Not recorded",True),("Saved in","Not recorded",True),("Licence","Not recorded",True),("Credit to keep","Not recorded",True)],key=150,builder=True))
    opt += osec("Outputs", f'<p style="margin:0;{s(15,400,LB)}">Not used by a later step yet</p>', count=0)
    return window(header("Add code · Step 8","New code","Session 1 · Claude Code"), req+smart(3)+opt, footer("Ready to add","Add",filled=True))
# B. editing, changes to an earlier file
def code_changes():
    src = q("Where is the code from?", seg(["Paste","Upload","Earlier step","Repository file","Not shared"],"Earlier step",wrap=True)+relrows([("Search.tsx",F4,"From Step 6","Code",None)],builder=True))
    purpose = field("What does this code do in your build?","Keeps the search text after the page refreshes")
    what = q("What are you sharing?", seg(["Whole file","Part of a file","Changes to a file","Not sure"],"Changes to a file",wrap=True))
    earlier = q("What happens to the earlier file?", seg(["Replaces it","Adds to it","A separate copy"],"Replaces it"))
    d=[(" ","export function Search({ items }: Props) {"),("-","  const [text, setText] = useState('');"),("+","  const [text, setText] = useState(() =>"),("+","    localStorage.getItem('search') ?? '');"),("+","  useEffect(() => localStorage.setItem('search', text), [text]);"),(" ","  const shown = items.filter((i) =>")]
    codeb = section("Code","+3 −1", seg(["Changes","Resulting code"],"Changes")+diff(d)+textlinks("Show more surrounding code","Copy resulting code","Copy changes · patch")+scan())
    lang = kv([("Language","TypeScript · read from the file name",False),("File","src/Search.tsx · from Step 6",False)],key=96,builder=True)
    made = section("How it was made",None, kv([("Harness","Claude Code · from Session 1",False),("Model","Opus 5.5 · from Session 1",False),("Prompt","Step 7 · Remember the search",False),("Changed after the AI wrote it?","Changed by a person",False),("What changed?","Renamed the storage key",False)],key=150,builder=True))
    outs = section("Outputs",1, relrows([("Search.tsx",F4,"Used in Step 9","Code","version 2")],builder=True))
    req = src+purpose+what+earlier+codeb+'<div style="margin-top:-20px">'+lang+'</div>'+made+outs
    opt = osec("Use this code", kv([("What else does it need?","Not recorded",True),("How did you use it?","Not recorded",True),("What happened when you used it?","Not recorded",True)],key=150,builder=True))
    opt += osec("Source and permissions", kv([("Licence","Not recorded",True),("Credit to keep","Not recorded",True)],key=150,builder=True))
    return window(header("8 · Code","Keep the search text after refreshing","Session 1 · Claude Code · 2 Nov 2026 · Step 8 of 9"), req+smart(2)+opt, footer("Saved · just now","Done"))
# C. not shared
def code_private():
    src = q("Where is the code from?", seg(["Paste","Upload","Earlier step","Repository file","Not shared"],"Not shared",wrap=True))
    purpose = field("What did this code do in your build?","Matches customer records across the two systems")
    why = q("Why isn't the code shared?", seg(["Private project","Personal or customer data","Permission unclear","Other","Prefer not to say"],"Private project",wrap=True))
    note_ = f'<p style="margin:0;padding:8px 12px;border-radius:6px;background:{WELL};{s(13,400,T2)}">Readers see what it did and how it was made. They can\'t copy it or rebuild from it.</p>'
    made = section("How it was made",None, made_rows())
    opt = osec("Use this code", kv([("Language","Not recorded",True),("What else does it need?","Not recorded",True)],key=150,builder=True))
    return window(header("6 · Code","Match customer records","Session 1 · Claude Code · 2 Nov 2026 · Step 6 of 9"), src+purpose+why+note_+made+smart(1)+opt, footer("Saved · just now","Done"))
# D. reader
def code_reader():
    top = f'<p style="margin:0;{s(15,400,T2)}">Whole file · src/Search.tsx · TypeScript</p>'+gaps("Not recorded: what it needs · licence")
    codeb = section("Code","8 lines", editor(SEARCH,ro=True), action="Copy")
    use = section("Use this code",None, kv([("File name and location","src/Search.tsx",False),("What else does it need?","Not recorded",True),("How did you use it?","Imported on the products page",False),("What happened when you used it?","Filtered 120 products as you type",False)],key=150))
    made = section("How it was made",None, kv([("Harness","Claude Code",False),("Model","Opus 5.5",False),("Prompt","Step 7 · Add a search box",False),("Changed after the AI wrote it?","Used without changes",False)],key=150))
    perm = section("Source and permissions",None, kv([("Licence","Not recorded",True),("Saved in","owner/shop · commit 4f2a91c",False)],key=150))
    outs = section("Outputs",1, relrows([("Search.tsx",F4,"Used in Steps 8 and 9","Code",None)]))
    return window(header("7 · Code","Add a search box that filters the product list","Session 1 · Claude Code · 2 Nov 2026 · Step 7 of 9"), f'<div style="display:flex;flex-direction:column;gap:12px">{top}</div>'+codeb+use+made+perm+outs, footer("2 comments","Suggest an edit"))
# E. tiles
def ctile(n, purpose, line2, bottom=None, top=None):
    t = f'<div style="position:absolute;bottom:calc(100% - 10px);left:16px;right:16px;display:flex;justify-content:center;gap:4px;z-index:2">{"".join(tab(a,c) for a,c in top)}</div>' if top else ''
    b = f'<div style="position:absolute;top:calc(100% - 10px);left:16px;right:16px;display:flex;justify-content:center;z-index:2">{tab(*bottom)}</div>' if bottom else ''
    return f'''<div style="width:448px;position:relative;margin:18px 0 30px">{t}<div style="background:{MOD};border-radius:8px;padding:16px;display:flex;gap:12px;align-items:flex-start">
<span style="min-width:24px;height:24px;padding:0 6px;box-sizing:border-box;border-radius:12px;background:{CTL};display:inline-flex;align-items:center;justify-content:center;{s(13,500,T2)}">{n}</span>
<span style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="{s(13,400,LB)}">Code · Claude Code</span><span style="{s(15,500)}">{purpose}</span><span style="{s(13,400,T2,fam=MONO)};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{line2}</span></span></div>{b}</div>'''
def tiles():
    return (ctile(7,"Add a search box that filters the product list","Whole file · src/Search.tsx · TypeScript",bottom=("Search.tsx",F4))+
            ctile(8,"Keep the search text after refreshing","Changes to Search.tsx · based on Step 7",top=[("Search.tsx",F4)],bottom=("Search.tsx",F4))+
            ctile(4,"Turn the exported orders into monthly totals","Part of a file · Python · setup from Step 3")+
            ctile(6,"Match customer records across two systems","Code not shared · private project")+
            ctile(9,"Add the sign-in form and its validation","3 files · changes to the app from Step 8",bottom=("3 files",F1)))
items={"code-builder-new":code_new(),"code-builder-changes":code_changes(),"code-builder-not-shared":code_private(),"code-reader":code_reader(),"code-tiles":tiles()}
json.dump(items,open('/tmp/code.json','w'))

import sys, json
import os; _d=os.path.dirname(__file__); sys.path.insert(0,_d); sys.path.insert(0,os.path.join(_d,'../../step-windows/source'))
from code_windows import *
from proposed import *
def mini_tile(n, kind, title, line2=None, w=448, inner=False):
    l2 = f'<span style="{s(13,400,T2,fam=MONO)};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{line2}</span>' if line2 else ''
    bg = "#202521" if inner else MOD
    return f'<div style="width:{w}px;box-sizing:border-box;background:{bg};border-radius:8px;padding:14px 16px;display:flex;gap:12px;align-items:flex-start"><span style="min-width:24px;height:24px;padding:0 6px;box-sizing:border-box;border-radius:12px;background:{CTL};display:inline-flex;align-items:center;justify-content:center;{s(13,500,T2)}">{n}</span><span style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="{s(13,400,LB)}">{kind}</span><span style="{s(15,500)}">{title}</span>{l2}</span></div>'
def edge(tabs, where):
    pos = "bottom:calc(100% - 10px)" if where=="top" else "top:calc(100% - 10px)"
    return f'<div style="position:absolute;{pos};left:16px;right:16px;display:flex;justify-content:center;gap:4px;z-index:2">{"".join(tab(a,c) for a,c in tabs)}</div>'
def wrap(inner, top=None, bottom=None, mt=18, mb=26):
    return f'<div style="position:relative;margin:{mt}px 0 {mb}px">{edge(top,"top") if top else ""}{inner}{edge(bottom,"bottom") if bottom else ""}</div>'

# 1. Code prompt: code as the instruction
def code_prompt():
    words = field("What did you ask?","Why does this fail on refresh, and what is the smallest fix?")
    what = q("What are you sharing?", seg(["Whole file","Part of a file","Changes to a file","Not sure"],"Part of a file",wrap=True))
    codeb = section("Code","6 lines", editor(["export function Search({ items }: Props) {","  const [text, setText] = useState(","    localStorage.getItem('search'));","  // TypeError: null.toLowerCase","  const shown = items.filter((i) =>","    i.name.toLowerCase().includes(text.toLowerCase()));"])+scan())
    lang = kv([("Language","TypeScript · suggested from the code",False)],key=96,builder=True)
    outs = section("Outputs",1, relrows([("Search.tsx",F4,"Used in Step 5","Code","made here")],builder=True))
    req = codeb+'<div style="margin-top:-20px">'+lang+'</div>'+what+words+outs
    opt = osec("Inputs", f'<p style="margin:0;{s(15,400,LB)}">Nothing else sent with it</p>', count=0)
    opt += osec("Where it goes", kv([("File name and location","Not recorded",True)],key=150,builder=True))
    opt += osec("Source and permissions", kv([("Licence","From owner/shop · MIT",False)],key=150,builder=True))
    return window(header("4 · Code prompt","Fix the search after refreshing","Session 1 · Claude Code · Opus 5.5 · 2 Nov 2026 · Step 4 of 9"), req+smart(2)+opt, footer("Saved · just now","Done"))
# 2. Code sent with a prompt
def code_sent():
    src = q("Where is it from?", choice_grid([("Paste code","Type or paste it here"),("Upload files","Kept together in this step"),("From an earlier step","A file a step in this build made"),("From the repository","A file in owner/shop at a fixed version")],"From the repository")+relrows([("router.ts",F2,"owner/shop · src/router.ts · commit 4f2a91c","Repository file",None)],builder=True))
    what = field("What is it, and why was it sent?","The current router, so the prompt changes it rather than starting again")
    share = q("What are you sharing?", seg(["Whole file","Part of a file","Not shared"],"Whole file",wrap=True))
    codeb = section("Code","42 lines", editor(["export function route(t: Ticket): Team {","  if (/refund|charge/i.test(t.subject)) return 'billing';","  if (/parcel|delivery/i.test(t.subject)) return 'delivery';","  return 'product';","}"],ro=True)+f'<p style="margin:0;{s(13,400,LB)}">Read from the repository at commit 4f2a91c</p>', action="Copy")
    lang = kv([("Language","TypeScript · read from the file name",False),("Licence","MIT · from owner/shop",False)],key=96,builder=True)
    opt = osec("Where it goes", kv([("Part of the file","Not recorded",True)],key=150,builder=True))
    return window(header("3.2 · Code · Sent with Step 3","router.ts","Session 1 · Claude Code · 2 Nov 2026 · Step 3 of 9"), src+what+share+codeb+'<div style="margin-top:-20px">'+lang+'</div>'+smart(1)+opt, footer("Saved · just now","Done"))
# 3. Code made by a prompt (output)
def code_made():
    d=[(" ","export function Search({ items }: Props) {"),("-","  const [text, setText] = useState('');"),("+","  const [text, setText] = useState(() =>"),("+","    localStorage.getItem('search') ?? '');"),("+","  useEffect(() => localStorage.setItem('search', text), [text]);"),(" ","  const shown = items.filter((i) =>")]
    chain = relrows([("Search.tsx",F4,"Version 1 · made by Step 1","Earlier version",None)])
    codeb = section("Changes to Search.tsx","+3 −1", seg(["Changes","Resulting code"],"Changes")+diff(d)+textlinks("Show more surrounding code","Copy resulting code","Copy changes · patch")+scan())
    ver = section("Version 2 of Search.tsx",None, chain)
    changed = q("Changed after the AI wrote it?", seg(["Used without changes","Changed by a person","Changed with more AI help","Not sure"],"Changed by a person",wrap=True))
    changed += field("What changed?","Renamed the storage key")
    outs = section("Outputs",1, relrows([("Search.tsx",F4,"Used in Step 5","Code",None)],builder=True))
    req = codeb+ver+changed+outs
    opt = osec("What it does", field("What does this code do in your build?","",ph=False) if False else f'<p style="margin:0;{s(15,400,LB)}">The prompt in Step 3 says what was asked</p>')
    opt += osec("Use this code", kv([("What else does it need?","Not recorded",True),("What happened when you used it?","Not recorded",True)],key=150,builder=True))
    return window(header("3.4 · Code · Made by Step 3","Search.tsx","Session 1 · Claude Code · Opus 5.5 · 2 Nov 2026 · Step 3 of 9"), req+smart(2)+opt, footer("Saved · just now","Done"))
# 4. Reader of made-by code
def code_made_reader():
    top = f'<p style="margin:0;{s(15,400,T2)}">Changes to Search.tsx · version 2 · TypeScript</p>'+gaps("Not recorded: what it needs")
    d=[(" ","export function Search({ items }: Props) {"),("-","  const [text, setText] = useState('');"),("+","  const [text, setText] = useState(() =>"),("+","    localStorage.getItem('search') ?? '');"),("+","  useEffect(() => localStorage.setItem('search', text), [text]);"),(" ","  const shown = items.filter((i) =>")]
    codeb = section("Changes","+3 −1", seg(["Changes","Resulting code"],"Changes")+diff(d)+textlinks("Copy resulting code","Copy changes · patch"))
    made = section("Made by",None, kv([("Prompt","Step 3 · Remember the search",False),("Changed after the AI wrote it?","Changed by a person: renamed the storage key",False)],key=150))
    ver = section("Versions",2, relrows([("Search.tsx",F4,"Version 1 · made by Step 1","Code",None),("Search.tsx",F4,"Version 2 · this one","Code",None)]))
    outs = section("Outputs",1, relrows([("Search.tsx",F4,"Used in Step 5","Code",None)]))
    return window(header("3.4 · Code · Made by Step 3","Search.tsx","Session 1 · Claude Code · Opus 5.5 · 2 Nov 2026 · Step 3 of 9"), f'<div style="display:flex;flex-direction:column;gap:12px">{top}</div>'+codeb+made+ver+outs, footer("1 comment","Suggest an edit"))
# 5. Manual step with code attached
def manual_code():
    rows = "".join(f'<div style="display:grid;grid-template-columns:1fr auto;gap:12px;padding:12px 0;border-top:1px solid {LINE}"><span style="display:flex;flex-direction:column;gap:2px"><span style="{s(13,500,T2)}">{a}</span><span style="{s(15,400,TX if b!="Not recorded" else LB)};white-space:pre-wrap">{b}</span></span><span style="{s(13,500,T2)};text-decoration:underline;text-underline-offset:3px">Edit</span></div>' for a,b in [("Who did it?","The builder"),("Where?","Terminal on my laptop"),("What was done?","Wrote a deploy script by hand and ran it"),("What came of it?","The router went live")])
    att = section("Code",1, relrows([("deploy.sh",F1,"6.1 · Code · written by hand","Code",None)],builder=True), action="Attach code")
    return window(header("6 · Manual step","Deploy the router","Session 1 · Step 6 of 9"), section("Answers","4 questions",f'<div>{rows}</div>')+att, footer("Saved · just now","Done"))
# 6. List: how the pieces sit
def list_view():
    g = f'''<div style="width:448px;box-sizing:border-box;border-radius:10px;box-shadow:inset 0 0 0 1px {LINE};padding:12px;display:flex;flex-direction:column;gap:8px">
<span style="{s(13,500,LB)}">Step 3</span>
{wrap(mini_tile("3.1","Prompt · Claude Code","Remember the search",w=424),bottom=[("Search.tsx",F4)],mt=4,mb=22)}
{mini_tile("3.2","Code · Sent with Step 3","router.ts","Whole file · from owner/shop",w=424,inner=True)}
</div>'''
    return (f'<p style="margin:0 0 6px;{s(13,500,T2)}">A step that sends code with a prompt; the code it made is the bottom tab</p>'+g+
            f'<div style="height:26px"></div><p style="margin:0 0 6px;{s(13,500,T2)}">A code prompt: code as the instruction</p>'+wrap(mini_tile(4,"Code prompt · Claude Code","Fix the search after refreshing","Part of a file · TypeScript"),top=[("Search.tsx",F4)],bottom=[("Search.tsx",F4)])+
            f'<p style="margin:0 0 6px;{s(13,500,T2)}">Code written by hand stays with a manual step</p>'+wrap(mini_tile(6,"Manual step","Deploy the router","Terminal on my laptop · deploy.sh"),bottom=[("deploy.sh",F1)]))
# 7. Add code: where it goes
def add_menu():
    opts=[("Code prompt","Send code as the instruction. It becomes its own step."),("Send with Step 3","Code sent alongside the prompt. It becomes 3.2."),("Made by Step 3","Code the harness wrote. It becomes an output tab."),("Written by hand","Add a manual step and attach the code to it.")]
    cells="".join(f'<div style="display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:6px;background:{"#323833" if i==1 else CTL};box-shadow:inset 0 0 0 1px {EDGE if i==1 else "transparent"}"><span style="{s(15,500)}">{a}</span><span style="{s(13,400,LB)}">{b}</span></div>' for i,(a,b) in enumerate(opts))
    return window(header("Add code","Where does it go?","Session 1 · after Step 3"), f'<div style="display:flex;flex-direction:column;gap:8px">{cells}</div>', footer("","Continue",filled=True))
items={"code-prompt":code_prompt(),"code-sent-with":code_sent(),"code-made-by":code_made(),"code-made-by-reader":code_made_reader(),"manual-with-code":manual_code(),"list":list_view(),"add-code":add_menu()}
json.dump(items,open('/tmp/code2.json','w'))

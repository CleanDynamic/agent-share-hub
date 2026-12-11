# Proposed windows, drawn in the repo's Dusk tokens.
FR="#040504"; MOD="#1B1F1C"; CTL="#242925"; WELL="#121513"; FOOT="#161917"; EDGE="#646B66"; LINE="#2A302C"
TX="#EDEFEC"; T2="#A4AAA5"; LB="#8C938E"; ACC="#6BE2A0"; ONACC="#04140B"
F1="#5DCAA5"; F2="#F0997B"; F3="#AFA9EC"; F4="#EF9F27"
SANS="Geist,system-ui,sans-serif"; MONO="'Geist Mono',ui-monospace,monospace"
def s(size,weight=400,color=TX,lh=None,fam=SANS):
    lh = lh or {13:20,15:22,17:24,20:28,11:16,12:16}.get(size,int(size*1.4))
    return f"font:{weight} {size}px/{lh}px {fam};color:{color}"
ICON={"prev":'<path d="M10 4 6 8l4 4" />',"next":'<path d="M6 4l4 4-4 4" />',"close":'<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />',"chev":'<path d="M6 4l4 4-4 4" />',"copy":'<rect x="5" y="5" width="7" height="8" rx="1.5"/><path d="M4 11V4.5A1.5 1.5 0 0 1 5.5 3H10"/>'}
def svg(name,color=T2,size=16):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 16 16" fill="none" stroke="{color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[name]}</svg>'
def ibtn(name,label,dim=False):
    return f'<button type="button" aria-label="{label}" style="width:32px;height:32px;border-radius:6px;border:none;background:{CTL};display:inline-flex;align-items:center;justify-content:center;padding:0">{svg(name, "#5A615C" if dim else T2)}</button>'
def tab(name,colour,note=None,big=False):
    h=16 if not big else 20; fs=10 if not big else 12
    n=f'<span style="color:{T2}">{note}</span>' if note else ''
    return f'<span style="align-self:flex-start;display:inline-flex;align-items:center;gap:6px;height:{h}px;padding:0 6px;border-radius:5px;background:{FR};box-shadow:inset 0 0 0 1px {colour};font:400 {fs}px/{h}px {MONO};color:{colour};white-space:nowrap">{name}{n}</span>'
def header(eyebrow,title,meta,first=False):
    return f'''<div style="padding:24px 24px 0;display:flex;flex-direction:column;gap:4px">
<div style="display:flex;align-items:center;justify-content:space-between;height:32px"><span style="{s(13,400,LB)}">{eyebrow}</span><span style="display:flex;gap:8px">{ibtn("prev","Previous step",first)}{ibtn("next","Next step")}{ibtn("close","Close")}</span></div>
<h3 style="margin:0;{s(20,500)};overflow-wrap:anywhere">{title}</h3>
<p style="margin:0;{s(13,400,LB)}">{meta}</p>
</div>'''
def section(title,count,body,action=None):
    c=f'<span style="{s(13,400,LB)}">· {count}</span>' if count is not None else ''
    a=f'<button type="button" style="border:none;background:none;padding:0;{s(13,500,T2)};text-decoration:underline;text-underline-offset:3px">{action}</button>' if action else ''
    return f'''<section style="display:flex;flex-direction:column;gap:12px">
<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px"><h4 style="margin:0;display:flex;gap:6px;align-items:baseline;{s(17,500)}">{title}{c}</h4>{a}</div>
{body}
</section>'''
def relrows(rows,builder=False):
    out=[]
    for chip,colour,step,kind,note in rows:
        right = f'<button type="button" style="border:none;background:none;padding:0;{s(13,400,T2)}">Remove</button>' if builder else svg("chev")
        sub = f'{step} · {kind}' + (f' · {note}' if note else '')
        out.append(f'<div style="display:flex;align-items:center;gap:12px;min-height:48px;border-top:1px solid {LINE}"><span style="display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;padding:8px 0">{tab(chip,colour,big=True)}<span style="{s(13,400,LB)}">{sub}</span></span>{right}</div>')
    return '<div style="display:flex;flex-direction:column">'+"".join(out)+'</div>'
def field(label,value,lines=1,hint=None,mark=None,placeholder=False):
    m=f'<span style="{s(13,400,LB)}">{mark}</span>' if mark else ''
    col=LB if placeholder else TX
    box = (f'<div style="min-height:32px;box-sizing:border-box;padding:5px 12px;border-radius:6px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(15,400,col)};white-space:pre-wrap">{value}</div>' if lines==1 else
           f'<div style="min-height:{20*4+12}px;box-sizing:border-box;padding:6px 12px;border-radius:6px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(15,400,col)};white-space:pre-wrap">{value}</div>')
    h=f'<span style="{s(13,400,LB)}">{hint}</span>' if hint else ''
    return f'<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;gap:12px"><label style="{s(13,500,T2)}">{label}</label>{m}</div>{box}{h}</div>'
def seg(options,on,wrap=False):
    items="".join(f'<button type="button" aria-pressed="{"true" if o==on else "false"}" style="height:32px;padding:0 12px;border-radius:6px;border:none;{s(13,500,TX if o==on else T2)};background:{"#323833" if o==on else CTL};box-shadow:inset 0 0 0 1px {EDGE if o==on else "transparent"}">{o}</button>' for o in options)
    return f'<div style="display:flex;gap:4px;flex-wrap:{"wrap" if wrap else "nowrap"}">{items}</div>'
def kv(rows,key=128,builder=False):
    out=[]
    for k,v,state in rows:
        vc = LB if state else TX
        end = svg("chev") if builder else ''
        out.append(f'<div style="display:grid;grid-template-columns:{key}px minmax(0,1fr) {"16px" if builder else "0"};gap:12px;align-items:start;padding:12px 0;border-top:1px solid {LINE}"><span style="{s(13,500,T2)}">{k}</span><span style="{s(15,400,vc)}">{v}</span>{end}</div>')
    return '<div style="display:flex;flex-direction:column">'+"".join(out)+'</div>'
def footer(left,action,filled=False):
    b = (f'<button type="button" style="height:32px;padding:0 16px;border-radius:6px;border:none;background:{ACC};{s(13,500,ONACC)}">{action}</button>' if filled else
         f'<button type="button" style="height:32px;padding:0 16px;border-radius:6px;border:none;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(13,500,TX)}">{action}</button>')
    return f'<div style="display:flex;align-items:center;justify-content:space-between;padding:16px 24px;background:{FOOT};border-radius:0 0 12px 12px"><span style="{s(13,400,LB)}">{left}</span>{b}</div>'
def window(head,body,foot,marker=None):
    mk=''
    if marker:
        mk=f'<div style="position:absolute;left:-12px;right:-12px;top:{marker}px;border-top:1px dashed {F4};"></div><span style="position:absolute;right:0;top:{marker+4}px;{s(11,400,F4,fam=MONO)}">screen height at 900 · below this only the body scrolls</span>'
    return f'''<div role="dialog" aria-label="Proposed window" style="position:relative;width:448px;box-sizing:border-box;background:{MOD};border-radius:12px;box-shadow:0 24px 64px rgba(0,0,0,.55);display:flex;flex-direction:column">
{head}
<div style="padding:24px;display:flex;flex-direction:column;gap:32px">{body}</div>
{foot}{mk}
</div>'''
def gaps(text):
    return f'<p style="margin:0;padding:8px 12px;border-radius:6px;background:{WELL};{s(13,400,T2)}">{text}</p>'

# ── dataset, builder, editing (file inspected) ──
def dataset_builder():
    use = field("What is this data, and what did you use it for here?","A sample of last month’s support tickets, 240 of the 1,212, with names and emails removed. Step 1 read it to propose which team each kind of ticket should go to.",lines=4)
    b1 = section("Dataset",None, field("Name","tickets.csv",mark="From the file")+
        '<div style="display:flex;flex-direction:column;gap:8px"><label style="'+s(13,500,T2)+'">Source</label>'+seg(["Link","Earlier step","File","Not shared"],"File")+
        f'<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;border-radius:6px;background:{WELL}"><span style="{s(13,400,TX,fam=MONO)}">tickets.csv · 96 KB</span><button type="button" style="border:none;background:none;padding:0;{s(13,500,T2)};text-decoration:underline;text-underline-offset:3px">Change</button></div>'+
        f'<span style="{s(13,400,LB)}">The file stays in your browser. Only what you publish below leaves it.</span></div>')
    b2 = section("Use in this build",None, use+'<div style="display:flex;flex-direction:column;gap:8px"><label style="'+s(13,500,T2)+'">Role</label>'+seg(["Evaluation","Retrieval","Examples","Training","Analysis","Other"],"Examples",wrap=True)+'</div>')
    fields = "".join(f'<div style="display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid {LINE}"><span style="{s(13,400,TX,fam=MONO)}">{n}</span><span style="{s(13,400,LB)}">{t}</span></div>' for n,t in [("id","text"),("subject","text"),("body","text"),("team","category · inferred")])
    table = f'''<div style="overflow-x:auto;border-radius:6px;background:{WELL}"><table style="border-collapse:separate;border-spacing:0;width:max-content;min-width:100%">
<thead><tr>{"".join(f'<th scope="col" style="text-align:left;padding:6px 12px;{s(12,500,LB,fam=MONO)};white-space:nowrap">{c}</th>' for c in ["id","subject","body","team"])}</tr></thead>
<tbody>{"".join("<tr>"+"".join(f'<td style="padding:6px 12px;border-top:1px solid {LINE};{s(12,400,TX,fam=MONO)};white-space:nowrap">{c}</td>' for c in r)+"</tr>" for r in [["T-0147","Refund not received","I was charged twice for…","billing"],["T-0152","Parcel says delivered","The tracking shows it…","delivery"],["T-0163","App crashes on login","Since the update the…","product"]])}</tbody></table></div>'''
    sw = f'<div style="display:flex;align-items:center;gap:8px"><span role="switch" aria-checked="false" style="width:40px;height:24px;border-radius:12px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};position:relative;display:inline-block"><span style="position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:9px;background:{T2}"></span></span><span style="{s(13,400,T2)}">Publish these 3 rows · off</span></div>'
    b3 = section("Structure",None, f'<p style="margin:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="{s(15,500)}">CSV · 240 tickets · 4 fields</span>{tab("Read from the file",LB)}</p>'+f'<div style="display:flex;flex-direction:column">{fields}</div>'+table+sw)
    b4 = section("Rebuild and reuse",None, kv([("Version","Export of 1 Nov 2026 · 240 of 1,212",False),("Preparation","Removed names and emails",False),("Access","Not shared: customer data",False),("Terms","Not shared",True),("Known gaps","Not recorded",True)],builder=True))
    b5 = section("Outputs",1, relrows([("tickets.csv",F1,"Used in Step 1","Plan the ticket router",None)]))
    return window(header("1.2 · Dataset · Part of Step 1","tickets.csv","Session 1 · Claude Code · 2 Nov 2026 · Step 2 of 9"), b1+b2+b3+b4+b5, footer("Saved · just now","Done"))
# ── dataset, builder, adding (nothing chosen yet) ──
def dataset_new():
    choices="".join(f'<button type="button" style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px 12px;border-radius:6px;border:none;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};text-align:left"><span style="{s(15,500)}">{a}</span><span style="{s(13,400,LB)}">{b}</span></button>' for a,b in [("Add a link","A Hugging Face ID, a URL or a repository path"),("Choose an earlier step","A file a step in this build made"),("Inspect a file","Read here for its structure, never uploaded"),("Record without sharing data","Say what it was and why it can’t be shared")])
    b1 = section("Dataset",None, field("Name","Suggested from the source",placeholder=True)+f'<div style="display:flex;flex-direction:column;gap:8px"><label style="{s(13,500,T2)}">Where did the data come from?</label><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">{choices}</div></div>')
    b2 = section("Use in this build",None, field("What is this data, and what did you use it for here?","",lines=4))
    b3 = section("Structure",None, f'<p style="margin:0;{s(15,400,LB)}">Choose a source and its format, size and fields are read from it.</p>')
    b4 = section("Rebuild and reuse",None, kv([("Version","Not recorded",True),("Preparation","Not recorded",True),("Access","Not recorded",True),("Known gaps","Not recorded",True)],builder=True))
    return window(header("Add a dataset · Step 2","New dataset","Session 1 · Claude Code"), b1+b2+b3+b4, footer("Name and source to add","Add",filled=True))
# ── dataset, reader (not shared) ──
def dataset_reader():
    top = f'<p style="margin:0;{s(15,400,T2)}">Examples · 240 tickets · Not shared: customer data</p>'+gaps("Not recorded: known gaps · Terms not shared")
    b1 = section("What it is and how it was used",None, f'<p style="margin:0;{s(15,400)}">A sample of last month’s support tickets, 240 of the 1,212, with names and emails removed. Step 1 read it to propose which team each kind of ticket should go to.</p>')
    fields = "".join(f'<div style="display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid {LINE}"><span style="{s(13,400,TX,fam=MONO)}">{n}</span><span style="{s(13,400,LB)}">{t}</span></div>' for n,t in [("id","text"),("subject","text"),("body","text"),("team","category")])
    b2 = section("Structure",None, f'<p style="margin:0;{s(15,500)}">CSV · 240 tickets · 4 fields</p><div style="display:flex;flex-direction:column">{fields}</div><p style="margin:0;{s(13,400,LB)}">Sample rows not published</p>')
    b3 = section("Rebuild and reuse",None, kv([("Version","Export of 1 Nov 2026 · 240 of 1,212",False),("Preparation","Removed names and emails",False),("Access","Not shared: customer data",False),("Terms","Not shared",True),("Known gaps","Not recorded",True)]))
    b4 = section("Outputs",1, relrows([("tickets.csv",F1,"Used in Step 1","Plan the ticket router",None)]))
    return window(header("1.2 · Dataset · Part of Step 1","tickets.csv","Session 1 · Claude Code · 2 Nov 2026 · Step 2 of 9"), f'<div style="display:flex;flex-direction:column;gap:12px">{top}</div>'+b1+b2+b3+b4, footer("2 comments","Suggest an edit"))
INPUTS=[("tickets.csv",F1,"1.2","Dataset",None),("owner/support-bot",F2,"1.3","Repository",None),("categories.png",F3,"1.4","Image","sent with the prompt")]
PROMPT="Here is a sample of our support tickets and the repository for our current bot. Propose how to route tickets to billing, delivery or product, and say which categories in the screenshot we can drop."
# ── prompt, reader ──
def prompt_reader():
    top = gaps("Not recorded: the full response")
    bi = section("Inputs",3, relrows(INPUTS))
    bp = section("Prompt","35 words", f'<p style="margin:0;{s(15,400)}">{PROMPT}</p>', action="Copy")
    br = section("Response summary",None, f'<p style="margin:0;{s(15,400)}">Route on the subject first, then the body. Three teams cover 96% of the sample; drop the Feedback and Other categories.</p><p style="margin:0;{s(13,400,LB)}">Written by the builder. The full output is the file below.</p>')
    bo = section("Outputs",1, relrows([("routing-plan.md",F4,"Used in Steps 2 and 5","File","made here")]))
    bf = section("Facts",None, kv([("Model","Opus 5.5 · from Session 1",False),("Harness","Claude Code",False),("Date","2 Nov 2026",False)],key=96))
    return window(header("1 · Prompt","Plan the ticket router","Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9",first=True), top+bi+bp+br+bo+bf, footer("3 comments","Suggest an edit"))
LONG = PROMPT+"\n\nThe tickets are in tickets.csv: one row per ticket, with the subject, the body and the team a person picked by hand. Treat that team as the answer to beat.\n\nFor each category in categories.png, say whether it still earns its place. If two categories always go to the same team, merge them. If a category is under 2% of the sample, say so and suggest where it goes.\n\nThen write the routing as a short table: the signal you look for, the team, and how sure you are. Keep it to rules a person could check by reading one ticket. Don’t write any code yet; Step 2 builds the router from your table."
# ── prompt, builder, editing (long prompt, window grows) ──
def prompt_builder():
    bi = section("Inputs",3, relrows(INPUTS,builder=True), action="Add an input")
    bp = section("Prompt","163 words", f'<div style="box-sizing:border-box;padding:8px 12px;border-radius:6px;background:#17231B;box-shadow:inset 0 0 0 1px #2C3E31;{s(15,400)};white-space:pre-wrap">{LONG}</div><span style="{s(13,400,LB)}">The box grows with the text. It never scrolls inside.</span>', action="Copy")
    br = section("Response",None, '<div style="display:flex;flex-direction:column;gap:8px">'+seg(["Verbatim","Summary"],"Summary")+'</div>'+field("Response summary","Route on the subject first, then the body. Three teams cover 96% of the sample; drop the Feedback and Other categories.",lines=4))
    bo = section("Outputs",1, relrows([("routing-plan.md",F4,"Used in Steps 2 and 5","File","made here")],builder=True), action="Add an output")
    bf = section("Facts",None, kv([("Model","Opus 5.5 · from Session 1",False)],key=96,builder=True)+f'<button type="button" style="display:flex;justify-content:space-between;align-items:center;width:100%;min-height:48px;border:none;border-top:1px solid {LINE};background:none;padding:0;text-align:left"><span style="{s(13,500,T2)}">More details: temperature, tools, notes</span>{svg("chev")}</button>')
    return window(header("1 · Prompt","Plan the ticket router","Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9",first=True), bi+bp+br+bo+bf, footer("Saved · just now","Done"), marker=852)
# ── the List tile, with its tabs, for continuity ──
def tile():
    tops="".join(tab(n,c) for n,c,_,_,_ in INPUTS)
    return f'''<div style="width:448px;position:relative;margin:10px 0 14px">
<div style="position:absolute;bottom:calc(100% - 10px);left:16px;right:16px;display:flex;justify-content:center;gap:4px;z-index:2">{tops}</div>
<div style="background:{MOD};border-radius:8px;padding:18px 16px 16px;display:flex;gap:12px;align-items:flex-start">
<span style="width:24px;height:24px;border-radius:12px;background:{CTL};display:inline-flex;align-items:center;justify-content:center;{s(13,500,T2)}">1</span>
<span style="display:flex;flex-direction:column;gap:2px"><span style="{s(13,400,LB)}">Prompt · Claude Code</span><span style="{s(15,500)}">Plan the ticket router</span></span></div>
<div style="position:absolute;top:calc(100% - 10px);left:16px;right:16px;display:flex;justify-content:center;z-index:2">{tab("routing-plan.md",F4)}</div>
</div>'''
# ── the dataset tile, after the change ──
def dataset_tile(shared=False):
    acc = "Public · CC BY 4.0" if shared else "Not shared"
    return f'''<div style="width:448px;position:relative;margin:0 0 14px">
<div style="background:{MOD};border-radius:8px;padding:16px;display:flex;gap:12px;align-items:flex-start">
<span style="min-width:24px;height:24px;padding:0 6px;box-sizing:border-box;flex-shrink:0;border-radius:12px;background:{CTL};display:inline-flex;align-items:center;justify-content:center;{s(13,500,T2)}">1.2</span>
<span style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1">
<span style="{s(13,400,LB)}">Dataset · Examples · Part of Step 1</span>
<span style="{s(15,500)}">tickets.csv</span>
<span style="{s(15,400)};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">A sample of last month’s support tickets, 240 of the 1,212, with names and emails removed.</span>
<span style="display:flex;justify-content:space-between;gap:12px"><span style="{s(13,400,T2,fam=MONO)};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0">CSV · 240 tickets · 4 fields</span><span style="{s(13,400,LB)};white-space:nowrap">{acc}</span></span>
</span></div>
<div style="position:absolute;top:calc(100% - 10px);left:16px;right:16px;display:flex;justify-content:center;z-index:2">{tab("tickets.csv",F1)}</div>
</div>'''

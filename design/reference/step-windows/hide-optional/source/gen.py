import json, sys, html as H
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__file__), '../../source'))
from proposed import s, svg, ibtn, tab, MOD, CTL, WELL, FOOT, EDGE, LINE, TX, T2, LB, ACC, ONACC, F1, F2, F3, F4, SANS, MONO, FR
R=6  # --r-control, decided 11 Dec

def btxt(label, cls=""):
    return f'<button type="button" class="{cls}" style="border:none;background:none;padding:0;{s(13,500,T2)};text-decoration:underline;text-underline-offset:3px">{label}</button>'
def field(label, value="", lines=1, ph=False, mono=False, mark=None):
    col = LB if ph else TX
    fam = MONO if mono else SANS
    mh = 32 if lines==1 else 20*lines+12
    m = f'<span style="{s(13,400,LB)}">{mark}</span>' if mark else ''
    fc = ' class="fill"' if ph else ''
    return f'<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between"><label style="{s(13,500,T2)}">{label}</label>{m}</div><div{fc} style="min-height:{mh}px;box-sizing:border-box;padding:{5 if lines==1 else 6}px 12px;border-radius:{R}px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(15,400,col,fam=fam)};white-space:pre-wrap">{value}</div></div>'
def note(text):
    return f'<p style="margin:0;{s(15,400,LB)}">{text}</p>'
def seg(opts, on=None, wrap=False):
    return '<div style="display:flex;gap:4px;flex-wrap:'+('wrap' if wrap else 'nowrap')+'">'+''.join(f'<span style="height:32px;display:inline-flex;align-items:center;padding:0 12px;border-radius:{R}px;{s(13,500,TX if o==on else T2)};background:{"#323833" if o==on else CTL};box-shadow:inset 0 0 0 1px {EDGE if o==on else "transparent"}">{o}</span>' for o in opts)+'</div>'
def rows(items, key=128):
    return '<div>'+''.join(f'<div style="display:grid;grid-template-columns:{key}px 1fr 16px;gap:12px;padding:12px 0;border-top:1px solid {LINE}"><span style="{s(13,500,T2)}">{k}</span><span style="{s(15,400,LB if st else TX)}">{v}</span>{svg("chev")}</div>' for k,v,st in items)+'</div>'
def notepad(text):
    return f'<div style="box-sizing:border-box;padding:8px 12px;border-radius:{R}px;background:#17231B;box-shadow:inset 0 0 0 1px #2C3E31;{s(15,400)};white-space:pre-wrap">{text}</div>'
def code(text):
    return f'<pre style="margin:0;padding:10px 12px;border-radius:{R}px;background:{WELL};box-shadow:inset 0 0 0 1px {EDGE};{s(13,400,TX,lh=20,fam=MONO)};overflow:hidden">{H.escape(text)}</pre>'
def tabrow(name, colour, sub):
    return f'<div style="display:flex;align-items:center;gap:12px;min-height:48px;border-top:1px solid {LINE}"><span style="display:flex;flex-direction:column;gap:2px;flex:1;padding:8px 0">{tab(name,colour,big=True)}<span style="{s(13,400,LB)}">{sub}</span></span><span style="{s(13,400,T2)}">Remove</span></div>'

# section: (name, needed, count, action, body)
def sec(name, needed, body, count=None, action=None, head=None):
    return dict(name=name, needed=needed, body=body, count=count, action=action, head=head if head is not None else name)
def qrow(q, a, needed, filled=True):
    # a progression review row
    return dict(name=q, needed=needed, row=True, body=f'<div style="display:grid;grid-template-columns:1fr auto;gap:12px;align-items:baseline;padding:12px 0;border-top:1px solid {LINE}"><span style="display:flex;flex-direction:column;gap:2px"><span style="{s(13,500,T2)}">{q}</span><span class="{'' if filled else 'fill'}" style="{s(15,400,TX if filled else LB)};white-space:pre-wrap">{a}</span></span>{btxt("Edit","edit")}</div>')

NR="Not recorded"
W = []
W.append(dict(key="prompt", kind="Prompt", eyebrow="3 · Prompt", title="Write the reply templates", place="Session 1 · Claude Code · 2 Nov 2026 · Step 3 of 9", sections=[
  sec("Inputs", False, note("Nothing taken in yet"), count=0, action="Add an input"),
  sec("Prompt", True, notepad("Write three reply templates for billing, delivery and product tickets. Keep each under 80 words and in plain British English."), count="28 words", action="Copy"),
  sec("Response", False, seg(["Verbatim","Summary"])+'<div style="height:8px"></div>'+field("Response","",lines=4,ph=True)),
  sec("Outputs", False, note("Nothing made yet"), count=0, action="Add an output"),
  sec("Facts", False, rows([("Model","Opus 5.5 · from Session 1",False)],96)),
  sec("More details", False, rows([("Temperature, tools, notes",NR,True)],200), head="More details"),
]))
W.append(dict(key="dataset", kind="Dataset", eyebrow="Add a dataset · Step 2", title="New dataset", place="Session 1 · Claude Code", footer=("Name and source to add","Add",True), sections=[
  sec("Dataset", True, field("Name","Support tickets, November")+'<div style="height:16px"></div><div style="display:flex;flex-direction:column;gap:8px"><label style="'+s(13,500,T2)+'">Source</label>'+seg(["Link","Earlier step","File","Not shared"],"Link")+'</div><div style="height:12px"></div>'+field("Link","hf.co/datasets/acme/support-tickets",mono=True)),
  sec("Use in this build", False, field("What is this data, and what did you use it for here?","",lines=4,ph=True)+'<div style="height:16px"></div>'+seg(["Evaluation","Retrieval","Examples","Training","Analysis","Other"],wrap=True)),
  sec("Structure", False, note("Read from the link when it can be")),
  sec("Rebuild and reuse", False, rows([("Version",NR,True),("Preparation",NR,True),("Access",NR,True),("Terms",NR,True),("Known gaps",NR,True)])),
  sec("Outputs", False, note("Not used by a later step yet"), count=0),
]))
def prog(key, kind, title, qs, step="Step 4"):
    return dict(key=key, kind=kind, eyebrow=f"Add {'an' if kind[0] in 'AEIOU' else 'a'} {kind.lower()} · Review", title=title, place=f"Session 1 · Claude Code · {step} of 9", progression=True, footer=("Saved · just now","Done",False), questions=qs)
W.append(prog("tool","Tool","Slack",[qrow("Which app?","Slack",True),qrow("How was it connected?",NR,False,False),qrow("What did it do?",NR,False,False),qrow("Whose account did it use?",NR,False,False),qrow("What does it need?",NR,False,False)]))
W.append(prog("agent","Agent","Ticket triage",[qrow("What is it called, and what is it for?","Ticket triage · sorts new tickets by team",True),qrow("When does it start?",NR,False,False),qrow("When does it finish?",NR,False,False),qrow("How many at once?",NR,False,False),qrow("What can it use?",NR,False,False),qrow("What could it do without asking?","From Session 1: asks before risky actions",False,True) if False else qrow("What could it do without asking?",NR,False,False),qrow("What did it produce?",NR,False,False)]))
W.append(prog("team","Team","Reply team",[qrow("Which agents are in it?","5.1 Lead · 5.2 Writer · 5.3 Reviewer",True),qrow("How do they work together?",NR,False,False),qrow("Where do they work?",NR,False,False),qrow("When does it start, and when does it finish?",NR,False,False),qrow("What happens when it finishes?",NR,False,False)],"Step 5"))
W.append(prog("manual","Manual step","Check the templates in Figma",[qrow("Who did it?",NR,False,False),qrow("Where?","App or website · Figma",True),qrow("What was done?","1. Pasted the three templates\n2. Read each one aloud",True),qrow("What came of it?",NR,False,False)],"Step 6"))
W.append(prog("check","Check","Reply tone",[qrow("What did it test?","Step 3 · each reply is polite and under 80 words",True),qrow("How was it tested?",NR,False,False),qrow("What happened?",NR,False,False),qrow("Where can it be seen?",NR,False,False),qrow("Which model and version?",NR,False,False)],"Step 7"))
W.append(dict(prog("session","Session","Session 1",[qrow("Which harness?","Claude Code",True),qrow("Which model?",NR,False,False),qrow("How much effort?",NR,False,False),qrow("Where did it work?",NR,False,False),qrow("Was it isolated?",NR,False,False),qrow("What could it do without asking?",NR,False,False),qrow("What was set up?",NR,False,False),qrow("What did it cost?",NR,False,False),qrow("What was it for?",NR,False,False)]), place="Part 1 · 9 steps · 2 Nov 2026"))
W.append(dict(key="code", kind="Code", eyebrow="8 · Code", title="router.ts", place="Session 1 · Claude Code · 2 Nov 2026 · Step 8 of 9", sections=[
  sec("Code", True, code("export function route(t: Ticket) {\n  if (/refund|charge/i.test(t.subject)) return 'billing';\n  if (/parcel|delivery/i.test(t.subject)) return 'delivery';\n  return 'product';\n}"), count="5 lines", action="Copy"),
  sec("Language", True, rows([("Language","TypeScript · read from the text",False)],96), head="Language"),
  sec("File path", False, field("File path","",ph=True)),
  sec("Generated with", False, rows([("Harness",NR,True),("Model",NR,True)],96)),
  sec("Outputs", False, note("Not used by a later step yet"), count=0),
]))
W.append(dict(key="system-prompt", kind="System prompt", eyebrow="System prompt · Session 1", title="House style", place="Session 1 · Claude Code · applies to all prompts", sections=[
  sec("Text", True, notepad("Write in plain British English. No exclamation marks. Say sorry once, then say what happens next."), count="20 words", action="Copy"),
  sec("Name", True, field("Name","House style")),
  sec("Applies to", True, seg(["All prompts","This session","Selected prompts"],"All prompts")),
  sec("Model", False, field("Model","",ph=True)),
  sec("Version", False, field("Version","",ph=True)),
  sec("Variables", False, note("No {name} in the text")),
]))
W.append(dict(key="retrieval", kind="Retrieval", eyebrow="4 · Retrieval", title="Past replies", place="Session 1 · Claude Code · 2 Nov 2026 · Step 4 of 9", sections=[
  sec("What's indexed", True, field("What's indexed","Every reply the support team sent in 2026",lines=2)),
  sec("Embedding model", False, field("Embedding model","",ph=True)),
  sec("Vector index", False, field("Vector index","",ph=True)),
  sec("Items indexed", False, field("Items indexed","",ph=True)),
  sec("Query built from", False, field("Query built from","",ph=True)),
  sec("Results returned", False, field("Results returned","",ph=True)),
  sec("Recall", False, rows([("Recall@k",NR,True)],96)),
  sec("Keyword search", False, seg(["Also keyword search: off"])),
]))
W.append(dict(key="repo", kind="GitHub repository", eyebrow="1.3 · GitHub repository · Part of Step 1", title="owner/support-bot", place="Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9", sections=[
  sec("Repository", True, field("Repository URL","github.com/owner/support-bot",mono=True)+'<div style="height:12px"></div>'+rows([("Language","TypeScript",False),("Licence","MIT · reuse permitted",False),("Last commit","3 days ago",False)],112)),
  sec("Ownership", True, seg(["Created here","Yours","Third-party"],"Third-party")),
  sec("Description", False, field("Description","",lines=3,ph=True)),
  sec("Author and usage", False, rows([("Author","owner",False),("Usage",NR,True)],96)),
  sec("Pinned version", False, field("Pinned version","",ph=True)),
  sec("Path", False, field("Path","",ph=True)),
  sec("Key files", False, field("Key files","",lines=2,ph=True)),
  sec("How to use it", False, field("How to use it","",lines=2,ph=True)),
]))
W.append(dict(key="result", kind="Result", eyebrow="Result", title="Reply router", place="The build's result", sections=[
  sec("Output type", True, seg(["Link","Image or video","File","Text","App or website","Data table"],"App or website",wrap=True)),
  sec("Address", True, field("Address","https://replies.acme.dev",mono=True)),
  sec("Caption", False, field("Caption","",ph=True)),
  sec("Picture", False, note("No picture")),
]))
W.append(dict(key="decision", kind="Decision", eyebrow="5 · Decision", title="Which team?", place="Session 1 · Claude Code · 2 Nov 2026 · Step 5 of 9", sections=[
  sec("Model or service", True, field("Model or service","Haiku 5.5")),
  sec("Questions", True, rows([("team","One of: billing, delivery, product",False)],96), count=1, action="Add a question"),
  sec("Version", False, field("Version","",ph=True)),
  sec("Invocation", False, field("Invocation","",ph=True)),
  sec("Code", False, note("No code")),
  sec("Outputs", False, note("Not used by a later step yet"), count=0),
]))
W.append(dict(key="file", kind="File", eyebrow="1.4 · Image · Part of Step 1", title="categories.png", place="Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9", sections=[
  sec("File", True, f'<div style="height:140px;border-radius:{R}px;background:linear-gradient(135deg,#1F2A23,#141815);display:flex;align-items:flex-end;padding:10px 12px;box-sizing:border-box"><span style="{s(13,400,T2,fam=MONO)}">categories.png · 212 KB</span></div>'),
  sec("Caption", False, field("Caption","",ph=True)),
  sec("Sent with", False, note("Sent with the prompt in Step 1")),
  sec("Outputs", False, note("Not used by a later step yet"), count=0),
]))

def head_html(w):
    return f'''<div style="padding:24px 24px 0;display:flex;flex-direction:column;gap:4px">
<div style="display:flex;align-items:center;justify-content:space-between;height:32px"><span class="eyebrow" style="{s(13,400,LB)}">{w["eyebrow"]}</span><span style="display:flex;gap:8px">{ibtn("prev","Previous") if not w.get("progression") and "Add" not in w["eyebrow"] else ""}{ibtn("next","Next") if not w.get("progression") and "Add" not in w["eyebrow"] else ""}{ibtn("close","Close")}</span></div>
<h3 style="margin:0;{s(20,500)}">{w["title"]}</h3><p class="place" style="margin:0;{s(13,400,LB)}">{w["place"]}</p></div>'''
def opt_wrap(i, sc, first):
    hide = '' if sc["needed"] else f'<button type="button" class="hidebtn" data-i="{i}" style="border:none;background:none;padding:0 4px;height:24px;border-radius:{R}px;{s(13,500,LB)}">Hide</button>'
    if sc.get("row"):
        inner = f'<div style="position:relative">{sc["body"].replace(btxt("Edit","edit"), btxt("Edit","edit") if sc["needed"] else "<span style=\"display:flex;gap:12px\">"+btxt("Edit","edit")+hide+"</span>")}</div>'
        return f'<div class="sec" data-i="{i}" data-needed="{int(sc["needed"])}" style="overflow:hidden"><div class="inner">{inner}</div></div>'
    c = f'<span style="{s(13,400,LB)}">· {sc["count"]}</span>' if sc.get("count") is not None else ''
    a = btxt(sc["action"]) if sc.get("action") and sc["needed"] else ''
    right = f'<span style="display:flex;gap:12px;align-items:center">{a}{hide}</span>'
    pad = 0
    return f'<div class="sec" data-i="{i}" data-needed="{int(sc["needed"])}" style="overflow:hidden"><div class="inner" style="padding-bottom:32px;display:flex;flex-direction:column;gap:12px"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:24px"><h4 style="margin:0;display:flex;gap:6px;align-items:baseline;{s(17,500)}">{sc["head"]}{c}</h4>{right}</div>{sc["body"]}</div></div>'
def window_html(w):
    items = w.get("sections") or w.get("questions")
    prog = bool(w.get("progression"))
    body = ''
    smart = f'<div class="sec smart" data-i="-1" style="overflow:hidden"><div class="inner" style="padding:{16 if prog else 0}px 0 {16 if prog else 32}px"><div style="display:flex;justify-content:center"><button type="button" id="smartbtn" style="height:32px;border:none;border-radius:{R}px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(13,500,TX)};display:inline-flex;align-items:center;padding:0 16px"><span id="smartlabel">Hide {sum(1 for x in items if not x["needed"])} optional</span></button></div></div></div>'
    if prog:
        body += f'<div style="display:flex;align-items:center;justify-content:space-between;min-height:24px;padding-bottom:8px"><h4 style="margin:0;display:flex;gap:6px;align-items:baseline;{s(17,500)}">Answers<span id="qcount" style="{s(13,400,LB)}">· {len(items)} questions</span></h4></div>'
    last = max(i for i,x in enumerate(items) if x["needed"])
    body += '<div id="list" style="position:relative">'
    for i,sc in enumerate(items):
        body += opt_wrap(i, sc, first=(i==0 or prog))
        if i == last: body += smart
    body += '</div>'
    if prog: body += '<div style="height:24px"></div>'
    chips = ''.join(f'<button type="button" class="chip" data-i="{i}" style="display:none;height:24px;padding:0 8px;border:none;border-radius:{R}px;background:{CTL};{s(13,400,T2)};margin:0 6px 6px 0">{H.escape(sc["name"])}</button>' for i,sc in enumerate(items) if not sc["needed"])
    body += f'<div id="hiddenrow" style="overflow:hidden;height:0"><div style="padding-bottom:24px"><div style="border-top:1px solid {LINE};padding-top:12px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span id="hiddenlabel" style="{s(13,500,T2)}">Hidden</span>{btxt("Show all","showall")}</div><div style="display:flex;flex-wrap:wrap">{chips}</div></div></div></div>'
    fl, fa, ff = w.get("footer", ("Saved · just now","Done",False))
    b = (f'<span style="height:32px;padding:0 16px;border-radius:{R}px;background:{ACC};{s(13,500,ONACC)};display:inline-flex;align-items:center">{fa}</span>' if ff else f'<span style="height:32px;padding:0 16px;border-radius:{R}px;background:{CTL};box-shadow:inset 0 0 0 1px {EDGE};{s(13,500,TX)};display:inline-flex;align-items:center">{fa}</span>')
    foot = f'<div style="display:flex;align-items:center;justify-content:space-between;padding:16px 24px;background:{FOOT};border-radius:0 0 16px 16px"><span id="status" style="{s(13,400,LB)}" data-base="{fl}">{fl}</span>{b}</div>'
    return f'<div id="win" role="dialog" style="width:440px;box-sizing:border-box;background:{MOD};border-radius:16px;box-shadow:0 24px 64px rgba(0,0,0,.55);display:flex;flex-direction:column;max-height:1118px">{head_html(w)}<div id="body" style="padding:24px 24px 0;overflow:hidden;flex:1 1 auto;min-height:0">{body}</div>{foot}</div>'

def left_html(w, idx, total):
    items = w.get("sections") or w.get("questions")
    need = ''.join(f'<li style="{s(17,400,TX,lh=30)}">{H.escape(x["name"])}</li>' for x in items if x["needed"])
    opt = ''.join(f'<li class="lopt" data-i="{i}" style="{s(17,400,T2,lh=30)};display:flex;justify-content:space-between;gap:24px"><span class="ln">{H.escape(x["name"])}</span><span class="ls" style="{s(15,400,LB,lh=30)}">Shown</span></li>' for i,x in enumerate(items) if not x["needed"])
    return f'''<div style="width:560px;display:flex;flex-direction:column;gap:40px">
<div style="display:flex;flex-direction:column;gap:8px"><span style="{s(17,400,LB,fam=MONO)}">{idx} of {total}</span><h1 style="margin:0;{s(31,500,lh=40)};font-size:56px;line-height:64px">{w["kind"]}</h1></div>
<div style="display:flex;flex-direction:column;gap:12px"><h2 style="margin:0;{s(20,500)}">Needed · {sum(1 for x in items if x["needed"])}</h2><ul style="margin:0;padding:0;list-style:none">{need}</ul></div>
<div style="display:flex;flex-direction:column;gap:12px"><h2 style="margin:0;{s(20,500)}">Optional · {sum(1 for x in items if not x["needed"])}</h2><ul style="margin:0;padding:0;list-style:none;width:440px">{opt}</ul></div>
<p id="phase" style="margin:0;{s(20,500,ACC)};min-height:28px"></p>
</div>'''

DUR=0.42
FILL = {'prompt': (2, 'Billing: sorry for the double charge. The refund is on its way.'), 'dataset': (1, '240 tickets from November, used to test the router.'), 'tool': (3, "The builder's own"), 'agent': (4, 'Claude Code · Slack'), 'team': (1, 'The lead hands out tickets; the others write'), 'manual': (3, 'As planned'), 'check': (2, '38 of 40 passed'), 'session': (1, 'Opus 5.5'), 'code': (2, 'src/router.ts'), 'system-prompt': (4, 'v2'), 'retrieval': (5, 'Top 5'), 'repo': (5, 'src/bot'), 'result': (2, 'The live router'), 'decision': (3, 'Once per ticket'), 'file': (1, 'The categories we started with')}
def orders(items, filled=()):
    top=[i for i,x in enumerate(items) if x["needed"] or i in filled]
    rest=[i for i,x in enumerate(items) if i not in top]
    if not filled:
        last=max(i for i,x in enumerate(items) if x["needed"])
        o=[]; 
        for i in range(len(items)):
            o.append(i)
            if i==last: o.append(-1)
        return o
    return top+[-1]+rest
def events_standard(w):
    items = w.get("sections") or w.get("questions")
    fi, text = FILL[w["key"]]
    opts=[i for i,x in enumerate(items) if not x["needed"] and i!=fi]
    n=len(opts); ev=[]
    F=1.4; ev.append(dict(t=F,press=f'.sec[data-i="{fi}"] .fill, .sec[data-i="{fi}"] .edit'))
    ev.append(dict(t=F+0.25,type=fi,text=text,dur=min(1.6,0.05*len(text)+0.3)))
    M=F+0.25+min(1.6,0.05*len(text)+0.3)+0.5
    ev.append(dict(t=M,filled=fi)); ev.append(dict(t=M,move=1)); ev.append(dict(t=M+0.2,label=f"Hide {n} optional"))
    T=M+0.55+1.6
    ev.append(dict(t=T-0.25,press="#smartbtn"))
    for k,i in enumerate(opts): ev.append(dict(t=T+k*0.09,i=i,to=0))
    ev.append(dict(t=T+0.05,i=-1,to=0))
    tEnd=T+n*0.09+DUR
    pick=opts[n//2]; P=tEnd+1.6
    ev.append(dict(t=P-0.25,press=f'.chip[data-i="{pick}"]'))
    ev.append(dict(t=P,label="Hide 1 optional")); ev.append(dict(t=P,i=pick,to=1)); ev.append(dict(t=P,i=-1,to=1))
    U=P+DUR+1.6
    rest=[i for i in opts if i!=pick]
    ev.append(dict(t=U-0.25,press=".showall")); ev.append(dict(t=U+0.15,label=f"Hide {n} optional"))
    for k,i in enumerate(reversed(rest)): ev.append(dict(t=U+k*0.07,i=i,to=1))
    UE=U+len(rest)*0.07+DUR
    nm=items[fi]["name"]
    phases=[(0,"Opened with every detail"),(F,f"Filling in {nm}"),(M,f"{nm} has a value, so it moves up"),(T-0.25,f"Hide {n} optional"),(tEnd,f"The smallest {w['kind'].lower()} window"),(P-0.25,f"Bring back one: {items[pick]['name']}"),(U-0.25,"Show all brings back the rest"),(UE,"Every detail back")]
    return ev, phases, UE+1.6, orders(items), orders(items,(fi,))
def events_intro(w):
    ev=[dict(t=1.6,press='.hidebtn[data-i="2"]'),dict(t=1.8,i=2,to=0),dict(t=2.0,label="Hide 4 optional"),
        dict(t=3.2,press='.hidebtn[data-i="3"]'),dict(t=3.4,i=3,to=0),dict(t=3.6,label="Hide 3 optional"),
        dict(t=4.8,press='.hidebtn[data-i="4"]'),dict(t=5.0,i=4,to=0),dict(t=5.2,label="Hide 2 optional"),
        dict(t=6.6,press='.chip[data-i="3"]'),dict(t=6.8,i=3,to=1),dict(t=6.9,label="Hide 3 optional"),
        dict(t=8.4,press='.showall'),dict(t=8.6,i=4,to=1),dict(t=8.67,i=2,to=1),dict(t=8.8,label="Hide 5 optional")]
    phases=[(0,"One detail at a time"),(1.6,"Hide Response"),(3.2,"Hide Outputs"),(4.8,"Hide Facts"),(6.6,"Bring back one: Outputs"),(8.4,"Show all brings back the rest")]
    items=w['sections']
    return ev, phases, 10.6, orders(items), orders(items)

ORDER=[w["key"] for w in W]
out={}
scenes=[("intro",W[0],events_intro)]+[(w["key"],w,events_standard) for w in W]
for n,(key,w,fn) in enumerate(scenes):
    ev,ph,dur,oa,ob=fn(w)
    idx = 1 if key=="intro" else ORDER.index(key)+1
    page=f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Geist;src:url(Geist-Variable.woff2) format("woff2");font-weight:100 900}}
@font-face{{font-family:'Geist Mono';src:url(GeistMono-Variable.woff2) format("woff2");font-weight:100 900}}
html,body{{margin:0;background:{FR};width:1920px;height:1080px;overflow:hidden;-webkit-font-smoothing:antialiased}}
.pressed{{filter:brightness(1.35)}} u{{text-underline-offset:3px;color:{T2}}}
</style></head><body>
<div style="position:absolute;left:180px;top:150px">{left_html(w, idx, len(W))}</div>
<div style="position:absolute;left:1180px;top:42px;zoom:0.88">{window_html(w)}</div>
<script>window.EV={json.dumps(ev)};window.PH={json.dumps(ph)};window.DUR={DUR};window.LEN={dur};window.OA={json.dumps(oa)};window.OB={json.dumps(ob)};</script>
<script src="anim.js"></script></body></html>'''
    open(f's{n:02d}-{key}.html','w').write(page)
    out[f's{n:02d}-{key}']=dur
json.dump(out,open('scenes.json','w'),indent=1)
print(out, sum(out.values()))

import sys, json, datetime
import os; _d=os.path.dirname(__file__); sys.path.insert(0,_d); sys.path.insert(0,os.path.join(_d,'../../step-windows/source'))
from proposed import s, TX, T2, LB, ACC, FR, MOD, LINE, WELL, F1, F2, F4, MONO, tab
import v2
OUT=os.path.join(os.path.dirname(__file__),'../canvas/')
HEAD='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500&amp;family=Geist+Mono:wght@400;500&amp;display=swap">
<style>
body{{margin:0;background:#040504}}
a{{color:#A4AAA5}}a:hover{{color:#EDEFEC}}
</style>
</helmet>
<div style="width:{w}px;min-height:{h}px;box-sizing:border-box;padding:32px;background:#040504;font-family:Geist,system-ui,sans-serif;color:#EDEFEC">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
def board(name, title, w, h, body):
    open(OUT+name,'w').write(HEAD.format(title=title,w=w,h=h,body=body))
def p(t, c=T2, size=15): return f'<p style="margin:0;{s(size,400,c)}">{t}</p>'
def h2(t): return f'<h2 style="margin:0;{s(20,500)}">{t}</h2>'
def li(items): return '<ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px">'+''.join(f'<li style="{s(15,400,T2)}">{x}</li>' for x in items)+'</ul>'
def block(title, inner): return f'<section style="display:flex;flex-direction:column;gap:12px;padding:24px;border-radius:12px;background:#121513">{h2(title)}{inner}</section>'
rows = [("Code prompt","Its own step","Code is the instruction sent to the harness, with optional words such as “why does this fail?”","4 · Code prompt"),
        ("Code, sent with a prompt","Inside the prompt’s step","Code sent alongside a prompt: an existing file, a pasted function, an error","3.2 · Code · Sent with Step 3"),
        ("Code, made by a prompt","An output tab of the prompt","Code the harness wrote. Most code in a build is this kind, and it arrives by import","3.4 · Code · Made by Step 3"),
        ("Code written by hand","Attached to a manual step","Code the builder wrote or ran themselves between prompts","6.1 · Code · written by hand")]
table = '<div style="display:grid;grid-template-columns:200px 200px minmax(0,1fr) 240px;border-top:1px solid #2A302C">'+''.join(
  ''.join(f'<span style="padding:12px 12px 12px 0;border-bottom:1px solid #2A302C;{s(13 if i else 15,500 if i in (0,) else 400,TX if i in (0,2) else T2, fam=(MONO if i==3 else None) or "Geist,system-ui,sans-serif")}">{c}</span>' for i,c in enumerate(r)) for r in [("Where it sits","Shown as","What it is","Its eyebrow")]+rows)+'</div>'
main = f'''<div style="display:flex;flex-direction:column;gap:32px">
<div style="display:flex;flex-direction:column;gap:8px"><h1 style="margin:0;{s(31,500,lh=40)}">Code belongs to a prompt</h1>
{p("A build shows how someone made something with a harness. Code is what each prompt produced, and what is carried from one step to the next. So code is never a step of its own unless it is the instruction itself.")}</div>
{block("Four places code sits", table)}
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px">
{block("What changed from the first drawing", li(["“How it was made” is gone. Harness and model come from the session; the prompt is the step the code belongs to. The place line says it.","“Changed after the AI wrote it?” stays, for code made by a prompt only.","“What does this code do?” is optional for code made by a prompt, because the prompt says what was asked. It is required for code sent with a prompt and for code not shared.","Versions come from the tabs. The same file in the same colour across steps is one file’s history, so Step 3 shows its change from Step 1’s version without a picker.","Licence comes from the repository in the session’s setup."]))}
{block("What the research kept", li(["Whole file, part of a file or changes to a file, with “Not sure”.","Changes and Resulting code as two views, with Copy resulting code kept apart from Copy changes · patch.","Language is a suggestion: “suggested from the code” or “read from the file name”, and a choice by hand wins.","Files from one response stay together as one step’s outputs.","The scan says what it can’t promise.","A filled optional detail moves up when the builder leaves the field, never while typing."]))}
</div>
{block("Not decided here", li(["How the connector brings a coding harness’s file edits in as outputs. This drawing assumes it does.","Whether a code prompt’s words are required. Drawn optional."]))}
</div>'''
board("Main.dc.html","Code belongs to a prompt",1240,1400,main)
def wb(name,title,key,w,h): board(name,title,w,h,v2.items[key])
wb("Add-code.dc.html","Add code: where it goes","add-code",512,620)
wb("List.dc.html","How code shows on the List","list",520,720)
wb("Code-prompt.dc.html","Code prompt, builder","code-prompt",512,1380)
wb("Code-sent-with.dc.html","Code sent with a prompt, builder","code-sent-with",512,1300)
wb("Code-made-by.dc.html","Code made by a prompt, builder","code-made-by",512,1460)
wb("Code-made-by-reader.dc.html","Code made by a prompt, reader","code-made-by-reader",512,1190)
wb("Manual-with-code.dc.html","Manual step with code attached","manual-with-code",512,760)
B={"Main.dc.html":dict(x=0,y=0,w=1240,h=1400,title="Code belongs to a prompt"),
 "Add-code.dc.html":dict(x=0,y=1760,w=512,h=620,title="Add code"),
 "List.dc.html":dict(x=592,y=1760,w=520,h=720,title="On the List"),
 "Code-prompt.dc.html":dict(x=0,y=2830,w=512,h=1380,title="Code prompt · builder"),
 "Code-sent-with.dc.html":dict(x=592,y=2830,w=512,h=1300,title="Code sent with a prompt · builder"),
 "Code-made-by.dc.html":dict(x=1184,y=2830,w=512,h=1460,title="Code made by a prompt · builder"),
 "Code-made-by-reader.dc.html":dict(x=1776,y=2830,w=512,h=1190,title="Code made by a prompt · reader"),
 "Manual-with-code.dc.html":dict(x=2368,y=2830,w=512,h=760,title="Manual step with code")}
c={"v":3,"createdOnFiles":{"v":1,"at":datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")},"title":"Code in builds: windows and tiles","launch":{"view":"canvas"},"pages":[],
 "boards":B,"order":list(B),"notes":{"where":{"x":0,"y":1520,"text":"Where code goes","kind":"title1","maxW":1112},"windows":{"x":0,"y":2600,"text":"The windows","kind":"title1","maxW":2880}},"designSystems":[]}
json.dump(c,open(OUT+'canvas.json','w'),indent=1)
print("ok")

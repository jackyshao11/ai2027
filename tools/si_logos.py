
import json, os, hashlib, subprocess
ROOT="/home/sprite/work/ai2027"
MAP = {"DeepSeek":"deepseek","文心一言":"baidu","月之暗面":"moonshotai","稀宇科技":"minimax","小米":"xiaomi","联想集团":"lenovo"}
cs=json.load(open(ROOT+"/tools/companies.json",encoding="utf-8"))
byName={c["name"]:c for c in cs}
os.makedirs("/tmp/svg",exist_ok=True)
items=[]
for name,slug in MAP.items():
    p="/tmp/svg/%s.svg"%slug
    r=subprocess.run(["curl","-sL","--max-time","20","-o",p,"https://cdn.simpleicons.org/%s"%slug],capture_output=True)
    if os.path.exists(p) and os.path.getsize(p)>300:
        items.append((name,p))
        print("got",name)
# render with playwright
html='<html><body style="margin:0;background:transparent">' + "".join(
    '<div id="d%d" style="width:256px;height:256px;display:grid;place-items:center"><img src="file://%s" style="width:200px;height:200px"></div>'%(i,p) for i,(n,p) in enumerate(items)) + "</body></html>"
open("/tmp/si.html","w").write(html)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch()
    pg=b.new_page(viewport={"width":300,"height":300}, device_scale_factor=1)
    pg.goto("file:///tmp/si.html")
    pg.wait_for_timeout(1500)
    for i,(name,p) in enumerate(items):
        el=pg.query_selector("#d%d"%i)
        path="/tmp/svg/%s.png"%MAP[name]
        el.screenshot(path=path, omit_background=True)
        slug=hashlib.md5(name.encode()).hexdigest()[:10]
        dst=ROOT+"/assets/logos/"+slug+".png"
        subprocess.run(["cp",path,dst])
        byName[name]["logofile"]="assets/logos/"+slug+".png"
        print("saved",name)
    b.close()
json.dump(cs,open(ROOT+"/tools/companies.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)

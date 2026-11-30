
import json, html, re
ROOT = "/home/sprite/work/ai2027"
cs = json.load(open(ROOT + "/tools/companies.json", encoding="utf-8"))
tpl = open(ROOT + "/tools/template.html", encoding="utf-8").read()

CATS = [
 ("chat","对话产品","#4f46e5","#7c3aed","#f2f1fd"),
 ("chip","AI 芯片","#f59e0b","#f97316","#fef6e7"),
 ("vision","计算机视觉","#ec4899","#f43f5e","#fdeef5"),
 ("hardware","智能硬件","#14b8a6","#0ea5e9","#e9f8f6"),
 ("aigc","AIGC 创作","#8b5cf6","#d946ef","#f5effd"),
 ("auto","自动驾驶","#3b82f6","#06b6d4","#ecf4ff"),
 ("audio","智能语音","#f97316","#ef4444","#fff1e8"),
 ("decision","决策智能","#0ea5e9","#6366f1","#eaf6fd"),
 ("finance","金融科技","#d97706","#eab308","#fdf7e2"),
 ("medical","医疗健康","#10b981","#22c55e","#e9faf2"),
 ("robotics","机器人","#ef4444","#f97316","#fdecec"),
]
cmap = {c[0]: {"id":c[0],"label":c[1],"color":c[2],"color2":c[3],"tint":c[4]} for c in CATS}

def badge(name):
    n = name.strip()
    if re.match(r"[A-Za-z]", n):
        return n[0].upper()
    return n[0]

data = []
for c in cs:
    cat = cmap.get(c["category"], {"label":"AI","color":"#4f46e5","color2":"#7c3aed","tint":"#f4f4fb"})
    tags = [t for t in c["tags"] if t != "featured"]
    data.append({
        "n": c["name"], "u": c["url"], "d": c["desc"], "c": c["category"],
        "cat": cat["label"], "city": c["city"], "f": c["founded"],
        "tags": tags, "l": c.get("logofile") or None, "b": badge(c["name"]),
    })
# sort: featured first, then category order
order = {k:i for i,k in enumerate([c[0] for c in CATS])}
feat = {c["name"] for c in cs if "featured" in c["tags"]}
data.sort(key=lambda d: (0 if d["n"] in feat else 1, order.get(d["c"], 99)))

cats_js = json.dumps([cmap[c[0]] for c in CATS if any(d["c"]==c[0] for d in data)], ensure_ascii=False)
data_js = json.dumps(data, ensure_ascii=False, separators=(",", ":"))

out = (tpl.replace("__CATS__", cats_js)
          .replace("__DATA__", data_js)
          .replace("__COUNT__", str(len(data)))
          .replace("__CATCOUNT__", str(len(set(d["c"] for d in data))))
          .replace("__CITYCOUNT__", str(len(set(d.get("city") or "" for d in data) - {""}))))
open(ROOT + "/index.html", "w", encoding="utf-8").write(out)
print("built", len(out), "bytes,", len(data), "companies,", sum(1 for d in data if d["l"]), "with logo")

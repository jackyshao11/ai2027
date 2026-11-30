
import json, os, re, hashlib, io
import requests, urllib3
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

urllib3.disable_warnings()
ROOT = "/home/sprite/work/ai2027"
cands = json.load(open(ROOT + "/tools/candidates.json", encoding="utf-8"))
existing = json.load(open(ROOT + "/tools/companies.json", encoding="utf-8"))
ex_names = {c["name"] for c in existing}
ex_dom = {re.sub(r"^www\.", "", c.get("url","").split("//")[-1].split("/")[0]) for c in existing}

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36"}

def ok_html(url):
    try:
        r = requests.get(url, headers=UA, timeout=12, verify=False, allow_redirects=True)
        if r.status_code >= 400:
            return None
        t = r.text or ""
        return (r.url, r.status_code, t[:200000])
    except Exception:
        return None

def fetch_logo(name, domain):
    h = hashlib.md5(domain.encode()).hexdigest()[:10]
    path = ROOT + "/assets/logos/" + h + ".png"
    if os.path.exists(path) and os.path.getsize(path) > 300:
        return ("assets/logos/" + h + ".png", "cached")
    tries = [
        "https://www.google.com/s2/favicons?domain=" + domain + "&sz=128",
        "https://icons.duckduckgo.com/ip3/" + domain + ".ico",
        "https://" + domain + "/favicon.ico",
        "https://" + domain + "/favicon.png",
    ]
    for u in tries:
        try:
            r = requests.get(u, headers=UA, timeout=10, verify=False)
            if r.status_code != 200 or len(r.content) < 400:
                continue
            im = Image.open(io.BytesIO(r.content)).convert("RGBA")
            if im.width < 24:
                continue
            im.thumbnail((128,128))
            bg = Image.new("RGBA", im.size, (255,255,255,0))
            bg.alpha_composite(im)
            bg.convert("RGB").save(path)
            return ("assets/logos/" + h + ".png", u.split("/")[2])
        except Exception:
            continue
    return (None, None)

def work(c):
    dom = re.sub(r"^https?://", "", c["domain"]).split("/")[0]
    name = c["name"]
    if name in ex_names or re.sub(r"^www\.","",dom) in ex_dom:
        return ("dup", None)
    res = None
    got = None
    for url in ("https://" + dom, "https://www." + dom):
        res = ok_html(url)
        if res: break
    if not res:
        return ("dead", None)
    final, code, text = res
    lg, src = fetch_logo(name, dom)
    item = {
        "id": "",
        "name": name,
        "logo": "https://" + dom + "/favicon.ico",
        "url": final.split("?")[0].rstrip("/"),
        "desc": c["desc"],
        "tags": [],
        "category": c["category"],
        "founded": c.get("founded",""),
        "city": c.get("city",""),
    }
    if lg: item["logofile"] = lg
    return ("ok", item)

with ThreadPoolExecutor(max_workers=16) as ex:
    results = list(ex.map(work, cands))

good = [r[1] for r in results if r[0] == "ok"]
status = {}
for r in results: status[r[0]] = status.get(r[0],0)+1
json.dump(good, open(ROOT + "/tools/candidates_ok.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
print(status, "kept", len(good))
dead = [c["name"]+"|"+c["domain"] for c,r in zip(cands,results) if r[0]=="dead"]
print("DEAD:", "; ".join(dead))

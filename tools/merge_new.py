
import json, os, io, hashlib, requests
from PIL import Image
from urllib.parse import urlparse

ROOT = "/home/sprite/work/ai2027"
os.chdir(ROOT)
cs = json.load(open("tools/companies.json", encoding="utf-8"))
ok = json.load(open("tools/candidates_ok.json", encoding="utf-8"))
have_urls = {c["url"].rstrip("/") for c in cs}
have_names = {c["name"] for c in cs}
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36"}

def good(img):
    img = img.convert("RGBA")
    px = list(img.resize((24, 24)).convert("L").getdata())
    m = sum(px) / len(px)
    var = (sum((p - m) ** 2 for p in px) / len(px)) ** 0.5
    return var > 8

def fetch_logo(dom):
    tries = ["https://www.google.com/s2/favicons?domain=%s&sz=128" % dom,
             "https://%s/apple-touch-icon.png" % dom,
             "https://%s/favicon.ico" % dom]
    for u in tries:
        try:
            r = requests.get(u, headers=UA, timeout=12)
            if r.status_code == 200 and len(r.content) > 500:
                img = Image.open(io.BytesIO(r.content))
                img.load()
                if img.width < 24:
                    continue
                if not good(img):
                    continue
                img = img.convert("RGBA")
                img.thumbnail((128, 128), Image.LANCZOS)
                name = hashlib.md5(dom.encode()).hexdigest()[:10] + ".png"
                path = "assets/logos/" + name
                img.save(path)
                return "assets/logos/" + name
        except Exception:
            continue
    return None

added, skipped = 0, []
for c in ok:
    u = c["url"].rstrip("/")
    if u in have_urls or c["name"] in have_names:
        skipped.append(c["name"]); continue
    dom = urlparse(u).netloc
    lf = c.get("logofile")
    if not (lf and os.path.exists(lf)):
        lf = fetch_logo(dom)
    c["logofile"] = lf or ""
    c["id"] = ""
    if not c.get("tags"): c["tags"] = []
    cs.append(c)
    have_urls.add(u); have_names.add(c["name"])
    added += 1
    print(("logo " if c["logofile"] else "nologo "), c["name"])

json.dump(cs, open("tools/companies.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("added", added, "total", len(cs), "skipped", len(skipped), skipped[:5])

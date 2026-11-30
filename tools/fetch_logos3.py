
import json, os, re, hashlib, subprocess, urllib.parse
from urllib.parse import urljoin, urlparse, quote
from PIL import Image

P = "/home/sprite/work/ai2027/tools/companies.json"
OUT = "/home/sprite/work/ai2027/assets/logos"
companies = json.load(open(P, encoding="utf-8"))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"

def get(url, out="/tmp/x.bin", t="15"):
    subprocess.run(["curl","-sL","--max-time",t,"-A",UA,"-o",out,url], capture_output=True)
    return os.path.exists(out) and os.path.getsize(out) > 400

def save(src, slug, minside=40):
    try:
        im = Image.open(src)
        im.load()
        im = im.convert("RGBA")
        if min(im.size) < minside: return False
        bbox = im.getbbox()
        if bbox: im = im.crop(bbox)
        if min(im.size) < 16: return False
        im.thumbnail((256,256), Image.LANCZOS)
        c = Image.new("RGBA",(256,256),(0,0,0,0))
        c.paste(im, ((256-im.width)//2,(256-im.height)//2), im)
        c.save(os.path.join(OUT, slug + ".png"))
        return True
    except Exception:
        return False

def wiki_image(name):
    q = urllib.parse.quote(name)
    for lang in ("zh","en"):
        api = f"https://{lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch={q}&gsrlimit=1&prop=pageimages&piprop=original|thumbnail&pithumbsize=400&format=json"
        o = "/tmp/w.json"
        if not get(api, o, "15"): continue
        try:
            d = json.load(open(o, encoding="utf-8"))
            pages = (d.get("query") or {}).get("pages") or {}
            for p in pages.values():
                u = (p.get("original") or {}).get("source") or (p.get("thumbnail") or {}).get("source")
                if u and re.search(r"\.(png|jpg|jpeg|svg|webp)$", u, re.I): return u
        except Exception: pass
    return None

fixed = 0
still = []
for c in companies:
    if c.get("logofile"): continue
    slug = hashlib.md5(c["name"].encode()).hexdigest()[:10]
    base = c["url"].rstrip("/")
    host = urlparse(c["url"]).netloc
    got = False
    # 1) google favicon 256
    if get("https://www.google.com/s2/favicons?domain=" + host + "&sz=256", "/tmp/g.png", "15"):
        got = save("/tmp/g.png", slug, 48)
    # 2) duckduckgo
    if not got and get("https://icons.duckduckgo.com/ip3/" + host + ".ico", "/tmp/d.bin", "15"):
        got = save("/tmp/d.bin", slug, 48)
    # 3) common logo paths
    if not got:
        for p in ("/logo.png","/static/logo.png","/images/logo.png","/img/logo.png","/logo.svg","/static/img/logo.png","/assets/logo.png","/favicon.svg"):
            if get(base + p, "/tmp/l.bin", "12") and save("/tmp/l.bin", slug, 48):
                got = True; break
    # 4) wikipedia
    if not got:
        u = wiki_image(c["name"])
        if u and get(u, "/tmp/wk.bin", "20"):
            got = save("/tmp/wk.bin", slug, 40)
    # 5) ico upscale fallback
    if not got and get(base + "/favicon.ico", "/tmp/f.ico", "12"):
        got = save("/tmp/f.ico", slug, 16)
    if got:
        c["logofile"] = "assets/logos/" + slug + ".png"; fixed += 1
    else:
        still.append(c["name"])

json.dump(companies, open(P,"w",encoding="utf-8"), ensure_ascii=False, indent=1)
have = sum(1 for c in companies if c.get("logofile"))
print("fixed:", fixed, "have:", have, "/", len(companies))
print("missing:", still)


import json, os, re, hashlib, subprocess
from urllib.parse import urljoin, urlparse
from PIL import Image

P = "/home/sprite/work/ai2027/tools/companies.json"
OUT = "/home/sprite/work/ai2027/assets/logos"
companies = json.load(open(P, encoding="utf-8"))
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

def get(url, out="/tmp/x.bin", t="10"):
    subprocess.run(["curl","-sL","--max-time",t,"-A",UA,"-o",out,url], capture_output=True)
    return os.path.exists(out) and os.path.getsize(out) > 200

def save(src, slug):
    try:
        im = Image.open(src).convert("RGBA")
        if min(im.size) < 16: return False
        bbox = im.getbbox()
        if bbox: im = im.crop(bbox)
        im.thumbnail((256,256), Image.LANCZOS)
        c = Image.new("RGBA",(256,256),(0,0,0,0))
        c.paste(im, ((256-im.width)//2,(256-im.height)//2), im)
        c.save(os.path.join(OUT, slug + ".png"))
        return True
    except Exception:
        return False

tries = 0; fixed = 0
for c in companies:
    if c.get("logofile"): continue
    host = urlparse(c["url"]).netloc
    if not host: continue
    slug = hashlib.md5(c["name"].encode()).hexdigest()[:10]
    got = False
    # 1) clearbit
    if not got and get("https://logo.clearbit.com/" + host, "/tmp/cb.bin", "12"):
        got = save("/tmp/cb.bin", slug)
    # 2) homepage icons
    if not got and get(c["url"], "/tmp/home.html", "12"):
        try:
            h = open("/tmp/home.html", encoding="utf-8", errors="ignore").read()
        except Exception:
            h = ""
        cands = re.findall(r'<link[^>]+rel=["\'](?:apple-touch-icon[^"\']*|icon)["\'][^>]*>', h, re.I)
        urls = []
        for tag in cands:
            m = re.search(r'href=["\']([^"\']+)', tag)
            if m: urls.append(urljoin(c["url"], m.group(1)))
        urls.append(urljoin(c["url"], "/apple-touch-icon.png"))
        urls.append(urljoin(c["url"], "/favicon.ico"))
        for u in urls[:4]:
            if get(u, "/tmp/i.bin", "10") and save("/tmp/i.bin", slug):
                got = True; break
    if got:
        c["logofile"] = "assets/logos/" + slug + ".png"; fixed += 1
    tries += 1

json.dump(companies, open(P,"w",encoding="utf-8"), ensure_ascii=False, indent=1)
have = sum(1 for c in companies if c.get("logofile"))
print("tried:", tries, "fixed:", fixed, "total have:", have, "/", len(companies))
print("missing:", [c["name"] for c in companies if not c.get("logofile")])


import re, json, os, io, hashlib, subprocess
from PIL import Image

SRC = "/home/sprite/work/ai2027/index.html"
OUT = "/home/sprite/work/ai2027/assets/logos"
html = open(SRC, encoding="utf-8").read()

start = html.index("const aiCompanies = [")
end = html.index("];", start)
block = html[start:end]
items = re.findall(r"\{(.*?)\}", block, re.S)

companies = []
for it in items:
    def g(k):
        m = re.search(k + r":\s*'([^']*)'", it)
        return m.group(1) if m else ""
    tags_m = re.search(r"tags:\s*\[([^\]]*)\]", it)
    tags = re.findall(r"'([^']+)'", tags_m.group(1)) if tags_m else []
    companies.append({
        "id": g("id"), "name": g("name"), "logo": g("logo"), "url": g("url"),
        "desc": g("desc"), "tags": tags, "category": g("category"),
        "founded": g("founded"), "city": g("city"),
    })

print("companies:", len(companies))
os.makedirs(OUT, exist_ok=True)

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
ok = 0
for c in companies:
    url = c.get("logo") or ""
    slug = hashlib.md5((c["name"]).encode()).hexdigest()[:10]
    path = os.path.join(OUT, slug + ".png")
    c["logofile"] = None
    if not url:
        continue
    if os.path.exists(path):
        c["logofile"] = "assets/logos/" + slug + ".png"; ok += 1; continue
    try:
        p = subprocess.run(["curl", "-sL", "--max-time", "12", "-A", UA, "-o", "/tmp/l.bin", url], capture_output=True)
        if not os.path.exists("/tmp/l.bin") or os.path.getsize("/tmp/l.bin") < 200:
            continue
        im = Image.open("/tmp/l.bin").convert("RGBA")
        w, h = im.size
        if w < 16 or h < 16:
            continue
        # trim transparent border
        bbox = im.getbbox()
        if bbox: im = im.crop(bbox)
        im.thumbnail((256, 256), Image.LANCZOS)
        canvas = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
        canvas.paste(im, ((256 - im.width) // 2, (256 - im.height) // 2), im)
        canvas.save(path)
        c["logofile"] = "assets/logos/" + slug + ".png"
        ok += 1
    except Exception as e:
        pass

json.dump(companies, open("/home/sprite/work/ai2027/tools/companies.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("logos ok:", ok, "/", len(companies))

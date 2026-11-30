
import json, os, re, hashlib, subprocess
from urllib.parse import urljoin, urlparse
from PIL import Image
P = "/home/sprite/work/ai2027/tools/companies.json"
OUT = "/home/sprite/work/ai2027/assets/logos"
cs = json.load(open(P, encoding="utf-8"))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"
def get(u,o,t="15"):
    subprocess.run(["curl","-sL","--max-time",t,"-A",UA,"-o",o,u],capture_output=True)
    return os.path.exists(o) and os.path.getsize(o)>400
def save(src,slug,minside=40):
    try:
        im=Image.open(src); im.load(); im=im.convert("RGBA")
        if min(im.size)<minside: return False
        b=im.getbbox()
        if b: im=im.crop(b)
        if min(im.size)<16: return False
        im.thumbnail((256,256),Image.LANCZOS)
        c=Image.new("RGBA",(256,256),(0,0,0,0)); c.paste(im,((256-im.width)//2,(256-im.height)//2),im)
        c.save(os.path.join(OUT,slug+".png")); return True
    except Exception: return False
extra = {
 "全志科技": ["https://www.allwinnertech.com/uploads/logo.png","https://www.allwinnertech.com/logo.png"],
 "速腾聚创": ["https://www.robosense.ai/logo.png","https://www.robosense.cn/logo.png"],
 "石头科技": ["https://www.roborock.com/logo.png","https://cdn.roborock.com/logo.png"],
}
fixed=0; still=[]
for c in cs:
    if c.get("logofile"): continue
    slug=hashlib.md5(c["name"].encode()).hexdigest()[:10]
    got=False
    for u in extra.get(c["name"],[]):
        if get(u,"/tmp/e.bin","15") and save("/tmp/e.bin",slug,40): got=True; break
    if not got:
        host=urlparse(c["url"]).netloc
        if get(c["url"],"/tmp/h.html","20"):
            h=open("/tmp/h.html",encoding="utf-8",errors="ignore").read()
            cands=[]
            for m in re.finditer(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)',h,re.I): cands.append(m.group(1))
            for m in re.finditer(r'<img[^>]+src=["\']([^"\']*logo[^"\']*\.(?:png|svg|jpg|webp))',h,re.I): cands.append(m.group(1))
            for u in cands[:8]:
                u2=urljoin(c["url"],u)
                if get(u2,"/tmp/e2.bin","15") and save("/tmp/e2.bin",slug,40): got=True; break
    if got: c["logofile"]="assets/logos/"+slug+".png"; fixed+=1
    else: still.append(c["name"])
json.dump(cs,open(P,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print("fixed:",fixed,"have:",sum(1 for c in cs if c.get("logofile")),"/",len(cs),"missing:",still)


import json, os, re, hashlib, subprocess
from urllib.parse import urljoin, urlparse, quote
from PIL import Image

P="/home/sprite/work/ai2027/tools/companies.json"
OUT="/home/sprite/work/ai2027/assets/logos"
cs=json.load(open(P,encoding="utf-8"))
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"

def get(u,o,t="15"):
    subprocess.run(["curl","-sL","--max-time",t,"-A",UA,"-o",o,u],capture_output=True)
    return os.path.exists(o) and os.path.getsize(o)>300

def dhash(im, s=8):
    im=im.convert("L").resize((s+1,s),Image.LANCZOS)
    px=list(im.getdata()); bits=0
    for r in range(s):
        for c in range(s):
            bits=(bits<<1)|(1 if px[r*(s+1)+c]<px[r*(s+1)+c+1] else 0)
    return bits

def ham(a,b): return bin(a^b).count("1")

refs=[dhash(Image.open(x)) for x in ("/tmp/g1.png","/tmp/d1.bin") if os.path.exists(x)]

def load(p):
    im=Image.open(p); im.load(); return im

def canvas(im, minside=48):
    im=im.convert("RGBA")
    if min(im.size)<minside: return None
    b=im.getbbox()
    if b: im=im.crop(b)
    if min(im.size)<20: return None
    im.thumbnail((256,256),Image.LANCZOS)
    c=Image.new("RGBA",(256,256),(0,0,0,0))
    c.paste(im,((256-im.width)//2,(256-im.height)//2),im)
    return c

def is_placeholder(im):
    h=dhash(im)
    return any(ham(h,r)<=10 for r in refs)

def wiki(name):
    q=quote(name)
    for lang in ("zh","en"):
        api=f"https://{lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch={q}&gsrlimit=2&prop=pageimages&piprop=original|thumbnail&pithumbsize=400&format=json"
        if not get(api,"/tmp/w.json","15"): continue
        try:
            d=json.load(open("/tmp/w.json",encoding="utf-8"))
            for p in ((d.get("query") or {}).get("pages") or {}).values():
                for k in ("original","thumbnail"):
                    u=(p.get(k) or {}).get("source")
                    if u and re.search(r"\.(png|jpg|jpeg|svg|webp)$",u,re.I): yield u
        except Exception: pass

targets=[c for c in cs if not c.get("logofile")]
fixed=[]; still=[]
for c in targets:
    slug=hashlib.md5(c["name"].encode()).hexdigest()[:10]
    host=urlparse(c["url"]).netloc
    base=c["url"].rstrip("/")
    cands=[]
    # wikipedia first
    for u in wiki(c["name"]):
        cands.append((u,"wk"))
    cands.append(("https://www.google.com/s2/favicons?domain="+host+"&sz=256","g"))
    for p in ("/logo.png","/static/logo.png","/images/logo.png","/img/logo.png","/static/img/logo.png","/assets/logo.png"):
        cands.append((base+p,"path"))
    ok=False
    for u,src in cands:
        if not get(u,"/tmp/c.bin","15"): continue
        try: im=load("/tmp/c.bin")
        except Exception: continue
        if min(im.size)<48: continue
        if is_placeholder(im): continue
        cimg=canvas(im,48)
        if cimg is None: continue
        cimg.save(os.path.join(OUT,slug+".png"))
        c["logofile"]="assets/logos/"+slug+".png"; ok=True; fixed.append((c["name"],src)); break
    if not ok: still.append(c["name"])

json.dump(cs,open(P,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print("fixed:",fixed)
print("still:",still)
print("have:",sum(1 for c in cs if c.get("logofile")),"/",len(cs))


import json, os, re, hashlib, subprocess
from urllib.parse import urljoin
from PIL import Image
P="/home/sprite/work/ai2027/tools/companies.json"; OUT="/home/sprite/work/ai2027/assets/logos"
cs=json.load(open(P,encoding="utf-8"))
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"
DOM={"商量":"sensetime.com","燧原科技":"enflametech.com","黑芝麻智能":"blacksesame.com.cn","新紫光集团":"unigroup.com.cn",
"紫光国芯":"unigroupguoxin.com","景嘉微":"jingjiawei.com","北京君正":"ingenic.com.cn","全志科技":"allwinnertech.com",
"依图科技":"yitutech.com","科大智能":"csg.com.cn","无问芯穹":"infini-ai.com","海康威视":"hikvision.com",
"速腾聚创":"robosense.cn","蚂蚁集团":"antgroup.com"}
def get(u,o,t="20"):
    subprocess.run(["curl","-sL","--max-time",t,"-A",UA,"-o",o,u],capture_output=True)
    return os.path.exists(o) and os.path.getsize(o)>300
def dhash(im,s=8):
    im=im.convert("L").resize((s+1,s),Image.LANCZOS); px=list(im.getdata()); bits=0
    for r in range(s):
        for c in range(s): bits=(bits<<1)|(1 if px[r*(s+1)+c]<px[r*(s+1)+c+1] else 0)
    return bits
refs=[dhash(Image.open(x)) for x in ("/tmp/g1.png","/tmp/d1.bin") if os.path.exists(x)]
def ph(im): return any(bin(dhash(im)^r).count("1")<=10 for r in refs)
def save(im,slug):
    im=im.convert("RGBA")
    if min(im.size)<48: return False
    b=im.getbbox()
    if b: im=im.crop(b)
    if min(im.size)<20: return False
    im.thumbnail((256,256),Image.LANCZOS)
    c=Image.new("RGBA",(256,256),(0,0,0,0)); c.paste(im,((256-im.width)//2,(256-im.height)//2),im)
    c.save(os.path.join(OUT,slug+".png")); return True
fixed=[];still=[]
for c in cs:
    if c.get("logofile"): continue
    host=DOM.get(c["name"])
    if not host: still.append(c["name"]); continue
    slug=hashlib.md5(c["name"].encode()).hexdigest()[:10]
    bases=["https://"+host,"https://www."+host]
    ok=False
    for b in bases:
        if ok: break
        cands=[b+"/logo.png",b+"/static/logo.png",b+"/images/logo.png",b+"/img/logo.png",b+"/assets/logo.png",
               "https://www.google.com/s2/favicons?domain="+b+"&sz=256"]
        if get(b,"/tmp/h.html","20"):
            h=open("/tmp/h.html",encoding="utf-8",errors="ignore").read()
            for m in re.finditer(r'<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]+content=["\']([^"\']+)',h,re.I): cands.insert(0,m.group(1))
            for m in re.finditer(r'(?:src|href)=["\']([^"\']*(?:logo|Logo|LOGO)[^"\']*\.(?:png|svg|jpg|jpeg|webp))',h): cands.append(urljoin(b+"/",m.group(1)))
        for u in cands:
            if not get(u,"/tmp/c.bin","20"): continue
            try: im=Image.open("/tmp/c.bin"); im.load()
            except Exception: continue
            if ph(im): continue
            if save(im,slug):
                c["logofile"]="assets/logos/"+slug+".png"; ok=True; fixed.append(c["name"]); break
    if not ok: still.append(c["name"])
json.dump(cs,open(P,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print("fixed:",fixed); print("still:",still); print("have:",sum(1 for c in cs if c.get('logofile')),"/",len(cs))

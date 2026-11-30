
import json, os
from PIL import Image
P="/home/sprite/work/ai2027/tools/companies.json"
cs=json.load(open(P,encoding="utf-8"))
kept=0; dropped=[]
for c in cs:
    f=c.get("logofile")
    if not f: continue
    p=os.path.join("/home/sprite/work/ai2027", f)
    try:
        im=Image.open(p).convert("RGBA")
        b=im.getbbox()
        if not b: raise ValueError("empty")
        im=im.crop(b)
        w,h=im.size
        if max(w,h)<40: raise ValueError("too small source %dx%d"%(w,h))
        # fit into 224 box preserving aspect
        scale=224.0/max(w,h)
        im=im.resize((max(1,int(w*scale)),max(1,int(h*scale))), Image.LANCZOS)
        canvas=Image.new("RGBA",(256,256),(0,0,0,0))
        canvas.paste(im,((256-im.width)//2,(256-im.height)//2),im)
        canvas.save(p)
        kept+=1
    except Exception as e:
        c["logofile"]=None
        dropped.append((c["name"],str(e)))
json.dump(cs,open(P,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print("kept",kept,"dropped",len(dropped))
print(dropped[:20])

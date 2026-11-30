
import json, os
from PIL import Image
P="/home/sprite/work/ai2027/tools/companies.json"
cs=json.load(open(P,encoding="utf-8"))
kept=0
# restore dropped ones whose files still exist
for c in cs:
    if c.get("logofile"): 
        kept+=1; continue
    import hashlib
    slug=hashlib.md5(c["name"].encode()).hexdigest()[:10]
    p="/home/sprite/work/ai2027/assets/logos/"+slug+".png"
    if os.path.exists(p):
        c["logofile"]="assets/logos/"+slug+".png"; kept+=1
json.dump(cs,open(P,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print("with logo:",kept,"/",len(cs))
print("badge only:",[c["name"] for c in cs if not c.get("logofile")])

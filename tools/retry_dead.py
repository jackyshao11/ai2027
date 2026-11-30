
import json, re, requests, urllib3, time
urllib3.disable_warnings()
ROOT="/home/sprite/work/ai2027"
cands=json.load(open(ROOT+"/tools/candidates.json",encoding="utf-8"))
good={c["name"] for c in json.load(open(ROOT+"/tools/candidates_ok.json",encoding="utf-8"))}
fix={"拓尔思":"trs.cn","四维图新":"navinfo.com","循环智能":"recurrent.ai","海天瑞声":"speechocean.com","竹间智能":"emotibot.cn"}
UA={"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17 Safari/605.1.15"}
out=[]
for c in cands:
    if c["name"] in good: continue
    dom=fix.get(c["name"], c["domain"])
    hit=None
    for host in (dom, "www."+dom):
        for scheme in ("https://","http://"):
            try:
                r=requests.get(scheme+host, headers=UA, timeout=25, verify=False, allow_redirects=True)
                if r.status_code<400:
                    hit=(r.url, host); break
            except Exception: pass
        if hit: break
    if hit:
        c2=dict(c); c2["domain"]=dom; c2["url"]=hit[0].split("?")[0].rstrip("/")
        out.append(c2)
        print("OK", c["name"], hit[0])
    else:
        print("STILL DEAD", c["name"])
json.dump(out, open(ROOT+"/tools/candidates_retry.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
print("recovered", len(out))

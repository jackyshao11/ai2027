#!/usr/bin/env python3
# 一次把 app.html 里的 BUILD 和 version.json 的 build 同时 +1，永远保持一致
import json, re, datetime, pathlib
d = pathlib.Path(__file__).parent
vj = d / 'version.json'
v = json.loads(vj.read_text())
pre, n = v['build'].rsplit('.', 1)
today = datetime.date.today().strftime('%Y%m%d')
if pre != today:
    new = today + '.1'
else:
    new = pre + '.' + str(int(n) + 1)
v['build'] = new
v['time'] = datetime.datetime.utcnow().isoformat(timespec='milliseconds') + 'Z'
vj.write_text(json.dumps(v, ensure_ascii=False, indent=2) + '\n')
a = d / 'app.html'
s = a.read_text()
s2, k = re.subn(r"var BUILD='[^']*'", "var BUILD='" + new + "'", s, count=1)
assert k == 1, 'BUILD 常量没找到'
s2 = re.sub(r"\?v=\d{8}\.\d+", "?v=" + new, s2)
a.write_text(s2)
print('build ->', new)

#!/usr/bin/env python3
"""发版前跑一次：把 BUILD 号写进 version.json 和 fangchan/index.html。
用法： python3 tools/bump_build.py            # 自动 日期.序号
      python3 tools/bump_build.py 20261203.5  # 指定
"""
import json, re, sys, datetime, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
vf = root / 'fangchan' / 'version.json'
idx = root / 'fangchan' / 'index.html'

if len(sys.argv) > 1:
    build = sys.argv[1]
else:
    today = datetime.datetime.now().strftime('%Y%m%d')
    old = ''
    if vf.exists():
        try:
            old = json.loads(vf.read_text('utf-8')).get('build', '')
        except Exception:
            pass
    n = 1
    if old.startswith(today + '.'):
        try:
            n = int(old.split('.')[-1]) + 1
        except Exception:
            n = 1
    build = '%s.%d' % (today, n)

vf.write_text(json.dumps({'build': build, 'time': datetime.datetime.now().astimezone().isoformat()}, ensure_ascii=False, indent=2) + '\n', 'utf-8')
html = idx.read_text('utf-8')
new, cnt = re.subn(r"var BUILD='[^']*';", "var BUILD='%s';" % build, html, count=1)
if cnt != 1:
    sys.exit('没找到 var BUILD= 那一行，检查 index.html')
idx.write_text(new, 'utf-8')
print('build ->', build)

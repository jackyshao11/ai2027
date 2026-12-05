#!/usr/bin/env bash
# 一条命令同步所有版本标记，避免再出现「版本号改了 build 没改」导致每次打开都清缓存重载。
# 用法：scripts/bump.sh 180
set -euo pipefail
cd "$(dirname "$0")/.."
N="${1:?用法: scripts/bump.sh <版本号数字>}"
N="${N#v}"   # 允许写 v180 或 180
BUILD="$(date -u +%Y%m%d).${N}"

python3 - "$N" "$BUILD" <<'PY'
import sys, re, pathlib
n, build = sys.argv[1], sys.argv[2]
html = pathlib.Path('index.html'); js = pathlib.Path('src/main.js')
sw = pathlib.Path('sw.js'); vj = pathlib.Path('version.json')

h = html.read_text()
h = re.sub(r"var BUILD = '[^']*';", f"var BUILD = '{build}';", h, count=1)
h = re.sub(r"main\.js\?v=v?\d*", f"main.js?v={n}", h)
html.write_text(h)

j = js.read_text()
j = re.sub(r"var APP_VERSION = '[^']*';", f"var APP_VERSION = 'v{n}';", j, count=1)
j = re.sub(r"var APP_BUILD = '[^']*';", f"var APP_BUILD = '{build}';", j, count=1)
js.write_text(j)

s = sw.read_text()
s = re.sub(r"var VERSION = '[^']*';", f"var VERSION = 'rx1978-v{n}';", s, count=1)
s = re.sub(r"main\.js\?v=v?\d*", f"main.js?v={n}", s)
sw.write_text(s)

vj.write_text('{\n  "build": "%s",\n  "version": "v%s",\n  "time": "%s"\n}\n' % (build, n, __import__('datetime').datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')))
print('bumped to v%s / build %s' % (n, build))
PY
node --check src/main.js && node --check sw.js && echo "语法 OK"

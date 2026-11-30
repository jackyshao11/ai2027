#!/usr/bin/env bash
# 一键部署 RX-1978 解锁后端到 Cloudflare Worker + D1
# 需要两个环境变量：
#   CLOUDFLARE_API_TOKEN   权限：Workers Scripts:Edit、D1:Edit、Account Settings:Read
#   CLOUDFLARE_ACCOUNT_ID  在 Cloudflare 后台 Workers & Pages 概览页右下角能看到
set -euo pipefail
cd "$(dirname "$0")"

: "${CLOUDFLARE_API_TOKEN:?缺 CLOUDFLARE_API_TOKEN}"
: "${CLOUDFLARE_ACCOUNT_ID:?缺 CLOUDFLARE_ACCOUNT_ID}"

echo "== 1/4 检查 wrangler =="
npx --yes wrangler@3 --version

echo "== 2/4 创建 D1 数据库（已存在会报错，忽略）=="
OUT=$(npx --yes wrangler@3 d1 create rx1978 2>&1 || true)
echo "$OUT"
DB_ID=$(printf '%s' "$OUT" | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1 || true)

if [ -z "${DB_ID:-}" ]; then
  DB_ID=$(npx --yes wrangler@3 d1 list --json 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const a=JSON.parse(s);const x=a.find(v=>v.name==='rx1978');if(x)console.log(x.uuid)}catch(e){}})" || true)
fi

if [ -z "${DB_ID:-}" ]; then
  echo "!! 没拿到 database_id，请手动把 wrangler.toml 里的 REPLACE_WITH_D1_ID 换成真实 id" >&2
else
  echo "database_id = $DB_ID"
  sed -i "s/database_id = \".*\"/database_id = \"$DB_ID\"/" wrangler.toml
fi

echo "== 3/4 建表 =="
npx --yes wrangler@3 d1 execute rx1978 --remote --file=schema.sql --yes

echo "== 4/4 部署 =="
npx --yes wrangler@3 deploy

echo "完成。接口地址：https://rx1978-api.<你的子域>.workers.dev/api/unlock"

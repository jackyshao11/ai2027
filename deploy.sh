#!/bin/bash
# 一条命令发布到香港 ECS（8.218.133.249）
# 用法: ./deploy.sh jianli | ./deploy.sh fangchan | ./deploy.sh all
set -e
SRV=root@8.218.133.249
BASE=/home/sprite/work/ai2027

do_jianli() {
  echo ">> 发布招聘站 jianlikuaibao.com"
  rsync -az --delete --exclude 'edge-functions' --exclude '*.md' \
    --exclude 'data/*.json' "$BASE/jianli/" "$SRV:/var/www/jianli/"
  rsync -az --delete "$BASE/jianli/edge-functions/" "$SRV:/var/www/jianli-edge/edge-functions/"
  ssh $SRV 'chown -R nginx:nginx /var/www/jianli; systemctl restart jianli-api; systemctl reload nginx'
  echo ">> 发布 core API (express+postgres, /api/v1)"
  rsync -az --delete --exclude node_modules --exclude '.env' "$BASE/jianli-api/" "$SRV:/opt/jianli-api/"
  ssh $SRV 'cd /opt/jianli-api && export $(grep -v "^#" .env | xargs) && psql "$DATABASE_URL" -f schema.sql >/dev/null && systemctl restart jianli-core && systemctl is-active jianli-core'
}

do_fangchan() {
  echo ">> 发布爱夸经纪人 fangchan.aigroup2027.com"
  rsync -az --delete --exclude '*.md' --exclude 'sql' --exclude 'bump.py' --exclude 'dbg.html' \
    "$BASE/fangchan/" "$SRV:/var/www/fangchan/"
  ssh $SRV 'chown -R nginx:nginx /var/www/fangchan; systemctl reload nginx'
}

  do_aigroup() {
    echo ">> 发布主站 aigroup2027.com"
    rsync -az ~/work/ai2027/index.html ~/work/ai2027/favicon.ico "$SRV:/var/www/aigroup/"
    rsync -az --delete "$BASE/assets/" "$SRV:/var/www/aigroup/assets/"
    ssh $SRV 'chown -R nginx:nginx /var/www/aigroup; systemctl reload nginx'
  }

  case "${1:-all}" in
  jianli) do_jianli ;;
  fangchan) do_fangchan ;;
    aigroup) do_aigroup ;;
    all) do_aigroup; do_jianli; do_fangchan ;;
    *) echo "用法: $0 aigroup|jianli|fangchan|all"; exit 1 ;;
esac
echo ">> 完成"

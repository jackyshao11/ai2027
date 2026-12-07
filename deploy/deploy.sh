#!/usr/bin/env bash
# 本地一键发布：rsync 静态文件 + 重启接口，几秒生效，无构建
set -euo pipefail
if [ -z "$HOST" ]; then echo "用法: HOST=root@1.2.3.4 ./deploy.sh"; exit 1; fi
SRC="$(cd "$(dirname "$0")/../jianli" && pwd)"

rsync -az --delete \
  --exclude 'edge-functions' --exclude '*.md' --exclude 'edgeone.json' \
  "$SRC/" "$HOST:/var/www/jianli/"

rsync -az "$SRC/edge-functions/" "$HOST:/var/www/jianli-edge/edge-functions/"

ssh "$HOST" 'systemctl restart jianli-api && echo "接口已重启"'
echo "发布完成：$(date '+%H:%M:%S')"

#!/bin/bash
set -e
SRV=root@8.218.133.249
BASE=/home/sprite/work/ai2027
ssh $SRV 'mkdir -p /opt/jianli-api'
rsync -az --delete --exclude node_modules --exclude '.env' "$BASE/jianli-api/" "$SRV:/opt/jianli-api/"
ssh $SRV 'bash -s' <<'EOS'
set -e
cd /opt/jianli-api
if [ ! -f .env ]; then
  printf 'DATABASE_URL=postgres://jianli:%s@127.0.0.1:5432/jianli\nTOKEN_SECRET=%s\nWHITELIST=18621841219\nPORT=3001\n' "85b1c1c2ef520f989f19a9a440a56fc5" "$(openssl rand -hex 32)" > .env
  chmod 600 .env
fi
if [ ! -d node_modules ]; then npm install --omit=dev --silent >/dev/null 2>&1; fi
export $(grep -v '^#' .env | xargs)
psql "$DATABASE_URL" -f schema.sql >/dev/null
cat > /etc/systemd/system/jianli-core.service <<'UNIT'
[Unit]
Description=jianlikuaibao core API (express+postgres)
After=network.target postgresql.service

[Service]
Type=simple
WorkingDirectory=/opt/jianli-api
EnvironmentFile=/opt/jianli-api/.env
ExecStart=/usr/bin/node /opt/jianli-api/server.js
Restart=always
RestartSec=2
User=root

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now jianli-core
sleep 1
systemctl is-active jianli-core
curl -s -m 5 http://127.0.0.1:3001/api/v1/health
echo
ls /etc/nginx/conf.d/
EOS

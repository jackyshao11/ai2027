#!/bin/bash
set -e
if command -v psql >/dev/null; then echo "psql already present"; else
  if command -v dnf >/dev/null; then PM=dnf; else PM=yum; fi
  $PM install -y -q postgresql-server postgresql >/dev/null
fi
if [ ! -f /var/lib/pgsql/data/PG_VERSION ]; then
  PGSETUP=$(command -v postgresql-setup || echo /usr/bin/postgresql-setup)
  $PGSETUP --initdb >/dev/null 2>&1 || su postgres -c "initdb -D /var/lib/pgsql/data" >/dev/null
fi
systemctl enable --now postgresql
sleep 2
systemctl is-active postgresql
DBPASS=$(openssl rand -hex 16)
su postgres -c "psql -tAc \"SELECT 1 FROM pg_roles WHERE rolname='jianli'\"" | grep -q 1 || \
  su postgres -c "psql -c \"CREATE USER jianli WITH PASSWORD '$DBPASS'\""
su postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='jianli'\"" | grep -q 1 || \
  su postgres -c "psql -c \"CREATE DATABASE jianli OWNER jianli\""
su postgres -c "psql -c \"ALTER USER jianli WITH PASSWORD '$DBPASS'\"" >/dev/null
echo "DBPASS=$DBPASS"
psql --version

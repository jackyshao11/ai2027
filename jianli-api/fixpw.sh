#!/bin/bash
cd /tmp
CONF=$(su postgres -c "psql -tAc 'show config_file'" | tr -d ' ')
echo "conf=$CONF"
grep -n "password_encryption" "$CONF" || echo "password_encryption = 'scram-sha-256'" >> "$CONF"
sed -i "s/^#\?password_encryption.*/password_encryption = 'scram-sha-256'/" "$CONF"
systemctl reload postgresql; sleep 1
su postgres -c "psql -c \"ALTER USER jianli WITH PASSWORD '85b1c1c2ef520f989f19a9a440a56fc5'\""
su postgres -c "psql -tAc \"select rolname, left(rolpassword,14) from pg_authid where rolname='jianli'\""
PGPASSWORD=85b1c1c2ef520f989f19a9a440a56fc5 psql -h 127.0.0.1 -U jianli -d jianli -c "select current_user"

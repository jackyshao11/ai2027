#!/bin/bash
B=https://jianlikuaibao.com/api/v1
P=18621841219
echo "--- send-code"
S=$(curl -s -m 10 -X POST $B/auth/send-code -H 'Content-Type: application/json' -d "{\"phone\":\"$P\"}")
echo "$S"
CODE=$(echo "$S" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("devCode",""))')
echo "--- verify"
V=$(curl -s -m 10 -X POST $B/auth/verify -H 'Content-Type: application/json' -d "{\"phone\":\"$P\",\"code\":\"$CODE\"}")
echo "$V" | head -c 300; echo
T=$(echo "$V" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')
echo "--- put resume"
curl -s -m 10 -X PUT $B/resume -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
 -d '{"name":"测试","phone":"18621841219","expect_job":"数控车床","city":"昆山","birth_year":1986,"expect_salary":"10-12K","skills":["数控","调机"]}' | head -c 400; echo
echo "--- get resume"
curl -s -m 10 $B/resume -H "Authorization: Bearer $T" | head -c 300; echo
echo "--- share"
SH=$(curl -s -m 10 -X POST $B/share -H "Authorization: Bearer $T")
echo "$SH"
TOK=$(echo "$SH" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')
echo "--- public /r/$TOK"
curl -s -m 10 $B/r/$TOK | head -c 500; echo
echo "--- bad token"
curl -s -m 10 -o /dev/null -w '%{http_code}\n' $B/r/0000000000000000
echo "--- no auth"
curl -s -m 10 -o /dev/null -w '%{http_code}\n' $B/resume
echo "--- rate limit"
curl -s -m 10 -X POST $B/auth/send-code -H 'Content-Type: application/json' -d "{\"phone\":\"$P\"}"
echo

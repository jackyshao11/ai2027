#!/bin/bash
cd /home/sprite/work/ai2027 || exit 1
python3 tools/fetch_logos2.py
python3 tools/build.py
git add tools/companies.json assets/logos index.html tools/template.html
git -c user.name=jackyshao11 -c user.email=jackyshao11@users.noreply.github.com commit -q -m "companies: 新增 46 家 AI 企业（共 109 家），补充 logo" || echo "nothing to commit"
for i in 1 2 3 4 5; do
  git pull -q --rebase origin main 2>/dev/null
  if git push -q origin HEAD:main 2>/dev/null; then echo PUSHED; break; fi
  echo "retry $i"; sleep 15
done
git log --oneline -1

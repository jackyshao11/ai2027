import io,re,sys
p='/etc/nginx/conf.d/jianli.conf'
s=open(p,encoding='utf-8').read()
if '/api/v1/' in s:
    print('already present'); sys.exit(0)
block = """
    location ^~ /api/v1/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 25s;
    }
"""
i = s.index('    location /api/ {')
s = s[:i] + block.lstrip('\n') + s[i:]
open(p,'w',encoding='utf-8').write(s)
print('inserted at', i)

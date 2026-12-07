# 招聘站自建服务器部署包

纯静态站 + 5 个接口，不需要任何构建步骤。改完文件 rsync 上去，几秒生效。

## 一次性初始化（服务器上执行，Ubuntu/Debian）

    apt update && apt install -y nginx rsync nodejs
    mkdir -p /var/www/jianli /var/www/jianli-edge
    cp server.js package.json /var/www/jianli-edge/
    cp jianli-api.service /etc/systemd/system/
    cp nginx.conf /etc/nginx/conf.d/jianli.conf
    # 接口密钥写进 /var/www/jianli-edge/.env（阿里云核验/短信的 AK 等）
    systemctl daemon-reload && systemctl enable --now jianli-api
    nginx -t && systemctl reload nginx

## HTTPS

    apt install -y certbot python3-certbot-nginx
    certbot --nginx -d jianlikuaibao.com -d www.jianlikuaibao.com
    # certbot 自带定时续期，不用管

## 日常发布（在你本地）

    HOST=root@服务器IP ./deploy.sh

## 接口

/api/health  /api/verify/id  /api/verify/company  /api/sms/send  /api/sms/verify
原样复用 edge-functions，server.js 是 40 行的 Node 适配器，无第三方依赖。

## 注意

- 域名解析到这台机器前，必须确认 ICP 备案的接入商是这台机器的云厂商。
- 视频简历不要放本机，走对象存储（COS/OSS）+ CDN，3M 带宽扛不住视频。

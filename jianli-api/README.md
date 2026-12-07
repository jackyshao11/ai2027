# jianli-core API（真后端）

香港 ECS 8.218.133.249 · Postgres 13.23 · 库 jianli · 服务 jianli-core（127.0.0.1:3001）· nginx 反代 /api/v1/

## 表
users / resumes / share_tokens / videos / applications / sms_codes

## 接口（均已线上实测）
- GET  /api/v1/health
- POST /api/v1/auth/send-code  白名单外返回 403 signup_closed；限流返回 429 retryAfter
- POST /api/v1/auth/verify     -> HMAC token（30 天）
- GET  /api/v1/me
- GET/PUT /api/v1/resume
- POST/DELETE /api/v1/share    16 位 hex token
- GET  /api/v1/r/{token}       公共，脱敏：无手机号、无 user_id
- POST /api/v1/video/consent | /video/delete

## 发布
cd ~/work/ai2027 && ./deploy.sh jianli

## 待办
OSS 私有桶 + STS、上传回调校验、90 天清理任务、前端 /r/{token} 页与简历表单、实名抽屉、阿里云短信签名模板过审后打开 SMS_ACCESS_KEY 分支并删掉 devCode 回传

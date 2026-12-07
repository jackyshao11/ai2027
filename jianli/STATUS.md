
# 状态 v166（2025-12-07）

## 已上线
- 前端切真后端 /api/v1：登录、验证码、简历读写全部走后端，888888 与 devCode 固定码已删
- 短信白名单：仅 18621841219 可登录，其他号码 403「暂未开放注册，敬请期待」
- 429 限流：按 retryAfter 秒数渲染倒计时，手机号 60s/5 次每小时、IP 20 次每小时
- 简历上云：saveResume 触发 1.2s 防抖 PUT /api/v1/resume，登录后 pull 覆盖本地
- 分享链接：我的 → 分享简历链接 → POST /api/v1/share（16 位 hex）→ /r/{token}
- 免登录分享页 /r/{token}：share.html 静态页 + nginx ^/r/[a-f0-9]{16}$ → /share.html
- 实名按需：登录不再硬拦，投递/录视频时才 requireSeeker 弹认证
- tab-video 并进「我的」：底部只剩 职位/消息/我的，视频页从「我的 → 看视频简历」进，带返回按钮
- 健康检查：/api/v1/health 真连库

## 未做
- OSS 私有桶 + STS 直传 + 上传回调校验 + 90 天清理（视频仍存本地/EdgeOne）
- 实名核验仍是 EdgeOne mock（/api/verify/id、/api/verify/company）
- 企业端发布职位未接后端
- 投递 applications 表未接前端

## 线上验证
playwright：3 个 tab；白名单登录拿到 JWT；非白名单 403；PUT resume 200；/r/3fbaeb6e6e1bf375 正常渲染姓名/岗位/公司/技能

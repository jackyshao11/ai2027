# 招聘站（jianlikuaibao.com）

静态单页：index.html + app.vNNN.js，托管在腾讯云 EdgeOne Makers，项目 makers-qlealttjsl4d。

## 部署约定（重要）

- 项目「根目录」= jianli，「输出目录」= ./（2026-12-06 从 根目录 ./ / 输出目录 jianli 改过来）
- 只有这样才能让 jianli/edge-functions 被当成函数目录；函数文件放在 edge-functions/api/**，默认导出 `export default async function onRequest(context)`
- 路由 = 文件路径：edge-functions/api/health.js → /api/health
- 环境变量在 Makers 控制台「设置 → 环境变量」加，改完下一次部署生效

## 函数

- /api/health 探活，前端启动时调它判断后端是否上线
- /api/sms/send、/api/sms/verify 验证码；未配置短信密钥时返回 mock 码 8888
- /api/verify/id 身份二要素（阿里云 cloudauth Id2MetaVerify）
- /api/verify/company 企业二要素（阿里云 cloudauth Ent2MetaVerify）

## 需要的环境变量（配了就走权威核验，不配自动退回本地校验位模式）

ALIYUN_AK_ID、ALIYUN_AK_SECRET、ALIYUN_SMS_SIGN、ALIYUN_SMS_TEMPLATE

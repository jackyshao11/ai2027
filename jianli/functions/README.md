# 实名认证后端（EdgeOne Pages Functions）

前端已经接好：页面会先请求 `/api/health` 判断后端是否上线，
上线就走服务端核验，没上线自动退回「只算校验位」的本地模式，不会白屏。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/health | 返回当前模式（aliyun / mock） |
| POST | /api/sms/send | {phone} → {token, mock, devCode?}，60 秒限流、每号每小时 5 条 |
| POST | /api/sms/verify | {phone, code, token}，HMAC 签名令牌，10 分钟过期 |
| POST | /api/verify/id | {name, idNo} → 身份二要素核验 |
| POST | /api/verify/company | {name, uscc, legalId} → 企业二要素核验 |

## 环境变量（EdgeOne Pages → 项目设置 → 环境变量）

| 变量 | 说明 |
|---|---|
| ALIYUN_AK_ID | 阿里云 AccessKey ID（建议用 RAM 子账号，只授 AliyunYundunCloudAuthFullAccess + AliyunDysmsFullAccess） |
| ALIYUN_AK_SECRET | AccessKey Secret |
| AUTH_SECRET | 随便一串长随机字符串，用于签短信验证码令牌 |
| SMS_SIGN_NAME | 短信签名，如「快招直聘」（需报备通过） |
| SMS_TEMPLATE_CODE | 模板 CODE，如 SMS_123456789，模板变量名必须是 code |
| ALIYUN_AUTH_ENDPOINT | 可选，默认 cloudauth.aliyuncs.com |
| ALIYUN_AUTH_VERSION | 可选，默认 2019-03-07 |
| AUTH_SCENE_CODE | 可选，默认 JOB_REALNAME |

配好 AK 后 /api/health 会返回 aliyun，前端自动切换成权威核验；
配好签名和模板后短信自动走真实通道，否则验证码仍是演示的 8888。

## 计费

身份二要素 0.2 元/次，企业二要素 0.2 元/次，短信约 0.045 元/条。
未查得不计费（BizCode=3）。

## 安全

- AK 只在边缘函数里，前端拿不到
- 校验位服务端重算一遍，前端传什么都不能绕过格式校验
- 短信令牌用 HMAC 签名，篡改手机号或验证码都会失效
- 按 IP / 手机号限流，防脚本刷短信

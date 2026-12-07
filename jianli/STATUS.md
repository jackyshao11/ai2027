# 现状存档（2026-12-06）

## 一句话
招聘站 jianlikuaibao.com 的注册登录 + 实名认证已经跑通并上线，核验后端也通了，但目前是 **mock 模式**，没有接入任何真实核验、没有花过一分钱。是否开公司做这个还没决定，所以先停在这里。

## 线上是什么
- 版本：app.v153.js，index.html 只引这一个
- 访问：https://jianlikuaibao.com，进去先要手机号 + 验证码登录
- 验证码：固定 8888（mock），不发真实短信
- 实名：求职者姓名 + 18 位身份证（国标校验位、生日、年龄）；企业全称 + 18 位统一社会信用代码（GB 32100 校验位）+ 经办人姓名和身份证号
- 拦截：未实名不能投递、不能发职位、不能看候选人简历；首页顶部黄条提醒
- 页面徽章：后端在线时显示“权威核验”，离线自动退回“本地校验”

## 后端（EdgeOne Makers 项目 makers-qlealttjsl4d）
- 目录：jianli/edge-functions/，default export，路由 /api/*
- 已在线：/api/health、/api/sms/send、/api/sms/verify、/api/verify/id、/api/verify/company
- health 返回 realNameApi: mock、sms: mock
- 部署约定：项目根目录 = jianli，输出目录 = ./（否则 edge-functions 不会被识别，踩过一次）

## 要切真核验只差四个环境变量
ALIYUN_AK_ID / ALIYUN_AK_SECRET / ALIYUN_SMS_SIGN / ALIYUN_SMS_TEMPLATE
（AliyunYundunCloudAuthFullAccess + AliyunDysmsFullAccess，建议 RAM 子账号）

## 费用（决定要不要开公司时就卡在这）
- 身份二要素 0.2 元/次，企业二要素 0.2 元/次（查无此人不计费）
- 短信约 0.045 元/条
- 1000 次实名 ≈ 200 元 + 短信

## 没做的
- 没接真实短信通道，没报备签名和模板
- 没接工商/公安真核验，没买云资源
- 没有真实用户数据，全是本地 localStorage 演示数据

## 2026-12-07 v165 白屏修复（已在线上）
- 根因：首屏 boot() 里 await Promise.all([loadVideoURLs(), apiHealth()])，IndexedDB 或 /api 卡住时整页不渲染 → 白屏无提示
- boot() 加 withTimeout(2500ms) 强制放行，seedIfNeeded/loadState/各 render 全部 try/catch，boot() 再兜一次 catch 后强制 render+switchTab
- window.onerror / unhandledrejection 现在把真实错误文本写进 #errbar（最多 160 字），不再静默
- sw.js VERSION videohire-v167，激活时清旧 cache；HTML_TIMEOUT 900ms → 3000ms，netP 回来后仍然后台补写缓存
- index.html 引用 app.v165.js，SHELL 同步
- 线上验证：/ 200、/index.html 200、/api/health 200、app.v165.js 200，真实浏览器打开已正常渲染登录页（不再黑屏）

## 2026-12-07 08:2x v165 部署 + 无头浏览器验证（本轮）
- 本地已含两处改动并在线上生效：index.html 分享浮球 sync() 改 120ms 节流（syncSoon，click/touchend/keydown/popstate 触发，去掉 MutationObserver 全站监听）；新增通用「上下拉回弹」脚本（touchstart 向上找真正滚动的容器，滚到顶/底继续拖时 translate3d 阻尼 0.45、上限 70px，松手 .42s cubic-bezier 弹回）
- 已跑 ./deploy.sh jianli（rsync + 重启 jianli-api + reload nginx），线上 md5 与本地完全一致：index.html 1a88999c…、app.v165.js 2e26fc48…、sw.js b70504e2…（VERSION videohire-v167）
- 线上版本：index.html 引用 app.v165.js，SW videohire-v167，/api/health ok（mock）
- Playwright 无头（iPhone UA 390x844，touch）验证结果：
  - 首屏 domcontentloaded 1.2s；页内 evaluate 探针 2–35ms，主线程不冻
  - console 无 error / pageerror；仅 1 条 warning「boot 超时: init」（withTimeout 2500ms 兜底触发，页面照常渲染）
  - #errbar 未出现（顶部红条不弹），登录页与主界面均无红条
  - 主界面 #tab-me（1293/782）与视频 feed（4692/782）上拉：transform matrix(0,54) → 松手 100ms 后 15.4 → 600ms 后 none；二级页 .subbody（937/716）同样 54 → 11.5 → none，弹性回弹 OK
  - 我的→显示：字体大小 特大（--fs 1 → 1.16）、背景色 米白（data-bg=warm, --bg #FAF5EA）；reload 后仍是 1.16 / warm，刷新保持成功
- 遗留观察：#tab-jobs 首屏内容高 782 = 视口高，演示数据少时不产生滚动（真实多职位时才会滚动+回弹）


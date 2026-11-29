# 复古收音机 RX-1978 —— 网页 APP 部署包

这是一个纯静态 PWA（渐进式网页应用）：没有后端、没有数据库、没有构建步骤，
把本文件夹里的所有文件上传到网站根目录即可运行。安装到手机桌面后会全屏运行，
断网时界面依然能打开（电台音频本身需要网络）。

收录 44 个国家/地区、389 个电台。

---

## 一、最快的方式（5 分钟，不用服务器）

### 方案 A：Cloudflare Pages（推荐，免费 + 自带 HTTPS + 可以直接绑定域名）
1. 打开 https://dash.cloudflare.com → Workers & Pages → Create → Pages → Upload assets
2. 把 rx1978-webapp.zip 拖进去（或把文件夹里的所有文件拖进去）
3. 部署后会得到一个 xxx.pages.dev 的网址，先打开确认能用
4. 进入项目的 Custom domains → Set up a custom domain → 填你的域名（如 radio.yourdomain.com）
5. 如果你的域名 DNS 在 Cloudflare，点一下自动添加 CNAME 即可；不在的话，去你的域名商添加：
   类型 CNAME，主机记录 radio，记录值 xxx.pages.dev
6. 等 1-10 分钟，HTTPS 证书自动签发完成

### 方案 B：Netlify（同样免费，直接拖文件夹）
1. 打开 https://app.netlify.com/drop
2. 把整个 rx1978-webapp 文件夹拖进页面
3. Site settings → Domain management → Add custom domain → 按提示加 CNAME

### 方案 C：Vercel
1. https://vercel.com/new → 选择 "Deploy" 上传文件夹
2. Settings → Domains → 添加你的域名，按提示配置 CNAME/A 记录

> 以上三个平台都自带 HTTPS。PWA 必须走 HTTPS 才能安装到桌面、才能离线缓存，
> 所以千万不要只挂 HTTP。

---

## 二、有云服务器的方式（宝塔 / 阿里云 / 腾讯云）

1. 把本文件夹上传到服务器，例如 /var/www/rx1978
2. 用 nginx.conf.example 里的配置（宝塔面板：新建站点 → 网站目录指向该文件夹 → 只需要把
   index 设为 index.html 即可，其余默认可用）
3. 申请免费 HTTPS 证书：
   - 宝塔面板：站点 → SSL → Let's Encrypt 一键申请
   - 命令行：certbot --nginx -d 你的域名
4. 强制 HTTPS（宝塔有开关；nginx 里加 301 跳转）

注意：如果服务器在中国大陆，域名必须完成 ICP 备案，否则 80/443 会被拦截。
只想自己听、不想备案的话，用方案 A 放海外节点即可。

---

## 三、装到手机桌面（像 App 一样用）

- iPhone / iPad：用 Safari 打开 → 分享按钮 → 添加到主屏幕
- Android：用 Chrome 打开 → 右上角菜单 → 安装应用 / 添加到主屏幕
- 电脑 Chrome / Edge：地址栏右侧会出现"安装"图标

安装后是全屏、无浏览器地址栏，有独立图标和启动画面。

---

## 四、这个包相对原始版本做了哪些改动

1. 字体本地化：原来从 Google Fonts 加载 Oswald / IBM Plex Mono，在国内基本连不上，
   会导致首屏字体卡顿。现在字体（仅 latin 子集，约 94KB）已打包在 fonts/ 里，
   中文自动回落到系统字体（苹方 / 微软雅黑），国内也能秒开。
2. 补齐 iOS PWA 元信息：apple-mobile-web-app-capable、
   apple-mobile-web-app-status-bar-style、apple-mobile-web-app-title、
   apple-touch-icon，让 iPhone 添加到主屏幕后能全屏、状态栏沉浸。
3. manifest 补全 id / lang / categories，安装体验和商店识别更规范。
4. 混合内容修复：12 个 http:// 电台流里有 8 个支持 https，已升级为 https，
   避免 HTTPS 站点下被浏览器拦截。剩下 4 个（MCOT 105.5、Antena 1、Linn Jazz、
   Linn Classical）服务器不支持 https，在这些台上会显示"连不上"，属正常现象。
5. Service Worker 版本升到 rx1978-v2，缓存里加入 fonts.css 与 maskable 图标，
   离线首屏更完整。
6. 新增 _headers（Cloudflare Pages / Netlify 会自动读取）、nginx.conf.example、
   Dockerfile，静态资源长缓存 + sw.js 不缓存，更新能及时生效。

## 五、文件结构

  index.html              页面（含全部样式）
  manifest.webmanifest    PWA 清单
  sw.js                   离线缓存 Service Worker
  src/main.js             播放逻辑
  src/stations.js         389 个电台数据
  src/vendor/hls.min.js   HLS 播放支持（m3u8 电台用）
  icons/                  192 / 512 / maskable 图标
  fonts/                  自托管字体 + fonts.css
  _headers                Cloudflare Pages / Netlify 缓存与安全头
  nginx.conf.example      nginx 配置示例
  Dockerfile              可选：容器化部署

## 六、以后想改内容

- 加/删电台：编辑 src/stations.js 里的 STATION_DB
- 改名字/图标：manifest.webmanifest + icons/ 里的图片
- 改完记得把 sw.js 第一行 VERSION 改成 rx1978-v3，用户端才会拉新缓存


---

## 放在已有域名的子目录里（推荐：aigroup2027.com/radio/）

这个包的文件已全部放在 radio/ 文件夹内，页面里都是相对路径，可以直接放进任何静态站点。

- Netlify（aigroup2027.com 现在就托管在 Netlify）：把 radio 文件夹加进该站点的发布目录，重新 Deploy，访问 https://aigroup2027.com/radio/ 即可。
- 宝塔 / Nginx：把 radio 文件夹传到站点根目录，访问 /radio/ 即可，不用改 nginx 配置。
- 不需要动 DNS，不需要新证书，不影响主站已有收录。

如果要放在站点根目录（不要 radio 这一层），用另一个包 rx1978-webapp.zip。

// CNR/CRI/CCTV 等 HLS 代理：这些 CDN 只给自家 App 发 CORS 头，
// 浏览器里 hls.js 拉流会被拦。这里同源转发并给 playlist 里的分片补上代理地址。
const ALLOW = new RegExp(
  "^(" +
    [
      "ngcdn001\\.cnr\\.cn", "ngcdn002\\.cnr\\.cn", "sk\\.cri\\.cn",
      "piccpndali\\.v\\.myalicdn\\.com",
      "playtv-live\\.ifeng\\.com", "english-livetx\\.cgtn\\.com",
      // 下面这些只给自家 App 发 CORS 头，浏览器里 hls.js 一样被拦
      "rcavliveaudio\\.akamaized\\.net", "drliveradio1\\.akamaized\\.net",
      "drliveradio2\\.akamaized\\.net", "stream-hls\\.bauermedia\\.pt",
      "stream\\.radiofrance\\.fr", "cast2\\.sayclub\\.com",
      "play-fm1005\\.mcot\\.net", "play-fm99\\.mcot\\.net",
      "dygedge2\\.radyotvonline\\.net",
      "n-121-4\\.il\\.cdn-redge\\.media", "r\\.il\\.cdn-redge\\.media",
      "d2e1asnsl7br7b\\.cloudfront\\.net"
    ].join("|") +
    ")$"
);

function withCors(res) {
  res.headers.set("access-control-allow-origin", "*");
  res.headers.set("access-control-allow-headers", "*");
  res.headers.set("access-control-allow-methods", "GET, HEAD, OPTIONS");
  return res;
}

export default async function onRequest(context) {
  const req = context.request;
  const url = new URL(req.url);

  if (req.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));
  if (req.method !== "GET" && req.method !== "HEAD") return withCors(new Response("method not allowed", { status: 405 }));

  const rest = url.pathname.replace(/^\/api\/p\//, "");
  const slash = rest.indexOf("/");
  if (slash < 0) return withCors(new Response("bad request", { status: 400 }));

  const host = rest.slice(0, slash);
  const pathq = rest.slice(slash + 1);
  if (!ALLOW.test(host)) return withCors(new Response("forbidden", { status: 403 }));

  const target = "https://" + host + "/" + pathq.replace(/^\/+/, "");

  // 分片可以跨域落在别的 CDN 上，只允许白名单里的主机，防止被当成开放代理
  function proxy(abs) {
    return url.origin + "/api/p/" + abs.replace(/^https?:\/\//, "");
  }

  let up;
  try {
    up = await fetch(target, {
      headers: {
        // 不要带 Referer：CNR 的 CDN 见到外部 Referer 会直接回 403
        "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
      }
    });
  } catch (e) {
    return withCors(new Response("upstream error", { status: 502 }));
  }

  const ct = (up.headers.get("content-type") || "").toLowerCase();
  const isPlaylist = ct.indexOf("mpegurl") >= 0 || /\.m3u8($|\?)/.test(pathq.split("?")[0]);

  if (isPlaylist) {
    const text = await up.text();
    const baseDir = target.slice(0, target.lastIndexOf("/") + 1);
    const out = text.split("\n").map(function (line) {
      const l = line.trim();
      if (!l) return line;
      if (l.charAt(0) === "#") {
        // #EXT-X-KEY / #EXT-X-MAP 里的 URI 也要转
        return line.replace(/URI="([^"]+)"/g, function (m, u) {
          const abs = /^https?:\/\//.test(u) ? u : baseDir + u;
          if (!ALLOW.test(new URL(abs).hostname)) return m;
          return 'URI="' + proxy(abs) + '"';
        });
      }
      const abs = /^https?:\/\//.test(l) ? l : baseDir + l;
      // 不在白名单的分片就别转（转了也是 403），原样保留
      if (!ALLOW.test(new URL(abs).hostname)) return abs;
      return proxy(abs);
    }).join("\n");
    return withCors(new Response(out, {
      status: up.status,
      headers: {
        "content-type": "application/vnd.apple.mpegurl",
        "cache-control": "no-cache"
      }
    }));
  }

  const headers = new Headers();
  headers.set("content-type", ct || "video/mp2t");
  headers.set("cache-control", "public, max-age=20");
  return withCors(new Response(up.body, { status: up.status, headers: headers }));
}

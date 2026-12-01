// 极少数源站不给浏览器发 CORS 头（只认自家 App），hls.js 在安卓上会被拦。
// 这里同源转发，并给 playlist 里的分片补上代理地址。名单以实测为准。
const ALLOW = new RegExp(
  "^(" +
    [
      "ngcdn001\\.cnr\\.cn", "ngcdn002\\.cnr\\.cn", "sk\\.cri\\.cn",
      "piccpndali\\.v\\.myalicdn\\.com",
      "playtv-live\\.ifeng\\.com", "english-livetx\\.cgtn\\.com",
      "live\\.cnnindonesia\\.com", "digitalstreams\\.mediaworks\\.nz",
      "61ff3340258d2\\.streamlock\\.net", "player4\\.juyun\\.tv",
      "mediaworks\\.dema\\.mil\\.kr", "live\\.xmcdn\\.com", "broadcast\\.tx\\.xmcdn\\.com"
    ].join("|") +
    ")$"
);

// 这些域自己就发 Access-Control-Allow-Origin，别再套一层代理（套了反而 504 超时）
const OPEN = new RegExp(
  "^(" +
    ["broadcast\\.tx\\.xmcdn\\.com", "mediaworks\\.streamguys1\\.com", ".*\\.surfernetwork\\.com"].join("|") +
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

  function proxy(abs) {
    return url.origin + "/api/p/" + abs.replace(/^https?:\/\//, "");
  }

      /* Range 必须原样转给上游：iOS 原生播放器、部分安卓壳会先发 Range 探测，
         回一个 200 全量而不是 206，播放器会一直等那一段，卡在 0 秒不出声。 */
      const upHeaders = {
        // 不要带 Referer：CNR 的 CDN 见到外部 Referer 会直接回 403
        "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
      };
      const rng = req.headers.get("range");
      if (rng) upHeaders["range"] = rng;

      let up;
      try {
        up = await fetch(target, { headers: upHeaders });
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
          const h = new URL(abs).hostname;
          if (!ALLOW.test(h) || OPEN.test(h)) return m;
          return 'URI="' + proxy(abs) + '"';
        });
      }
      const abs = /^https?:\/\//.test(l) ? l : baseDir + l;
      // 白名单外的分片别转（转了也是 403），原样留着
      const sh = new URL(abs).hostname;
      // 白名单外或本来就放开跨域的分片，原样留着，不绕代理
      if (!ALLOW.test(sh) || OPEN.test(sh)) return abs.replace(/^http:\/\//, "https://");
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
      headers.set("accept-ranges", up.headers.get("accept-ranges") || "bytes");
      const cr = up.headers.get("content-range");
      if (cr) headers.set("content-range", cr);
      const cl = up.headers.get("content-length");
      if (cl) headers.set("content-length", cl);
      return withCors(new Response(up.body, { status: up.status, headers: headers }));
}

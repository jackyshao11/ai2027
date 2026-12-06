/* 复古收音机 RX-1978 — 主逻辑 */
(function () {
'use strict';

/* 老浏览器兼容垫片：ES2017 的 padStart */
if (!String.prototype.padStart) {
  String.prototype.padStart = function (len, pad) {
    var s = String(this); pad = pad === undefined ? ' ' : String(pad);
    if (s.length >= len) return s;
    var fill = ''; while (fill.length < len - s.length) fill += pad;
    return fill.slice(0, len - s.length) + s;
  };
}

var DB = { countries: [], stations: [] }; // 电台数据首帧后异步注入
var GROUPS = ['全部', '收藏', '我的', '亚洲', '欧洲', '美洲', '大洋洲', '非洲与中东'];
var FREQ_MIN = 87.5, FREQ_MAX = 108.0;
var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── 状态 ─────────────────────────────── */
var DEFAULT_GROUP = '亚洲';
var DEFAULT_CC = 'CN';
var state = {
  group: DEFAULT_GROUP,
  cc: DEFAULT_CC,
  current: null,      // 当前电台对象
  playing: false,
  favs: loadJSON('rx1978.favs', []),
  custom: loadJSON('rx1978.custom', []),
  hidden: loadJSON('rx1978.hidden', []),   // 被用户删掉的预置电台（只存地址）
      volume: loadJSON('rx1978.volume', 70),
      mineQ: '',                                        // 「我的」里的搜索词
      mineSort: loadJSON('rx1978.minesort', 'recent'),  // 最近播放 / 名称 / 手动
      recent: loadJSON('rx1978.recent', [])             // 最近播过的自建台地址，最新的在前
    };

var els = {};
['dbBadge','footCount','dialWindow','dialScale','needle','freqReadout','statusLine','statusText',
 'nowName','nowSub','vu','powerBtn','powerLamp','prevBtn','nextBtn','vol','favBtn','shareFab',
 'groupTabs','countryChips','stationList','searchBtn','searchOverlay','searchInput',
 'searchClose','searchResults','player','iosGuideBtn','iosGuide','iosGuideClose','instWrap','instFab','instFabX',
 'supportBtn','supportModal','supportClose','supportForm','supportSubmit','supportOk',
     'tipQrWrap','tipQr','tipNote',
     'lockModal','lockClose','lockQrWrap','lockQr','lockPayNote','lockDev','lockCopy',
     'lockInput','lockApply','lockMsg','trialText','trialBar','lockAfdian','lockPlan','trialLine',
     'lockClaim','lockManualToggle','lockManualRow','lockAfdianYear','lockPricePerm','lockPriceYear',
 'miniName','miniFreq','miniSub','miniFav','miniPlay','miniNext','miniStatus','miniStatusText',
 'sponsorStrip','tipLeave','tipLeaveClose','tipCopy','tipGo','tipCopied'].forEach(function (id) {
  els[id] = document.getElementById(id);
});

function loadJSON(k, d) {
  try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }
  catch (e) { return d; }
}
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

/* 「用户想听」这个意图要单独存一份。
   iPhone 从爱发电这类外链跳出去，PWA 进程常被系统回收、页面回来是重新加载的，
   wantPlay 变量归零，于是就成了静音。存进 localStorage，重开后给一键续播。 */
function rememberWant(on) {
  try { localStorage.setItem('rx1978.wantplay', on ? '1' : '0'); } catch (e) {}
}

/* ── 列表数据 ─────────────────────────── */
/* 「我的」多起来以后得能找、能排序：默认按最近播放，没听过的沉到后面 */
function mineList() {
  var list = state.custom.slice();
  var q = String(state.mineQ || '').trim().toLowerCase();
  if (q) {
    list = list.filter(function (s) {
      return (s.name + ' ' + s.url + ' ' + (s.country || '')).toLowerCase().indexOf(q) >= 0;
    });
  }
  var so = state.mineSort || 'recent';
  if (so === 'name') {
    var coll = null;
    try { coll = new Intl.Collator('zh-Hans-CN', { numeric: true }); } catch (e) {}
    list.sort(function (a, b) {
      return coll ? coll.compare(a.name, b.name) : String(a.name).localeCompare(String(b.name));
    });
  } else if (so === 'recent') {
    var at = {};
    state.recent.forEach(function (u, i) { if (!(u in at)) at[u] = i; });
    list.sort(function (a, b) {
      return (a.url in at ? at[a.url] : 999) - (b.url in at ? at[b.url] : 999);
    });
  }
  return list;
}

function noteRecent(st) {
  if (!st || !st.custom) return;
  state.recent = [st.url].concat(state.recent.filter(function (u) { return u !== st.url; })).slice(0, 12);
  saveJSON('rx1978.recent', state.recent);
}

function currentList() {
  if (state.group === '收藏') return state.favs;
  if (state.group === '我的') return mineList();
  var list = DB.stations;
  if (state.group !== '全部') list = list.filter(function (s) { return s.grp === state.group; });
  if (state.cc) list = list.filter(function (s) { return s.cc === state.cc; });
  /* 用户在这个目录里删掉的台不再出现 */
  if (state.hidden.length) {
    list = list.filter(function (s) { return state.hidden.indexOf(s.url) < 0; });
  }
  /* 用户加进这个目录的台排在最前面，一眼能看见自己加的 */
  var own = state.custom.filter(function (s) {
    if (state.cc) return s.cc === state.cc && (state.group === '全部' || s.grp === state.group);
    return state.group === '全部' ? s.grp !== '我的' : s.grp === state.group;
  });
  return own.length ? own.concat(list) : list;
}

/* ── 刻度盘 ───────────────────────────── */
function buildScale() {
  var frag = document.createDocumentFragment();
  var steps = 41; // 每 0.5 MHz 一格
  for (var i = 0; i < steps; i++) {
    var f = FREQ_MIN + (FREQ_MAX - FREQ_MIN) * i / (steps - 1);
    var t = document.createElement('span');
    t.className = 'tick ' + (Math.round(f * 2) % 8 === 0 ? 'major' : 'minor');
    t.style.left = (i / (steps - 1) * 100) + '%';
    frag.appendChild(t);
    if (Math.round(f * 2) % 8 === 0) {
      var lb = document.createElement('span');
      lb.className = 'tick-label';
      lb.style.left = (i / (steps - 1) * 100) + '%';
          if (i === 0) lb.style.transform = 'translateX(10px)';
          else if (i === steps - 1) lb.style.transform = 'translateX(calc(-100% - 10px))';
      lb.textContent = Math.round(f);
      frag.appendChild(lb);
    }
  }
  els.dialScale.appendChild(frag);
}

function needleFrac() {
  var list = currentList();
  if (!state.current || !list.length) return 0;
  var idx = -1;
  for (var i = 0; i < list.length; i++) if (list[i].url === state.current.url) { idx = i; break; }
  if (idx < 0) return 0;
  return list.length === 1 ? 0.5 : idx / (list.length - 1);
}

function moveNeedle(instant) {
  var frac = needleFrac();
  var w = els.dialWindow.clientWidth;
  var x = 20 + frac * Math.max(0, w - 42);
  if (instant || reducedMotion) {
    els.needle.style.transition = 'none';
    els.needle.style.transform = 'translateX(' + x + 'px)';
    void els.needle.offsetWidth;
    els.needle.style.transition = '';
  } else {
    els.needle.style.transform = 'translateX(' + x + 'px)';
  }
  var f = FREQ_MIN + frac * (FREQ_MAX - FREQ_MIN);
  var freqText = state.current ? f.toFixed(1) + ' MHz' : '--.- MHz';
  els.freqReadout.textContent = freqText;
  if (els.miniFreq) els.miniFreq.textContent = freqText;
}

/* ── 状态行 ───────────────────────────── */
function setStatus(mode, text) {
  els.statusLine.className = 'status ' + mode;
  els.statusText.textContent = text;
  if (els.miniStatus) {
    els.miniStatus.className = 'mini-status ' + mode;
    if (els.miniStatusText) els.miniStatusText.textContent = text;
  }
}

/* ── 播放引擎 ─────────────────────────── */
var hls = null, tuneTimer = null;

    var hlsLoading = null;
    function ensureHls(cb) {
      if (window.Hls) { cb(); return; }
      if (!hlsLoading) {
        hlsLoading = new Promise(function (resolve, reject) {
          var s = document.createElement('script');
          s.src = './src/vendor/hls.min.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
      }
      hlsLoading.then(cb, function () { hlsLoading = null; cb(); });
    }

    /* 只认自家 App 的源站（CORS 锁死）和带 IP 绑定票据的源，安卓上会反复断流。
       统一改走同源反代 /api/p/：由服务器拉流，客户端不再受 CORS / 票据绑定影响。 */
    var PR_HOSTS = ['ngcdn001.cnr.cn'];

    function playableUrl(url) {
  if (location.protocol === 'https:' && url.indexOf('http://') === 0) {
    url = 'https://' + url.slice(7); // 混合内容自动升级为 https
  }
  try {
    if (url.indexOf(location.origin + '/api/p/') !== 0) {
      var h = new URL(url).hostname;
      /* 只有走 hls.js 的平台才需要反代：
         iOS 原生播放器不发 Origin，CORS 拦不到它；反过来它对 Range / Content-Length / 分块传输很挑，
         套一层反代容易被"卡在 0 秒"（锁屏卡片显示 00:00 / 00:00、有暂停键但没声音）。 */
      if (PR_HOSTS.indexOf(h) >= 0 && !nativeHlsOK) return proxyUrl(url);
    }
  } catch (e) {}
  return url;
}

/* keepElement=true 时只停不断：换 src 本身就会停掉旧流。
   iOS 上千万不要随手 removeAttribute('src') + load()：元素被"卸货"后，
   锁屏会留一张 00:00/00:00 的僵尸卡片，而且自动播放策略重新生效，
   下一次 play() 直接被拒——表现出来就是"锁屏显示在播，但一点声音没有"。 */
function stopStream(keepElement) {
  if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
  if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
  if (keepElement) { try { els.player.pause(); } catch (e) {} return; }
  els.player.removeAttribute('src');
  try { els.player.load(); } catch (e) {}
}

/* 同一台电台在库里常常有两个入口：一个 m3u8（只能走 MSE），一个直连 mp3/aac。
   小米/红米这类机器走 MSE 熄屏必断，所以只要库里能找到同名的直连源就优先用它，
   只有实在没有直连源才回落到 HLS。 */
function normName(s) {
  return String(s || '').toLowerCase().replace(/[\s\-_\.·|（）()\[\]【】/]/g, '');
}
function directTwin(station) {
  if (!station || !station.name) return null;
  var key = normName(station.name);
  if (!key) return null;
  var list = DB.stations || [];
  for (var i = 0; i < list.length; i++) {
    var s = list[i];
    if (!s || !s.url || /\.m3u8($|\?)/i.test(s.url)) continue;
    if (normName(s.name) === key) return s;
  }
  return null;
}
function resolvePlayUrl(station) {
  var url = playableUrl(station.url);
  if (/\.m3u8($|\?)/.test(url) && !nativeHlsOK) {
    var twin = directTwin(station);
    if (twin) { logEv('直连源优先'); return playableUrl(twin.url); }
  }
  return url;
}

function play(station, autoplay) {
  if (!station) return;
  if (payBlocked()) { openLock(); return; }
  wantPlay = !!autoplay;
  var switching = !state.current || state.current.url !== station.url;
  state.current = station;
  saveJSON('rx1978.last', station);
  noteRecent(station);
  updateNow();
  moveNeedle(false);
  renderListActive();
  updateFavBtn();
  notifyNativeNow(station);
  if (!autoplay) { setStatus('', '待机 STANDBY'); return; }

  var url = resolvePlayUrl(station);
  var isHls = /\.m3u8($|\?)/.test(url);
  /* 记下这一台到底走的是哪条管线：原生解码由系统媒体管线负责，
     锁屏、蓝牙、音频焦点全是系统级的，和自带播放器一致；
     MSE（hls.js）要靠页面 JS 一片一片喂，任何被冻结都会断。 */
  if (!isHls) {
    pipeline = '原生直连';
    pipelineWhy = '';
  } else if (nativeHlsOK) {
    pipeline = '原生 HLS';
    pipelineWhy = '';
  } else {
    pipeline = 'MSE（hls.js 软解）';
    pipelineWhy = directTwin(station) ? '浏览器不支持原生 HLS' : '浏览器不支持原生 HLS，库里也没有同名直连源';
  }
  // 只有交给 hls.js（MSE）时才需要把元素彻底清空；原生播放只换 src
      stopStream(isHls ? nativeHlsOK : true);
      lastProgressAt = Date.now();
      playStartedAt = Date.now();
      hasPlayed = false;
  setStatus('tuning', '调谐中 TUNING…');
  var audio = els.player;
  setAudioSession();
  applyVolume();
  // HLS 先交给浏览器原生播放器：原生解码由系统媒体管线负责，熄屏、切后台都能继续出声；
  // 走 hls.js（MSE）的话页面被挂起就断。原生放不了（桌面 Chrome 等）再降级 hls.js。
  if (isHls) {
    if (nativeHlsOK) playNative(url, audio, 2500);
    else hlsStart(url, audio);
  } else {
    audio.src = url;
    startAudio(audio);
  }
  tuneTimer = setTimeout(function () {
    if (!state.playing) retryLater(station);
  }, 14000);
  updateMediaSession(station);
}


/* ── 音量：iOS Safari 把 audio.volume 当作只读，赋值会被忽略 ──
   1) 能用 navigator.audioSession 时声明为 playback，硬件音量键控制"媒体音量"而不是铃声
   2) 音量属性写不进去时，改走 Web Audio 增益，App 内的音量滑杆和硬件键就都能起作用 */
var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

var volWritable = (function () {
  /* iOS 的坑：audio.volume 赋值后能读回 0.42，看着"可写"，实际一点声音都不变。
     所以 iOS 一律按不可调处理，不靠属性探测。 */
  if (isIOS) return false;
  try {
    var a = document.createElement('audio');
    a.volume = 0.42;
    return Math.abs(a.volume - 0.42) < 0.02;
  } catch (e) { return false; }
})();

/* 一律不再用 Web Audio 接管 <audio>：一旦 createMediaElementSource 接管音频元素，
   锁屏 / 切后台时浏览器会挂起 AudioContext，声音当场就停（iOS 和不少安卓浏览器都这样）。
   代价：音量属性只读的浏览器里滑杆无效，界面会提示用手机侧键调音量。 */

function setAudioSession() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}
}

/* 页面一加载就把音频会话定成 playback：iOS 16.4+ 只有这个类别允许
   锁屏/切后台继续出声，默认 auto 会被系统降级成 ambient —— 一锁屏就静音。 */
try { setAudioSession(); } catch (e) {}

function applyVolume() {
  var v = Math.max(0, Math.min(1, state.volume / 100));
  try { els.player.volume = v; } catch (e) {}
}

/* 浏览器是否自带 HLS 解码（iOS Safari、安卓部分浏览器、Safari 桌面）。
   不支持就不要再拿 m3u8 去喂 <audio>，直接上 hls.js，省掉一段必然失败的等待 */
var nativeHlsOK = (function () {
  try {
    var a = document.createElement('audio');
    /* 只要任一种 MIME 声明能播就算原生可用（安卓部分机型只认其中一种写法）。
       原生优先：解码交给系统媒体管线，熄屏、切后台、蓝牙都更稳；
       原生真放不出来（playNative 的 2.5 秒探针失败）再降级 hls.js。 */
    return !!(a.canPlayType('application/vnd.apple.mpegurl') || a.canPlayType('application/x-mpegURL'));
  } catch (e) { return false; }
})();

/* 直接用 hls.js 播放（桌面 Chrome/Edge/Firefox、安卓 Chrome） */
function hlsStart(u, a) {
  nativeProbe = false;
  ensureHls(function () {
    if (!window.Hls || !window.Hls.isSupported()) { streamError(); return; }
    if (!state.current || playableUrl(state.current.url) !== u) return;
    attachHls(u, a);
  });
}

/* 原生播放 HLS；放不出来再降级到 hls.js */
function playNative(url, audio, waitMs) {
  var settled = false;
  nativeProbe = true;
  var timer = null;
  function cleanup() {
    if (timer) { clearTimeout(timer); timer = null; }
    audio.removeEventListener('playing', onPlaying);
    audio.removeEventListener('error', onErr);
  }
  function onPlaying() { settled = true; nativeProbe = false; cleanup(); }
  function onErr() { if (settled) return; settled = true; cleanup(); toHls(url, audio); }
  function toHls(u, a) {
    nativeProbe = false;
    pipeline = 'MSE（hls.js 软解）';
    pipelineWhy = '原生播放器放不出来，已降级';
    // 先把 hls.js 按需下载下来再看它能不能用（之前顺序反了，导致降级直接判死）
    ensureHls(function () {
      if (!window.Hls || !window.Hls.isSupported()) { streamError(); return; }
      if (!state.current || playableUrl(state.current.url) !== u) return;
      attachHls(u, a);
    });
  }
  audio.addEventListener('playing', onPlaying);
  audio.addEventListener('error', onErr);
  audio.src = url;
  startAudio(audio);
  timer = setTimeout(function () {
    if (settled) return;
    if (audio.paused || audio.readyState < 2) { settled = true; cleanup(); toHls(url, audio); }
  }, waitMs);
}

/* 原生试播期间为 true，屏蔽全局 error 处理 */
var nativeProbe = false;

/* 源站只给自家 App 发 CORS 头时，浏览器拉 m3u8 会被拦。
   同源走 EdgeOne 的 /api/p/ 反代一次即可（服务端没有跨域这回事）。 */
    function proxyUrl(abs) {
      try {
        if (abs.indexOf(location.origin + '/api/p/') === 0) return abs;
        return location.origin + '/api/p/' + abs.replace(/^https?:\/\//, '');
      } catch (e) { return abs; }
    }

    /* ── 连接加速：开机先把"上次那台"的路修好 ──
       感觉慢，多半慢在 DNS + TLS 握手这几百毫秒，以及反代函数冷启动。
       iOS 没有手势不许出声，但完全可以先握手：预连接源站，
       需要反代的再打一发小请求把边缘函数叫醒。用户点播放时直接说上话。 */
    var warmed = '';
    function warmStation(s) {
      if (!s || !s.url) return;
      var h = '';
      try { h = new URL(s.url).hostname; } catch (e) { return; }
      if (!h || warmed === h) return;
      warmed = h;
      if (h !== location.hostname) {
        [['preconnect', 'anonymous'], ['dns-prefetch', '']].forEach(function (p) {
          var l = document.createElement('link');
          l.rel = p[0];
          l.href = 'https://' + h + '/';
          if (p[1]) l.crossOrigin = p[1];
          document.head.appendChild(l);
        });
      }
      /* 只有走反代的源站才需要叫醒边缘函数：拉一次播放列表，很快返回，冷却也就有了 */
      if (PR_HOSTS.indexOf(h) >= 0 && !nativeHlsOK) {
        try {
          fetch(proxyUrl(s.url), { mode: 'cors', cache: 'no-store' }).then(function (r) {
            if (r && r.body && r.body.cancel) r.body.cancel();
          }).catch(function () {});
        } catch (e) {}
      }
    }

var hlsInfo = { levels: 0, bps: '-', codec: '-' };

function attachHls(url, audio, viaProxy) {
  if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
  hls = new window.Hls({
    /* 安卓走 MSE：解码靠页面 JS 一分片一分片往里灌，熄屏后 Chrome 会把定时器
       限速到一分钟一次。原来只留 20 秒缓冲，一限速就灌不上，二十来秒后必哑。
       苹果走原生 HLS，媒体管线在系统里，所以只有安卓出这个毛病。
       现在按分钟留缓冲，够限速扛过去。 */
          maxBufferLength: LIVE_BUFFER,
            maxMaxBufferLength: LIVE_BUFFER * 3,
        /* 首声更快：不等 BW 测速就先抓第一个分片，带宽估计给个直播够用的初值，
           ABR 立刻按低码率起点发声，再自己往上爬 */
        startFragPrefetch: true,
        testBandwidth: false,
        abrEwmaDefaultEstimate: 1000000,
        maxStarvationDelay: 4,
        maxLoadingDelay: 4,
        maxBufferHole: 0.5,
    
        liveSyncDurationCount: 2,
        maxLiveSyncPlaybackRate: 1.2,
    lowLatencyMode: false,
    /* 分片解析放到 Web Worker：小米这类 4 核机上，主线程一被解析占住，
       音频就跟着顿。音频流不需要超大缓冲，按字节数再兜一道上限。 */
    /* 分片解析始终放 Worker：车机主线程一旦被解析占住，界面就整体一顿一顿，
       这比多一次线程切换的代价大得多 */
    enableWorker: true,
    maxBufferSize: LOW_END ? 12 * 1000 * 1000 : 30 * 1000 * 1000,
    maxMaxBufferSize: LOW_END ? 24 * 1000 * 1000 : 60 * 1000 * 1000,
    backBufferLength: LOW_END ? 10 : 20,
    manifestLoadingMaxRetry: 6,
    levelLoadingMaxRetry: 6,
    fragLoadingMaxRetry: 8,
    manifestLoadingRetryDelay: 800,
    fragLoadingRetryDelay: 1000,
    fragLoadingMaxRetryDelay: 6000
  });
  hls.loadSource(url);
  hls.attachMedia(audio);
  hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
    /* 记下码率/编码，诊断里直接看：AAC 高码率在低端 SoC 上软解很吃力 */
    try {
      var lv = hls.levels && hls.levels.length ? hls.levels : [];
      var best = lv[0];
      hlsInfo.levels = lv.length;
      hlsInfo.bps = lv.map(function (x) { return Math.round((x.bitrate || 0) / 1000) + 'k'; }).join('/');
      hlsInfo.codec = (best && best.attrs && (best.attrs.CODECS || (best.audioCodec))) || '-';
      /* 低端机从最低码率起步，别一上来就让软解扛最高档 */
      if (LOW_END && lv.length) { hls.startLevel = 0; hls.nextLevel = 0; }
    } catch (e) {}
    startAudio(audio);
  });
  var netFails = 0;
  /* netFails 以前只加不减：一场几小时的收听里，网络抖四次就再也翻不了身，
     之后每一次小错都直接判死重连——听感就是"开了一会自己停顿"。
     现在只要还有分片/列表成功拉下来，就说明网络是通的，计数归零。 */
  hls.on(window.Hls.Events.FRAG_LOADED, function () { netFails = 0; });
  hls.on(window.Hls.Events.LEVEL_LOADED, function () { netFails = 0; });
  hls.on(window.Hls.Events.ERROR, function (_, data) {
    if (!data || !data.fatal) return;
    var E = window.Hls.ErrorTypes;
    // 播放列表本身就拉不到（跨域被拦 / 403）：换代理地址再试一次
    if (!viaProxy && /manifest/i.test(data.details || '')) {
      try { hls.destroy(); } catch (e) {}
      attachHls(proxyUrl(url), audio, true);
      return;
    }
    // 网络层反复失败就别死循环重拉了（以前会刷出几千个请求还不报错）
    if (data.type === E.NETWORK_ERROR) {
      netFails++;
      if (netFails >= 4) { retryLater(state.current); return; }
    }
    try {
      if (data.type === E.MEDIA_ERROR) hls.recoverMediaError();
      else if (data.type === E.NETWORK_ERROR) hls.startLoad();
      else if (data.type === E.OTHER_ERROR) hls.startLoad();
      else hardReconnect('hls');
    } catch (e) { retryLater(state.current); }
  });
}

/* ── 轻量续播 ──────────────────────────
   熄屏回来最忌讳的就是"重建"。同一个 audio 元素、同一个 src，
   只要之前是用户点出来的，系统允许它自己接着放，一声都不用等人点；
   可一旦我们换 src、清 MSE、重装元素，系统就要求再给一次手势，
   屏幕上就弹出"点击继续"。所以回前台第一件事是按下播放键，不是重连。 */
function trySoftPlay() {
  if (!wantPlay || !state.current) return false;
  var a = els.player;
  if (!a.paused) return true;
  /* 真的没数据（断网、源挂了）按了也没用，交给重连 */
  if (a.error || a.readyState === 0) return false;
  logEv('轻推续播');
  startAudio(a);
  return true;
}

/* 亮屏后自动续播：连按几次，前面几次常常正好卡在系统还没交还
   音频焦点的空档上，多试几下就能接上，不需要用户去点屏幕。
   8 次（约 3 秒）还是不行才挂提示，那也是真没辙了。 */
var kickTimer = null;
function kickResume() {
  if (kickTimer) { clearTimeout(kickTimer); kickTimer = null; }
  var tries = 0;
  function step() {
    if (!wantPlay || !state.current) return;
    var a = els.player;
    if (!a.paused && !a.error) { pausedHidden = false; return; }
        if (++tries > 8) {
          pausedHidden = false;
          if (a.paused && !a.error) { showResumePill(state.current); armGestureResume(); }
          return;
        }
    try {
      var q = a.play();
      if (q && q.catch) q.catch(function () {});
    } catch (e) {}
    kickTimer = setTimeout(step, 400);
  }
  step();
}

    /* ── 任意一点即续播 ─────────────────────
       熄屏回来时，不管是系统先弹一个"点击继续"，还是我们自己挂的
       "点一下继续播放"浮层，都得先去找那个按钮，很烦。这里把整个页面
       当成一个大按钮：只要有一次真实触摸/点击/按键，就当作用户手势，
       立刻把暂停着的流接上。平时不待命，不干扰任何正常操作。 */
    var gestureArmed = false, gestureOnce = null, gestureDisarmHooked = false;
    function disarmGestureResume() {
      gestureArmed = false;
      if (!gestureOnce) return;
      document.removeEventListener('pointerdown', gestureOnce, true);
      document.removeEventListener('touchstart', gestureOnce, true);
      document.removeEventListener('keydown', gestureOnce, true);
      gestureOnce = null;
    }
    function armGestureResume() {
      if (gestureArmed) return;
      gestureArmed = true;
      gestureOnce = function (ev) {
        if (!wantPlay || !state.current) { disarmGestureResume(); return; }
        var a = els.player;
        if (!a || !a.paused) { disarmGestureResume(); return; }
        /* 点在播放/暂停这类开关上就交给它自己，别抢 */
        var t = ev && ev.target;
        if (t && t.closest && t.closest('[aria-pressed]')) return;
        logEv('任意点续播');
        hideResumePill();
        setStatus('tuning', '调谐中');
        trySoftPlay();
        setTimeout(function () {
          if (wantPlay && state.current && els.player.paused) kickResume();
          else disarmGestureResume();
        }, 30);
      };
      document.addEventListener('pointerdown', gestureOnce, true);
      document.addEventListener('touchstart', gestureOnce, true);
      document.addEventListener('keydown', gestureOnce, true);
      /* 一出声就一定撤掉，别一直挂在 document 上。这个监听只挂一次，
         不能每次待命都加一条，不然熄屏几次就积一串。 */
      if (!gestureDisarmHooked) {
        gestureDisarmHooked = true;
        els.player.addEventListener('playing', function () {
          if (gestureArmed) disarmGestureResume();
        });
      }
    }

    function startAudio(audio) {
      setAudioSession();
  var p = audio.play();
  if (p && p.catch) p.catch(function (err) {
    // 原生 HLS 试播被拒是预期内的（下面会转 hls.js），别当场判死
    if (!err || err.name === 'AbortError' || nativeProbe) return;
    /* 熄屏状态下被拦，别在这里纠缠：iOS 锁屏时反复 play() 会让
       WebKit 把这条音频会话判死，亮屏后就再也接不上了 —— 之前
       "熄屏就停、亮屏要点击继续" 主要就是这个。这里只记一笔，
       等回到前台再一次性续播。 */
    if (err.name === 'NotAllowedError' && document.hidden) {
      pausedHidden = true;
      return;
    }
    /* 安卓 Chrome 的后台/熄屏恢复常被自动播放策略拦住（NotAllowedError）。
       这种情况自动重连也没用，挂一个续播提示，随便点一下屏幕就继续。 */
    if (err.name === 'NotAllowedError') {
          needGesture = true;
          setStatus('tuning', '已暂停 · 轻点一下继续');
          if (state.current) showResumePill(state.current);
          armGestureResume();
      /* 不认输：熄屏时安卓/ iOS 常在"刚失去音频焦点"那一刻拒绝 play()，
         焦点一回来就能播。每 2.5 秒再试，最多 12 次；一出声就停。 */
      schedulePlayRetry();
      return;
    }
    retryLater(state.current);
  });
}

    function syncMiniPlay(on) {
  if (!els.miniPlay) return;
  els.miniPlay.classList.toggle('on', !!on);
  els.miniPlay.setAttribute('aria-pressed', on ? 'true' : 'false');
  els.miniPlay.setAttribute('aria-label', on ? '暂停' : '播放');
}

var playRetryTimer = null;
var playRetryTries = 0;
function schedulePlayRetry() {
  if (playRetryTimer) return;
  playRetryTries = 0;
  playRetryTimer = setInterval(function () {
    if (!wantPlay || !state.current) { stopPlayRetry(); return; }
    /* 熄屏时一次都不试：锁屏下反复 play() 反而把会话弄死 */
    if (document.hidden) return;
    var a = els.player;
    if (!a.paused) { stopPlayRetry(); return; }
    if (++playRetryTries > 12) { stopPlayRetry(); return; }
    try { var q = a.play(); if (q && q.catch) q.catch(function () {}); } catch (e) {}
    if (playRetryTries === 6) logEv('仍被拦，等待手势');
  }, 2500);
}
    function stopPlayRetry() {
      if (playRetryTimer) { clearInterval(playRetryTimer); playRetryTimer = null; }
      playRetryTries = 0;
    }

    /* ── 后台保活音轨 ──────────────────────
       小米/红米（MIUI、HyperOS）、部分华为、OPPO 的省电策略会在熄屏后
       把"没有音频输出"的页面整个冻结，JS 一定格，hls.js 就没法再拉分片。
       做法是熄屏时叠一条静音音轨：系统判定这是个正在放音的音频应用，
       冻结的优先级立刻降下来。声音本身是数字静音，听不到。
       只在需要保活的平台（非 iOS）叠，iOS 的音频管线本来就不会因此冻结。 */
    var kaAudio = null, kaTimer = null;
    function silentWav() {
      var rate = 8000, n = rate, i;
      var b = new ArrayBuffer(44 + n), v = new DataView(b);
      function w(o, s) { for (var k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); }
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate, true);
      v.setUint16(32, 1, true); v.setUint16(34, 8, true);
      w(36, 'data'); v.setUint32(40, n, true);
      for (i = 0; i < n; i++) v.setUint8(44 + i, 128);
      var s = '', bytes = new Uint8Array(b);
      for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return 'data:audio/wav;base64,' + btoa(s);
    }
    function startKeepAlive() {
      /* 保活音轨只属于后台。前台绝不开：两条音源同时抢音频焦点，
         主播放反而会被系统判成"重复播放"而掐掉。 */
      if (isIOS || !wantPlay || !state.playing || !document.hidden) return;
      /* 只有 MSE（hls.js 靠 JS 灌分片）才需要这条音轨顶着。
         直连流由浏览器自己的媒体管线放，熄屏照样出声；
         这时候再叠一条静音音轨纯属多余，还可能被系统当成
         第二个媒体会话抢焦点，反倒把主播放按停。 */
      if (!hls) return;
      try {
        if (!kaAudio) {
          kaAudio = new Audio();
          kaAudio.src = silentWav();
          kaAudio.loop = true;
          kaAudio.setAttribute('playsinline', '');
          kaAudio.volume = 1;
        }
        var q = kaAudio.play();
        if (q && q.catch) q.catch(function () {});
        if (!kaTimer) {
          /* 系统偶尔会把这条也挂起，隔 20 秒点一次，成本可以忽略 */
          kaTimer = setInterval(function () {
            if (!wantPlay || !state.playing) { stopKeepAlive(); return; }
            if (kaAudio && kaAudio.paused) {
              try { var p = kaAudio.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
            }
          }, 20000);
        }
        logEv('保活音轨 开');
      } catch (e) {}
    }
    function stopKeepAlive() {
      if (kaTimer) { clearInterval(kaTimer); kaTimer = null; }
      if (!kaAudio) return;
      var wasOn = !kaAudio.paused;
      try { kaAudio.pause(); } catch (e) {}
      /* 卸干净，别留一个还挂着的音频元素占着音频焦点 */
      try { kaAudio.removeAttribute('src'); kaAudio.load(); } catch (e) {}
      kaAudio = null;
      if (wasOn) logEv('保活音轨 关');
    }

/* 事件日志：断流这种"过一会儿才犯"的毛病，事后没记录就只能靠猜。
   这里只留最近 10 条，长按频率窗能看到。 */
var bootAt = Date.now();
var evLog = [];
    /* 省电模式/后台限制是小米这类机器最常见的元凶：开着省电几乎必然掐后台音频 */
    var diagBattery = '未知';
    function refreshBattery() {
      try {
        if (!navigator.getBattery) { diagBattery = '不支持查询'; return; }
        navigator.getBattery().then(function (b) {
          diagBattery = Math.round(b.level * 100) + '%' + (b.charging ? ' 充电中' : '') + (b.dischargingTime && b.dischargingTime < 3600 ? ' · 低电量模式' : '');
        }, function () { diagBattery = '查询失败'; });
      } catch (e) { diagBattery = '查询失败'; }
    }
    refreshBattery();

    /* 断流第一次到底是谁的锅：网络还是系统掐断？
       判据很直接——离线/解码报错/连缓冲都没有 = 网络；缓冲还在、只是播放头不动 = 系统。 */
    var lastStall = null;
    function noteStall(why) {
      var a = els.player;
      var online = (typeof navigator.onLine === 'boolean') ? navigator.onLine : true;
      var nety = !online || !!a.error || a.readyState === 0;
      lastStall = {
        why: why || '', at: Date.now(), net: !!nety,
        rs: a.readyState, ns: a.networkState, ct: a.currentTime,
        err: a.error ? a.error.code : 0
      };
      try { localStorage.setItem('rx1978.lastStall', JSON.stringify(lastStall)); } catch (e) {}
      logEv('中断·' + (nety ? '网络' : '系统') + (why ? ' ' + why : ''));
    }

    function logEv(s) {
  var t = Math.round((Date.now() - bootAt) / 1000);
  var mm = Math.floor(t / 60), ss = t % 60;
  evLog.push((mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss + ' ' + s);
  if (evLog.length > 10) evLog.shift();
}

    function streamError() {
          if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
          state.playing = false;
          wantPlay = false;
          stopKeepAlive();
      rememberWant(false);
      /* 收工就把锁屏卡片一起收掉，别留一张 00:00 的僵尸卡片让人以为还在播 */
      try {
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'none';
          navigator.mediaSession.metadata = null;
        }
      } catch (e) {}
      // 源受限的台（境内广播，境外/跨域拿不到原流）给一句可操作的提示
      if (state.current && state.current.note === '源受限') {
        setStatus('err', '源受限 · 请在 Safari 或境内网络打开');
      } else {
        setStatus('err', '信号中断 NO SIGNAL');
      }
  els.powerBtn.classList.remove('on');
  els.powerLamp.classList.remove('on');
      els.dialWindow.classList.remove('playing');
      document.body.classList.remove('is-playing');
      renderListActive();
      syncMiniPlay(false);
    }

/* ── 断流重连（不再"一下判死"）──────────
   以前源站抖一下、安卓把连接回收，14 秒没起来就直接 streamError，
   而 streamError 会把 wantPlay 清成 false —— 看门狗从此不再管，只能手按一次电源键。
   现在：wantPlay 保持 true，界面写"重连中"，看门狗 + 退避重连一起接着救。 */
function retryLater(s) {
  if (!wantPlay) { streamError(); return; }
  s = s || state.current;
  if (!s) { streamError(); return; }
  if (state.current && state.current.url !== s.url) return;
  /* 源站本身就受限的台，重试三次还起不来就不再骚扰 */
  if (s.note === '源受限' && recoverAttempts >= 3) { streamError(); return; }

  state.playing = false;
  logEv('重新调台 #' + recoverAttempts);
  els.dialWindow.classList.remove('playing');
  document.body.classList.remove('is-playing');
  syncMiniPlay(true);
  els.powerBtn.classList.add('on');      // 灯还亮着：告诉人"我还在试"
  els.powerLamp.classList.remove('on');
  setStatus('tuning', recoverAttempts <= 1 ? '重连中 RECONNECTING…' : '重连中 · 信号不稳');
  /* 两轮还没起来，给一个能点的续播提示，别让人对着静音干等 */
  if (recoverAttempts >= 3) showResumePill(s);
  hardReconnect('retry');
}

/* 系统要求"必须有人点一下"时，不逼用户去找电源键：
   屏幕上任何一次触摸（滚动、点封面都算）就把连接续上。 */
var needGesture = false;
document.addEventListener('pointerdown', function () {
  if (!needGesture) return;
  needGesture = false;
  if (!wantPlay || !state.current || recovering) return;
  /* 有了手势，先试最便宜的一招：直接按下现有元素。
     以前这里无条件 hardReconnect，等于换 src 重来一遍，
     要重新等首缓冲，反而更慢。 */
  if (trySoftPlay()) {
    setTimeout(function () { if (wantPlay && state.current && !streamAlive()) hardReconnect('gesture'); }, 1200);
    return;
  }
  hardReconnect('gesture');
}, true);

    els.player.addEventListener('playing', function () {
  if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
  state.playing = true;
  rememberWant(true);
  hideResumePill();
  stopPlayRetry();
  logEv('playing');
      softResumeTries = 0;
      pendingRecover = false;
      hlsRepairTries = 0;
      /* 只有在前台才把缓冲目标复原。以前这里是 bug：后台每来一次 playing 就把目标
         缩回 60 秒，等于把刚放大的 180 秒缓冲扔掉，安卓熄屏一被限速就断。 */
      if (hls && !document.hidden) { try { hls.config.maxBufferLength = LIVE_BUFFER; } catch (e) {} }
      requestWakeLock();
  if (softTimer) { clearTimeout(softTimer); softTimer = null; }
  try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
  setStatus('live', '直播 ON AIR');
  notifyNative(true);
  els.powerBtn.classList.add('on');
  syncMiniPlay(true);
  els.powerLamp.classList.add('on');
      els.dialWindow.classList.add('playing');
      document.body.classList.add('is-playing');
      renderListActive();
      vuKick();
});
els.player.addEventListener('pause', function () {
  state.playing = false;
  /* 重连时会主动 pause 一下，那不是"用户要停"：界面别切成待机 */
  if (recovering && wantPlay) return;
      if (wantPlay) {
        /* 熄屏期间被系统暂停：什么都别做。
           锁屏下 play() 会被拒，而且反复试会让 WebKit 把会话判死，
           亮屏后就只剩"点击继续"。亮屏时统一一次性续播（见 visible）。 */
        if (document.hidden) {
          pausedHidden = true;
          logEv('熄屏暂停·待亮屏续播');
          return;
        }
        /* 用户想听，系统却把播放掐了（来电、通知音、锁屏回收、Siri）——
           这就是"收音机自己暂停了"。先不拆链路：play() 轻推一次，
           打断结束后这一下就能续上；2.6 秒还起不来再重建连接。 */
        setStatus('tuning', '续播中 RESUMING…');
    syncMiniPlay(true);
    logEv('系统暂停·续播');
    softResumeTries = 0;
    softResume();
    return;
  }
  if (!wantPlay) { rememberWant(false); hideResumePill(); releaseWakeLock(); }
  try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; } catch (e) {}
  setStatus('', '待机 STANDBY');
  notifyNative(false);
  els.powerBtn.classList.remove('on');
  syncMiniPlay(false);
  els.powerLamp.classList.remove('on');
      els.dialWindow.classList.remove('playing');
      document.body.classList.remove('is-playing');
      renderListActive();
    });
    els.player.addEventListener('error', function () {
  if (nativeProbe) return; // 原生试播失败会走 hls 降级，别急着报错
  if (!(els.player.src || hls)) return;
  if (wantPlay) retryLater(state.current); else streamError();
});

/* ── 锁屏 / 切后台 ────────────────────
   iOS 只要不用 Web Audio 接管，音频元素在锁屏时会继续播。
   wantPlay 记录"用户想听"，系统在后台把播放掐掉时用它来自动续上。 */
var wantPlay = false;
/* 熄屏期间被系统按停过：亮屏时要主动接上，而不是等人点 */
var pausedHidden = false;

/* ── 屏幕唤醒锁 ────────────────────────
   安卓 PWA（从主屏幕图标打开、standalone）里熄屏后 Chrome 会冻结页面，
   MSE 的解码分片就没人往里灌了 —— 这就是"播一会儿自己停"的根。
   播放中申请 screen wake lock，屏幕不灭，页面就不会被冻结；用户手动锁屏
   或切走时系统会回收锁，回前台时按 visibilitychange 再申请一次。 */
var wakeLockSentinel = null;
var wantWakeLock = false;

function requestWakeLock() {
  wantWakeLock = true;
  try {
    if (!('wakeLock' in navigator) || document.hidden) return;
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    navigator.wakeLock.request('screen').then(function (sent) {
      wakeLockSentinel = sent;
      logEv('唤醒锁已拿到');
      try {
        sent.addEventListener('release', function () {
          wakeLockSentinel = null;
          /* 系统回收（来电、省电、切后台）不算用户不要了，回前台再要一次 */
          if (wantWakeLock && !document.hidden && state.playing) {
            setTimeout(function () { if (wantWakeLock && !document.hidden) requestWakeLock(); }, 800);
          }
        });
      } catch (e) {}
    }, function () { logEv('唤醒锁被拒'); });
  } catch (e) {}
}

function releaseWakeLock() {
  wantWakeLock = false;
  try { if (wakeLockSentinel) wakeLockSentinel.release(); } catch (e) {}
  wakeLockSentinel = null;
}

try {
  els.player.setAttribute('playsinline', '');
  els.player.setAttribute('webkit-playsinline', '');
} catch (e) {}

/* 真的在出声吗？
   安卓（PWA / Chrome）从外部页面回来后常见一种假事故：audio.paused 是 false、
   界面也写着直播 ON AIR，但数据早就停了，其实就是静音。
   所以不只看 paused，还要看最近有没有数据推进。 */
function streamAlive() {
  var a = els.player;
  if (!state.playing || !wantPlay || a.error) return false;
  if (a.paused || a.readyState < 2) return false;
  return (Date.now() - lastProgressAt) < 5000;
}

/* 只信 currentTime：回前台先观察 1.2 秒，真在推进就一根手指都不动。
   以前这里无条件重建，亮屏那一瞬间把还在响的流掐掉，自己把自己弄停了。 */
var hiddenAt = 0;
function verifyAliveThenFix(why, waitMs) {
  if (!wantPlay || !state.current) return;
  var a = els.player;
  var ct0 = a.currentTime;
  mediaGraceUntil = Date.now() + (waitMs || 1200) + 1200;
  setTimeout(function () {
    if (!wantPlay || !state.current) return;
    var moved = (!a.paused && a.readyState >= 2 && !a.error && a.currentTime > ct0 + 0.15);
    if (moved) {
      lastProgressAt = Date.now();
      pendingRecover = false;
      if (hiddenAt && Date.now() - hiddenAt > 20000) logEv('熄屏回来正常');
      return;
    }
    logEv('无推进·' + why);
    /* 只是被系统按了暂停（最常见）就别重建：按一下就好。
       换 src 会丢掉用户手势的许可，亮屏后才弹"点击继续"。 */
    if (a.paused && trySoftPlay()) {
      setTimeout(function () {
        if (wantPlay && state.current && !streamAlive()) hardReconnect(why);
      }, 1200);
      return;
    }
    hardReconnect(why);
    setTimeout(function () {
      if (wantPlay && state.current && !streamAlive()) showResumePill(state.current);
    }, 4000);
  }, waitMs || 1200);
}

document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') {
    /* 亮屏这一瞬间是系统给的最后一次机会：先把音频会话类别重新按死在
       playback（锁屏期间有时会被系统降级成 ambient，降级的表现就是
       "一锁屏就没声、亮屏后要人点一下"），再同步按播放键。 */
    setAudioSession();
    needGesture = false;
    /* 第一步，同步按播放键。亮屏这一瞬间系统还会给一次机会，
       等下面那些定时器跑完（1.2 秒后）就过期了，只能要手势。 */
    if (wantPlay && state.current) {
      trySoftPlay();
      kickResume();
    }
    // 回前台把缓冲目标调回正常值，别一直占着几百兆内存
    if (hls) {
          try { hls.config.maxBufferLength = LIVE_BUFFER; hls.config.maxMaxBufferLength = LIVE_BUFFER * 3; } catch (e) {}
    }
        /* 回前台：先让开音频焦点，再"看"再决定修不修。
           保活音轨立刻停掉并卸干净，绝不让它和主播放抢通道。 */
    stopKeepAlive();
    /* 冻结过一段时间，看门狗手里的"进度时间戳"必然是旧的。
       先把时钟对齐并给 3 秒宽限，否则它会在观察窗内抢先判死、把还在响的流拆了。 */
    lastProgressAt = Date.now();
    lastCT = els.player.currentTime;
    ctFrozenSince = 0;
    mediaGraceUntil = Date.now() + 3000;
    // 真被冻结过，目录可能没渲染完；只在空的时候补，正常就别动 DOM
    if (els.stationList && !els.stationList.children.length) ensureList();
    // 锁屏元数据被系统丢了才补，正常不动
    try {
      if ('mediaSession' in navigator && !navigator.mediaSession.metadata) refreshMediaSession();
    } catch (e) {}
    verifyAliveThenFix('visible', 1200);
    return;
  }
  hiddenAt = Date.now();
  /* 进后台：安卓 MSE 靠页面 JS 一分片一分片拉数据，熄屏后 Chrome 把定时器限速到
     一分钟一次。不主动把缓冲目标放大，撑不过一分钟就断。以前只有"断了重连"时才放大，
     属于事后补救；这里在刚进后台就放大，多数情况根本不会断。 */
  startKeepAlive();
  if (!isIOS && hls) {
    try {
      hls.config.maxBufferLength = BG_BUFFER;
      hls.config.maxMaxBufferLength = BG_BUFFER * 2;
      hls.startLoad();
      logEv('后台缓冲放大 ' + BG_BUFFER + 's');
    } catch (e) {}
  }
});

window.addEventListener('online', function () {
  if (wantPlay && els.player.paused) hardReconnect('online');
});

// bfcache 恢复（iOS 返回、锁屏解锁）不会触发 load，目录在这里补一次
window.addEventListener('pageshow', function (e) {
  if (!e.persisted) return;
  ensureList();
  refreshMediaSession();
  /* 各平台统一：从 bfcache 回来（iOS 返回、安卓 PWA 从后台回来、鸿蒙、
     微信内置浏览器、车机都一样）——想听却没声就直接拉起来 */
  if (wantPlay && state.current) verifyAliveThenFix('pageshow', 1400);
});

/* ── 断流自愈 ──────────────────────────
   网络抖动、电台侧卡顿、熄屏后连接被系统回收，都会表现为"还在播但不动了"。
   这里每 4 秒看一眼进度：超过 22 秒没有任何数据推进就自动重连，不需要用户手动按电源键。 */
/* 直播缓冲目标（秒）。以前后台一忙就把 hls.config 直接改成 240 秒，
   回前台也不还原 —— 安卓 hls.js 于是按 240 秒去灌 24 个分片，
   直播边缘反而追不上，表现为"听一会儿就断"。只在后台临时放大，回前台必须复原。 */
    /* 低端机判定：小米/红米的中低端、车机、老安卓普遍 4 核以下或 3G 内存以下。
       这类机器上 60 秒缓冲就是十几个分片在内存里，MSE 解码 + 主线程一起抖，
       表现就是"播一会儿卡、界面也一顿一顿"。给它们小一点的缓冲、低一点的码率。 */
    /* 车机（Android Automotive / 各家自研车机浏览器 / WebView 壳）：
   内核老、CPU 弱、还要和蓝牙 A2DP 编码抢时间，一律按低端处理，并额外放宽缓冲。 */
var CAR_MODE = (function () {
  var u = navigator.userAgent || '';
  if (/Headunit|HeadUnit|Automotive|CarUI|CarPlay|Android ?Auto|车机|BYD|Geely|Chery|Haval|Xpeng|NIO|LiAuto|MBUX|Volkswagen|Volvo|Tesla|Wuling|Changan/i.test(u)) return true;
  if (/Android/.test(u) && !/Mobile/.test(u)) return true; // 车机多半报成平板
  return false;
})();

var LOW_END = (function () {
      try {
        var c = navigator.hardwareConcurrency || 4;
        var m = navigator.deviceMemory || 4;
        return c <= 4 || m <= 3;
      } catch (e) { return false; }
    })();
    if (CAR_MODE) LOW_END = true;
    try { if (LOW_END) document.documentElement.classList.add('lite'); } catch (e) {}
    try { if (CAR_MODE) document.documentElement.classList.add('car'); } catch (e) {}

/* 流畅模式：安卓一律先关掉毛玻璃，界面手感优先于装饰。
   「我的」里能手动关，关掉就记住，别再自动弹回来。 */
var SMOOTH = (function () {
  try {
    var v = localStorage.getItem('rx_smooth');
    if (v === '1') return true;
    if (v === '0') return false;
  } catch (e) {}
  return /Android/i.test(navigator.userAgent || '');
})();
try { if (SMOOTH) document.documentElement.classList.add('smooth'); } catch (e) {}

    /* 缓冲目标只跟网络有关，跟"界面要不要流畅"无关。v178 为了省 GPU 把它压到 26s，
       结果反而更容易断：抖动一来就没余粮。渲染模式不再动这个数。 */
    var LIVE_BUFFER = CAR_MODE ? 45 : (LOW_END ? 35 : 45);
    var BG_BUFFER = CAR_MODE ? 120 : (LOW_END ? 70 : 150);

var lastProgressAt = Date.now();
/* 这次电台有没有真的出声过。没出过声 = 还在首缓冲，这时候看门狗绝不能拆链路：
   网络慢的台要 5-10 秒才攒够，之前 3.5 秒就 reset src，等于永远起不来。 */
var playStartedAt = Date.now();
var hasPlayed = false;
var recoverTimer = null;
var recovering = false;
var recoverAt = 0;          // recovering 是什么时候置上的，防止它卡死
var pendingRecover = false; // 后台时该重建却没重建，回前台补上
var softTimer = null;
var softResumeTries = 0;
/* 连续重连计数：源站卡住时如果每十几秒就重建一次连接，听感就是"反复断流"。
   所以重连要做退避，播稳 20 秒以上才把计数清零。 */
var recoverAttempts = 0;
var stableFor = 0;

/* 记下最近一次真实播放到的秒数：断流重连后回到这个位置，
   而不是从头开始（直播流回到直播窗口内也算"接着听"） */
var lastPos = 0;
function markProgress() {
  lastProgressAt = Date.now();
  try {
    var a = els.player;
    if (!hasPlayed && !a.paused && (a.readyState >= 3 || a.currentTime > 0.3)) hasPlayed = true;
    if (a && !a.paused && a.currentTime > 0 && isFinite(a.currentTime)) lastPos = a.currentTime;
  } catch (e) {}
}

/* 重连后把播放位置退回上次听到的地方。只在这个位置还落在可跳转范围内、
   且落后不超过 60 秒时才跳，避免把直播拉回去听几分钟前的旧内容。 */
function applyResumeSeek(t) {
  if (!t || t < 3) return;
  setTimeout(function () {
    try {
      var a = els.player;
      var sk = a.seekable;
      if (!sk || !sk.length) return;
      for (var i = 0; i < sk.length; i++) {
        var st = sk.start(i), en = sk.end(i);
        if (t >= st && t <= en && en - t <= 60) {
          a.currentTime = t;
          logEv('回到 ' + Math.round(t) + 's');
          return;
        }
      }
    } catch (e) {}
  }, 1400);
}
els.player.addEventListener('timeupdate', markProgress);
els.player.addEventListener('progress', markProgress);
els.player.addEventListener('playing', markProgress);
els.player.addEventListener('loadeddata', markProgress);
/* 缓冲卡住时浏览器只发 waiting，不发 error：记下来，事后能看出是
   "网络拉不动"还是"解码器卡了" */
els.player.addEventListener('waiting', function () {
  if (wantPlay) logEv('缓冲中 readyState=' + els.player.readyState);
});
/* 安卓 PWA 熄屏后常见的三种"静默死亡"：stalled（有连接没数据）、
   suspend（系统把管线挂起）、emptied（省电策略把缓冲清了）。
   以前它们不发 error、也不一定触发 timeupdate 停止，全靠看门狗事后发现。
   现在事件一响就记一笔并排一次救援，恢复得更早。 */
els.player.addEventListener('stalled', function () {
  if (wantPlay) { logEv('stalled'); scheduleRescue('stalled'); }
});
els.player.addEventListener('suspend', function () {
  if (wantPlay && state.playing) { logEv('suspend'); scheduleRescue('suspend'); }
});
els.player.addEventListener('emptied', function () {
  if (wantPlay) { logEv('emptied'); scheduleRescue('emptied'); }
});

var rescueTimer = null;
function scheduleRescue(why) {
  if (!wantPlay || !state.current) return;
  if (rescueTimer) clearTimeout(rescueTimer);
  /* 给 3.5 秒自己恢复的机会：ICE 流偶尔一个空档就自己接上了，
     别为了几百毫秒的小停顿去拆链路 */
  rescueTimer = setTimeout(function () {
    rescueTimer = null;
    if (!wantPlay || !state.current) return;
    if (streamAlive()) return;
    if (document.hidden) {
      /* 后台不拆链路，把缓冲放大让 hls 多灌几分钟。
         注意别在锁屏时去 play()：被拒一次没关系，反复被拒会让
         WebKit 把这条音频会话判死，亮屏后就只能"点击继续"。 */
      if (!isIOS && hls) { try { hls.config.maxBufferLength = BG_BUFFER; hls.startLoad(); } catch (e) {} }
      pausedHidden = true;
      return;
    }
    resurrectIfStalled(why);
  }, hasPlayed ? (els.player.readyState < 3 ? 2500 : 3500) : Math.max(6000, 20000 - (Date.now() - playStartedAt)));
}

/* 断了就把同一电台重新拉起来：优先小修（hls 重新拉流），不行再整条重建。
   hardReconnect 内部带递增退避，不会一下子把请求打爆。 */
    function resurrectIfStalled(why) {
      if (!wantPlay || !state.current) return;
      if (streamAlive()) return;
      noteStall(why);
  if (!recovering) {
    if (tryHlsRevive()) { logEv('小修 ' + (why || '')); return; }
    hardReconnect(why || 'resurrect');
  }
}

/* MSE 卡住时别急着整条重建：让 hls 重新拉分片、跳到直播边缘，
   多数情况一两秒就回来了，听感上只是微微一停，而不是"卡死后重连十几秒"。 */
var hlsReviveAt = 0;
var hlsRepairTries = 0;
/* 分三级修，越往后越重。以前一上来就 startLoad + 跳 liveSyncPosition：
   直播边缘那个位置常常还没缓冲好，跳过去反而再卡十几秒，听感就是"又停了"。 */
function tryHlsRevive() {
  if (!hls) return false;
  if (Date.now() - hlsReviveAt < 5000) return false;
  hlsReviveAt = Date.now();
  var a = els.player;
  hlsRepairTries++;
  try {
    if (hlsRepairTries === 1) {
      /* 最常见的一种：数据其实还在缓冲里，播放头卡在空洞上不动。
         跳到已缓冲的末端就接着响了，一秒都不断。 */
      var b = a.buffered;
      var end = b && b.length ? b.end(b.length - 1) : 0;
      if (end && end - a.currentTime > 0.5) a.currentTime = end - 0.25;
      var q = a.play(); if (q && q.catch) q.catch(function () {});
      logEv('跳到缓冲末端');
    } else if (hlsRepairTries === 2) {
      hls.startLoad(-1);
      logEv('hls 重新拉流');
    } else {
      hls.recoverMediaError();
      logEv('hls 修解码器');
    }
    markProgress();
    return true;
  } catch (e) { return false; }
}

/* 轻推：不动 src、不拆链路，只 play() 一次。
   来电/通知/Siri 打断结束后，iOS 靠这一下就能接着出声，
   比整条重建快得多，也不会把锁屏卡片弄成僵尸。 */
function softResume() {
  if (!wantPlay || !state.current) return;
  var a = els.player;
  if (!a.paused) return;
  softResumeTries++;
  if (softResumeTries <= 2) {
    startAudio(a);
    if (softTimer) clearTimeout(softTimer);
    softTimer = setTimeout(softResume, 2600);
    return;
  }
  hardReconnect('syspause');
}

function hardReconnect(why) {
  /* recovering 偶尔会因为页面被冻结、定时器没跑而卡住：超过 25 秒就当它没锁 */
  if (recovering && Date.now() - recoverAt < 25000) return;
  if (!wantPlay || !state.current) return;
  recovering = true;
  recoverAt = Date.now();
  recoverAttempts++;
  stableFor = 0;
  logEv('重连 ' + why);
  if (recoverTimer) { clearTimeout(recoverTimer); recoverTimer = null; }

  var s = state.current;
  var url = resolvePlayUrl(s);
  var audio = els.player;

  /* iOS 锁屏/切后台时系统不让页面重建媒体连接，
     硬重建只会留下一张 00:00 / 00:00 的僵尸卡片（有暂停键、没声音）。
     后台只轻推一次，真正的重建留到回到前台。 */
  if (document.hidden) {
    recovering = false;
    pendingRecover = true;
    /* 安卓后台不禁止重建 MSE，但后台重建最容易留下"界面在播、没声音"。
       更稳的做法是不拆链路，把缓冲目标拉大，让 hls 趁还有时间多灌几分钟。 */
    if (!isIOS && hls) {
      try {
            hls.config.maxBufferLength = BG_BUFFER;
            hls.config.maxMaxBufferLength = BG_BUFFER * 3;
        hls.startLoad();
        logEv('后台加大缓冲');
      } catch (e) {}
    }
        /* 这里原来还会 play() 一下。锁屏下这一下必被拒，且反复被拒会让
           WebKit 判死整条会话，所以后台什么都不做，亮屏时 kickResume 接。 */
        pausedHidden = true;
        return;
      }
  pendingRecover = false;

  recoverTimer = setTimeout(function () {
    recovering = false;
    if (!wantPlay || !state.current || state.current.url !== s.url) return;
    lastProgressAt = Date.now();
    if (hls) {
      // MSE 链路：整个重建一次最稳
      if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
      /* 只在真的重建时才走这里。严谨起见把 MSE 缓冲彻底清掉，
         但要记一笔，事后能数出"一次收听里到底重建了几回"。 */
      hlsRepairTries = 0;
      logEv('重建 MSE');
      var seekTo = lastPos;
      try { hls.destroy(); } catch (e) {}
      hls = null;
      try { audio.pause(); } catch (e) {}
      try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
      var isHlsU = /\.m3u8($|\?)/.test(url);
      if (isHlsU && nativeHlsOK) playNative(url, audio, 2500);
      else if (isHlsU) hlsStart(url, audio);
      else { audio.src = url; startAudio(audio); }
      applyResumeSeek(seekTo);
      tuneTimer = setTimeout(function () { if (!state.playing) retryLater(s); }, 14000);
      return;
    }
    /* 元素已经卡死在 0 秒（僵尸卡片）时光换 src 没用，得先把它整个卸掉再装回来。
       只在确认卡死（limbo / 系统打断 / 播放位置冻结）时才这么干。 */
    if (isIOS && (why === 'limbo' || why === 'syspause' || why === 'frozen')) {
      try { audio.pause(); } catch (e) {}
      try { audio.removeAttribute('src'); } catch (e) {}
      try { audio.load(); } catch (e) {}
      setTimeout(function () {
        if (!wantPlay || !state.current || state.current.url !== s.url) return;
        playNative(url, audio, 2500);
        applyResumeSeek(lastPos);
        tuneTimer = setTimeout(function () { if (!state.playing) retryLater(s); }, 14000);
      }, 80);
      return;
    }
    // 渐进流：换一次 src 就能重连（iOS 不调 load()，理由见 stopStream 注释）
    try { audio.pause(); } catch (e) {}
    try { audio.src = url; } catch (e) {}
    if (!isIOS) { try { audio.load(); } catch (e) {} }
    startAudio(audio);
      }, (why === 'limbo' || why === 'syspause' || why === 'frozen') ? 300
        /* 渐进流（MP3/AAC 直连，清听、蜻蜓这些）没有分片可修，重连就是换一次 src，
           成本几百毫秒。对这种流用指数退避太亏：第二次就等 2.4s、第五次 19s，
           听感就是"越卡越久"，跟他反馈的一模一样。所以只对它做短退避。 */
        : (String(url).indexOf('.m3u8') !== -1
            ? Math.min(20000, (why === 'visible' ? 250 : 1200) * Math.pow(2, Math.min(recoverAttempts - 1, 4)))
            : Math.min(2500, 350 * Math.pow(2, Math.min(recoverAttempts - 1, 3)))));
}

/* 直播流会"假播放"：paused 是 false、锁屏卡片也显示在播，可 currentTime 一动不动。
   缓冲里还剩旧数据时 progress / loadeddata 事件根本不来，只看事件会被骗过去，
   所以直接盯播放位置。iOS 被来电、切走、网络抖动打断后就是这个死样子。 */
var lastCT = -1;
var ctFrozenSince = 0;
var mediaGraceUntil = 0;
var pipeline = '原生直连';
var pipelineWhy = '';

setInterval(function () {
  if (!wantPlay || !state.current) { lastCT = -1; ctFrozenSince = 0; return; }
  /* 刚从后台回来：给观察窗让路，别抢在 currentTime 实测之前就重连 */
  if (mediaGraceUntil && Date.now() < mediaGraceUntil) return;
  var a = els.player;
  /* 僵尸态：元素没 paused、锁屏卡片上还有暂停键，却从来没拿到过数据（00:00 / 00:00）。
     iOS 后台重建连接、或系统把媒体管线回收后会一直停在这里，光换 src 救不回来。 */
  if (!a.paused && a.readyState < 2 && Date.now() - lastProgressAt > (hasPlayed ? 8000 : 25000)) {
    if (!recovering) hardReconnect('limbo');
    return;
  }
  if (!a.paused) {
    if (a.currentTime !== lastCT) { lastCT = a.currentTime; ctFrozenSince = 0; }
    else if (!ctFrozenSince) ctFrozenSince = Date.now();
        if (ctFrozenSince && Date.now() - ctFrozenSince > 8000) {
          ctFrozenSince = 0; lastCT = -1;
          if (!recovering && tryHlsRevive()) return;
          if (!recovering) hardReconnect('frozen');
          return;
        }
  } else { lastCT = -1; ctFrozenSince = 0; }
  if (recovering) return;

  var idle = Date.now() - lastProgressAt;
  /* 播稳了就把退避计数清零，下次真断了还能立刻救回来 */
  if (idle < 2500) { stableFor += 2000; if (stableFor >= 10000) recoverAttempts = 0; }
  else stableFor = 0;
  if (a.paused) {
    if (idle > 15000) hardReconnect('paused');
    return;
  }
  /* 渐进流（MP3/AAC 直连）没有分片可修，浏览器自己的超时又长：
     卡住 3.5 秒就先换一次 src 试探，代价几百毫秒，比等它自己憋十几秒强。
     只在"本来在播、突然 3.5 秒没推进"时动手，避免刚点开就反复重连。 */
  if (hasPlayed && state.playing && a.readyState < 3 && idle > 5000 && String(resolvePlayUrl(state.current) || '').indexOf('.m3u8') === -1) {
    lastProgressAt = Date.now();
    if (!recovering) hardReconnect('quick');
    return;
  }
  /* 22 秒太久了：安卓从外链回来时界面还在播但数据不动，等人发现已经静音半分钟。
     直播流 12 秒没有一字节推进就是死了，直接重连。 */
      if (idle > (hasPlayed ? 12000 : 30000) && (!state.playing || a.readyState < 3)) {
            if (tryHlsRevive()) return;
            hardReconnect('stall');
          }
    }, 2000);

els.player.addEventListener('ended', function () {
  if (wantPlay) setTimeout(function () { hardReconnect('ended'); }, 600);
});

/* 安卓 App（WebView 壳）里把"正在播放"告诉原生层，原生层据此挂前台服务：
   进程不被回收、CPU 不进深度休眠、Wi-Fi 不降压，熄屏后照样出声。
   浏览器里没有这个对象，什么也不做。 */
/* 把电台名同步给安卓原生层，锁屏 / 通知栏上显示当前节目 */
function notifyNativeNow(s) {
  try {
    if (window.RX1978 && window.RX1978.nowPlaying && s) {
      var sub = [s.country || '', s.codec || ''].join(' ').trim() || '在线电台';
      window.RX1978.nowPlaying(String(s.name || '复古收音机 RX-1978'), sub);
    }
  } catch (e) {}
}

function notifyNative(on) {
  try {
    if (window.RX1978 && window.RX1978.playStarted) {
      if (on) window.RX1978.playStarted();
      else window.RX1978.playStopped();
    }
  } catch (e) {}
}

function updateMediaSession(s) {
  if (!('mediaSession' in navigator)) return;
  try {
    var meta = [];
    if (s.country) meta.push(s.country);
    if (s.tags && s.tags.length) meta.push(s.tags.join(' / '));
    if (s.codec) meta.push(s.codec + (s.bitrate ? ' ' + s.bitrate + 'k' : ''));
    navigator.mediaSession.metadata = new MediaMetadata({
      title: s.name,
      artist: meta.join(' | ') || '在线电台',
      album: '复古收音机 RX-1978',
      artwork: [
        { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: './icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png' }
      ]
    });
    navigator.mediaSession.setActionHandler('play', function () { if (state.current) play(state.current, true); });
    navigator.mediaSession.setActionHandler('pause', function () { wantPlay = false; els.player.pause(); });
    navigator.mediaSession.setActionHandler('stop', function () { wantPlay = false; els.player.pause(); });
    navigator.mediaSession.setActionHandler('previoustrack', function () { stepStation(-1); });
    navigator.mediaSession.setActionHandler('nexttrack', function () { stepStation(1); });
  } catch (e) {}
}

function stepStation(dir) {
  var list = currentList();
  if (!list.length) return;
  var idx = 0;
  if (state.current) {
    for (var i = 0; i < list.length; i++) if (list[i].url === state.current.url) { idx = i; break; }
    idx = (idx + dir + list.length) % list.length;
  }
  play(list[idx], true);
}

/* ── 当前信息 / 收藏 ──────────────────── */
function updateNow() {
  var s = state.current;
  if (!s) {
    els.nowName.textContent = '尚未选台';
    els.nowSub.textContent = '从下方列表挑选一个电台，或按电源键收听上次节目';
    if (els.miniName) els.miniName.textContent = '尚未选台';
    if (els.miniSub) els.miniSub.textContent = '选择电台后显示国家 / 编码';
    return;
  }
  els.nowName.textContent = s.name;
  if (els.miniName) els.miniName.textContent = s.name;
  var bits = [];
  if (s.country) bits.push(s.country);
  if (s.tags && s.tags.length) bits.push(s.tags.join(' · '));
  if (s.codec) bits.push(s.codec + (s.bitrate ? ' ' + s.bitrate + 'k' : ''));
  els.nowSub.textContent = bits.join(' ｜ ') || '在线电台';
  if (els.miniSub) {
    var mb = [];
    if (s.country) mb.push(s.country);
    if (s.tags && s.tags.length) mb.push(s.tags.join(' · '));
    if (s.codec) mb.push(s.codec + (s.bitrate ? ' ' + s.bitrate + 'k' : ''));
    els.miniSub.textContent = mb.join(' | ');
  }
}

function isFav(url) {
  return state.favs.some(function (f) { return f.url === url; });
}
function updateFavBtn() {
  var active = state.current && isFav(state.current.url);
  els.favBtn.classList.toggle('active', !!active);
  els.favBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  var path = els.favBtn.querySelector('path');
  if (path) path.setAttribute('fill', active ? 'currentColor' : 'none');
  if (els.miniFav) {
    els.miniFav.classList.toggle('active', !!active);
    els.miniFav.setAttribute('aria-pressed', active ? 'true' : 'false');
    var mp = els.miniFav.querySelector('path');
    if (mp) mp.setAttribute('fill', active ? 'currentColor' : 'none');
  }
}
function toggleFav() {
  var s = state.current;
  if (!s) return;
  if (isFav(s.url)) {
    state.favs = state.favs.filter(function (f) { return f.url !== s.url; });
  } else {
    state.favs.unshift({ name: s.name, url: s.url, cc: s.cc || '', country: s.country || '在线搜索',
      grp: s.grp || '', tags: s.tags || [], codec: s.codec || '', bitrate: s.bitrate || 0 });
  }
  saveJSON('rx1978.favs', state.favs);
  updateFavBtn();
  if (state.group === '收藏') renderAll();
}

/* ── 分享 ──────────────────────────────
   装成 APK 或「加到主屏幕」后是独立窗口，没有地址栏可点，
   所以分享键必须长在页面里：优先 navigator.share（系统分享面板），
   不支持或被拒就复制链接 + 弹一条提示。 */
function sharePayload() {
  var s = state.current;
  var url = location.href.split('#')[0];
  return {
    url: url,
    title: s ? ('一起听 ' + s.name + ' · RX-1978 复古收音机') : 'RX-1978 复古收音机 · 世界电台',
    text: s ? ('我在 RX-1978 听「' + s.name + '」，一起来听：' + url)
            : ('RX-1978 复古收音机，世界电台随便听：' + url)
  };
}

/* 老安卓 / 微信内置 / 车机浏览器：execCommand 是唯一还能用的复制路子。
   必须先 focus + 选中，否则选了也复制不出来。 */
function copyViaExec(t) {
  var ta = document.createElement('textarea');
  ta.value = t;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;';
  document.body.appendChild(ta);
  var ok = false;
  try {
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, t.length);
    ok = document.execCommand('copy');
  } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

/* 有些安卓浏览器 clipboard.writeText 存在但 Promise 直接 reject（非安全上下文、
   没给权限、或不是用户手势），所以必须接住 reject 再走 execCommand。 */
function copyShareText(t) {
  return new Promise(function (res, rej) {
    var done = function () { copyViaExec(t) ? res() : rej(new Error('copy failed')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(t).then(res, done);
      } catch (e) { done(); }
    } else {
      done();
    }
  });
}

/* 复制彻底失败时的兜底：把文字摊在屏幕上选中，让用户长按复制。
   比「复制没成功」这种死路强得多。 */
function manualCopySheet(t) {
  var old = document.getElementById('copySheet');
  if (old) old.parentNode.removeChild(old);
  var wrap = document.createElement('div');
  wrap.id = 'copySheet';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(8,7,5,.72);' +
    'display:flex;align-items:center;justify-content:center;padding:20px;' +
    '-webkit-backdrop-filter:none;backdrop-filter:none;';
  var box = document.createElement('div');
  box.style.cssText = 'width:100%;max-width:420px;background:#1b1712;border:1px solid #6b5636;' +
    'border-radius:14px;padding:16px;color:#F6F3EC;font:14px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;';
  var tip = document.createElement('div');
  tip.textContent = '长按下面的文字 → 全选 → 复制';
  tip.style.cssText = 'margin-bottom:10px;color:#c9a86a;font-size:13px;';
  var ta = document.createElement('textarea');
  ta.value = t;
  ta.readOnly = true;
  ta.style.cssText = 'width:100%;height:96px;box-sizing:border-box;background:#0f0d0a;' +
    'color:#F6F3EC;border:1px solid #4a3d28;border-radius:8px;padding:10px;font:13px/1.5 monospace;' +
    'resize:none;-webkit-user-select:text;user-select:text;';
  var close = document.createElement('button');
  close.type = 'button';
  close.textContent = '关闭';
  close.style.cssText = 'margin-top:12px;width:100%;height:42px;border-radius:10px;border:1px solid #8a6c3c;' +
    'background:#2a2116;color:#F6F3EC;font-size:15px;';
  close.onclick = function () { wrap.parentNode && wrap.parentNode.removeChild(wrap); };
  box.appendChild(tip); box.appendChild(ta); box.appendChild(close);
  wrap.appendChild(box);
  wrap.addEventListener('click', function (e) { if (e.target === wrap) close.onclick(); });
  document.body.appendChild(wrap);
  try { ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); } catch (e) {}
}

function shareNow() {
  var d = sharePayload();
  var fallback = function () {
    copyShareText(d.text).then(function () {
      showToast('链接已复制，粘贴给朋友就行');
    }).catch(function () {
      manualCopySheet(d.text);
    });
  };
  if (navigator.share) {
    /* 有些 WebView 里 share 存在但一调就同步抛（不是返回 reject），必须包住 */
    try {
      var pr = navigator.share({ title: d.title, text: d.text, url: d.url });
      if (pr && pr.catch) {
        pr.catch(function (err) {
          /* 用户自己取消就安静退出，别打扰 */
          if (err && err.name === 'AbortError') return;
          fallback();
        });
      }
      return;
    } catch (e) {
      fallback();
      return;
    }
  }
  fallback();
}

/* 列表里直接收藏/取消收藏某一行（左滑出来的那个星标） */
function favStation(s) {
  if (!s || !s.url) return;
  var on = isFav(s.url);
  if (on) {
    state.favs = state.favs.filter(function (f) { return f.url !== s.url; });
  } else {
    state.favs.unshift({ name: s.name, url: s.url, cc: s.cc || '', country: s.country || '在线搜索',
      grp: s.grp || '', tags: s.tags || [], codec: s.codec || '', bitrate: s.bitrate || 0 });
  }
  saveJSON('rx1978.favs', state.favs);
  updateFavBtn();
  showToast(on ? '已取消收藏「' + s.name + '」' : '已收藏「' + s.name + '」');
  renderAll();
}

/* ── 自定义电台（只存在本机，不上传）─────
   用户自己粘进来的音频流地址。存 localStorage，清缓存/换手机会丢，
   所以下面配了导出/导入。
   注意：<audio> 播不了带防盗链、需要特殊 Referer 或 http 的源；
   http 会被自动升级成 https，桌面浏览器还受 CORS 限制（iOS 原生播放不受）。 */
var CUSTOM_KEY = 'rx1978.custom';
var openAddModal = null;
var openEditModal = null;

function saveCustom() { saveJSON(CUSTOM_KEY, state.custom); }

function normUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (u.indexOf('//') === 0) u = 'https:' + u;
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  if (location.protocol === 'https:') u = u.replace(/^http:\/\//i, 'https://');
  return u;
}

function hostName(url) {
  try { return new URL(url).hostname.replace(/^www\./, '') || '我的电台'; }
  catch (e) { return '我的电台'; }
}

function customStation(name, url, tgt) {
  tgt = tgt || {};
  return {
    name: String(name || '').trim().slice(0, 40) || hostName(url),
    url: url,
    cc: tgt.cc || 'CUSTOM',
    country: tgt.country || '我的电台',
    grp: tgt.grp || '我的',
    tags: [/\.m3u8(\?|$)/i.test(url) ? 'HLS' : '直连流'],
    codec: '', bitrate: 0,
    custom: true
  };
}

function addCustomStation(name, rawUrl, tgt) {
  var url = normUrl(rawUrl);
  if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url)) {
    return { ok: false, msg: '地址看着不对 —— 要 http(s) 开头的音频流链接' };
  }
  var at = -1, i;
  for (i = 0; i < state.custom.length; i++) if (state.custom[i].url === url) at = i;
  var st = customStation(name, url, tgt);
  if (at >= 0) state.custom[at] = st;   // 同一地址就当改名
  else state.custom.unshift(st);
  saveCustom();
  renderAll();   /* 留在当前目录，加完原地出现，不用跳来跳去 */
  return { ok: true, station: st };
}

function updateCustomStation(origUrl, name, rawUrl) {
  var url = normUrl(rawUrl);
  if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url)) {
    return { ok: false, msg: '地址看着不对 —— 要 http(s) 开头的音频流链接' };
  }
  var at = -1, i;
  for (i = 0; i < state.custom.length; i++) if (state.custom[i].url === origUrl) at = i;
  if (at < 0) return { ok: false, msg: '这个电台已经不在列表里了' };
  var st = customStation(name, url, state.custom[at]);
  state.custom[at] = st;
  /* 改成了另一个已存在的地址：把重复那条去掉，免得列表里两行一样 */
  state.custom = state.custom.filter(function (s, k) { return k === at || s.url !== url; });
  saveCustom();
  renderAll();
  if (state.current && state.current.url === origUrl) {
    if (url !== origUrl) play(st, true);        /* 地址换了，重新起播 */
    else { state.current = st; updateNow(); renderListActive(); }
  }
  return { ok: true, station: st };
}

function removeCustomStation(url) {
  var at = -1, gone = null, i;
  for (i = 0; i < state.custom.length; i++) if (state.custom[i].url === url) { at = i; gone = state.custom[i]; }
  state.custom = state.custom.filter(function (s) { return s.url !== url; });
  saveCustom();
  if (state.current && state.current.url === url) {
    stopStream(false);
    state.playing = false;
    setStatus('', '待机 STANDBY');
    updateFavBtn();
  }
  if (state.group === '我的') renderAll();
  else renderListActive();
  return { at: at, station: gone };
}

/* 删掉的预置电台只记地址，不记整条 —— 以后 stations.js 更新也能对得上 */
var HIDDEN_KEY = 'rx1978.hidden';

function saveHidden() { saveJSON(HIDDEN_KEY, state.hidden); }

function hideStation(url) {
  if (state.hidden.indexOf(url) < 0) state.hidden.push(url);
  saveHidden();
}

function unhideStation(url) {
  state.hidden = state.hidden.filter(function (u) { return u !== url; });
  saveHidden();
}

function restoreHidden() {
  var n = state.hidden.length;
  state.hidden = [];
  saveHidden();
  renderAll();
  showToast('已恢复 ' + n + ' 个电台');
}

/* ── 小提示条（带撤销）───────────────── */
var toastTimer = null;
function showToast(text, undoLabel, undoFn) {
  var box = document.getElementById('toast');
  var txt = document.getElementById('toastText');
  var btn = document.getElementById('toastUndo');
  if (!box || !txt || !btn) return;
  txt.textContent = text;
  if (undoFn) {
    btn.hidden = false;
    btn.textContent = undoLabel || '撤销';
    btn.onclick = function () { box.hidden = true; if (toastTimer) clearTimeout(toastTimer); undoFn(); };
  } else {
    btn.hidden = true;
    btn.onclick = null;
  }
  box.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { box.hidden = true; }, 4200);
}

/* 当前目录下「添加电台」应该进哪个分类 */
function addTarget() {
  /* 自己加的电台一律进「我的」：不管当前在哪国目录里点添加，
     都不会被塞进那个国家，找的时候永远在「我的」这一个地方 */
  return { grp: '我的', cc: 'CUSTOM', country: '我的电台', label: '我的' };
}

/* 兜底：切到「我的」分组，让「＋ 我的」选框亮起来，并滚到刚存的那台 */
function focusMyGroup(url) {
  if (state.group !== '我的' || state.cc) {
    state.group = '我的'; state.cc = null;
    renderAll();
  }
  if (!url) return;
  requestAnimationFrame(function () {
    var rows = els.stationList.querySelectorAll('.row');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].dataset && rows[i].dataset.url === url) {
        rows[i].classList.add('row-new');
        try { rows[i].scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
        setTimeout(function () { rows[i].classList.remove('row-new'); }, 1600);
        break;
      }
    }
  });
}

/* 删除：收藏里删收藏，自己的台删记录，预置台只隐藏（可撤销/可恢复） */
function deleteStation(s) {
  if (!s) return;
  var wasCurrent = state.current && state.current.url === s.url;

  if (state.group === '收藏') {
    var at = -1, i;
    for (i = 0; i < state.favs.length; i++) if (state.favs[i].url === s.url) { at = i; break; }
    if (at < 0) return;
    var fav = state.favs[at];
    state.favs.splice(at, 1);
    saveJSON('rx1978.favs', state.favs);
    renderAll();
    showToast('已取消收藏「' + s.name + '」', '撤销', function () {
      state.favs.splice(at, 0, fav); saveJSON('rx1978.favs', state.favs); renderAll();
    });
  } else if (s.custom) {
    var r = removeCustomStation(s.url);
    if (wasCurrent) stopAndStandby();
    showToast('已删除「' + s.name + '」', '撤销', function () {
      state.custom.splice(r.at, 0, r.station);
      saveCustom(); renderAll();
    });
  } else {
    hideStation(s.url);
    renderAll();
    showToast('已删除「' + s.name + '」', '撤销', function () { unhideStation(s.url); renderAll(); });
  }
  if (wasCurrent) stopAndStandby();
}

function stopAndStandby() {
  stopStream(false);
  state.playing = false;
  setStatus('', '待机 STANDBY');
  updateFavBtn();
  renderListActive();
}

function buildRestoreRow() {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-add';
  var idx = document.createElement('span');
  idx.className = 'row-idx'; idx.textContent = '↺';
  var main = document.createElement('span');
  main.className = 'row-main';
  var nm = document.createElement('span');
  nm.className = 'row-name'; nm.textContent = '恢复删掉的电台';
  var tg = document.createElement('span');
  tg.className = 'row-tags'; tg.textContent = '共 ' + state.hidden.length + ' 个 · 点一下全部恢复';
  main.appendChild(nm); main.appendChild(tg);
  b.appendChild(idx); b.appendChild(main);
  b.addEventListener('click', function () { restoreHidden(); });
  return b;
}

function exportCustom() {
  if (!state.custom.length) return { ok: false, msg: '还没有自己加的电台' };
  var data = {
    app: 'rx1978',
    version: 2,
    stations: state.custom.map(function (s) {
      return { name: s.name, url: s.url, grp: s.grp || '我的', cc: s.cc || '', country: s.country || '' };
    }),
    hidden: state.hidden.slice()   /* 删掉的预置台也要备份，不然换手机全回来了 */
  };
  var json = JSON.stringify(data, null, 2);
  try {
    var blob = new Blob([json], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rx1978-my-stations.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 4000);
    return { ok: true, msg: '已导出 ' + data.stations.length + ' 个电台、' + data.hidden.length + ' 条删除记录' };
  } catch (e) {
    if (copyText(json)) return { ok: true, msg: '浏览器不让下载，已复制到剪贴板' };
    return { ok: false, msg: '导出失败，换个浏览器试试' };
  }
}

function importCustom(text) {
  var arr, hid = [];
  try { arr = JSON.parse(text); } catch (e) { return { ok: false, msg: '不是合法的 JSON 文件' }; }
  /* 老备份是纯数组；v2 是 { stations, hidden } */
  if (arr && !Array.isArray(arr) && Array.isArray(arr.stations)) {
    hid = Array.isArray(arr.hidden) ? arr.hidden : [];
    arr = arr.stations;
  }
  if (!Array.isArray(arr)) return { ok: false, msg: '格式不对，应该是电台数组' };
  var n = 0, h = 0;
  arr.forEach(function (it) {
    if (!it) return;
    var url = normUrl(it.url || it.stream || it.src || '');
    if (!url) return;
    var dup = false, i;
    for (i = 0; i < state.custom.length; i++) if (state.custom[i].url === url) dup = true;
    if (dup) return;
    state.custom.push(customStation(it.name || it.title || '', url,
      { grp: it.grp || '我的', cc: it.cc || 'CUSTOM', country: it.country || '我的电台' }));
    n++;
  });
  hid.forEach(function (u) {
    if (typeof u !== 'string' || !u) return;
    if (state.hidden.indexOf(u) < 0) { state.hidden.push(u); h++; }
  });
  if (h) saveHidden();
  saveCustom();
  renderAll();
  if (!n && !h) return { ok: true, msg: '没有新内容（可能都已经在了）' };
  return { ok: true, msg: '导入 ' + n + ' 个电台' + (h ? '、' + h + ' 条删除记录' : '') };
}

function buildAddRow() {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-add';
  var idx = document.createElement('span');
  idx.className = 'row-idx'; idx.textContent = '＋';
  var main = document.createElement('span');
  main.className = 'row-main';
  var nm = document.createElement('span');
  nm.className = 'row-name'; nm.textContent = '添加电台到「' + addTarget().label + '」';
  var tg = document.createElement('span');
  tg.className = 'row-tags'; tg.textContent = '粘贴音频流地址 · .m3u8 / .mp3 / .aac';
  main.appendChild(nm); main.appendChild(tg);
  b.appendChild(idx); b.appendChild(main);
  b.addEventListener('click', function () { if (openAddModal) openAddModal(); });
  return b;
}

/* ── 「我的」工具条 / 最近播放 / 备份按钮 ────── */
function renderMineBar() {
  var bar = document.getElementById('mineBar');
  if (!bar) return;
  var mine = state.group === '我的';
  var need = mine && (state.custom.length >= 6 || !!state.mineQ);
  bar.hidden = !need;
  if (!mine) { var r0 = document.getElementById('mineRecent'); if (r0) r0.hidden = true; return; }

  var sorts = document.getElementById('mineSorts');
  if (sorts) {
    Array.prototype.forEach.call(sorts.children, function (b) {
      var on = b.getAttribute('data-sort') === (state.mineSort || 'recent');
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  var inp = document.getElementById('mineSearch');
  if (inp && inp.value !== (state.mineQ || '')) inp.value = state.mineQ || '';
  var clr = document.getElementById('mineSearchClear');
  if (clr) clr.hidden = !state.mineQ;
  renderRecent();
}

function renderRecent() {
  var box = document.getElementById('mineRecent');
  if (!box) return;
  box.innerHTML = '';
  if (state.group !== '我的') { box.hidden = true; return; }
  var picks = [];
  state.recent.forEach(function (u) {
    if (picks.length >= 5) return;
    for (var i = 0; i < state.custom.length; i++) {
      if (state.custom[i].url === u) { picks.push(state.custom[i]); break; }
    }
  });
  if (picks.length < 2) { box.hidden = true; return; }
  box.hidden = false;
  var lb = document.createElement('span');
  lb.className = 'mine-recent-label'; lb.textContent = '最近';
  box.appendChild(lb);
  picks.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'mine-recent-chip' + (state.current && state.current.url === s.url ? ' playing' : '');
    b.textContent = s.name;
    b.addEventListener('click', function () { play(s, true); });
    box.appendChild(b);
  });
}

function buildMineTools() {
  var box = document.createElement('div');
  box.className = 'mine-tools';
  [['export', '导出备份'], ['import', '导入备份'], ['m3u', '导出 M3U']].forEach(function (p) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'mine-tool';
    b.setAttribute('data-tool', p[0]);
    b.textContent = p[1];
    box.appendChild(b);
  });
  return box;
}

/* 「我的」最下面一行：手动查新版本。平时是后台静默换版，这个按钮给个确定的说法。 */
/* v188 起版本号不再手写：从 main.js?v= 这个参数的 URL 上读，改哪算哪，不会再出现「壳是新的、里面还是184」。 */
var APP_VERSION = (function () {
  try {
    var s = document.currentScript || document.querySelector('script[src*="main.js"]');
    var m = s && s.src && s.src.match(/[?&]v=(\d+)/);
    if (m) return 'v' + m[1];
  } catch (e) {}
  return 'v188';
})();
var APP_BUILD = '20261206.191';

function buildCheckRow() {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-check';
  b.id = 'checkUpdateRow';
  var idx = document.createElement('span');
  idx.className = 'row-idx'; idx.textContent = '⟳';
  var main = document.createElement('span');
  main.className = 'row-main';
  var nm = document.createElement('span');
  nm.className = 'row-name'; nm.textContent = '检查新版本';
  var tg = document.createElement('span');
  tg.className = 'row-tags'; tg.id = 'checkUpdateMeta'; tg.textContent = '当前 ' + APP_VERSION;
  main.appendChild(nm); main.appendChild(tg);
  b.appendChild(idx); b.appendChild(main);
  b.addEventListener('click', function () { checkForUpdate(b); });
  return b;
}

/* 「我的」：流畅模式开关。安卓默认开，关掉就记住。 */
function buildSmoothRow() {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-check';
  b.id = 'smoothRow';
  var idx = document.createElement('span');
  idx.className = 'row-idx'; idx.textContent = '⚡';
  var main = document.createElement('span');
  main.className = 'row-main';
  var nm = document.createElement('span');
  nm.className = 'row-name'; nm.textContent = '流畅模式';
  var tg = document.createElement('span');
  tg.className = 'row-tags'; tg.id = 'smoothMeta';
  var paint = function () {
    tg.textContent = SMOOTH ? '已开启 · 无毛玻璃' : '已关闭 · 毛玻璃';
  };
  paint();
  main.appendChild(nm); main.appendChild(tg);
  b.appendChild(idx); b.appendChild(main);
  b.addEventListener('click', function () {
    SMOOTH = !SMOOTH;
    try { localStorage.setItem('rx_smooth', SMOOTH ? '1' : '0'); } catch (e) {}
    document.documentElement.classList.toggle('smooth', SMOOTH);
    /* 毛玻璃是纯 CSS 类，可视化频率每帧都现算，所以不用重载——重载会把正在
       播放的流一起掐掉，一边听一边点开关就断音。直接生效。 */
    paint();
  });
  return b;
}

/* 「我的」最后一行：断流自检。小米/红米这类机器 90% 的"播一会儿就停"
   不是网站的问题，而是系统把浏览器当后台进程收掉了 —— 给一条能自己走的路径。 */
function buildKeepAliveRow() {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-check';
  var idx = document.createElement('span');
  idx.className = 'row-idx'; idx.textContent = '⏻';
  var main = document.createElement('span');
  main.className = 'row-main';
  var nm = document.createElement('span');
  nm.className = 'row-name'; nm.textContent = '后台保活自检';
  var tg = document.createElement('span');
  tg.className = 'row-tags'; tg.textContent = isIOS ? '低电量模式 / 锁屏' : '小米 · 省电策略';
  main.appendChild(nm); main.appendChild(tg);
  b.appendChild(idx); b.appendChild(main);
  b.addEventListener('click', function () { showKeepAliveSteps(); });
  return b;
}

/* 浏览器内核做不到"和自带播放器一样"时，唯一能真正对齐的路子是原生外壳：
   外壳挂前台服务，进程不进深度休眠、Wi-Fi 不降压、音频焦点归系统。
   这里不绕弯子，直接给下载入口。 */
function buildShellRow() {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-check';
  b.id = 'shellRow';
  var idx = document.createElement('span');
  idx.className = 'row-idx'; idx.textContent = '⬇';
  var main = document.createElement('span');
  main.className = 'row-main';
  var nm = document.createElement('span');
  nm.className = 'row-name'; nm.textContent = '安卓外壳 · 熄屏不断';
  var tg = document.createElement('span');
  tg.className = 'row-tags';
  tg.textContent = isIOS ? '安卓专用' : '前台服务保活';
  main.appendChild(nm); main.appendChild(tg);
  b.appendChild(idx); b.appendChild(main);
  b.addEventListener('click', function () {
    try { window.open('./app/RX1978-radio-v1.3.apk', '_blank'); } catch (e) {}
    showToast('下载后安装，长按/锁屏都不会被系统收掉');
  });
  return b;
}

function showKeepAliveSteps() {
  var steps = isIOS ? [
    '设置 → 电池：关掉「低电量模式」。低电量会让 Safari 后台放音被掐。',
    '这个站是从桌面图标打开的，别在 Safari 里另开一个标签页同时播。',
    '还停的话，长按频率窗 0.6 秒，轻点复制诊断发我。'
  ] : [
    '手机管家 → 应用管理 → 权限 → 后台管理：把这个浏览器改成「允许」或「无限制」。',
    '设置 → 应用 → 应用管理 → 这个浏览器 → 省电策略：选「无限制」（别用智能省电）。',
    '同一页打开「自启动」，允许它开机自启。',
    '任务列表里把这个浏览器下拉锁定，别让它被一键清理扫掉。',
    '设置 → WLAN → 高级：关闭「WLAN 休眠时保持连接」的省电开关。',
    '如果还在停：长按频率窗 0.6 秒，轻点复制诊断发我，里面带码率、缓冲、省电状态。',
    '想彻底和自带播放器一样（熄屏、锁屏、通知栏都正常）：装下面的「安卓外壳」。浏览器内核本身做不到前台服务，改设置只是尽量兜；外壳才是根治。'
  ];
  var ov = document.createElement('div');
  ov.className = 'overlay';
  ov.setAttribute('role', 'dialog');
  var p = document.createElement('div');
  p.className = 'overlay-panel';
  var hd = document.createElement('div');
  hd.className = 'overlay-head';
  var t = document.createElement('strong');
  t.style.cssText = 'flex:1;font:500 15px/1.3 var(--font-display);letter-spacing:.02em';
  t.textContent = '熄屏播一会儿就停？';
  var cl = document.createElement('button');
  cl.type = 'button'; cl.className = 'overlay-close'; cl.textContent = '关闭';
  cl.addEventListener('click', function () { ov.remove(); });
  hd.appendChild(t); hd.appendChild(cl);
  var body = document.createElement('div');
  body.className = 'guide';
  var lead = document.createElement('p');
  lead.className = 'guide-lead';
  lead.textContent = isIOS ? '按顺序看一下，多数是系统省电掐了后台音频：' : '按顺序看一下，多数是系统省电把浏览器收掉了：';
  body.appendChild(lead);
  steps.forEach(function (s, i) {
    var row = document.createElement('p');
    row.className = 'guide-lead';
    row.style.marginTop = '8px';
    row.textContent = (i + 1) + '. ' + s;
    body.appendChild(row);
  });
  p.appendChild(hd); p.appendChild(body);
  ov.appendChild(p);
  ov.addEventListener('click', function (ev) { if (ev.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}

/* 彻底重来：清空所有缓存、注销旧 SW，再重新载入。
   安卓车机这类精简浏览器经常把 SW 的缓存写盘掐断，导致新版本死活换不上，只能整锅倒掉重来。 */
function hardRefresh(ver) {
  /* 没有 SW 的环境（微信内置浏览器、老车机 WebView）也能换：用 ?v=线上 build 重新进一次，
     地址变了本地缓存就绕过去了。有 SW 的先清缓存注销再走同一条路。 */
  var bust = ver ? ('?v=' + encodeURIComponent(ver)) : '';
  var go = function () {
    if (bust) {
      try { location.replace(location.pathname + bust); return; } catch (e) {}
    }
    location.reload();
  };
  if (!window.caches) { go(); return; }
  caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return caches.delete(k); }));
  }).then(function () {
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      return navigator.serviceWorker.getRegistrations().then(function (rs) {
        return Promise.all(rs.map(function (r) { try { r.unregister(); } catch (e) {} }));
      });
    }
  }).then(function () { setTimeout(go, 400); }).catch(function () { go(); });
}

function checkForUpdate(btn) {
  if (btn && btn.dataset.busy === '1') return;
  if (btn) { btn.dataset.busy = '1'; btn.classList.add('busy'); }
  var meta = document.getElementById('checkUpdateMeta');
  if (meta) meta.textContent = '正在检查…';
  var done = function (t) {
    if (btn) { btn.dataset.busy = ''; btn.classList.remove('busy'); }
    if (meta) meta.textContent = '当前 ' + APP_VERSION;
    showToast(t);
  };
  var jobs = [];
  if (updReg && typeof updReg.update === 'function') {
    jobs.push(updReg.update().catch(function () {}));
  }
  jobs.push(fetch('./version.json?cb=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .catch(function () { return null; }));
  Promise.all(jobs).then(function (res) {
    var remote = res[1];
    var newer = !!(remote && remote.build && remote.build !== APP_BUILD);
    var waiting = !!(updReg && updReg.waiting);
    if (!newer && !waiting) { done('已经是最新版 ' + APP_VERSION + '，放心听'); return; }
    if (updPlaying()) { updMarkPending(); done('有新版本了，这一首播完自动换上'); return; }
    done('发现新版本 ' + ((remote && remote.version) || '') + '，正在换上…');
    /* 微信内置浏览器里 SW 常被拦，换完再提示一句手动刷新兜底 */
    if (inAppBrowser) showToast('微信里若还是旧版，点右上角「…」→「刷新」');
    setTimeout(function () { hardRefresh(remote && remote.build); }, inAppBrowser ? 1400 : 300);
  });
}

function exportM3U() {
  if (!state.custom.length) return { ok: false, msg: '还没有自己加的电台' };
  var lines = ['#EXTM3U'];
  state.custom.forEach(function (s) {
    lines.push('#EXTINF:-1,' + s.name);
    lines.push(s.url);
  });
  var txt = lines.join('\n') + '\n';
  try {
    var blob = new Blob([txt], { type: 'audio/x-mpegurl' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rx1978-my-stations.m3u';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 4000);
    return { ok: true, msg: '已导出 ' + state.custom.length + ' 台，可拖进 VLC 或别的播放器' };
  } catch (e) {
    if (copyText(txt)) return { ok: true, msg: '浏览器不让下载，已复制到剪贴板' };
    return { ok: false, msg: '导出失败，换个浏览器试试' };
  }
}

function initMine() {
  var bar = document.getElementById('mineBar');
  if (!bar || bar.dataset.wired) return;
  bar.dataset.wired = '1';
  var inp = document.getElementById('mineSearch');
  var clr = document.getElementById('mineSearchClear');
  var sorts = document.getElementById('mineSorts');
  var tmr = null;
  if (inp) inp.addEventListener('input', function () {
    clearTimeout(tmr);
    var v = inp.value;
    tmr = setTimeout(function () { state.mineQ = v; renderMineBar(); renderList(); }, 120);
  });
  if (clr) clr.addEventListener('click', function () {
    if (inp) { inp.value = ''; try { inp.focus(); } catch (e) {} }
    state.mineQ = ''; renderMineBar(); renderList();
  });
  if (sorts) sorts.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button[data-sort]') : null;
    if (!b) return;
    state.mineSort = b.getAttribute('data-sort');
    saveJSON('rx1978.minesort', state.mineSort);
    renderMineBar(); renderList();
  });
  /* 备份按钮放在「我的」列表底部，不必再进添加弹窗 */
  var fileEl = document.createElement('input');
  fileEl.type = 'file';
  fileEl.accept = '.json,application/json';
  fileEl.hidden = true;
  fileEl.id = 'mineFile';
  bar.parentNode.insertBefore(fileEl, bar);
  fileEl.addEventListener('change', function () {
    var f = fileEl.files && fileEl.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      var r = importCustom(String(fr.result || ''));
      showToast(r.msg);
      renderMineBar(); renderList(); refreshCounts();
    };
    fr.onerror = function () { showToast('读不了这个文件'); };
    fr.readAsText(f);
    fileEl.value = '';
  });
  els.stationList.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('.mine-tool') : null;
    if (!b) return;
    var t = b.getAttribute('data-tool');
    if (t === 'export') showToast(exportCustom().msg);
    else if (t === 'm3u') showToast(exportM3U().msg);
    else if (t === 'import') { try { fileEl.click(); } catch (e) {} }
  });
}

function initCustomUI() {
  var modal = document.getElementById('addModal');
  if (!modal) return;
  var nameEl = document.getElementById('addName');
  var urlEl = document.getElementById('addUrl');
  var saveBtn = document.getElementById('addSave');
  var closeBtn = document.getElementById('addClose');
  var msgEl = document.getElementById('addMsg');
  var expBtn = document.getElementById('addExport');
  var impBtn = document.getElementById('addImport');
  var fileEl = document.getElementById('addFile');

  function msg(t, ok) {
    if (!msgEl) return;
    msgEl.hidden = false;
    msgEl.textContent = t;
    msgEl.style.color = ok ? 'var(--amber)' : '#e2703a';
  }
      /* 台名联想：输入两个字以上，从曲库里找出匹配的电台，点一下把台名和地址一起填好，
         免得自己去翻流地址。只做本地曲库，不联网，输入时没有等待感。 */
      var sugEl = document.getElementById('addSug');
      var sugTimer = null;
      function hideSug() {
        if (sugTimer) { clearTimeout(sugTimer); sugTimer = null; }
        if (!sugEl) return;
        sugEl.hidden = true;
        sugEl.innerHTML = '';
      }
      function renderSug() {
        sugTimer = null;
        if (!sugEl) return;
        var q = nameEl.value.trim();
        if (q.length < 2 || typeof localSearch !== 'function') { hideSug(); return; }
        var rows = localSearch(q).slice(0, 6);
        if (!rows.length) { hideSug(); return; }
        sugEl.innerHTML = '';
        rows.forEach(function (s) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'sug-item';
          var n = document.createElement('span');
          n.className = 'sug-name';
          n.textContent = s.name || '未命名电台';
          var m = document.createElement('span');
          m.className = 'sug-meta';
          m.textContent = [s.country || '', (s.tags || []).slice(0, 1).join('')].filter(Boolean).join(' · ');
          b.appendChild(n);
          b.appendChild(m);
          b.addEventListener('click', function (e) {
            e.preventDefault();
            nameEl.value = s.name || '';
            if (s.url) urlEl.value = s.url;
            hideSug();
            msg('已填入「' + (s.name || '') + '」的名字和地址，点下面「' + (editingUrl ? '保存修改' : '保存并试听') + '」即可', true);
          });
          sugEl.appendChild(b);
        });
        sugEl.hidden = false;
      }
      /* 点联想条目时先别让台名框失焦，否则条目先被收起来点不到 */
      if (sugEl) sugEl.addEventListener('pointerdown', function (e) { e.preventDefault(); });
      nameEl.addEventListener('input', function () {
        if (sugTimer) clearTimeout(sugTimer);
        var q = nameEl.value.trim();
        if (q.length < 2) { hideSug(); return; }
        sugTimer = setTimeout(renderSug, 140);
      });
      nameEl.addEventListener('blur', function () { setTimeout(hideSug, 220); });

      var titleEl = document.getElementById('addTitle');
      var leadEl = document.getElementById('addLead');
  var leadDefault = leadEl ? leadEl.innerHTML : '';
  var editingUrl = null;   /* null = 新增；否则是被编辑那条的原始地址 */

  function setMode(edit) {
    if (titleEl) titleEl.textContent = edit ? '编辑这个电台' : '添加自己的电台';
    if (leadEl) leadEl.innerHTML = edit
      ? '改台名或换个地址。<b>只改名字不会打断正在听的台</b>；换了地址保存后会立刻重新试播。'
      : leadDefault;
    saveBtn.textContent = edit ? '保存修改' : '保存并试听';
    if (whereEl && !edit) whereEl.hidden = false;
    modal.setAttribute('aria-label', edit ? '编辑电台' : '添加电台');
  }

  var whereEl = document.getElementById('addWhere');

  /* iOS Safari 只认「用户手势内」的 focus，setTimeout 里的会被无视，
     所以同步给一次，再逐帧补几次直到光标真的进去 */
  function focusUrl() {
    try { urlEl.focus({ preventScroll: true }); } catch (e) { try { urlEl.focus(); } catch (e2) {} }
    var tries = 0;
    (function again() {
      if (document.activeElement === urlEl || tries++ > 8) return;
      requestAnimationFrame(again);
    })();
  }

  /* 台名框同样要同步聚焦：地址框是 url 键盘，打不出中文台名 */
  function focusName() {
    try { nameEl.focus({ preventScroll: true }); } catch (e) { try { nameEl.focus(); } catch (e2) {} }
    var tries = 0;
    (function again() {
      if (document.activeElement === nameEl || tries++ > 8) return;
      requestAnimationFrame(again);
    })();
  }

  function open() {
    editingUrl = null;
    state.addTarget = addTarget();
    if (whereEl) whereEl.innerHTML = '将加入 <b>' + state.addTarget.label + '</b>';
    setMode(false);
        if (msgEl) msgEl.hidden = true;
        hideSug();
        nameEl.value = ''; urlEl.value = '';
    modal.hidden = false;
    focusName();
  }

  /* 编辑：预填台名和地址，保存回写原来那条 */
  function openEdit(s) {
    if (!s) return;
    editingUrl = s.url;
    setMode(true);
    if (whereEl) whereEl.hidden = true;
    if (msgEl) msgEl.hidden = true;
    nameEl.value = s.name || '';
    urlEl.value = s.url || '';
    modal.hidden = false;
    focusName();
  }

      function close() { hideSug(); modal.hidden = true; editingUrl = null; setMode(false); }
  openAddModal = open;
  openEditModal = openEdit;

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });

  urlEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') saveBtn.click(); });
      nameEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { hideSug(); urlEl.focus(); } });

  saveBtn.addEventListener('click', function () {
    var editing = editingUrl;
    var r = editing ? updateCustomStation(editing, nameEl.value, urlEl.value)
                    : addCustomStation(nameEl.value, urlEl.value, state.addTarget || addTarget());
    if (!r.ok) { msg(r.msg, false); return; }
    close();
    /* 存完直接落在「我的」里，刚加的那台高亮一下 */
    if (!editing) focusMyGroup(r.station && r.station.url);
    /* 新增存完直接试听（播不出来就是地址有问题）；编辑只在地址变了时重播，
       单纯改名不该把正在听的台打断 —— 那是 updateCustomStation 里处理的。 */
    if (!editing) play(r.station, true);
  });

  expBtn.addEventListener('click', function () {
    var r = exportCustom();
    msg(r.msg, r.ok);
  });
  impBtn.addEventListener('click', function () { try { fileEl.click(); } catch (e) {} });
  fileEl.addEventListener('change', function () {
    var f = fileEl.files && fileEl.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { var r = importCustom(String(fr.result || '')); msg(r.msg, r.ok); };
    fr.onerror = function () { msg('读不了这个文件', false); };
    fr.readAsText(f);
    fileEl.value = '';
  });
}

/* ── 渲染：分组 / 国家 / 列表 ─────────── */
function renderGroups() {
  els.groupTabs.innerHTML = '';
  GROUPS.forEach(function (g) {
    if (g === '收藏' && !state.favs.length && state.group !== '收藏') { /* 仍显示，便于发现 */ }
    var b = document.createElement('button');
    b.className = 'group-tab' + (state.group === g ? ' active' : '');
    b.textContent = g === '收藏' ? '★ 收藏' : (g === '我的' ? '＋ 我的' : g);
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', state.group === g ? 'true' : 'false');
    b.addEventListener('click', function () {
      state.group = g; state.cc = null; renderAll();
    });
        els.groupTabs.appendChild(b);
      });
      watchFade(els.groupTabs);
      refreshFade(els.groupTabs);
    }

    /* 横向滚动列表的可滚动提示 */
    function refreshFade(el) {
      if (!el) return;
      var max = el.scrollWidth - el.clientWidth;
      el.classList.toggle('fade-l', max > 4 && el.scrollLeft > 4);
      el.classList.toggle('fade-r', max > 4 && el.scrollLeft < max - 4);
    }
    function watchFade(el) {
      if (!el || el.dataset.fadeWatched) return;
      el.dataset.fadeWatched = '1';
      el.addEventListener('scroll', function () { refreshFade(el); }, { passive: true });
      window.addEventListener('resize', function () { refreshFade(el); });
    }
    function refreshAllFades() {
      refreshFade(els.groupTabs);
      refreshFade(els.countryChips);
    }
    
    var chipsScrolled = false;
function renderChips() {
  els.countryChips.innerHTML = '';
  if (state.group === '收藏' || state.group === '我的') return;
  var countries = DB.countries.filter(function (c) {
    return state.group === '全部' || c.grp === state.group;
  });
  /* 芯片上的数字要跟着「删掉的台」走，不然删完还写着 168 */
  var cnt = null;
  if (state.hidden.length) {
    cnt = {};
    DB.stations.forEach(function (s) {
      if (state.hidden.indexOf(s.url) >= 0) return;
      cnt[s.cc] = (cnt[s.cc] || 0) + 1;
    });
    state.custom.forEach(function (s) { if (s.cc && s.cc !== 'CUSTOM') cnt[s.cc] = (cnt[s.cc] || 0) + 1; });
  }
  var all = document.createElement('button');
  all.className = 'chip' + (!state.cc ? ' active' : '');
  all.innerHTML = '全部地区';
  all.addEventListener('click', function () { state.cc = null; renderAll(); });
  els.countryChips.appendChild(all);
  countries.forEach(function (c) {
    if (!c.n) return;
    var b = document.createElement('button');
    b.className = 'chip' + (state.cc === c.cc ? ' active' : '');
    var name = document.createElement('span'); name.textContent = c.zh;
    var n = document.createElement('span'); n.className = 'n';
    n.textContent = cnt ? (cnt[c.cc] || 0) : c.n;
        b.appendChild(name); b.appendChild(n);
        b.addEventListener('click', function () { state.cc = c.cc; renderAll(); });
        els.countryChips.appendChild(b);
      });
    watchFade(els.countryChips);
    refreshFade(els.countryChips);
    // 首次渲染把默认选中的「中国」滚到中间，别让它在屏幕外
    if (!chipsScrolled && state.cc) {
      chipsScrolled = true;
      var activeChip = els.countryChips.querySelector('.chip.active');
      if (activeChip && activeChip.scrollIntoView) activeChip.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }

    function schedule(fn) {
      // 熄屏/后台时 requestIdleCallback 会被长时间冻结，分片渲染就会停在 40 条；
      // 这种情况下退回 setTimeout，保证列表一定补齐。
      if (window.requestIdleCallback && !document.hidden) window.requestIdleCallback(fn, { timeout: 200 });
      else setTimeout(fn, 1);
    }

    function renderList() {
      renderMineBar();
      var list = currentList();
      els.stationList.innerHTML = '';
      if (!list.length) {
    var d = document.createElement('div');
    d.className = 'empty';
    d.textContent = state.group === '收藏'
      ? '还没有收藏 —— 左滑任意一台点「收藏」，或播放后点面板上的星标'
      : state.group === '我的'
        ? (state.mineQ ? '没有匹配的电台 —— 换个词，或者点搜索框右边的 ✕ 清空' : '还没有自己加的电台 —— 点下面的「添加电台」，把音频流地址粘进来就行')
        : '该地区暂无电台';
    els.stationList.appendChild(d);
    els.stationList.appendChild(buildAddRow());
    if (state.group === '我的') els.stationList.appendChild(buildMineTools());
        if (state.hidden.length) els.stationList.appendChild(buildRestoreRow());
        if (state.group === '我的') els.stationList.appendChild(buildSmoothRow());
        if (state.group === '我的') els.stationList.appendChild(buildCheckRow());
            if (state.group === '我的') els.stationList.appendChild(buildKeepAliveRow());
            if (state.group === '我的' && !isIOS) els.stationList.appendChild(buildShellRow());
            return;
  }
      /* 渲染节奏：首屏先出 120 条，之后滚到底再补 120 条。
         以前是空闲时把 1193 条全塞进 DOM——行里带左滑结构，整页一千多个节点，
         帧率直接掉到个位数，滚起来就是"黏"。现在只渲染看得见的部分，
         追加永远在列表末尾，不会像占位符那样把已经滚到的位置顶跑。 */
      var FIRST = 120, MORE = 120;
      var i = 0, n = list.length;
      if (listObserver) { try { listObserver.disconnect(); } catch (e) {} listObserver = null; }
      function step() {
        var lim = Math.min(i + (i ? MORE : FIRST), n);
        var frag = document.createDocumentFragment();
        for (; i < lim; i++) frag.appendChild(buildRow(list[i], i));
        els.stationList.appendChild(frag);
        renderListActive();
        if (i < n) { appendSentinel(step); }
        else {
          renderListActive();
          els.stationList.appendChild(buildAddRow());
          if (state.group === '我的') els.stationList.appendChild(buildMineTools());
              if (state.hidden.length) els.stationList.appendChild(buildRestoreRow());
              if (state.group === '我的') els.stationList.appendChild(buildSmoothRow());
              if (state.group === '我的') els.stationList.appendChild(buildCheckRow());
              if (state.group === '我的') els.stationList.appendChild(buildKeepAliveRow());
              if (state.group === '我的' && !isIOS) els.stationList.appendChild(buildShellRow());
            }
      }
      step();
    }

/* ── 行内滑动：左滑「收藏 / 删除」，右滑「编辑」──────────
   学 iMessage 消息的滑动手感：往左拖一行，右侧滑出两个键；往右拖一行，
   左侧滑出一个「编辑」键（自家电台才有）。同一时间只开一行，点别处或
   点开着的这一行都先收回。用 pointer 事件，手指和鼠标拖动都吃得下。 */
var swipeOpen = null;       /* 左滑开着的那行 */
var swipeRightOpen = null;  /* 右滑开着的那行 */
var SWIPE_W = 152;   /* 两个键各 76px */
var RIGHT_W = 76;    /* 右滑只露「编辑」一个键 */

function closeSwipe(keep) {
  if (swipeOpen && swipeOpen !== keep) {
    swipeOpen.classList.remove('open');
    var f = swipeOpen.querySelector('.row');
    if (f) { f.style.transition = 'transform .24s cubic-bezier(.2,.8,.25,1)'; f.style.transform = ''; }
    swipeOpen = null;
  }
  if (swipeRightOpen && swipeRightOpen !== keep) {
    swipeRightOpen.classList.remove('open-r');
    var g = swipeRightOpen.querySelector('.row');
    if (g) { g.style.transition = 'transform .24s cubic-bezier(.2,.8,.25,1)'; g.style.transform = ''; }
    swipeRightOpen = null;
  }
}

var ACT_PATHS = {
  star: 'M12 3.9l2.7 5.5 6 .88-4.35 4.24 1.03 5.98L12 17.66l-5.38 2.84 1.03-5.98L3.3 10.28l6-.88z',
  trash: 'M3.8 6.9h16.4M9.6 6.9V5.2h4.8v1.7M6.3 6.9l.98 12.2h9.44L17.7 6.9M10.2 10.4v5.7M13.8 10.4v5.7',
  pen: 'M4.2 19.8h4l10.6-10.6a1.9 1.9 0 0 0 0-2.7l-1.3-1.3a1.9 1.9 0 0 0-2.7 0L4.2 15.8z'
};
function actIcon(kind) {
  var ns = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20'); svg.setAttribute('height', '20');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  var p = document.createElementNS(ns, 'path');
  p.setAttribute('d', ACT_PATHS[kind]);
  svg.appendChild(p);
  return svg;
}

function bindSwipe(wrap, front, hasRight) {
  var sx = 0, sy = 0, base = 0, curX = 0, active = false, horiz = false, pid = null;
  var MINX = -SWIPE_W - 22, MAXX = hasRight ? RIGHT_W + 22 : 0;
  function setX(x, anim) {
    curX = x;
    front.style.transition = anim ? 'transform .24s cubic-bezier(.2,.8,.25,1)' : 'none';
    front.style.transform = x ? 'translateX(' + x + 'px)' : '';
    /* 只有真滑开时才让底下的键露头：行有圆角/内缩，常显会从右边漏一条边 */
    wrap.classList.toggle('sliding', x < -0.5);
    wrap.classList.toggle('sliding-r', x > 0.5);
  }
  function openRow() {
    closeSwipe(wrap);
    setX(-SWIPE_W, true);
    wrap.classList.remove('open-r');
    wrap.classList.add('open');
    swipeOpen = wrap;
  }
  function openRight() {
    closeSwipe(wrap);
    setX(RIGHT_W, true);
    wrap.classList.remove('open');
    wrap.classList.add('open-r');
    swipeRightOpen = wrap;
  }
  wrap.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    sx = e.clientX; sy = e.clientY; pid = e.pointerId;
    base = wrap.classList.contains('open') ? -SWIPE_W
         : (wrap.classList.contains('open-r') ? RIGHT_W : 0);
    curX = base; active = true; horiz = false;
  });
  wrap.addEventListener('pointermove', function (e) {
    if (!active) return;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (!horiz) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      if (Math.abs(dy) > Math.abs(dx)) { active = false; return; }   /* 竖着滑＝滚列表 */
      /* 往右拖但这一行没编辑键（不是自家电台）：当成普通滚动/点击，不拦截 */
      if (dx > 0 && !hasRight) { active = false; return; }
      horiz = true;
      closeSwipe(wrap);
      /* 手指在触摸屏上本来就隐式捕获了指针；再调 setPointerCapture 会触发
         lostpointercapture，把滑动当场掐断（手机上滑不动的元凶）。只给鼠标补捕获。 */
      if (e.pointerType === 'mouse') {
        try { wrap.setPointerCapture(pid); } catch (err) {}
      }
    }
    var x = base + dx;
    if (x > MAXX) x = MAXX;
    if (x < MINX) x = MINX;
    setX(x, false);
  });
  function finish() {
    if (!active) return;
    active = false;
    if (!horiz) return;
    wrap._swiped = true;
    setTimeout(function () { wrap._swiped = false; }, 420);
    if (curX < -SWIPE_W * 0.45) { openRow(); }
    else if (hasRight && curX > RIGHT_W * 0.45) { openRight(); }
    else {
      setX(0, true);
      wrap.classList.remove('open'); wrap.classList.remove('open-r');
      if (swipeOpen === wrap) swipeOpen = null;
      if (swipeRightOpen === wrap) swipeRightOpen = null;
    }
  }
  wrap.addEventListener('pointerup', finish);
  /* 系统判定为滚动/来电等才会 cancel：这时老实收回，不要再动 */
  wrap.addEventListener('pointercancel', function () {
    if (!active) return;
    active = false;
    if (horiz) {
      setX(wrap.classList.contains('open') ? -SWIPE_W
            : (wrap.classList.contains('open-r') ? RIGHT_W : 0), true);
    }
  });
  /* 键盘也能开：行上按 ← 出收藏/删除，→ 出编辑 */
  front.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowLeft') { openRow(); }
    if (ev.key === 'ArrowRight') {
      if (hasRight) openRight(); else closeSwipe(null);
    }
    if (ev.key === 'Escape') { closeSwipe(null); }
  });
}

/* 点到别处、页面滚动，都把滑开的行收回去 */
document.addEventListener('pointerdown', function (e) {
  if (swipeOpen && !swipeOpen.contains(e.target)) closeSwipe(null);
}, true);
window.addEventListener('scroll', function () { closeSwipe(null); }, { passive: true });

function buildRow(s, i) {
  var wrap = document.createElement('div');
  wrap.className = 'row-wrap';
  wrap.style.setProperty('--i', Math.min(i, 22));
  wrap.dataset.url = s.url;

  /* 左滑后露出来的两个键：收藏 / 删除 */
  var acts = document.createElement('div');
  acts.className = 'row-acts';

  var favAct = document.createElement('button');
  favAct.type = 'button';
  favAct.className = 'act act-fav';
  favAct.appendChild(actIcon('star'));
  var fl = document.createElement('span');
  fl.textContent = isFav(s.url) ? '取消收藏' : '收藏';
  favAct.appendChild(fl);
  favAct.setAttribute('aria-label', (isFav(s.url) ? '取消收藏 ' : '收藏 ') + s.name);
  favAct.addEventListener('click', function (ev) {
    ev.stopPropagation(); ev.preventDefault();
    closeSwipe(null);
    favStation(s);
  });

  var delAct = document.createElement('button');
  delAct.type = 'button';
  delAct.className = 'act act-del';
  delAct.appendChild(actIcon('trash'));
  var dl = document.createElement('span');
  dl.textContent = '删除';
  delAct.appendChild(dl);
  delAct.setAttribute('aria-label', '删除 ' + s.name);
  delAct.addEventListener('click', function (ev) {
    ev.stopPropagation(); ev.preventDefault();
    closeSwipe(null);
    deleteStation(s);
  });
  acts.appendChild(favAct); acts.appendChild(delAct);

  /* 右滑后露出来的「编辑」键：只有自己加的电台才有得改（名字/地址） */
  var actsR = null;
  if (s.custom) {
    actsR = document.createElement('div');
    actsR.className = 'row-acts row-acts-left';
    var editAct = document.createElement('button');
    editAct.type = 'button';
    editAct.className = 'act act-edit';
    editAct.appendChild(actIcon('pen'));
    var el2 = document.createElement('span');
    el2.textContent = '编辑';
    editAct.appendChild(el2);
    editAct.setAttribute('aria-label', '编辑 ' + s.name);
    editAct.addEventListener('click', function (ev) {
      ev.stopPropagation(); ev.preventDefault();
      closeSwipe(null);
      if (openEditModal) openEditModal(s);
    });
    actsR.appendChild(editAct);
  }

  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'row row-swipe' + (s.curated ? ' curated' : '');
  b.dataset.url = s.url;

  var idx = document.createElement('span');
  idx.className = 'row-idx';
  idx.textContent = String(i + 1).padStart(2, '0');

  var main = document.createElement('span');
  main.className = 'row-main';
  var name = document.createElement('span');
  name.className = 'row-name'; name.textContent = s.name;
  /* 自己加的台：编辑入口已挪到右滑，点一行（含台名）照旧直接播 */
  var tags = document.createElement('span');
  tags.className = 'row-tags';
  var tb = [];
  if (s.tags && s.tags.length) tb.push(s.tags.join(' · '));
  if (s.codec) tb.push(s.codec + (s.bitrate ? ' ' + s.bitrate + 'k' : ''));
  tags.textContent = tb.join(' ｜ ') || '在线电台';
  main.appendChild(name); main.appendChild(tags);

  var side = document.createElement('span');
  side.className = 'row-side';
  var eq = document.createElement('span');
  eq.className = 'row-eq';
  eq.innerHTML = '<i></i><i></i><i></i>';
      side.appendChild(eq);

  b.appendChild(idx); b.appendChild(main); b.appendChild(side);
  b.addEventListener('click', function (ev) {
    if (wrap._swiped) { ev.preventDefault(); ev.stopPropagation(); return; }
    if (wrap.classList.contains('open') || wrap.classList.contains('open-r')) { closeSwipe(null); return; }
    play(s, true);
  });

  if (actsR) wrap.appendChild(actsR);
  wrap.appendChild(acts);
  wrap.appendChild(b);
  bindSwipe(wrap, b, !!actsR);
  return wrap;
}

function renderListActive() {
  var rows = els.stationList.querySelectorAll('.row');
  rows.forEach(function (r) {
    var active = state.current && r.dataset.url === state.current.url;
    r.classList.toggle('playing', !!(active && state.playing));
    r.classList.toggle('current', !!active);
  });
}

/* 台数徽标要跟着删掉的台走 */
function refreshCounts() {
  if (!DB) return;
  var n = DB.stations.length - state.hidden.length + state.custom.length;
  if (n < 0) n = 0;
  if (els.dbBadge) els.dbBadge.textContent = n + ' 台 · ' + DB.countries.length + ' 个国家/地区';
  if (els.footCount) els.footCount.textContent = n;
}

function renderAll() {
  renderGroups();
  renderChips();
  renderList();
  refreshCounts();
  moveNeedle(true);
}

/* ── 回到前台兜底 ──────────────────────
   熄屏 / 切后台后系统可能冻结页面：分片渲染没跑完、注入的 stations.js 被掐断，
   亮屏回来就只剩播放条、目录整块空白。这里只做"补"，不做无谓重建：
   数据没回来就重新拉，条数不齐才重渲染，齐了只同步高亮。 */
var listObserver = null;
function appendSentinel(next) {
  var s = document.createElement('div');
  s.className = 'list-sentinel';
  s.style.cssText = 'height:1px;width:100%';
  els.stationList.appendChild(s);
  if (!('IntersectionObserver' in window)) { s.remove(); setTimeout(next, 60); return; }
  listObserver = new IntersectionObserver(function (ent) {
    for (var k = 0; k < ent.length; k++) {
      if (!ent[k].isIntersecting) continue;
      listObserver.disconnect(); listObserver = null;
      s.remove();
      next();
      return;
    }
  }, { rootMargin: '600px 0px' });
  listObserver.observe(s);
}

function listRowsHave() {
  return els.stationList.querySelectorAll('.row').length;
}

function ensureList() {
  if (!window.STATION_DB) { loadStations(bootData); return; }
  var want = currentList().length;
  var have = listRowsHave();
  if (have && have >= want) { renderListActive(); return; }
  renderAll();
}

function refreshMediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    if (state.current) updateMediaSession(state.current);
    navigator.mediaSession.playbackState = state.playing ? 'playing' : 'paused';
  } catch (e) {}
}

/* ── 电平表（合成视觉效果）───────────── */
var vuCtx = els.vu.getContext('2d');
var bars = [], vuRunning = false;
for (var bi = 0; bi < 26; bi++) bars.push(0);

/* 每根柱子一条渐变，尺寸变了才重建。以前是每帧每根柱子创建一条
   createLinearGradient —— 26 条 × 60 帧 = 每秒 1560 次，iPhone 上
   这份 CPU 跟音频解码、蓝牙编码抢时间，蓝牙连着车机就卡。
   现在渐变只建一次，亮度改用 globalAlpha 调节，效果一样，开销几乎为零。 */
var vuGrads = null, vuGradH = 0, vuLast = 0;
var VU_FRAME_MS = 50;   // 20fps，够顺，CPU 只有原来的三分之一

function vuResize() {
  var dpr = window.devicePixelRatio || 1;
  var r = els.vu.getBoundingClientRect();
  els.vu.width = Math.round(r.width * dpr);
  els.vu.height = Math.round(r.height * dpr);
  vuCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vuGrads = null;
  vuBuildGrads();
}

function vuBuildGrads() {
  var w = els.vu.clientWidth, h = els.vu.clientHeight;
  if (!w || !h) return;
  if (vuGrads && vuGradH === h) return;
  var n = bars.length, gap = 3, bw = (w - gap * (n - 1)) / n;
  vuGrads = [];
  for (var i = 0; i < n; i++) {
    var g = vuCtx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,190,110,1)');
    g.addColorStop(1, 'rgba(205,123,31,1)');
    vuGrads.push(g);
  }
  vuGradH = h;
}

function vuKick() {
  if (vuRunning || reducedMotion) { vuDrawStatic(); return; }
  vuRunning = true;
  requestAnimationFrame(vuFrame);
}

function vuFrame() {
  /* 节流到 20fps：省下来的算力留给音频解码和蓝牙编码。
     低端机再降到 12fps——小米这类机器上，可视化高频重绘本身就够它一顿。 */
  var nowMs = performance.now();
  if (nowMs - vuLast < VU_FRAME_MS) {
    if (state.playing) requestAnimationFrame(vuFrame); else vuRunning = false;
    return;
  }
  /* 可视化纯装饰，车机上 15fps 足够，别和蓝牙编码抢 CPU */
  var vuGap = CAR_MODE ? 66 : (SMOOTH ? 66 : (LOW_END ? 84 : 0));
  if (vuGap && nowMs - vuLast < vuGap) { if (state.playing) requestAnimationFrame(vuFrame); else vuRunning = false; return; }
  vuLast = nowMs;
  if (document.hidden) { vuRunning = false; return; }
  vuBuildGrads();
  var w = els.vu.clientWidth, h = els.vu.clientHeight;
  vuCtx.clearRect(0, 0, w, h);
  var n = bars.length, gap = 3, bw = (w - gap * (n - 1)) / n;
  var t = performance.now() / 1000;
  for (var i = 0; i < n; i++) {
    var target = 0;
    if (state.playing) {
      target = 0.18 + 0.72 * Math.abs(Math.sin(t * 2.1 + i * 0.9) * Math.sin(t * 3.7 + i * 1.7));
      target *= 0.55 + 0.45 * Math.sin(i * 0.5 + t * 1.3);
      target = Math.max(0.06, Math.min(1, target + (Math.random() - 0.5) * 0.12));
    }
    bars[i] += (target - bars[i]) * (state.playing ? 0.35 : 0.08);
    var bh = Math.max(1.5, bars[i] * (h - 8));
    var x = i * (bw + gap), y = h - 4 - bh;
    vuCtx.fillStyle = vuGrads[i];
    vuCtx.globalAlpha = 0.22 + bars[i] * 0.74;
    vuCtx.fillRect(x, y, bw, bh);
    vuCtx.globalAlpha = 1;
  }
  if (state.playing || bars.some(function (v) { return v > 0.02; })) {
    requestAnimationFrame(vuFrame);
  } else {
    vuRunning = false;
  }
}

function vuDrawStatic() {
  var w = els.vu.clientWidth, h = els.vu.clientHeight;
  vuCtx.clearRect(0, 0, w, h);
  var n = bars.length, gap = 3, bw = (w - gap * (n - 1)) / n;
  vuCtx.fillStyle = 'rgba(255,158,64,.18)';
  for (var i = 0; i < n; i++) vuCtx.fillRect(i * (bw + gap), h - 6, bw, 2);
}

/* ── 搜索 ─────────────────────────────── */
var RB_HOSTS = ['https://de1.api.radio-browser.info', 'https://nl1.api.radio-browser.info', 'https://at1.api.radio-browser.info'];
var searchAbort = null, searchDebounce = null;

function openSearch() {
  els.searchOverlay.hidden = false;
  renderSearchHint('输入台名、国家、语言或类型，例如 “爵士” “NHK” “法国”…');
  setTimeout(function () { els.searchInput.focus(); }, 30);
}
function closeSearch() {
  els.searchOverlay.hidden = true;
  els.searchInput.value = '';
  if (searchAbort) searchAbort.abort();
  els.searchBtn.focus();
}
function renderSearchHint(text) {
  els.searchResults.innerHTML = '<div class="search-hint">' + text + '</div>';
}

function localSearch(q) {
  var ql = q.toLowerCase();
  var out = [];
  var pool = state.custom.concat(DB.stations.filter(function (s) { return state.hidden.indexOf(s.url) < 0; }));
  for (var i = 0; i < pool.length && out.length < 20; i++) {
    var s = pool[i];
    var hay = (s.name + ' ' + s.country + ' ' + (s.tags || []).join(' ')).toLowerCase();
    if (hay.indexOf(ql) >= 0) out.push(s);
  }
  return out;
}

function onlineSearch(q) {
  if (searchAbort) searchAbort.abort();
  searchAbort = new AbortController();
  var signal = searchAbort.signal;
  var path = '/json/stations/search?name=' + encodeURIComponent(q) +
    '&limit=15&hidebroken=true&order=votes&reverse=true';
  var attempt = function (hi) {
    if (hi >= RB_HOSTS.length) return Promise.resolve([]);
    return fetch(RB_HOSTS[hi] + path, { signal: signal })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function (e) {
        if (e && e.name === 'AbortError') throw e;
        return attempt(hi + 1);
      });
  };
  return attempt(0);
}

function runSearch() {
  var q = els.searchInput.value.trim();
  if (!q) { renderSearchHint('输入台名、国家、语言或类型，例如 “爵士” “NHK” “法国”…'); return; }
  var local = localSearch(q);
  els.searchResults.innerHTML = '';
  if (local.length) {
    var lb = document.createElement('div');
    lb.className = 'sec-label'; lb.textContent = '本机曲库';
    els.searchResults.appendChild(lb);
    local.forEach(function (s, i) { els.searchResults.appendChild(buildRow(s, i)); });
  }
  if (q.length >= 2) {
    var ld = document.createElement('div');
    ld.className = 'sec-label'; ld.textContent = '在线检索全球电台…';
    els.searchResults.appendChild(ld);
    onlineSearch(q).then(function (rows) {
      ld.textContent = rows.length ? '在线结果（Radio Browser）' : '在线检索无结果';
      rows.forEach(function (r, i) {
        var s = {
          name: (r.name || '').trim() || '未命名电台',
          url: r.url_resolved || r.url,
          cc: r.countrycode || '', country: r.country || r.countrycode || '',
          tags: (r.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 2),
          codec: r.codec || '', bitrate: r.bitrate || 0
        };
        if (!s.url) return;
        els.searchResults.appendChild(buildRow(s, i));
      });
    }).catch(function (e) {
      if (!e || e.name !== 'AbortError') ld.textContent = '在线检索失败（请检查网络）';
    });
  }
  if (!local.length && q.length < 2) renderSearchHint('本机曲库中无匹配，继续输入可在线检索全球电台');
}

/* ── 返回续播提示 ──────────────────────
   从爱发电等外链回来、PWA 被系统重开时，播放意图已经丢了，直接静音。
   这里用一条固定小提示标出"刚才在听什么"，点一下接着播（不自动播，会被系统拦）。 */
var resumePill = document.getElementById('resumePill');
var resumeName = document.getElementById('resumeName');
function hideResumePill() {
  if (resumePill) resumePill.hidden = true;
  /* 提示消失后把之前让位的「存到桌面」气泡放回来 */
  var iw = document.getElementById('instWrap');
  if (iw && iw.dataset && iw.dataset.pausedByResume === '1') {
    delete iw.dataset.pausedByResume;
    iw.hidden = false;
  }
}
function showResumePill(station) {
  if (!resumePill || !station) return;
  if (resumeName) resumeName.textContent = station.name || '上次在听';
  resumePill.hidden = false;
  /* 浮层落在分组标签上方，不压住「全部 / 收藏 / 地区」那一行 */
  var tabs = document.getElementById('groupTabs');
  if (tabs) {
    var tr = tabs.getBoundingClientRect();
    if (tr.top > 120) resumePill.style.bottom = Math.round(window.innerHeight - tr.top + 10) + 'px';
  }
  /* 底部只留一个浮层：安装气泡先让位，免得两层叠在一起 */
  var iw = document.getElementById('instWrap');
  if (iw && !iw.hidden) { iw.dataset.pausedByResume = '1'; iw.hidden = true; }
}
function resumeTap() {
  hideResumePill();
  if (state.current) play(state.current, true);
}
if (resumePill) {
  resumePill.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'resumeClose') {
      hideResumePill();
      rememberWant(false);
      return;
    }
    resumeTap();
  });
  resumePill.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); resumeTap(); }
  });
}

/* ── 事件绑定 ─────────────────────────── */
function togglePlay() {
  if (state.playing) {
    wantPlay = false;
    els.player.pause();
  } else if (state.current) {
    play(state.current, true);
  } else {
    var list = currentList();
    if (list.length) play(list[0], true);
  }
}
els.powerBtn.addEventListener('click', togglePlay);
if (els.miniPlay) els.miniPlay.addEventListener('click', togglePlay);
els.prevBtn.addEventListener('click', function () { stepStation(-1); });
els.nextBtn.addEventListener('click', function () { stepStation(1); });
els.favBtn.addEventListener('click', toggleFav);
if (els.shareFab) els.shareFab.addEventListener('click', shareNow);
if (els.miniNext) els.miniNext.addEventListener('click', function () { stepStation(1); });
if (els.miniFav) els.miniFav.addEventListener('click', toggleFav);

els.vol.value = state.volume;
els.vol.style.setProperty('--fill', state.volume + '%');
// 有些浏览器（iOS 全部、部分安卓内置浏览器）不允许网页改音量，滑杆只存偏好，
// 真正调节靠手机侧键，这时给个提示
if (!volWritable) {
  // iOS 等环境网页改不了音量（滑杆只会存偏好、声音不变），整行直接不显示，
  // 音量交给手机侧边键；安卓等能改音量的浏览器照常保留滑杆。
  var vw = els.vol.closest('.vol');
  if (vw) vw.hidden = true;
}
applyVolume();
els.vol.addEventListener('input', function () {
  state.volume = +els.vol.value;
  els.vol.style.setProperty('--fill', state.volume + '%');
  applyVolume();
  saveJSON('rx1978.volume', state.volume);
});

/* ── 安装引导（iOS PWA） ─────────────── */
/* isIOS 在文件开头的设备探测里已经定义过一次，这里不再重复声明，
   免得以后改一处忘一处、两边判断不一致。 */
/* 安装态判断：三路都认——iOS 的 navigator.standalone、各平台通用的 display-mode，
   以及安卓从桌面图标启动时带出来的 android-app:// referrer。只认 iOS 会漏掉安卓/鸿蒙/车机。 */
function matchDisplayMode(m) {
  try { return !!(window.matchMedia && window.matchMedia('(display-mode: ' + m + ')').matches); }
  catch (e) { return false; }
}
var isStandalone = (window.navigator.standalone === true) ||
  matchDisplayMode('standalone') || matchDisplayMode('fullscreen') || matchDisplayMode('minimal-ui') ||
  (typeof document.referrer === 'string' && document.referrer.indexOf('android-app://') === 0);
/* 华为鸿蒙（HarmonyOS NEXT / OpenHarmony）、部分国产浏览器的 UA 里根本没有 "Android"，
   只认 /Android/ 会把这些机器当成桌面机，apk 按钮就不出。宁可多认几个关键字。 */
var isAndroid = /Android|OpenHarmony|HarmonyOS|HuaweiBrowser|HeyTapBrowser/i.test(navigator.userAgent);
    var APK_URL = 'https://radio.aigroup2027.com/app/RX1978-radio-v2.3.apk';

/* 安卓 Chrome / Edge / 桌面 Chrome 会把安装事件交给我们，可真正一键安装 */
var bip = window.__bip || null;
var inAppBrowser = /MicroMessenger|QQ\/|Weibo|AlipayClient|DingTalk|FBAN|FBAV|Instagram/.test(navigator.userAgent);
var isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent);

/* 右下角「存到桌面」气泡：✕ 只做一阵子静音，不再永久关闭。
   老版本点过 ✕ 的用户浏览器里存着 rx1978.instFabOff=true，这里顺手回退成显示。 */
function instSnoozed() {
  if (loadJSON('rx1978.instFabOff', false) === true) {
    saveJSON('rx1978.instFabOff', false);
    saveJSON('rx1978.instFabOffUntil', 0);
    return false;
  }
  var until = loadJSON('rx1978.instFabOffUntil', 0) || 0;
  return until > Date.now();
}
function syncInstallUI() {
  var foot = els.iosGuideBtn;
    if (foot) {
      /* 全平台一致：已经装到桌面就不显示这个入口，文案也只有一个版本 */
      foot.hidden = isStandalone;
      var lbl = bip ? '一键保存到主屏幕' : '保存到手机主屏幕';
      foot.setAttribute('aria-label', lbl);
      foot.setAttribute('title', lbl);
      var t = document.getElementById('iosGuideBtnText');
      if (t) t.textContent = bip ? '一键保存' : '存到桌面';
    }
  var w = els.instWrap;
  /* 续播提示在时，安装气泡让位，底部只留一层浮层 */
  var pillUp = resumePill && !resumePill.hidden;
  /* 全平台一致：装到桌面、被收起、或被续播提示挤开就隐藏，判断条件不分机型 */
  if (w) w.hidden = isStandalone || instSnoozed() || !!pillUp;
  /* 气泡文案全平台统一，安卓 / 鸿蒙 / 车机 / 微信里都是同一句 */
  if (w) {
    var zhEl = w.querySelector('.inst-zh'), enEl = w.querySelector('.inst-en');
    var fabLabel = '将电台网页保存到手机主屏幕';
    if (zhEl) zhEl.textContent = fabLabel;
    if (enEl) enEl.textContent = 'Add Radio to Home Screen';
    var fabBtn = document.getElementById('instFab');
    if (fabBtn) { fabBtn.setAttribute('aria-label', fabLabel); w.setAttribute('aria-label', fabLabel); }
  }
      if (w && pillUp) w.dataset.pausedByResume = '1';
      buildDlFab();
      placeDlFab();
      renderGuide();
    }

    /* 右下角「下载 App」浮球：只有安卓手机才出，App 壳内（UA 带 RX1978App）不出，
       桌面/iOS 一律不出。点一下直接下 apk，小叉叉按住就永久不再出现。 */
    var DL_FAB_OFF = 'rx1978.dlFabOff';
    var dlFab = null;

    function isNativeShell() {
      return /RX1978App/i.test(navigator.userAgent);
    }

    function buildDlFab() {
      if (!isAndroid || isNativeShell() || dlFab) return;
      if (loadJSON(DL_FAB_OFF, false) === true) return;
      try {
        var d = document.createElement('div');
        d.className = 'dl-fab';
        d.id = 'dlFab';
        d.innerHTML =
          '<button type="button" class="dl-main" id="dlFabBtn" aria-label="下载安卓 App">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 21h16"/></svg>' +
            '<span class="dl-txt">下载 App</span>' +
          '</button>' +
          '<button type="button" class="dl-x" id="dlFabX" aria-label="不再显示">×</button>';
        document.body.appendChild(d);
        dlFab = d;
        document.getElementById('dlFabBtn').addEventListener('click', function (ev) {
          ev.preventDefault();
          downloadApk();
        });
        document.getElementById('dlFabX').addEventListener('click', function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          saveJSON(DL_FAB_OFF, true);
          try { d.parentNode.removeChild(d); } catch (err) {}
          dlFab = null;
        });
      } catch (err) {}
    }

    /* 安装气泡在就用高一点的位置，气泡收起了就落回右下角 */
    function placeDlFab() {
      if (!dlFab) return;
      var w = els.instWrap;
      dlFab.classList.toggle('low', !(w && !w.hidden));
    }

/* 指引面板：按机型显示对应的保存步骤（中英双语 + 内联 SVG 插图） */
var FIG = (function () {
  var F = "-apple-system,'PingFang SC','Microsoft YaHei',sans-serif";
  function card(h, label, inner) {
    return '<svg viewBox="0 0 220 ' + h + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + label + '">' +
      '<rect x=".6" y=".6" width="218.8" height="' + (h - 1.2) + '" rx="12" fill="#F7EEE1" stroke="#E3D3BB"/>' +
      inner + '</svg>';
  }
  function ring(cx, cy, r) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#F0A93C" opacity=".16"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#F0A93C" stroke-width="2"/>';
  }
  /* 1. iPhone Safari 底栏，分享按钮高亮 */
  var iosShare = card(118, 'Safari 底栏分享按钮',
    '<text x="12" y="21" font-size="10" fill="#8a7a5c" font-family="' + F + '">Safari 底栏</text>' +
    '<rect x="10" y="50" width="200" height="42" rx="13" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<path d="M36 65l-6 6 6 6" fill="none" stroke="#8a7a5c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M54 65l6 6-6 6" fill="none" stroke="#CDBBA0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    ring(110, 71, 19) +
    '<path d="M110 63v12" stroke="#2a1a06" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M105.5 67.5L110 63l4.5 4.5" fill="none" stroke="#2a1a06" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M102 73v5a1.6 1.6 0 0 0 1.6 1.6h12.8A1.6 1.6 0 0 0 118 78v-5" fill="none" stroke="#2a1a06" stroke-width="2" stroke-linecap="round"/>' +
    '<rect x="160" y="65" width="12" height="13" rx="2" fill="none" stroke="#CDBBA0" stroke-width="1.6"/>' +
    '<rect x="182" y="65" width="12" height="12" rx="2" fill="none" stroke="#CDBBA0" stroke-width="1.6"/>' +
    '<text x="110" y="102" font-size="9" fill="#B08243" text-anchor="middle" font-family="' + F + '">分享</text>');
  /* 2. 分享菜单列表，「添加到主屏幕」高亮 */
  var iosMenu = card(166, '分享菜单中的添加到主屏幕',
    '<text x="12" y="21" font-size="10" fill="#8a7a5c" font-family="' + F + '">分享菜单</text>' +
    '<rect x="10" y="30" width="200" height="26" rx="8" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="22" y="40" width="52" height="6" rx="3" fill="#E4D6C1"/>' +
    '<rect x="10" y="60" width="200" height="26" rx="8" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="22" y="70" width="76" height="6" rx="3" fill="#E4D6C1"/>' +
    '<rect x="10" y="90" width="200" height="34" rx="8" fill="#FBE7C6" stroke="#F0A93C" stroke-width="1.6"/>' +
    '<rect x="20" y="99" width="16" height="16" rx="4" fill="none" stroke="#C2801F" stroke-width="1.8"/>' +
    '<path d="M28 103v8M24 107h8" stroke="#C2801F" stroke-width="1.8" stroke-linecap="round"/>' +
    '<text x="44" y="112" font-size="12" fill="#2a1a06" font-family="' + F + '">添加到主屏幕</text>' +
    '<rect x="10" y="130" width="200" height="26" rx="8" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="22" y="140" width="44" height="6" rx="3" fill="#E4D6C1"/>');
  /* 3. 右上角「添加」按钮高亮 */
  var iosAdd = card(100, '右上角添加按钮',
    '<text x="12" y="21" font-size="10" fill="#8a7a5c" font-family="' + F + '">右上角</text>' +
    '<rect x="10" y="30" width="200" height="46" rx="11" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<text x="24" y="58" font-size="12" fill="#9c8a6d" font-family="' + F + '">取消</text>' +
    ring(182, 53, 20) +
    '<text x="182" y="57" font-size="12" fill="#2a1a06" text-anchor="middle" font-family="' + F + '">添加</text>');
  /* 4. 安卓右上角菜单 + 添加到主屏幕高亮 */
  var androidMenu = card(178, '安卓菜单中的添加到主屏幕',
    '<text x="12" y="21" font-size="10" fill="#8a7a5c" font-family="' + F + '">Android 浏览器</text>' +
    '<rect x="10" y="28" width="200" height="30" rx="9" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="22" y="40" width="56" height="6" rx="3" fill="#E4D6C1"/>' +
    ring(194, 43, 15) +
    '<circle cx="194" cy="38" r="1.7" fill="#2a1a06"/><circle cx="194" cy="43" r="1.7" fill="#2a1a06"/><circle cx="194" cy="48" r="1.7" fill="#2a1a06"/>' +
    '<rect x="10" y="66" width="200" height="28" rx="8" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="22" y="77" width="70" height="6" rx="3" fill="#E4D6C1"/>' +
    '<rect x="10" y="100" width="200" height="34" rx="8" fill="#FBE7C6" stroke="#F0A93C" stroke-width="1.6"/>' +
    '<rect x="20" y="109" width="16" height="16" rx="4" fill="none" stroke="#C2801F" stroke-width="1.8"/>' +
    '<path d="M28 113v8M24 117h8" stroke="#C2801F" stroke-width="1.8" stroke-linecap="round"/>' +
    '<text x="44" y="122" font-size="12" fill="#2a1a06" font-family="' + F + '">添加到主屏幕</text>' +
    '<rect x="10" y="140" width="200" height="26" rx="8" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="22" y="150" width="48" height="6" rx="3" fill="#E4D6C1"/>');
  /* 5. 电脑地址栏右侧安装图标高亮 */
  var desktop = card(96, '地址栏右侧安装图标',
    '<text x="12" y="21" font-size="10" fill="#8a7a5c" font-family="' + F + '">地址栏</text>' +
    '<rect x="10" y="30" width="200" height="32" rx="16" fill="#FFFDF9" stroke="#E7D9C4"/>' +
    '<rect x="24" y="41" width="9" height="9" rx="2" fill="none" stroke="#CDBBA0" stroke-width="1.6"/>' +
    '<rect x="42" y="42" width="62" height="6" rx="3" fill="#E4D6C1"/>' +
    '<rect x="110" y="42" width="28" height="6" rx="3" fill="#EDE1CF"/>' +
    ring(192, 46, 17) +
    '<rect x="184" y="39" width="16" height="11" rx="2" fill="none" stroke="#2a1a06" stroke-width="1.8"/>' +
    '<path d="M192 43v4.5M189.6 45.4L192 47.8l2.4-2.4" fill="none" stroke="#2a1a06" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M186 54h12" stroke="#2a1a06" stroke-width="1.8" stroke-linecap="round"/>');
  return { iosShare: iosShare, iosMenu: iosMenu, iosAdd: iosAdd, androidMenu: androidMenu, desktop: desktop };
})();

function guideConfig() {
  if (isIOS) {
    return {
      leadZh: 'Safari 里三步就好',
      leadEn: 'Three taps in Safari',
      steps: [
        { zh: '点底部中间的「分享」按钮（方框带向上箭头）', en: 'Tap the Share button at the bottom (square with an arrow)', fig: FIG.iosShare },
        { zh: '菜单里往下滑，找「添加到主屏幕」', en: 'Scroll down and tap "Add to Home Screen"', fig: FIG.iosMenu },
        { zh: '右上角点「添加」，桌面就有收音机图标了', en: 'Tap "Add" at the top right — the radio icon appears on your desktop', fig: FIG.iosAdd }
      ]
    };
  }
  if (isAndroid) {
    /* 已存到桌面的安卓用户：只剩一件事可做——装 App 版，才能熄屏不断流 */
    if (isStandalone) {
      return {
        leadZh: '已经存到桌面了。想熄屏后也不断流，就装 App 版',
        leadEn: 'Already on your home screen — install the app for screen-off playback',
        steps: []
      };
    }
    return {
      leadZh: '浏览器里两步',
      leadEn: 'Two steps in your browser',
      steps: [
        { zh: '点右上角「⋮」菜单', en: 'Tap the ⋮ menu at the top right', fig: FIG.androidMenu },
        { zh: '选「安装应用」，没这项就选「添加到主屏幕」', en: 'Choose "Install app", or "Add to Home screen" if not shown', fig: null }
      ]
    };
  }
  return {
    leadZh: '点地址栏右侧的安装小图标',
    leadEn: 'Click the install icon at the right of the address bar',
    steps: [{ zh: '', en: '', fig: FIG.desktop }]
  };
}

function renderGuide() {
  var cfg = guideConfig();
  var lead = document.getElementById('guideLead');
  if (lead) {
    lead.innerHTML = '<span class="g-zh">' + cfg.leadZh + '</span><span class="g-en">' + cfg.leadEn + '</span>';
  }
  var ol = document.getElementById('guideSteps');
  if (ol) {
    ol.innerHTML = cfg.steps.map(function (s, i) {
      return '<li>' + (s.zh ? '<span class="guide-n">' + (i + 1) + '</span>' : '') +
        '<div>' +
        (s.fig ? '<div class="g-fig">' + s.fig + '</div>' : '') +
        (s.zh ? '<div class="g-zh">' + s.zh + '</div>' : '') +
        (s.en ? '<div class="g-en">' + s.en + '</div>' : '') +
        '</div></li>';
    }).join('');
    ol.hidden = cfg.steps.length === 0;
  }
  var note = document.getElementById('guideNote');
  if (note) {
    var msg = inAppBrowser
      ? '当前在微信、QQ 这类内置浏览器里：先点右上角「…」→「在浏览器打开」，再按上面的步骤保存。'
      : isAndroid
      ? '第一次装 App 会提示「允许安装未知应用」，允许后再点「安装」。装完这个网页版可以不管它，也可以卸载。'
      : '';
    note.textContent = msg;
    note.hidden = !msg;
  }
  var cta = document.getElementById('guideInstallBtn');
  if (cta) cta.hidden = !bip;
  /* 安卓专用：网页存到桌面只是薄壳，熄屏会被系统限速；App 版有前台服务和唤醒锁。
     只在安卓显示，苹果用户看不到这个按钮。 */
      var apk = document.getElementById('guideApk');
      /* 微信 / QQ 这类内置浏览器里点 apk 下载必然失败，那里只给「在浏览器打开」的提示 */
      if (apk) apk.hidden = isIOS || inAppBrowser;
      var apkLink = document.getElementById('guideApkLink');
      if (apkLink) apkLink.hidden = isIOS || inAppBrowser;
}
window.addEventListener('rx-bip', function () { bip = window.__bip; syncInstallUI(); });
window.addEventListener('rx-installed', function () { bip = null; syncInstallUI(); });

function doInstall() {
  if (!bip) return false;
  try { bip.prompt(); } catch (e) { syncInstallUI(); return false; }
  var p = bip.userChoice;
  bip = null;
  if (p && p.then) p.then(function () { syncInstallUI(); }, function () { syncInstallUI(); });
  else syncInstallUI();
  return true;
}

/* iOS：在分享按钮上方放一个跳动的箭头，把「两步」压缩成看着就懂的一下 */
var iosPtr = null;
function showIosPointer() {
  if (!isIOS || bip || isStandalone || iosPtr) return;
  if (inAppBrowser) return;
  iosPtr = document.createElement('div');
  iosPtr.className = 'ios-pointer';
  iosPtr.innerHTML = '<span>点这个分享按钮</span>' +
    '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#F0C24B" stroke-width="2.4" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v13"/><path d="M6.5 12l5.5 5.5L17.5 12"/></svg>';
  document.body.appendChild(iosPtr);
}
function hideIosPointer() {
  if (iosPtr && iosPtr.parentNode) iosPtr.parentNode.removeChild(iosPtr);
  iosPtr = null;
}

function openGuide() {
  syncInstallUI();
  if (els.instWrap) els.instWrap.hidden = true;
  if (els.iosGuide) els.iosGuide.hidden = false;
  if (els.iosGuideBtn) els.iosGuideBtn.hidden = true;
  hideIosPointer();
}
function closeGuide() {
  if (els.iosGuide) els.iosGuide.hidden = true;
  if (els.instWrap) syncInstallUI();
  if (els.iosGuideBtn) els.iosGuideBtn.hidden = isStandalone;
  hideIosPointer();
}
if (els.iosGuideBtn) els.iosGuideBtn.addEventListener('click', openGuide);
/* 右下角气泡：整块可点（含内边距），点了就打开图文指引，绝不出现「点了没反应」 */
/* 浮球一键安装：安卓（含鸿蒙）直接下 apk，iOS 弹存到桌面指引，桌面浏览器还能走一键安装 */
function downloadApk() {
  try {
    var a = document.createElement('a');
    a.href = APK_URL;
        a.download = 'RX1978-radio-v2.3.apk';
    a.rel = 'noopener';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('正在下载安卓 App…');
  } catch (err) {
    location.href = APK_URL;
  }
}
if (els.instWrap) {
  els.instWrap.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#instFabX')) return;
        /* 全平台同一套动作：系统能给一键安装就一键装，给不了就弹图文指引。
           安卓、鸿蒙、车机、微信内置浏览器都走这条，不再有「安卓直接下 apk」的分叉。 */
        if (bip && doInstall()) return;
        openGuide();
  });
}
if (els.instFabX) els.instFabX.addEventListener('click', function (e) {
  e.preventDefault();
  e.stopPropagation();
  saveJSON('rx1978.instFabOff', false);
  saveJSON('rx1978.instFabOffUntil', Date.now() + 7 * 24 * 3600 * 1000);
  if (els.instWrap) els.instWrap.hidden = true;
  showToast('先收起，7 天后再提醒');
});
if (els.iosGuideClose) els.iosGuideClose.addEventListener('click', closeGuide);
var guideDoneBtn = document.getElementById('guideDone');
if (guideDoneBtn) guideDoneBtn.addEventListener('click', closeGuide);
if (els.iosGuide) {
  els.iosGuide.addEventListener('click', function (e) {
    if (e.target === els.iosGuide) closeGuide();
  });
}
var guideInstallBtn = document.getElementById('guideInstallBtn');
if (guideInstallBtn) guideInstallBtn.addEventListener('click', function () {
  if (doInstall()) closeGuide();
});
var guideCopyBtn = document.getElementById('guideCopyBtn');
if (guideCopyBtn) guideCopyBtn.addEventListener('click', function () {
  var url = 'https://aigroup2027.com/radio/';
  var done = function () {
    guideCopyBtn.textContent = '已复制，粘贴到 Safari 打开即可';
    setTimeout(function () { guideCopyBtn.textContent = '复制网址，用 Safari 打开'; }, 2600);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, done);
  } else {
    var ta = document.createElement('textarea');
    ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta); done();
  }
});

syncInstallUI();

els.searchBtn.addEventListener('click', openSearch);
els.searchClose.addEventListener('click', closeSearch);
/* 鸣谢名单：静态 sponsors.json，手工维护，只展示自愿公开的朋友 */
var sponsorsLoaded = false;
function loadSponsors() {
  if (sponsorsLoaded) return;
  sponsorsLoaded = true;
  var box = document.getElementById('sponsorList');
  var note = document.getElementById('sponsorNote');
  if (!box) return;
  fetch('sponsors.json', { cache: 'no-cache' }).then(function (r) {
    return r.ok ? r.json() : null;
  }).then(function (data) {
    if (!data) return;
    if (note && data.note) note.textContent = data.note;
    var list = Array.isArray(data.sponsors) ? data.sponsors.slice() : [];
    if (!list.length) {
      box.innerHTML = '<p class="tip-note">还没有公开的赞助记录，想做第一个可以发邮件。</p>';
      return;
    }
    list.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    box.textContent = '';
    var cnt = document.getElementById('sponsorCount');
    if (cnt) cnt.textContent = ' ' + list.length + ' 位';
    list.forEach(function (s) {
      var name = (s && s.name) ? String(s.name) : '匿名朋友';
      var el = document.createElement(s && s.url ? 'a' : 'span');
      el.className = 'sponsor-chip';
      el.textContent = name;
      if (s && s.url && /^https?:\/\//i.test(s.url)) {
        el.href = s.url;
        el.target = '_blank';
        el.rel = 'noopener noreferrer nofollow';
      }
      box.appendChild(el);
    });
  }).catch(function () {});
}

function openSupport() {
  if (els.supportModal) els.supportModal.hidden = false;
  loadSponsors();
}
function closeSupport() {
  if (els.supportModal) els.supportModal.hidden = true;
}
if (els.supportBtn) els.supportBtn.addEventListener('click', openSupport);
/* 页脚「随意赞助」入口：只是打开同一个面板，不做任何弹窗提醒 */
var tipLink = document.getElementById('tipLink');
if (tipLink) tipLink.addEventListener('click', function (e) { e.preventDefault(); openSupport(); });

// 表头下第二表头的赞助条：常驻。点开面板也照旧留着，只有真想撤下才手动改代码
var sponsorStrip = document.getElementById('sponsorStrip');
/* 老版本点过就隐藏，这里把残留的标记清掉，让之前点过的用户也能重新看到 */
try { localStorage.removeItem('rx1978.sponsorstrip.done'); } catch (e) {}
/* 打赏条现在是一个直达爱发电页面的链接（不需要接口，也不经过任何弹窗）。
   面板里仍保留爱发电入口、鸣谢名单和留言表单，点页脚「赞助 · 反馈」进去。 */
if (sponsorStrip) {
  sponsorStrip.hidden = false;
  sponsorStrip.removeAttribute('aria-hidden');
}
/* 正在播音时点赞助：iOS 会把 PWA 挂起、声音就断。
   这里先弹一层「复制链接 / 仍然跳转」，默认让人复制到浏览器里打赏，收音机不停。 */
function openTipLeave() {
  if (!els.tipLeave) return;
  els.tipLeave.hidden = false;
  /* 面板盖住底部时，把「存到桌面」气泡收起来，别从面板底下露出来 */
  var iw = document.getElementById('instWrap');
  if (iw && !iw.hidden) { iw.dataset.hiddenByTip = '1'; iw.hidden = true; }
}
function closeTipLeave() {
  if (els.tipLeave) els.tipLeave.hidden = true;
  var iw = document.getElementById('instWrap');
  if (iw && iw.dataset && iw.dataset.hiddenByTip === '1') { delete iw.dataset.hiddenByTip; iw.hidden = false; }
}
if (els.tipLeaveClose) els.tipLeaveClose.addEventListener('click', closeTipLeave);
if (els.tipLeave) els.tipLeave.addEventListener('click', function (e) {
  if (e.target === els.tipLeave) closeTipLeave();
});
if (els.tipCopy) els.tipCopy.addEventListener('click', function () {
      var url = lastDonateUrl;
  function done() {
    if (els.tipCopied) els.tipCopied.hidden = false;
    if (els.tipCopy) els.tipCopy.textContent = '已复制 ✓';
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, function () { legacyCopy(url, done); });
  } else {
    legacyCopy(url, done);
  }
});
function legacyCopy(text, done) {
  /* 统一走 copyViaExec：以前不管复制成没成都喊「已复制」，骗了用户一手 */
  if (copyViaExec(text)) done();
}
/* 打赏一律在新标签页打开：当前页不动、音频不停。
   以前是原地跳转，声音会被掐断；window.open 被拦（部分安卓 WebView、iOS 独立 PWA）
   才退回「复制链接 / 新标签页打开」面板，绝不原地导航。 */
var DONATE_URL = 'https://afdian.com/a/jackyshao11';
    /* 两个入口：世界 / 海外 走 PayPal，大陆 走爱发电。备用 ko-fi 在按钮下面一行。 */
    var lastDonateUrl = DONATE_URL;
function openDonateNewTab(e) {
      if (e && e.preventDefault) e.preventDefault();
      var host = (e && e.currentTarget) || null;
      var url = (host && host.dataset && host.dataset.donate) || (host && host.getAttribute && host.getAttribute('href')) || DONATE_URL;
      if (!url || url.charAt(0) === '#') url = DONATE_URL;
      lastDonateUrl = url;
      var w = null;
      try { w = window.open(url, '_blank'); } catch (err) { w = null; }
  if (w) {
    /* 断掉 opener 引用，等价于 noopener，但保留「是否真的开出来了」的判断 */
    try { w.opener = null; } catch (err) {}
    return;
  }
  openTipLeave();
}
/* 海外打赏：PayPal.Me 的裸链接没有金额，点开先选一个数额再跳转 */
(function () {
  var box = document.getElementById('tipWorld');
  var btn = document.getElementById('ssWorld');
  if (!box || !btn) return;
  function close() { box.hidden = true; }
  function open(e) {
    if (e) { e.preventDefault(); e.stopImmediatePropagation(); }
    lastDonateUrl = 'https://www.paypal.com/paypalme/jackyshao';
    box.hidden = false;
    var iw = document.getElementById('instWrap');
    if (iw && !iw.hidden) { iw.dataset.hiddenByTip = '1'; iw.hidden = true; }
  }
  btn.addEventListener('click', open);
  var cls = document.getElementById('tipWorldClose');
  if (cls) cls.addEventListener('click', close);
  box.addEventListener('click', function (e) { if (e.target === box) close(); });
  [].slice.call(box.querySelectorAll('a[data-amount]')).forEach(function (a) {
    a.addEventListener('click', function () { close(); });
  });
})();
    [].slice.call(document.querySelectorAll('.sponsor-row .ss-btn')).concat([document.getElementById('tipGoModal')]).forEach(function (el) {
      if (el) el.addEventListener('click', openDonateNewTab);
    });
/* 点了「仍然跳转」就正常离开，播放意图已存（rememberWant），回来有续播提示 */
/* 页脚「鸣谢」入口：直接打开面板并滚到鸣谢区，让赞助方的名字在站内可见 */
var thanksLink = document.getElementById('thanksLink');
if (thanksLink) thanksLink.addEventListener('click', function (e) {
  e.preventDefault();
  openSupport();
  var box = document.getElementById('sponsorList');
  if (box && box.scrollIntoView) setTimeout(function () { box.scrollIntoView({ block: 'center' }); }, 60);
});
if (els.supportClose) els.supportClose.addEventListener('click', closeSupport);
if (els.supportModal) {
  els.supportModal.addEventListener('click', function (e) {
    if (e.target === els.supportModal) closeSupport();
  });
}
/* 打赏收款码：图片存在才显示，不存在就保持“准备中”的说明 */
(function () {
  var img = els.tipQr;
  if (!img) return;
  img.addEventListener('load', function () {
    if (img.naturalWidth < 40) return;
    if (els.tipQrWrap) els.tipQrWrap.hidden = false;
    if (els.tipNote) els.tipNote.hidden = true;
  });
  img.src = 'icons/tip-qr.png';
})();
/* 高级版意向登记：走 Netlify Forms，不刷新页面 */
if (els.supportForm) els.supportForm.addEventListener('submit', function (e) {
  e.preventDefault();
  var form = this, btn = els.supportSubmit;
  if (btn) { btn.disabled = true; btn.textContent = '提交中…'; }
  var body = new URLSearchParams(new FormData(form)).toString();
  fetch(location.pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body
  }).then(function (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    form.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(function (f) {
      if (f.type === 'checkbox') f.checked = false; else if (f.name !== 'bot-field') f.value = '';
    });
    if (btn) btn.hidden = true;
    if (els.supportOk) els.supportOk.hidden = false;
  }).catch(function () {
    if (btn) { btn.disabled = false; btn.textContent = '提交失败，请再点一次'; }
  });
});

els.searchOverlay.addEventListener('click', function (e) {
  if (e.target === els.searchOverlay) closeSearch();
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && !els.searchOverlay.hidden) closeSearch();
  if (e.key === 'Escape' && els.iosGuide && !els.iosGuide.hidden) closeGuide();
  if (e.key === 'Escape' && els.supportModal && !els.supportModal.hidden) closeSupport();
  if (e.key === 'Escape' && els.lockModal && !els.lockModal.hidden) closeLock();
  var typing = /INPUT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName || '');
  if (typing || !els.searchOverlay.hidden) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); stepStation(-1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); stepStation(1); }
});
els.searchInput.addEventListener('input', function () {
  if (searchDebounce) clearTimeout(searchDebounce);
  searchDebounce = setTimeout(runSearch, 320);
});

window.addEventListener('resize', function () { moveNeedle(true); vuResize(); vuDrawStatic(); });

    /* ── 全部免费，不做任何门禁 ──────────
       2026-12 起移除「试听 30 分钟 + 付费激活码」，收听完全免费、无需登录。
       页面上只保留无对价的打赏入口：打赏不换取任何功能或内容。 */
        var PAY = {
          afdian: 'https://afdian.com/a/jackyshao11',
          paypal: 'https://www.paypal.com/paypalme/jackyshao',
          kofi: 'https://ko-fi.com/jackyshao'
        };

var pay = {
  used: loadJSON('rx1978.used', 0) || 0,
  until: loadJSON('rx1978.until', 0) || 0,
  ticks: 0
};

function savePay() {
  saveJSON('rx1978.used', pay.used);
  saveJSON('rx1978.until', pay.until);
}

function deviceCode() {
  var v = loadJSON('rx1978.dev', '');
  if (!v) {
    var pool = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v = '';
    for (var i = 0; i < 6; i++) v += pool.charAt(Math.floor(Math.random() * pool.length));
    saveJSON('rx1978.dev', v);
  }
  return v;
}

var CODE_SECRET = 'rx1978-4f2a9c-olly';

/* 同步 SHA-256（纯 JS，file:// 下 crypto.subtle 不可用，所以自己算） */
var SHA_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];

function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

function sha256hex(str) {
  var i, j, c, bytes = [];
  for (i = 0; i < str.length; i++) {
    c = str.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0xd800 || c >= 0xe000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else {
      c = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(++i) & 0x3ff));
      bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
  }
  var bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  var hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
  bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
             (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var w = new Array(64);
  for (i = 0; i < bytes.length; i += 64) {
    for (j = 0; j < 16; j++) {
      w[j] = ((bytes[i + 4 * j] << 24) | (bytes[i + 4 * j + 1] << 16) | (bytes[i + 4 * j + 2] << 8) | bytes[i + 4 * j + 3]) | 0;
    }
    for (j = 16; j < 64; j++) {
      var x = w[j - 15], y = w[j - 2];
      var s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
      var s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
    }
    var a = H[0], b = H[1], cc = H[2], d = H[3], e = H[4], f = H[5], g = H[6], hh = H[7];
    for (j = 0; j < 64; j++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var ch = (e & f) ^ (~e & g);
      var t1 = (hh + S1 + ch + SHA_K[j] + w[j]) | 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var maj = (a & b) ^ (a & cc) ^ (b & cc);
      var t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = cc; cc = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + cc) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + hh) | 0;
  }
  var out = '';
  for (i = 0; i < 8; i++) {
    var v = H[i] >>> 0;
    for (j = 3; j >= 0; j--) out += ((v >>> (j * 8)) & 255).toString(16).padStart(2, '0');
  }
  return out;
}

/* 激活码表按需加载（文件大，不拖慢首屏） */
var keysLoading = false, keysCbs = [];
function loadKeys(cb) {
  if (window.RX_KEYS) { cb(); return; }
  if (keysCbs) keysCbs.push(cb);
  if (keysLoading) return;
  keysLoading = true;
  var s = document.createElement('script');
  s.src = './src/keys.js';
  s.async = true;
  s.onload = s.onerror = function () {
    var list = keysCbs; keysCbs = null;
    for (var i = 0; i < list.length; i++) { try { list[i](); } catch (e) {} }
  };
  document.body.appendChild(s);
}

function keyOK(raw, done) {
  var v = normCode(raw);
  loadKeys(function () {
    var K = window.RX_KEYS || {};
    if (v === normCode(codeFor(deviceCode()))) { done('dev'); return; }
    if (!K.salt) { done(''); return; }
    var h = sha256hex(K.salt + v);
    if (K.perm && K.perm.indexOf(h) >= 0) { done('perm'); return; }
    if (K.year && K.year.indexOf(h) >= 0) { done('year'); return; }
    done('');
  });
}
var B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function fnv(str, seed) {
  var h = (seed >>> 0) || 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}
function b32(n, len) {
  var s = '';
  for (var i = 0; i < len; i++) { s += B32.charAt(n & 31); n = n >>> 5; }
  return s;
}
function normCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function codeFor(dev) {
  var d = normCode(dev);
  return b32(fnv(CODE_SECRET + '|' + d + '|a', 0x811c9dc5), 4) + '-' +
         b32(fnv(CODE_SECRET + '|' + d + '|b', 0x1b873593), 4);
}

    function payUnlocked() { return true; }     // 不再有解锁概念
    function payBlocked() { return false; }     // 永不拦截播放
    
    function updateTrialUI() {
      // 收听永久免费、无广告、不用登录，旧版的试听进度条直接隐藏
      if (els.trialLine) els.trialLine.hidden = false;
      if (els.trialText) els.trialText.textContent = '全部免费 · 无广告 · 不用登录';
      return;
    }

function openLock() {
  if (!els.lockModal) return;
  if (els.lockDev) els.lockDev.textContent = deviceCode();
  if (els.lockMsg) { els.lockMsg.classList.remove('ok'); els.lockMsg.textContent = ''; }
  if (els.lockInput) els.lockInput.value = '';
  if (els.lockAfdian) els.lockAfdian.href = PAY.afdianPerm;
  if (els.lockAfdianYear) els.lockAfdianYear.href = PAY.afdianYear;
  els.lockModal.hidden = false;
}
function closeLock() {
  if (els.lockModal) els.lockModal.hidden = true;
}

    function payTick() {
      updateTrialUI();
      return;
    }
    
    function payTickLegacy() {
      if (pay.used >= 1e12) {
    if (els.lockModal && !els.lockModal.hidden) return;
    savePay();
    if (state.playing || els.player.src) {
      stopStream();
      setStatus('', '试听结束 TRIAL END');
      els.powerBtn.classList.remove('on');
      syncMiniPlay(false);
      els.powerLamp.classList.remove('on');
          els.dialWindow.classList.remove('playing');
          document.body.classList.remove('is-playing');
          renderListActive();
        }
        openLock();
    return;
  }

  if (state.playing) {
    pay.used++;
    if (++pay.ticks % 10 === 0) savePay();
  }
}

    function grantUnlock(plan) {
      var add = plan === 'year' ? 365 * 86400000 : 100 * 365 * 86400000;
      pay.until = Math.max(pay.until, Date.now() + add);
      saveJSON('rx1978.plan', plan === 'year' ? 'year' : 'perm');
      savePay();
  closeLock();
  updateTrialUI();
  if (state.current && !state.playing) play(state.current, true);
}

function applyUnlockCode() {
  var raw = String((els.lockInput && els.lockInput.value) || '').trim();
  var v = normCode(raw);
  if (!els.lockMsg) return;
  if (v.length < 8) {
    els.lockMsg.classList.remove('ok');
    els.lockMsg.textContent = '请填激活码，形如 RX78-XXXX-XXXX-XXXX';
    return;
  }
  els.lockMsg.classList.remove('ok');
  els.lockMsg.textContent = '正在校验…';
      keyOK(raw, function (plan) {
        if (plan) {
          els.lockMsg.classList.add('ok');
          els.lockMsg.textContent = plan === 'year' ? '激活成功，一年内随便听' : '激活成功，永久可听';
          grantUnlock(plan);
        } else {
      els.lockMsg.classList.remove('ok');
      els.lockMsg.textContent = '激活码不对，核对一下再试';
    }
  });
}

/* ── 服务端解锁：付过钱的设备刷新即进 ──
   后端跑在 Cloudflare Worker 上（worker/unlock.js）。
   同源部署（Netlify/Cloudflare Pages）时优先用 /api/unlock，纯静态托管（GitHub Pages）时走 worker 域名。 */
var API_WORKER = 'https://rx1978-api.jackyshao11.workers.dev/api/unlock';
var API = window.RX_API_BASE || (/\.netlify\.app$/.test(location.hostname) || location.pathname.indexOf('/.netlify/') === 0
  ? '/api/unlock'
  : (location.hostname === 'aigroup2027.com' || location.hostname === 'www.aigroup2027.com' ? '/api/unlock' : API_WORKER));
var payPoll = null;

function apiGrant(until) {
  if (!until || until <= pay.until) return;
  pay.until = until;
  savePay();
  updateTrialUI();
  closeLock();
  if (els.lockMsg) els.lockMsg.textContent = '';
}

function apiCheck() {
  var dev = deviceCode();
  return fetch(API + '?dev=' + encodeURIComponent(dev) + '&t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (d && d.unlocked && d.until) apiGrant(d.until);
      return d;
    })
    .catch(function () { return null; });
}

function startPoll() {
  if (payPoll) return;
  payPoll = setInterval(function () {
    if (!els.lockModal || els.lockModal.hidden) { clearInterval(payPoll); payPoll = null; return; }
    apiCheck();
  }, 5000);
}

function setWaiting() {
  if (els.lockClaim) {
    els.lockClaim.disabled = true;
    els.lockClaim.textContent = '等待作者开通…';
    els.lockClaim.classList.add('ok');
  }
  if (els.lockMsg) {
    els.lockMsg.classList.add('ok');
    els.lockMsg.textContent = '已收到你的付款提醒。作者确认后，这个页面会自动继续播放，不用再操作。';
  }
  startPoll();
}

function claimPaid() {
  var dev = deviceCode();
  if (els.lockClaim) { els.lockClaim.disabled = true; els.lockClaim.textContent = '正在通知…'; }
  var ctrl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
  fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'claim', dev: dev, note: navigator.userAgent.slice(0, 80) }),
    signal: ctrl ? ctrl.signal : undefined
  }).then(function (r) { return r.json(); }).then(function (d) {
    clearTimeout(timer);
    if (d && d.ok) {
      try { localStorage.setItem('rx1978.claim', String(Date.now())); } catch (e) {}
      setWaiting();
    } else {
      if (els.lockClaim) { els.lockClaim.disabled = false; els.lockClaim.textContent = '我已付款，开通这台设备'; }
      copyText(dev);
      if (els.lockManualRow) els.lockManualRow.hidden = false;
      if (els.lockMsg) els.lockMsg.textContent = '没连上自动开通。设备码已复制，发给作者换解锁码，填到下面的框里即可。';
    }
  }).catch(function () {
    clearTimeout(timer);
    if (els.lockClaim) { els.lockClaim.disabled = false; els.lockClaim.textContent = '我已付款，开通这台设备'; }
    copyText(dev);
    if (els.lockManualRow) els.lockManualRow.hidden = false;
    if (els.lockMsg) els.lockMsg.textContent = '网络不通。设备码已复制，发给作者换解锁码，填到下面的框里即可。';
  });
}

function copyText(t) {
  /* 先走 execCommand：手势里同步执行最稳，安卓/微信内置浏览器都认；
     不行再试异步 clipboard（部分浏览器只在安全上下文给权限）。 */
  if (copyViaExec(t)) return true;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); return true; }
  } catch (e) {}
  return false;
}

    (function initPaywall() {
      // 付费弹窗已移除：收听全部免费，这里只同步一下打赏链接
      updateTrialUI();
      if (!els.lockModal) return;
  if (els.lockAfdian) els.lockAfdian.href = PAY.afdianPerm;
  if (els.lockAfdianYear) els.lockAfdianYear.href = PAY.afdianYear;
  if (els.lockPayNote) els.lockPayNote.textContent = PAY.note;
  if (els.lockPlan) els.lockPlan.textContent = '永久或一年';

  els.lockClose.addEventListener('click', closeLock);
  els.lockApply.addEventListener('click', applyUnlockCode);
  els.lockInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') applyUnlockCode(); });
  els.lockModal.addEventListener('click', function (e) { if (e.target === els.lockModal) closeLock(); });
  if (els.lockCopy) els.lockCopy.addEventListener('click', function () {
    if (copyText(deviceCode())) {
      els.lockCopy.textContent = '已复制';
      setTimeout(function () { els.lockCopy.textContent = '复制'; }, 1600);
    }
  });

  if (!window.RX_KEYS) setTimeout(function () { loadKeys(function () {}); }, 6000);

  updateTrialUI();
  setInterval(payTick, 1000);
  window.addEventListener('pagehide', savePay);
  document.addEventListener('visibilitychange', function () { if (document.hidden) savePay(); });
})();

/* ── 初始化 ───────────────────────────── */
    function bootData() {
      DB = window.STATION_DB || { countries: [], stations: [] };
      els.dbBadge.textContent = DB.stations.length + ' 台 · ' + DB.countries.length + ' 个国家/地区';
      els.footCount.textContent = DB.stations.length;
      renderAll();
      renderListActive();
    }

    // 外壳先渲染，电台数据在首帧之后异步加载（不阻塞首屏）
        initCustomUI();
        initMine();
        buildScale();
        renderGroups();
    updateFavBtn();
    vuResize();
    vuDrawStatic();
    moveNeedle(true);
    var last = loadJSON('rx1978.last', null);
    if (last && last.url) {
      state.current = last;
      moveNeedle(true);
      updateNow();
      updateFavBtn();
      renderListActive();
      warmStation(last);
    }
    /* 桌面/安卓放 HLS 要先下 hls.js：闲下来先取回来，第一次点台不用再等脚本 */
    if (!nativeHlsOK) {
      setTimeout(function () {
        try {
          var hp = document.createElement('link');
          hp.rel = 'prefetch'; hp.href = './src/vendor/hls.min.js';
          document.head.appendChild(hp);
        } catch (e) {}
      }, 1000);
    }
    /* 离开时正在播（点赞助跳去爱发电、PWA 被系统回收重开）：给一键续播 */
    var wanted = '0';
    try { wanted = localStorage.getItem('rx1978.wantplay') || '0'; } catch (e) {}
    /* 安卓（PWA 独立窗口）页面被系统重开后，这里往往还没被限制自动播放，
       能直接接着播就接着播，少让人再点一下；播不出来再退回一键续播提示。
       iPhone 上一律只给提示，没手势的自动播放会被 Safari 静默拦掉。 */
    if (last && last.url && wanted === '1') {
      var isAndroid = /Android|OpenHarmony|HarmonyOS|HuaweiBrowser|HeyTapBrowser/i.test(navigator.userAgent || '');
      if (isAndroid) {
        setTimeout(function () {
          if (state.playing) return;
          play(last, true);
          setTimeout(function () { if (!streamAlive()) showResumePill(last); }, 3500);
        }, 400);
      } else {
        showResumePill(last);
      }
    }

        var stationsLoading = false;
        function loadStations(next) {
          if (window.STATION_DB) { next(); return; }
          if (stationsLoading) return; // 已在拉，onload 会自己渲染
          stationsLoading = true;
          var s = document.createElement('script');
          s.src = './src/stations.js?v=90';
          s.async = true;
          s.onload = function () { stationsLoading = false; next(); };
          s.onerror = function () {
            stationsLoading = false;
            els.stationList.innerHTML = '<div class="empty">电台列表加载失败，请检查网络后刷新</div>';
          };
          document.body.appendChild(s);
        }

    /* 数据延后到首帧之后加载；三条路径互为兜底（后台标签页里 rAF 会被节流） */
    var dataStarted = false;
    function start() {
      if (dataStarted) return;
      dataStarted = true;
      loadStations(bootData);
    }
    setTimeout(function () { setTimeout(start, 0); }, 60);
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () { requestAnimationFrame(start); });
    }
    if (window.requestIdleCallback) {
      window.requestIdleCallback(start, { timeout: 1200 });
    }

    /* 左滑是隐藏手势，第一次来提示一下，之后不再打扰 */
    setTimeout(function () {
      try {
        if (localStorage.getItem('rx1978.swipeTip')) return;
        localStorage.setItem('rx1978.swipeTip', '1');
        showToast('目录里往左拖一行 → 收藏 / 删除');
      } catch (err) {}
    }, 3200);

    /* ── 长按频率窗 0.6 秒：状态自检 ──────────
       锁屏静音这类毛病，光看界面没法定位，把播放器的真实状态直接摊出来。 */
    (function () {
      var t = null, box = null;
      function close() { if (box) { box.remove(); box = null; } }
      function open() {
        close();
        refreshBattery();
        var a = els.player;
        var u = state.current ? state.current.url.replace(/^https?:\/\//, '') : '-';
        var rows = [
          ['设备', (isIOS ? 'iOS' : '安卓 / 桌面') + (CAR_MODE ? ' · 车机模式' : (LOW_END ? ' · 低端模式' : ' · 标准'))],
          ['输出特性', (function () {
            try {
              var AC = window.AudioContext || window.webkitAudioContext;
              if (!AC) return '无法读取';
              var c = new AC();
              var sr = c.sampleRate, ch = (c.destination && c.destination.channelCount) || 0;
              try { c.close(); } catch (e) {}
              return sr + 'Hz / ' + ch + '声道（是否蓝牙系统不暴露，看锁屏是否有车载图标）';
            } catch (e) { return '无法读取'; }
          })()],
          ['缓冲目标', LIVE_BUFFER + 's / 后台 ' + BG_BUFFER + 's'],
          ['机型', (navigator.userAgent.match(/\(([^)]+)\)/) || [])[1] ? (navigator.userAgent.match(/\(([^)]+)\)/)[1].slice(0, 42)) : '-'],
          ['内存/核心', String(navigator.deviceMemory || '?') + 'G / ' + String(navigator.hardwareConcurrency || '?') + '核'],
          ['独立窗口', window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '是' : '否'],
          ['省电', diagBattery],
          ['原生HLS', nativeHlsOK ? '支持' : '不支持'],
          ['播放管线', pipeline + (pipelineWhy ? ' · ' + pipelineWhy : '')],
          ['系统媒体控件', ('mediaSession' in navigator) ? '已接管（锁屏/通知栏）' : '不支持，只能用页面按钮'],
          ['码率/编码', hlsInfo.levels ? (hlsInfo.bps + ' · ' + hlsInfo.codec) : '原生直连'],
          ['缓冲', (function () {
            try {
              var b = els.player.buffered;
              return b && b.length ? (b.end(b.length - 1) - els.player.currentTime).toFixed(1) + 's' : '0s';
            } catch (e) { return '-'; }
          })()],
          ['电台', state.current ? state.current.name : '-'],
          ['地址', u.length > 46 ? u.slice(0, 46) + '…' : u],
          ['paused', String(a.paused)],
          ['readyState', String(a.readyState)],
          ['networkState', String(a.networkState)],
          ['currentTime', a.currentTime.toFixed(1)],
          ['error', a.error ? 'code ' + a.error.code : '无'],
          ['最近数据', Math.round((Date.now() - lastProgressAt) / 1000) + ' 秒前'],
          ['重连次数', String(recoverAttempts)],
          ['保活音轨', kaAudio && !kaAudio.paused ? '开' : '关'],
          ['上次中断', (function () {
            var s = lastStall;
            try { if (!s) s = JSON.parse(localStorage.getItem('rx1978.lastStall') || 'null'); } catch (e) {}
            if (!s) return '无';
            var ago = Math.round((Date.now() - s.at) / 60000);
            return (s.net ? '网络' : '系统掐断') + ' · ' + (ago < 1 ? '刚刚' : ago + ' 分钟前') +
              ' · readyState ' + s.rs + (s.err ? ' · err ' + s.err : '');
          })()],
          ['wantPlay', String(wantPlay)],
          ['版本', (document.querySelector('script[src*="main.js"]') || {}).src ? ((document.querySelector('script[src*="main.js"]').src.match(/v=(\d+)/) || [])[1] || '-') : '-'],
          ['事件', evLog.length ? '\n  ' + evLog.join('\n  ') : '（暂无）']
        ];
        box = document.createElement('div');
        box.className = 'selfcheck';
        var txt = rows.map(function (r) { return r[0] + '  ' + r[1]; }).join('\n');
        box.textContent = txt + '\n\n轻点复制，发给我就能定位';
        box.addEventListener('click', function () {
          try {
            var ua = navigator.userAgent + ' | ' + (navigator.userAgentData && navigator.userAgentData.platform || '');
            navigator.clipboard.writeText('【RX-1978 诊断】' + APP_VERSION + '\nUA ' + ua + '\n' + txt)
              .then(function () { showToast('诊断已复制，发我即可'); }, function () { showToast('长按选中文字复制'); });
          } catch (e) { showToast('长按选中文字复制'); }
          close();
        });
        document.body.appendChild(box);
      }
      els.dialWindow.addEventListener('pointerdown', function () {
        if (t) clearTimeout(t);
        t = setTimeout(open, 600);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
        els.dialWindow.addEventListener(ev, function () { if (t) { clearTimeout(t); t = null; } });
      });
    })();

    /* ── Service Worker（PWA）────────────── */
/* ── 静默更新（最保守）：新版本只后台预缓存，播放中绝不激活；
      停播静置一段时间、或下次打开页面时才无感换上，界面上不提示 ── */
var updReg = null, updPending = false, updApplied = false;
var updIdleSince = 0, updTimer = null;
var UPD_IDLE_MS = 20000;   /* 停止播放后至少静置 20 秒才切换 */
var UPD_RELOAD_DELAY = 6000; /* 暂停/结束 6 秒后才检查 */

function updPlaying() {
  var a = document.getElementById('player');
  return !!(a && !a.paused && !a.ended && a.readyState > 2);
}
function updApply() {
  if (updApplied || !updReg || !updReg.waiting || !navigator.serviceWorker) return;
  if (updPlaying()) return;           /* 播放中一次也不动 */
  updApplied = true;
  var ctl = navigator.serviceWorker.controller;
  if (ctl) {
    navigator.serviceWorker.addEventListener('controllerchange', function () { location.reload(); });
  }
  try { updReg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
}
function updTick() {
  if (!updPending || updApplied) return;
  if (updPlaying()) { updIdleSince = 0; return; }  /* 还在播就一直等 */
  var now = Date.now();
  if (!updIdleSince) updIdleSince = now;
  if (now - updIdleSince < UPD_IDLE_MS) {
    clearTimeout(updTimer);
    updTimer = setTimeout(updTick, UPD_IDLE_MS - (now - updIdleSince));
    return;
  }
  updApply();
}
function updMarkPending() {
  updPending = true;
  updTick();
}
function updWatch(reg) {
  reg.addEventListener('updatefound', function () {
    var w = reg.installing;
    if (!w) return;
    w.addEventListener('statechange', function () {
      if (w.state === 'installed' && navigator.serviceWorker.controller) updMarkPending();
    });
  });
  if (reg.waiting && navigator.serviceWorker.controller) updMarkPending();
}
    /* 安卓壳（RX1978App）里不注册 SW：壳自身有原生保活，不需要离线缓存，
       而 SW 的缓存优先会把旧页面永久钉死在 WebView 里，清不掉。 */
    var inAndroidShell = /RX1978App\//.test(navigator.userAgent);
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && !inAndroidShell) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      updReg = reg;
      /* 下次打开：新版已经在等，直接换上（会瞬间重新载入一次） */
      if (reg.waiting && navigator.serviceWorker.controller && !updPlaying()) {
        updIdleSince = Date.now() - UPD_IDLE_MS;
        updPending = true;
        updTick();
      }
      updWatch(reg);
      setInterval(function () {
        if (!document.hidden) { try { reg.update(); } catch (e) {} }
      }, 1800000);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) return;
        try { reg.update(); } catch (e) {}
        updTick();
      });
    }).catch(function () {});
    ['pause', 'ended', 'emptied'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!e.target || e.target.id !== 'player') return;
        updIdleSince = 0;
        clearTimeout(updTimer);
        updTimer = setTimeout(updTick, UPD_RELOAD_DELAY);
      }, true);
    });
  });
}

})();


/* ── 打开页面顺手核对一次版本：线上 build 和本地不一样就整锅刷新一次 ──
   每次会话最多一次，避免死循环；正在播就先不动，别打断人家听电台。 */
(function () {
  var KEY = 'rx1978-hardrefresh';
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (sessionStorage.getItem(KEY)) return;
      fetch('./version.json?cb=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (v) {
          if (!v || !v.build || v.build === APP_BUILD) return;
          sessionStorage.setItem(KEY, v.build);
          if (updPlaying()) return;
          hardRefresh(v.build);
        })
        .catch(function () {});
    }, 1500);
  });
})();

/* ── 语言：非中文环境把打赏区切成英文 ── */
(function () {
  var lang = (navigator.languages && navigator.languages[0]) || navigator.language || 'zh';
  if (/^zh/i.test(lang)) return;
  document.documentElement.lang = 'en';
  var set = function (id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; };
  set('tipWorldTitle', 'Support us · PayPal');
  set('tipWorldLead', 'Building this takes effort — thanks for the tip!');
  set('tipWorldCustom', 'Other amount');
  set('tipWorldNote', 'Charged in USD. You can also support via Ko-fi.');
  var wc = document.getElementById('tipWorldClose'); if (wc) wc.textContent = 'Close';
  var btn = document.getElementById('ssWorld'); if (btn) btn.setAttribute('aria-label', 'Support us via PayPal');
  var cn = document.getElementById('ssCn'); if (cn) cn.setAttribute('aria-label', 'Support us via Afdian');
  document.querySelectorAll('#tipWorld .tip-amounts small').forEach(function (el) {
    el.textContent = 'USD';
  });
})();

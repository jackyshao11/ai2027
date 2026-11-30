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
var GROUPS = ['全部', '收藏', '亚洲', '欧洲', '美洲', '大洋洲', '非洲与中东'];
var FREQ_MIN = 87.5, FREQ_MAX = 108.0;
var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── 状态 ─────────────────────────────── */
var state = {
  group: '全部',
  cc: null,
  current: null,      // 当前电台对象
  playing: false,
  favs: loadJSON('rx1978.favs', []),
  volume: loadJSON('rx1978.volume', 70)
};

var els = {};
['dbBadge','footCount','dialWindow','dialScale','needle','freqReadout','statusLine','statusText',
 'nowName','nowSub','vu','powerBtn','powerLamp','prevBtn','nextBtn','vol','favBtn',
 'groupTabs','countryChips','stationList','searchBtn','searchOverlay','searchInput',
 'searchClose','searchResults','player','iosGuideBtn','iosGuide','iosGuideClose',
 'supportBtn','supportModal','supportClose','supportForm','supportSubmit','supportOk',
     'tipQrWrap','tipQr','tipNote',
     'lockModal','lockClose','lockQrWrap','lockQr','lockPayNote','lockDev','lockCopy',
     'lockInput','lockApply','lockMsg','trialText','trialBar',
     'lockClaim','lockManualToggle','lockManualRow'].forEach(function (id) {
  els[id] = document.getElementById(id);
});

function loadJSON(k, d) {
  try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }
  catch (e) { return d; }
}
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

/* ── 列表数据 ─────────────────────────── */
function currentList() {
  if (state.group === '收藏') return state.favs;
  var list = DB.stations;
  if (state.group !== '全部') list = list.filter(function (s) { return s.grp === state.group; });
  if (state.cc) list = list.filter(function (s) { return s.cc === state.cc; });
  return list;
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
      if (i === 0) lb.style.transform = 'translateX(2px)';
      else if (i === steps - 1) lb.style.transform = 'translateX(calc(-100% - 2px))';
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
  els.freqReadout.textContent = state.current ? f.toFixed(1) + ' MHz' : '--.- MHz';
}

/* ── 状态行 ───────────────────────────── */
function setStatus(mode, text) {
  els.statusLine.className = 'status ' + mode;
  els.statusText.textContent = text;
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

    function playableUrl(url) {
  if (location.protocol === 'https:' && url.indexOf('http://') === 0) {
    return 'https://' + url.slice(7); // 混合内容自动升级为 https
  }
  return url;
}

function stopStream() {
  if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
  if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
  els.player.removeAttribute('src');
  try { els.player.load(); } catch (e) {}
}

function play(station, autoplay) {
  if (!station) return;
  if (payBlocked()) { openLock(); return; }
  wantPlay = !!autoplay;
  var switching = !state.current || state.current.url !== station.url;
  state.current = station;
  saveJSON('rx1978.last', station);
  updateNow();
  moveNeedle(false);
  renderListActive();
  updateFavBtn();
  notifyNativeNow(station);
  if (!autoplay) { setStatus('', '待机 STANDBY'); return; }

  stopStream();
  lastProgressAt = Date.now();
  setStatus('tuning', '调谐中 TUNING…');
  var url = playableUrl(station.url);
  var audio = els.player;
  setAudioSession();
  applyVolume();

      var isHls = /\.m3u8($|\?)/.test(url);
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
    if (!state.playing) streamError();
  }, 14000);
  updateMediaSession(station);
}


/* ── 音量：iOS Safari 把 audio.volume 当作只读，赋值会被忽略 ──
   1) 能用 navigator.audioSession 时声明为 playback，硬件音量键控制"媒体音量"而不是铃声
   2) 音量属性写不进去时，改走 Web Audio 增益，App 内的音量滑杆和硬件键就都能起作用 */
var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

var volWritable = (function () {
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

function applyVolume() {
  var v = Math.max(0, Math.min(1, state.volume / 100));
  try { els.player.volume = v; } catch (e) {}
}

/* 浏览器是否自带 HLS 解码（iOS Safari、安卓部分浏览器、Safari 桌面）。
   不支持就不要再拿 m3u8 去喂 <audio>，直接上 hls.js，省掉一段必然失败的等待 */
var nativeHlsOK = (function () {
  try {
    var a = document.createElement('audio');
    return !!a.canPlayType('application/vnd.apple.mpegurl') && !!a.canPlayType('application/x-mpegURL');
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

function attachHls(url, audio) {
  if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
  hls = new window.Hls({
    maxBufferLength: 20,
    backBufferLength: 45,
    liveSyncDurationCount: 3,
    lowLatencyMode: false,
    manifestLoadingMaxRetry: 6,
    levelLoadingMaxRetry: 6,
    fragLoadingMaxRetry: 8,
    manifestLoadingRetryDelay: 800,
    fragLoadingRetryDelay: 1000,
    fragLoadingMaxRetryDelay: 6000
  });
  hls.loadSource(url);
  hls.attachMedia(audio);
  hls.on(window.Hls.Events.MANIFEST_PARSED, function () { startAudio(audio); });
  hls.on(window.Hls.Events.ERROR, function (_, data) {
    if (!data || !data.fatal) return;
    var E = window.Hls.ErrorTypes;
    try {
      if (data.type === E.MEDIA_ERROR) hls.recoverMediaError();
      else if (data.type === E.NETWORK_ERROR) hls.startLoad();
      else if (data.type === E.OTHER_ERROR) hls.startLoad();
      else hardReconnect('hls');
    } catch (e) { streamError(); }
  });
}

function startAudio(audio) {
  setAudioSession();
  var p = audio.play();
  if (p && p.catch) p.catch(function (err) {
    // 原生 HLS 试播被拒是预期内的（下面会转 hls.js），别当场判死
    if (err && err.name !== 'AbortError' && !nativeProbe) streamError();
  });
}

function streamError() {
  if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
  state.playing = false;
  wantPlay = false;
  setStatus('err', '信号中断 NO SIGNAL');
  els.powerBtn.classList.remove('on');
  els.powerLamp.classList.remove('on');
  els.dialWindow.classList.remove('playing');
  renderListActive();
}

els.player.addEventListener('playing', function () {
  if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
  state.playing = true;
  try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
  setStatus('live', '直播 ON AIR');
  notifyNative(true);
  els.powerBtn.classList.add('on');
  els.powerLamp.classList.add('on');
  els.dialWindow.classList.add('playing');
  renderListActive();
  vuKick();
});
els.player.addEventListener('pause', function () {
  state.playing = false;
  try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; } catch (e) {}
  setStatus('', '待机 STANDBY');
  notifyNative(false);
  els.powerBtn.classList.remove('on');
  els.powerLamp.classList.remove('on');
  els.dialWindow.classList.remove('playing');
  renderListActive();
});
els.player.addEventListener('error', function () {
  if (nativeProbe) return; // 原生试播失败会走 hls 降级，别急着报错
  if (els.player.src || hls) streamError();
});

/* ── 锁屏 / 切后台 ────────────────────
   iOS 只要不用 Web Audio 接管，音频元素在锁屏时会继续播。
   wantPlay 记录"用户想听"，系统在后台把播放掐掉时用它来自动续上。 */
var wantPlay = false;

try {
  els.player.setAttribute('playsinline', '');
  els.player.setAttribute('webkit-playsinline', '');
} catch (e) {}

document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') {
    // 回到前台：多半是熄屏/切后台时连接已经被系统掐断，直接重建一次连接
    if (wantPlay && (els.player.paused || els.player.readyState < 2)) hardReconnect('visible');
    return;
  }
  // 进入后台不再动音频链路：交给系统媒体管线继续解码，熄屏后也能接着出声
});

window.addEventListener('online', function () {
  if (wantPlay && els.player.paused) hardReconnect('online');
});

/* ── 断流自愈 ──────────────────────────
   网络抖动、电台侧卡顿、熄屏后连接被系统回收，都会表现为"还在播但不动了"。
   这里每 4 秒看一眼进度：超过 22 秒没有任何数据推进就自动重连，不需要用户手动按电源键。 */
var lastProgressAt = Date.now();
var recoverTimer = null;
var recovering = false;

function markProgress() { lastProgressAt = Date.now(); }
els.player.addEventListener('timeupdate', markProgress);
els.player.addEventListener('progress', markProgress);
els.player.addEventListener('playing', markProgress);
els.player.addEventListener('loadeddata', markProgress);

function hardReconnect(why) {
  if (recovering || !wantPlay || !state.current) return;
  recovering = true;
  if (recoverTimer) { clearTimeout(recoverTimer); recoverTimer = null; }

  var s = state.current;
  var url = playableUrl(s.url);
  var audio = els.player;

  recoverTimer = setTimeout(function () {
    recovering = false;
    if (!wantPlay || !state.current || state.current.url !== s.url) return;
    lastProgressAt = Date.now();
    if (hls) {
      // MSE 链路：整个重建一次最稳
      if (tuneTimer) { clearTimeout(tuneTimer); tuneTimer = null; }
      try { hls.destroy(); } catch (e) {}
      hls = null;
      try { audio.pause(); } catch (e) {}
      try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
      var isHlsU = /\.m3u8($|\?)/.test(url);
      if (isHlsU && nativeHlsOK) playNative(url, audio, 2500);
      else if (isHlsU) hlsStart(url, audio);
      else { audio.src = url; startAudio(audio); }
      tuneTimer = setTimeout(function () { if (!state.playing) streamError(); }, 14000);
      return;
    }
    // 渐进流：换一次 src 就能重连
    try { audio.pause(); } catch (e) {}
    try { audio.src = url; audio.load(); } catch (e) {}
    startAudio(audio);
  }, why === 'visible' ? 250 : 1200);
}

setInterval(function () {
  if (!wantPlay || recovering || !state.current) return;
  var a = els.player;
  var idle = Date.now() - lastProgressAt;
  if (a.paused) {
    if (idle > 15000) hardReconnect('paused');
    return;
  }
  if (a.readyState < 3 && idle > 22000) hardReconnect('stall');
}, 4000);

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
    navigator.mediaSession.metadata = new MediaMetadata({
      title: s.name,
      artist: (s.country || '') + (s.tags && s.tags.length ? ' · ' + s.tags.join(' / ') : ''),
      album: '复古收音机 RX-1978'
    });
    navigator.mediaSession.setActionHandler('play', function () { if (state.current) play(state.current, true); });
    navigator.mediaSession.setActionHandler('pause', function () { wantPlay = false; els.player.pause(); });
    navigator.mediaSession.setActionHandler('stop', function () { els.player.pause(); });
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
    return;
  }
  els.nowName.textContent = s.name;
  var bits = [];
  if (s.country) bits.push(s.country);
  if (s.tags && s.tags.length) bits.push(s.tags.join(' · '));
  if (s.codec) bits.push(s.codec + (s.bitrate ? ' ' + s.bitrate + 'k' : ''));
  els.nowSub.textContent = bits.join(' ｜ ') || '在线电台';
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

/* ── 渲染：分组 / 国家 / 列表 ─────────── */
function renderGroups() {
  els.groupTabs.innerHTML = '';
  GROUPS.forEach(function (g) {
    if (g === '收藏' && !state.favs.length && state.group !== '收藏') { /* 仍显示，便于发现 */ }
    var b = document.createElement('button');
    b.className = 'group-tab' + (state.group === g ? ' active' : '');
    b.textContent = g === '收藏' ? '★ 收藏' : g;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', state.group === g ? 'true' : 'false');
    b.addEventListener('click', function () {
      state.group = g; state.cc = null; renderAll();
    });
    els.groupTabs.appendChild(b);
  });
}

function renderChips() {
  els.countryChips.innerHTML = '';
  if (state.group === '收藏') return;
  var countries = DB.countries.filter(function (c) {
    return state.group === '全部' || c.grp === state.group;
  });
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
    var n = document.createElement('span'); n.className = 'n'; n.textContent = c.n;
    b.appendChild(name); b.appendChild(n);
    b.addEventListener('click', function () { state.cc = c.cc; renderAll(); });
    els.countryChips.appendChild(b);
  });
}

    function schedule(fn) {
      if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 200 });
      else setTimeout(fn, 1);
    }

    function renderList() {
      var list = currentList();
      els.stationList.innerHTML = '';
      if (!list.length) {
    var d = document.createElement('div');
    d.className = 'empty';
    d.textContent = state.group === '收藏'
      ? '还没有收藏 —— 播放电台后点面板上的星标即可收藏'
      : '该地区暂无电台';
    els.stationList.appendChild(d);
    return;
  }
      // 分片渲染：先出 40 条，余下在浏览器空闲时追加，避免长任务卡住首屏
      var i = 0, n = list.length;
      function step() {
        var lim = Math.min(i + 40, n);
        var frag = document.createDocumentFragment();
        for (; i < lim; i++) frag.appendChild(buildRow(list[i], i));
        els.stationList.appendChild(frag);
        if (i < n) schedule(step);
        else renderListActive();
      }
      step();
    }

function buildRow(s, i) {
  var b = document.createElement('button');
  b.className = 'row' + (s.curated ? ' curated' : '');
  b.style.setProperty('--i', Math.min(i, 22));
  b.dataset.url = s.url;

  var idx = document.createElement('span');
  idx.className = 'row-idx';
  idx.textContent = String(i + 1).padStart(2, '0');

  var main = document.createElement('span');
  main.className = 'row-main';
  var name = document.createElement('span');
  name.className = 'row-name'; name.textContent = s.name;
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
  var cc = document.createElement('span');
  cc.className = 'row-cc';
  cc.textContent = s.country || '';
  side.appendChild(eq); side.appendChild(cc);

  b.appendChild(idx); b.appendChild(main); b.appendChild(side);
  b.addEventListener('click', function () { play(s, true); });
  return b;
}

function renderListActive() {
  var rows = els.stationList.querySelectorAll('.row');
  rows.forEach(function (r) {
    var active = state.current && r.dataset.url === state.current.url;
    r.classList.toggle('playing', !!(active && state.playing));
    r.classList.toggle('current', !!active);
  });
}

function renderAll() {
  renderGroups();
  renderChips();
  renderList();
  moveNeedle(true);
}

/* ── 电平表（合成视觉效果）───────────── */
var vuCtx = els.vu.getContext('2d');
var bars = [], vuRunning = false;
for (var bi = 0; bi < 26; bi++) bars.push(0);

function vuResize() {
  var dpr = window.devicePixelRatio || 1;
  var r = els.vu.getBoundingClientRect();
  els.vu.width = Math.round(r.width * dpr);
  els.vu.height = Math.round(r.height * dpr);
  vuCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function vuKick() {
  if (vuRunning || reducedMotion) { vuDrawStatic(); return; }
  vuRunning = true;
  requestAnimationFrame(vuFrame);
}

function vuFrame() {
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
    var g = vuCtx.createLinearGradient(0, y, 0, h);
    g.addColorStop(0, 'rgba(255,190,110,' + (0.25 + bars[i] * 0.75) + ')');
    g.addColorStop(1, 'rgba(205,123,31,' + (0.2 + bars[i] * 0.6) + ')');
    vuCtx.fillStyle = g;
    vuCtx.fillRect(x, y, bw, bh);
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
  for (var i = 0; i < DB.stations.length && out.length < 20; i++) {
    var s = DB.stations[i];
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

/* ── 事件绑定 ─────────────────────────── */
els.powerBtn.addEventListener('click', function () {
  if (state.playing) {
    wantPlay = false;
    els.player.pause();
  } else if (state.current) {
    play(state.current, true);
  } else {
    var list = currentList();
    if (list.length) play(list[0], true);
  }
});
els.prevBtn.addEventListener('click', function () { stepStation(-1); });
els.nextBtn.addEventListener('click', function () { stepStation(1); });
els.favBtn.addEventListener('click', toggleFav);

els.vol.value = state.volume;
els.vol.style.setProperty('--fill', state.volume + '%');
// 有些浏览器（iOS 全部、部分安卓内置浏览器）不允许网页改音量，滑杆只存偏好，
// 真正调节靠手机侧键，这时给个提示
if (!volWritable) {
  var vh = document.getElementById('volHint');
  if (vh) vh.hidden = false;
} else {
  var vh2 = document.getElementById('volHint');
  if (vh2) vh2.hidden = true;
}
applyVolume();
els.vol.addEventListener('input', function () {
  state.volume = +els.vol.value;
  els.vol.style.setProperty('--fill', state.volume + '%');
  applyVolume();
  saveJSON('rx1978.volume', state.volume);
});

/* ── 安装引导（iOS PWA） ─────────────── */
var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
var isStandalone = (window.navigator.standalone === true) ||
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

/* 安卓 Chrome / Edge / 桌面 Chrome 会把安装事件交给我们，可真正一键安装 */
var bip = window.__bip || null;
var inAppBrowser = /MicroMessenger|QQ\/|Weibo|AlipayClient|DingTalk|FBAN|FBAV|Instagram/.test(navigator.userAgent);
var isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent);

function syncInstallUI() {
  var foot = els.iosGuideBtn;
  if (foot) {
    foot.hidden = isStandalone;
    foot.textContent = bip ? '一键安装到桌面' : '添加到手机桌面';
  }
  var g = document.getElementById('guideInstallBtn');
  if (g) g.hidden = !bip;
  var c = document.getElementById('guideCopyBtn');
  if (c) c.hidden = !(inAppBrowser || (isIOS && !bip && !isSafari));
  var lead = document.getElementById('guideLead');
  if (lead) {
    lead.innerHTML = bip
      ? '这台浏览器支持直接安装：点下面的 <b>一键安装到桌面</b>，确认一下就好。'
      : (isIOS
        ? 'iPhone 上苹果不允许网页自己装到桌面，只能你点一下 <b>Safari 的分享按钮</b> 再选「添加到主屏幕」，两步搞定。'
        : '点浏览器右上角菜单里的 <b>「安装应用」或「添加到主屏幕」</b>，桌面上就多一个图标。');
  }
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
  if (els.iosGuide) els.iosGuide.hidden = false;
  showIosPointer();
}
function closeGuide() {
  if (els.iosGuide) els.iosGuide.hidden = true;
  hideIosPointer();
}
if (els.iosGuideBtn) els.iosGuideBtn.addEventListener('click', function () {
  if (doInstall()) return;
  openGuide();
});
if (els.iosGuideClose) els.iosGuideClose.addEventListener('click', closeGuide);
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

/* iPhone 上首次用 Safari 打开、还没装到桌面时，给一条轻提示 */
function iosInstallHint() {
  if (!isIOS || isStandalone) return;
  if (loadJSON('rx1978.iosHintDismissed', false)) return;
  var tip = document.createElement('div');
  tip.className = 'ios-tip';
  tip.innerHTML = '<span>装到桌面后就像 App：全屏、锁屏也能听</span>' +
    '<button type="button" class="ios-tip-btn" id="iosTipOpen">教我装</button>' +
    '<button type="button" class="ios-tip-x" id="iosTipClose" aria-label="关闭">×</button>';
  document.body.appendChild(tip);
  document.getElementById('iosTipOpen').addEventListener('click', function () {
    openGuide();
  });
  document.getElementById('iosTipClose').addEventListener('click', function () {
    saveJSON('rx1978.iosHintDismissed', true);
    tip.parentNode && tip.parentNode.removeChild(tip);
  });
}

els.searchBtn.addEventListener('click', openSearch);
els.searchClose.addEventListener('click', closeSearch);
function openSupport() {
  if (els.supportModal) els.supportModal.hidden = false;
}
function closeSupport() {
  if (els.supportModal) els.supportModal.hidden = true;
}
if (els.supportBtn) els.supportBtn.addEventListener('click', openSupport);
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

/* ── 免费试听 30 分钟 + 付费解锁 ──────────
   计时完全在本机（localStorage），断网也成立；
   解锁码 = 本机设备码的哈希，付款后由作者生成。
   注意：纯前端限制，懂技术的人清空缓存就能绕过。 */
var PAY = {
  freeSec: 30 * 60,          // 免费试听时长
  price: '4.99',             // 价格（元）
  days: 30,                  // 解锁后可用天数
  qr: './icons/pay-qr.png',  // 收款码图片，文件不存在时自动隐藏
  note: '微信或支付宝扫码付 ¥4.99。付完回到本页点下面的按钮，作者确认后自动开通，不用输任何码。'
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

function payUnlocked() { return pay.until > Date.now(); }
function payBlocked() { return !payUnlocked() && pay.used >= PAY.freeSec; }

function updateTrialUI() {
  if (!els.trialText) return;
  if (payUnlocked()) {
    var d = Math.max(1, Math.ceil((pay.until - Date.now()) / 86400000));
    els.trialText.innerHTML = '已解锁 · 还剩 <b>' + d + '</b> 天';
    els.trialBar.style.width = '100%';
    return;
  }
  var left = Math.max(0, PAY.freeSec - pay.used);
  if (left > 0) {
    els.trialText.innerHTML = '免费试听还剩 <b>' + Math.ceil(left / 60) + '</b> 分钟';
  } else {
    els.trialText.innerHTML = '试听已用完 · <b>¥' + PAY.price + '</b> 解锁 ' + PAY.days + ' 天';
  }
  els.trialBar.style.width = (left / PAY.freeSec * 100) + '%';
}

function openLock() {
  if (!els.lockModal) return;
  els.lockDev.textContent = deviceCode();
  els.lockMsg.classList.remove('ok');
  els.lockMsg.textContent = '';
  if (els.lockInput) els.lockInput.value = '';
  if (els.lockManualRow) els.lockManualRow.hidden = true;
  if (els.lockClaim) {
    var claimed = loadJSON('rx1978.claim', 0) || 0;
    var recent = claimed && Date.now() - claimed < 3 * 86400000;
    els.lockClaim.disabled = !!recent;
    els.lockClaim.textContent = recent ? '等待作者开通…' : '我已付款，开通这台设备';
    els.lockClaim.classList.toggle('ok', !!recent);
    if (recent) setWaiting();
  }
  els.lockModal.hidden = false;
}
function closeLock() {
  if (els.lockModal) els.lockModal.hidden = true;
}

function payTick() {
  updateTrialUI();
  if (payUnlocked()) return;

  if (pay.used >= PAY.freeSec) {
    if (els.lockModal && !els.lockModal.hidden) return;
    savePay();
    if (state.playing || els.player.src) {
      stopStream();
      setStatus('', '试听结束 TRIAL END');
      els.powerBtn.classList.remove('on');
      els.powerLamp.classList.remove('on');
      els.dialWindow.classList.remove('playing');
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

function applyUnlockCode() {
  var v = normCode(els.lockInput.value);
  if (v.length < 4) { els.lockMsg.textContent = '请填解锁码，形如 ABCD-EFGH'; return; }
  if (v === normCode(codeFor(deviceCode()))) {
    pay.until = Date.now() + PAY.days * 86400000;
    savePay();
    closeLock();
    updateTrialUI();
    if (state.current) play(state.current, true);
  } else {
    els.lockMsg.textContent = '解锁码不对，核对设备码后重试';
  }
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
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); return true; }
  } catch (e) {}
  try {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy');
    document.body.removeChild(ta); return true;
  } catch (e) { return false; }
}

(function initPaywall() {
  if (!els.lockModal) return;
  if (els.lockQr && PAY.qr) {
    els.lockQr.onload = function () { els.lockQrWrap.hidden = false; };
    els.lockQr.onerror = function () { els.lockQrWrap.hidden = true; };
    els.lockQr.src = PAY.qr + '?v=1';
  }
  if (els.lockPayNote) els.lockPayNote.textContent = PAY.note;

  els.lockClose.addEventListener('click', closeLock);
  els.lockApply.addEventListener('click', applyUnlockCode);
  els.lockInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') applyUnlockCode(); });
  els.lockModal.addEventListener('click', function (e) { if (e.target === els.lockModal) closeLock(); });
  els.lockCopy.addEventListener('click', function () {
    if (copyText(deviceCode())) {
      els.lockCopy.textContent = '已复制';
      setTimeout(function () { els.lockCopy.textContent = '复制'; }, 1600);
    }
  });

  if (els.lockClaim) els.lockClaim.addEventListener('click', claimPaid);
  if (els.lockManualToggle) els.lockManualToggle.addEventListener('click', function (e) {
    e.preventDefault();
    if (els.lockManualRow) els.lockManualRow.hidden = !els.lockManualRow.hidden;
  });

  // 已经点过"我已付款"的，刷新后继续轮询
  var claimed = loadJSON('rx1978.claim', 0) || 0;
  if (claimed && Date.now() - claimed < 3 * 86400000) { try { setWaiting(); } catch (e) {} }

  updateTrialUI();
  setInterval(payTick, 1000);
  apiCheck();
  setInterval(apiCheck, 60000);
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
    buildScale();
    renderGroups();
    updateFavBtn();
    vuResize();
    vuDrawStatic();
    moveNeedle(true);
    var last = loadJSON('rx1978.last', null);
    if (last && last.url) { state.current = last; updateNow(); }

    function loadStations(next) {
      if (window.STATION_DB) { next(); return; }
      var s = document.createElement('script');
      s.src = './src/stations.js';
      s.async = true;
      s.onload = next;
      s.onerror = function () {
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

    /* iPhone 安装提示（延迟到首帧后再弹，不打扰打开） */
    setTimeout(iosInstallHint, 2600);

    /* ── Service Worker（PWA）────────────── */
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  });
}
})();

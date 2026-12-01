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
 'pbarPlay','pbarPlayIcon','pbarPlayCn','pbarPlayEn','pbarPrev','pbarNext',
 'tabCity','tabName','cityChips','searchClear','searchCount',
 'supportBtn','supportModal','supportClose','supportForm','supportSubmit','supportOk',
     'tipQrWrap','tipQr','tipNote',
     'lockModal','lockClose','lockQrWrap','lockQr','lockPayNote','lockDev','lockCopy',
     'lockInput','lockApply','lockMsg','trialText','trialBar','lockAfdian','lockPlan','trialLine',
     'lockClaim','lockManualToggle','lockManualRow','lockAfdianYear','lockPricePerm','lockPriceYear',
 'miniName','miniFreq','miniSub','miniFav','miniStatus','miniStatusText'].forEach(function (id) {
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
      document.body.classList.add('is-playing');
      renderListActive();
      vuKick();
      updatePlayBtn();
});
els.player.addEventListener('pause', function () {
  state.playing = false;
  try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; } catch (e) {}
  setStatus('', '待机 STANDBY');
  notifyNative(false);
  els.powerBtn.classList.remove('on');
  els.powerLamp.classList.remove('on');
      els.dialWindow.classList.remove('playing');
      document.body.classList.remove('is-playing');
      renderListActive();
      updatePlayBtn();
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
    // 页面被冻结过：目录可能没渲染完 / 锁屏元数据可能被系统丢掉，都补一遍
    ensureList();
    refreshMediaSession();
    return;
  }
  // 进入后台不再动音频链路：交给系统媒体管线继续解码，熄屏后也能接着出声
});

window.addEventListener('online', function () {
  if (wantPlay && els.player.paused) hardReconnect('online');
});

// bfcache 恢复（iOS 返回、锁屏解锁）不会触发 load，目录在这里补一次
window.addEventListener('pageshow', function (e) {
  if (!e.persisted) return;
  ensureList();
  refreshMediaSession();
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
function toggleFavOf(s) {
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
function toggleFav() { toggleFavOf(state.current); }

/* 播放条上的播放 / 暂停键：图标与中英文标签随状态切换 */
var ICON_PLAY = 'M8 5.2v13.6c0 .9 1 1.4 1.8.9l10.4-6.8a1.1 1.1 0 0 0 0-1.8L9.8 4.3C9 3.8 8 4.3 8 5.2z';
var ICON_PAUSE = 'M7 4.6h3.6v14.8H7zM13.4 4.6H17v14.8h-3.6z';
function updatePlayBtn() {
  var on = !!state.playing;
  if (els.pbarPlay) {
    els.pbarPlay.classList.toggle('active', on);
    els.pbarPlay.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (els.pbarPlayIcon) els.pbarPlayIcon.innerHTML = '<path d="' + (on ? ICON_PAUSE : ICON_PLAY) + '"/>';
  if (els.pbarPlayCn) els.pbarPlayCn.textContent = on ? '暂停' : '播放';
  if (els.pbarPlayEn) els.pbarPlayEn.textContent = on ? 'Pause' : 'Play';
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
      watchFade(els.countryChips);
      refreshFade(els.countryChips);
    }

    function schedule(fn) {
      // 熄屏/后台时 requestIdleCallback 会被长时间冻结，分片渲染就会停在 40 条；
      // 这种情况下退回 setTimeout，保证列表一定补齐。
      if (window.requestIdleCallback && !document.hidden) window.requestIdleCallback(fn, { timeout: 200 });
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

/* ── 回到前台兜底 ──────────────────────
   熄屏 / 切后台后系统可能冻结页面：分片渲染没跑完、注入的 stations.js 被掐断，
   亮屏回来就只剩播放条、目录整块空白。这里只做"补"，不做无谓重建：
   数据没回来就重新拉，条数不齐才重渲染，齐了只同步高亮。 */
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

/* ── 搜索（按城市 / 按电台名，实时筛选本地台库） ─────── */
var RB_HOSTS = ['https://de1.api.radio-browser.info', 'https://nl1.api.radio-browser.info', 'https://at1.api.radio-browser.info'];
var searchAbort = null, searchDebounce = null;
var sMode = 'city';
var CITY_LIST = ['北京','上海','广州','深圳','天津','杭州','成都','武汉','西安','南京','重庆','苏州','长沙','香港','台北','东京','首尔','新加坡','伦敦','纽约'];

function norm(s) {
  return (s == null ? '' : String(s)).toLowerCase()
    .replace(/[\s\-_/\\·・|｜,，。.、'"“”‘’()（）\[\]【】]/g, '');
}
function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function matchStation(s, q) {
  var terms = q.split(/\s+/).filter(Boolean);
  if (!terms.length) return false;
  var hay = norm(s.name) + ' ' + norm(s.country) + ' ' + norm(s.cc) + ' ' + norm((s.tags || []).join(' '));
  for (var i = 0; i < terms.length; i++) { if (hay.indexOf(norm(terms[i])) < 0) return false; }
  return true;
}

function localSearch(q) {
  var out = [];
  if (!q) return out;
  for (var i = 0; i < DB.stations.length && out.length < 80; i++) {
    if (matchStation(DB.stations[i], q)) out.push(DB.stations[i]);
  }
  return out;
}

function onlineSearch(q) {
  if (searchAbort) searchAbort.abort();
  searchAbort = new AbortController();
  var signal = searchAbort.signal;
  var path = '/json/stations/search?name=' + encodeURIComponent(q) +
    '&limit=10&hidebroken=true&order=votes&reverse=true';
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

function syncSearchFavs() {
  var btns = els.searchResults ? els.searchResults.querySelectorAll('.srow-fav') : [];
  for (var i = 0; i < btns.length; i++) {
    var on = isFav(btns[i].getAttribute('data-url'));
    btns[i].classList.toggle('active', on);
    btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    var p = btns[i].querySelector('path');
    if (p) p.setAttribute('fill', on ? 'currentColor' : 'none');
  }
}

function buildSRow(s) {
  var row = document.createElement('div');
  row.className = 'srow' + (state.current && state.current.url === s.url ? ' current' : '');
  var main = document.createElement('button');
  main.type = 'button';
  main.className = 'srow-main';
  var n = document.createElement('span'); n.className = 'srow-name'; n.textContent = s.name;
  var sub = document.createElement('span'); sub.className = 'srow-sub';
  var bits = [];
  if (s.country) bits.push(s.country);
  if (s.tags && s.tags.length) bits.push(s.tags.slice(0, 2).join(' · '));
  if (s.codec) bits.push(s.codec + (s.bitrate ? ' ' + s.bitrate + 'k' : ''));
  sub.textContent = bits.join(' ｜ ') || '在线电台';
  main.appendChild(n); main.appendChild(sub);
  main.addEventListener('click', function () { play(s, true); closeSearch(); });

  var fav = document.createElement('button');
  fav.type = 'button';
  fav.className = 'srow-fav';
  fav.setAttribute('data-url', s.url);
  fav.setAttribute('aria-label', '收藏 / Favorite: ' + s.name);
  fav.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.6l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L12 16.4 6.9 19l1.1-5.6-4.2-3.9 5.7-.7z"/></svg>';
  fav.addEventListener('click', function () { toggleFavOf(s); syncSearchFavs(); });

  row.appendChild(main); row.appendChild(fav);
  return row;
}

function runSearch() {
  if (!els.searchResults) return;
  var q = els.searchInput.value.trim();
  var box = els.searchResults;
  box.innerHTML = '';
  if (!q) {
    els.searchCount.textContent = sMode === 'city' ? '点城市，或输入城市名 / Pick a city or type one' : '输入电台名 / Type a station name';
    return;
  }
  var rows = localSearch(q);
  els.searchCount.textContent = rows.length ? ('找到 ' + rows.length + ' 个 / ' + rows.length + ' found') : '没有找到 / No results';
  if (!rows.length) {
    box.innerHTML = '<div class="s-hint">没有找到「' + escHtml(q) + '」<br>No stations match “' + escHtml(q) + '”<br>换个关键词试试 / Try another keyword</div>';
  } else {
    rows.forEach(function (s) { box.appendChild(buildSRow(s)); });
  }
  if (q.length >= 2) {
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 's-clear';
    more.style.margin = '12px 16px 18px';
    more.textContent = '在线搜索更多 / Search online';
    more.addEventListener('click', function () {
      more.textContent = '在线检索中… / Searching…';
      onlineSearch(q).then(function (list) {
        if (!list.length) { more.textContent = '在线无结果 / Nothing online'; return; }
        more.parentNode && more.parentNode.removeChild(more);
        list.forEach(function (r) {
          var st = {
            name: (r.name || '').trim() || '未命名电台',
            url: r.url_resolved || r.url,
            cc: r.countrycode || '', country: r.country || r.countrycode || '',
            tags: (r.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 2),
            codec: r.codec || '', bitrate: r.bitrate || 0
          };
          if (st.url) box.appendChild(buildSRow(st));
        });
        syncSearchFavs();
      }).catch(function () { more.textContent = '在线检索失败 / Failed'; });
    });
    box.appendChild(more);
  }
  syncSearchFavs();
}

function setSearchMode(m) {
  sMode = m;
  if (els.tabCity) { els.tabCity.classList.toggle('active', m === 'city'); els.tabCity.setAttribute('aria-selected', m === 'city' ? 'true' : 'false'); }
  if (els.tabName) { els.tabName.classList.toggle('active', m === 'name'); els.tabName.setAttribute('aria-selected', m === 'name' ? 'true' : 'false'); }
  if (els.cityChips) els.cityChips.style.display = m === 'city' ? 'flex' : 'none';
  if (els.searchInput) els.searchInput.placeholder = m === 'city' ? '输入城市，如 上海 / Shanghai' : '输入电台名，如 中国之声 / BBC';
  runSearch();
}

function openSearch() {
  els.searchOverlay.hidden = false;
  setSearchMode(sMode);
  runSearch();
  setTimeout(function () { try { els.searchInput.focus(); } catch (e) {} }, 30);
}
function closeSearch() {
  els.searchOverlay.hidden = true;
  if (searchAbort) { try { searchAbort.abort(); } catch (e) {} }
  try { els.searchBtn.focus(); } catch (e) {}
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
if (els.miniFav) els.miniFav.addEventListener('click', toggleFav);

/* 播放条按键：播放/暂停、上一台、下一台 */
if (els.pbarPlay) els.pbarPlay.addEventListener('click', function () {
  if (state.playing) { wantPlay = false; els.player.pause(); }
  else if (state.current) { play(state.current, true); }
  else { var l = currentList(); if (l.length) play(l[0], true); }
});
if (els.pbarPrev) els.pbarPrev.addEventListener('click', function () { stepStation(-1); });
if (els.pbarNext) els.pbarNext.addEventListener('click', function () { stepStation(1); });

/* 搜索面板：模式切换 / 清除 / 城市快捷键 */
if (els.tabCity) els.tabCity.addEventListener('click', function () { setSearchMode('city'); });
if (els.tabName) els.tabName.addEventListener('click', function () { setSearchMode('name'); });
if (els.searchClear) els.searchClear.addEventListener('click', function () {
  els.searchInput.value = '';
  runSearch();
  try { els.searchInput.focus(); } catch (e) {}
});
(function buildCityChips() {
  if (!els.cityChips) return;
  CITY_LIST.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 's-chip'; b.textContent = c;
    b.addEventListener('click', function () { els.searchInput.value = c; runSearch(); });
    els.cityChips.appendChild(b);
  });
})();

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
    /* 双语说明写在页面里，这里不改文案 */
    var list = Array.isArray(data.sponsors) ? data.sponsors.slice() : [];
    if (!list.length) {
      box.innerHTML = '<p class="tip-note">还没有公开的赞助记录，想做第一个可以发邮件。<br>No public supporters yet — email to be the first.</p>';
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
  searchDebounce = setTimeout(runSearch, 110);
});
els.searchInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); if (searchDebounce) clearTimeout(searchDebounce); runSearch(); }
});

window.addEventListener('resize', function () { moveNeedle(true); vuResize(); vuDrawStatic(); });

    /* ── 全部免费，不做任何门禁 ──────────
       2026-12 起移除「试听 30 分钟 + 付费激活码」，收听完全免费、无需登录。
       打赏/赞助入口暂不上线（爱发电主页待整理），页面只留「反馈与建议」。 */
        var PAY = {
          afdian: ''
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
    buildScale();
    renderGroups();
    updateFavBtn();
    updatePlayBtn();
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
    }

        var stationsLoading = false;
        function loadStations(next) {
          if (window.STATION_DB) { next(); return; }
          if (stationsLoading) return; // 已在拉，onload 会自己渲染
          stationsLoading = true;
          var s = document.createElement('script');
          s.src = './src/stations.js';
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

    /* iPhone 安装提示（延迟到首帧后再弹，不打扰打开） */
    setTimeout(iosInstallHint, 2600);

    /* ── Service Worker（PWA）────────────── */
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  });
}
})();

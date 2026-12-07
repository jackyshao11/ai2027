
(function(){
'use strict';

/* ==================== utils ==================== */
const $ = (s,r)=> (r||document).querySelector(s);
const $$ = (s,r)=> Array.prototype.slice.call((r||document).querySelectorAll(s));
const esc = s => String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = p => p + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2,6);
const phone = () => $('#phone');

/* ==================== 全局错误提示条 ==================== */
let errBarTimer=null;
function showErrorBar(msg){
  const bar=document.getElementById('errbar');
  if(!bar) return;
  bar.innerHTML='<span>'+esc(msg||'页面出错了，请刷新重试')+'</span>'
    +'<button type="button" data-errdismiss="1">关闭</button>';
  bar.classList.add('show');
  clearTimeout(errBarTimer);
  errBarTimer=setTimeout(()=>bar.classList.remove('show'),8000);
}
document.addEventListener('click',e=>{
  const b=e.target && e.target.closest ? e.target.closest('[data-errdismiss]') : null;
  if(!b) return;
  const bar=document.getElementById('errbar');
  if(bar) bar.classList.remove('show');
});
    /* 只在真的影响使用的错误上提示，网络抖动/第三方脚本的噪音不打扰用户 */
    const ERR_NOISE=[/Script error/i,/ResizeObserver/i,/AbortError/i,/aborted/i,/Load failed/i,/NetworkError/i,/Failed to fetch/i,/NotAllowedError/i,/play\(\) request was interrupted/i,/cancelled/i,/The user aborted/i];
    function isNoise(msg){
      const s=String(msg||'');
      if(!s) return true;
      return ERR_NOISE.some(rx=>rx.test(s));
    }
    function errText(m,where){
      var s=String(m||'').trim();
      if(where) s=where+'：'+s;
      if(s.length>160) s=s.slice(0,160)+'…';
      return s||'页面出错了，请刷新重试';
    }
    window.addEventListener('error',e=>{
      const m=(e&&(e.message||(e.error&&e.error.message)))||'';
      console.warn('[VideoHire] 未捕获错误',m);
      if(isNoise(m)) return;
      try{ showErrorBar(errText(m,'页面出错')); }catch(_e){}
    });
    window.addEventListener('unhandledrejection',e=>{
      const r0=e&&e.reason;
      const m=(r0&&(r0.message||r0.name))||String(r0||'');
      console.warn('[VideoHire] 未处理的 Promise 拒绝',m);
      if(isNoise(m)) return;
      try{ showErrorBar(errText(m,'请求失败')); }catch(_e){}
    });

function fmtTime(ts){
  if(!ts) return '';
  const d = new Date(ts), n = new Date();
  const pad = x=>String(x).padStart(2,'0');
  if(d.toDateString()===n.toDateString()) return pad(d.getHours())+':'+pad(d.getMinutes());
  return (d.getMonth()+1)+'/'+d.getDate();
}
function fmtDate(ts){
  const d = new Date(ts);
  const pad = x=>String(x).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}

/* ==================== icons ==================== */
const S = (p,extra)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra||''}>${p}</svg>`;
const I = {
  back: S('<path d="M15 18l-6-6 6-6"/>'),
  search: S('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.4-3.4"/>'),
  down: S('<path d="M6 9l6 6 6-6"/>'),
  heart: S('<path d="M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 1 0-7.8 7.8l8.8 8.6 8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>'),
  heartF: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 1 0-7.8 7.8l8.8 8.6 8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  star: S('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>'),
  starF: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/></svg>',
  chat: S('<path d="M21 14.5A2.5 2.5 0 0 1 18.5 17H8l-4 3.5V5.5A2.5 2.5 0 0 1 6.5 3h12A2.5 2.5 0 0 1 21 5.5z"/>'),
  building: S('<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M8 7h4M8 11h4M8 15h4"/><path d="M2.5 21h19"/>'),
  video: S('<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-3.5v11L16 14"/>'),
  briefcase: S('<rect x="2.5" y="7" width="19" height="13" rx="2.5"/><path d="M8.5 7V5.5A2 2 0 0 1 10.5 3.5h3a2 2 0 0 1 2 2V7"/>'),
  user: S('<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>'),
  userO: S('<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>','stroke-width="1.3"'),
  send: S('<path d="M21 3L10.5 13.5"/><path d="M21 3l-6.5 18-4-8-8-4z"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  trash: S('<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6.5 7l1 13h9l1-13"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  speaker: S('<path d="M4 9.5h3l4.5-4v13L7 14.5H4z"/><path d="M16.5 8.6a5 5 0 0 1 0 6.8"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
  mute: S('<path d="M4 9.5h3l4.5-4v13L7 14.5H4z"/><path d="M16 10l4 4M20 10l-4 4"/>'),
  switchcam: S('<path d="M20 12a8 8 0 0 1-13.7 5.6"/><path d="M4 12a8 8 0 0 1 13.7-5.6"/><path d="M17 3v4h-4"/><path d="M7 21v-4h4"/>'),
  chev: S('<path d="M9 6l6 6-6 6"/>'),
  edit: S('<path d="M4 20h4L20 8l-4-4L4 16z"/>'),
  share: S('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/>'),
  check: S('<path d="M4 12.5l5 5L20 6.5"/>'),
  file: S('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>'),
  camera: S('<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8L9 4h6l1.7 2h1.8A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.4"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".9" fill="currentColor" stroke="none"/>')
};

/* ==================== storage ==================== */
const P='videohire:';
const LS={
  get(k,d){ try{const v=localStorage.getItem(P+k); return v==null?d:JSON.parse(v);}catch(e){return d;} },
  set(k,v){ try{localStorage.setItem(P+k,JSON.stringify(v));}catch(e){} },
  del(k){ try{localStorage.removeItem(P+k);}catch(e){} }
};

/* ---------- IndexedDB ---------- */
let idbPromise=null, idbOK=true;
function idbOpen(){
  return new Promise((res,rej)=>{
    if(!window.indexedDB) return rej(new Error('no-idb'));
    const req=indexedDB.open('videohire-db',1);
    req.onupgradeneeded=e=>{ const db=e.target.result; if(!db.objectStoreNames.contains('videos')) db.createObjectStore('videos'); };
    req.onsuccess=()=>res(req.result);
    req.onerror=()=>rej(req.error||new Error('idb-error'));
  });
}
function getDB(){ if(!idbPromise) idbPromise=idbOpen(); return idbPromise; }
async function idbPut(k,v){ const db=await getDB(); return new Promise((res,rej)=>{const tx=db.transaction('videos','readwrite');tx.objectStore('videos').put(v,k);tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error);}); }
async function idbGet(k){ const db=await getDB(); return new Promise((res,rej)=>{const tx=db.transaction('videos','readonly');const r=tx.objectStore('videos').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}); }
async function idbDel(k){ const db=await getDB(); return new Promise((res,rej)=>{const tx=db.transaction('videos','readwrite');tx.objectStore('videos').delete(k);tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error);}); }

const videoURLs={};      // id -> objectURL
const memoryBlobs={};    // fallback when idb fails

/* ==================== seed data ==================== */
const CITIES_OLD=['东莞','深圳','广州','惠州','苏州'];
const CATS=['全部','制造业','电子装配','品质工程','仓储物流','司机','文员','餐饮服务','销售'];
const ROLES_OLD=['制造业','电子装配','品质工程','仓储物流','司机','文员','餐饮服务','销售','其他'];

/* ==================== 字典：行业 / 学校 / 城市 / 工种 ==================== */
const DICT = (typeof window!=='undefined' && window.JLDICT) ? window.JLDICT : null;
const PROVINCES = (DICT && DICT.prov) || [];
const SCHOOLS = (DICT && DICT.sch) ? DICT.sch.map(function(a){ return {n:a[0], p:PROVINCES[a[1]]||'', lv:a[2]}; }) : [];
const CITY_GROUPS = (DICT && DICT.city) ? DICT.city.map(function(a){ return {p:PROVINCES[a[0]]||'', c:a[1]}; }) : null;
const IND_GROUPS = (DICT && DICT.ind) || null;
const ROLE_GROUPS = (DICT && DICT.role) || null;
const CITIES = CITY_GROUPS ? CITY_GROUPS.reduce(function(a,g){ return a.concat(g.c); },[]) : CITIES_OLD;
const ROLES = ROLE_GROUPS ? ROLE_GROUPS.reduce(function(a,g){ return a.concat(g.i); },[]) : ROLES_OLD;

function citySelectHTML(cur){
  var h='';
  if(CITY_GROUPS){
    CITY_GROUPS.forEach(function(g){
      h+='<optgroup label="'+esc(g.p)+'">'+g.c.map(function(c){
        return '<option'+(c===cur?' selected':'')+'>'+esc(c)+'</option>';
      }).join('')+'</optgroup>';
    });
  }else{
    CITIES.forEach(function(c){ h+='<option'+(c===cur?' selected':'')+'>'+esc(c)+'</option>'; });
  }
  h+='<option'+(cur==='其他'?' selected':'')+'>其他</option>';
  return h;
}
function roleSelectHTML(cur){
  var h='';
  if(ROLE_GROUPS){
    ROLE_GROUPS.forEach(function(g){
      h+='<optgroup label="'+esc(g.g)+'">'+g.i.map(function(r){
        return '<option'+(r===cur?' selected':'')+'>'+esc(r)+'</option>';
      }).join('')+'</optgroup>';
    });
  }else{
    ROLES.forEach(function(r){ h+='<option'+(r===cur?' selected':'')+'>'+esc(r)+'</option>'; });
  }
  return h;
}
var _cbCache={};
function industryList(){
  if(_cbCache.ind) return _cbCache.ind;
  var out=[];
  (IND_GROUPS||[]).forEach(function(g){ g.i.forEach(function(x){ out.push({v:x, sub:g.g}); }); });
  return (_cbCache.ind=out);
}
function schoolList(){
  if(_cbCache.sch) return _cbCache.sch;
  return (_cbCache.sch=SCHOOLS.map(function(s){
    return {v:s.n, sub:(s.p||'')+(s.lv===0?' · 本科':(s.lv===1?' · 专科':''))};
  }));
}
function roleList(){
  if(_cbCache.role) return _cbCache.role;
  var out=[];
  (ROLE_GROUPS||[]).forEach(function(g){ g.i.forEach(function(x){ out.push({v:x, sub:g.g}); }); });
  return (_cbCache.role=out);
}

/* 可搜索下拉：行业 / 学校 / 工种 */
var CB=(function(){
  var panel=null, cur=null, items=[], kind='';
  function ensure(){
    if(panel) return panel;
    panel=document.createElement('div');
    panel.className='cbpanel';
    panel.innerHTML='<div class="cbhead"></div><div class="cblist"></div>';
    document.body.appendChild(panel);
    panel.addEventListener('click',function(e){
      var o=e.target.closest ? e.target.closest('[data-cbv]') : null;
      if(!o) return;
      pick(o.getAttribute('data-cbv'));
    });
    document.addEventListener('click',function(e){
      if(!cur) return;
      if(e.target===cur || (panel && panel.contains(e.target))) return;
      hide();
    });
    window.addEventListener('scroll',function(){ if(cur) place(); },true);
    window.addEventListener('resize',function(){ if(cur) place(); });
    return panel;
  }
  function open(input,k){
    if(!input) return;
    ensure();
    kind=k; cur=input; items=source(k);
    if(!items.length) return;
    var head=panel.querySelector('.cbhead');
    head.textContent = (k==='school')
      ? ('共 '+items.length+' 所高校 · 中职/技工院校可直接输入全称')
      : (k==='industry' ? ('共 '+items.length+' 个行业 · 也可直接输入') : ('共 '+items.length+' 个工种 · 也可直接输入'));
    var v=input.value||'';
    var exact=items.some(function(i){ return i.v===v; });
    render(exact?'':v);
    panel.classList.add('on');
    place();
  }
  function source(k){
    if(k==='school') return schoolList();
    if(k==='industry') return industryList();
    return roleList();
  }
  function render(q){
    q=(q||'').trim().toLowerCase();
    var arr=items, miss=false;
    if(q){
      arr=items.filter(function(i){
        return i.v.toLowerCase().indexOf(q)>=0 || (i.sub||'').toLowerCase().indexOf(q)>=0;
      });
      if(!arr.length){ miss=true; arr=items; }
    }
    var shown=arr.slice(0,80);
    var box=panel.querySelector('.cblist');
    var grouped=(!q||miss);
    var h='';
    if(miss) h+='<div class="cbempty">没找到「'+esc(q)+'」，可以直接输入；也可以从下面选</div>';
    var last='';
    shown.forEach(function(i){
      if(grouped && i.sub && i.sub!==last){ h+='<div class="cbgroup">'+esc(i.sub)+'</div>'; last=i.sub; }
      h+='<div class="cbopt" data-cbv="'+esc(i.v)+'"><span>'+esc(i.v)+'</span>'+((q&&!grouped&&i.sub)?'<em>'+esc(i.sub)+'</em>':'')+'</div>';
    });
    if(arr.length>shown.length){
      h+='<div class="cbempty">还有 '+(arr.length-shown.length)+' 条，继续输入缩小范围</div>';
    }
    box.innerHTML=h;
    box.scrollTop=0;
  }
  function place(){
    if(!cur) return;
    if(!document.body.contains(cur)){ hide(); return; }
    var r=cur.getBoundingClientRect(), vh=window.innerHeight, vw=window.innerWidth;
    var ph=Math.min(300, Math.max(150, vh*0.42));
    var w=Math.min(Math.max(200, r.width), vw-16);
    panel.style.width=w+'px';
    panel.style.left=Math.max(8, Math.min(r.left, vw-8-w))+'px';
    if(r.bottom+6+ph>vh && r.top>ph+10){ panel.style.top=(r.top-ph-6)+'px'; }
    else { panel.style.top=(r.bottom+6)+'px'; }
    panel.style.maxHeight=ph+'px';
  }
  function pick(v){
    if(!cur) return;
    var el=cur;
    el.value=v;
    try{
      el.dispatchEvent(new Event('input',{bubbles:true}));
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }catch(e){}
    hide();
  }
  function hide(){ if(panel) panel.classList.remove('on'); cur=null; }
  return {open:open, hide:hide};
})();
function attachCombo(input,k){
  if(!input || input.dataset.comboReady) return;
  input.dataset.comboReady='1';
  input.setAttribute('autocomplete','off');
  input.addEventListener('focus',function(){ CB.open(input,k); });
  input.addEventListener('click',function(){ CB.open(input,k); });
  input.addEventListener('input',function(){ CB.open(input,k); });
}
function wireCombos(root){
  $$('[data-combo]', root||document).forEach(function(el){ attachCombo(el, el.dataset.combo); });
}

const SEED_JOBS=[
{id:'j1',title:'数控车床操作工',company:'东莞精诚智造科技有限公司',salary:'7-10K·13薪',city:'东莞',exp:'1-3年',edu:'中专/中技',cat:'制造业',
 tags:['包吃住','五险一金','夜班补贴'],
 desc:'负责数控车床的日常操作与产品加工，能看懂简单图纸，接受两班倒。',
 duties:['按工艺文件操作数控车床完成零件加工','负责设备日常点检与保养','配合班组完成当日生产计划'],
 reqs:['1年以上数控车床操作经验','能看懂基本机械图纸','能接受两班倒工作制'],
 welfare:['包吃住（空调宿舍4人间）','五险一金齐全','夜班补贴30元/天','年度体检 + 节日礼品'],
 hr:'李小姐',videoPriority:true},

{id:'j2',title:'手机组装普工',company:'深南智能电子有限公司',salary:'5.5-7.5K',city:'深圳',exp:'经验不限',edu:'学历不限',cat:'电子装配',
 tags:['长白班','安排住宿','无经验可'],
 desc:'手机主板组装与外观检测，车间恒温无尘，环境干净轻松。',
 duties:['按SOP完成手机零部件组装','配合质检完成外观检查','保持工位整洁'],
 reqs:['年龄18-45周岁','能吃苦耐劳，服从安排','有电子厂经验者优先'],
 welfare:['长白班为主，加班有补贴','提供员工宿舍','节日礼品 + 生日会','介绍新人奖500元'],
 hr:'刘经理',videoPriority:true},

{id:'j3',title:'QC品质工程师',company:'惠州锐芯精密科技有限公司',salary:'8-11K',city:'惠州',exp:'3-5年',edu:'大专',cat:'品质工程',
 tags:['双休','年终奖','培训'],
 desc:'负责来料与制程品质管控，推动不良改善，编写品质报告。',
 duties:['负责来料检验标准制定与执行','处理制程异常并推动8D改善','对接客户品质投诉与回复'],
 reqs:['3年以上品质工程经验','熟悉QC七大手法、8D报告','大专及以上学历，机械/电子相关专业'],
 welfare:['五天八小时双休','年终奖1-3个月','带薪年假','免费工作餐'],
 hr:'陈先生',videoPriority:false},

{id:'j4',title:'仓库管理员',company:'粤运物流有限公司',salary:'5-6.5K',city:'东莞',exp:'1-3年',edu:'高中/中专',cat:'仓储物流',
 tags:['包住','五险','稳定'],
 desc:'负责仓库出入库登记、货物摆放与库存盘点。',
 duties:['负责货物入库验收与出库拣配','执行库存盘点并核对差异','维护仓库5S与安全规范'],
 reqs:['会使用简单Excel/WMS系统','有叉车证优先','身体健康，能适应搬抬'],
 welfare:['免费住宿','五险一金','年终全勤奖','每月团建'],
 hr:'王主管',videoPriority:true},

{id:'j5',title:'城配货车司机（C1）',company:'粤运物流有限公司',salary:'8-12K',city:'深圳',exp:'3-5年',edu:'学历不限',cat:'司机',
 tags:['多劳多得','就近分配','五险'],
 desc:'负责深圳市区内城配运输，固定线路，车况良好。',
 duties:['按派单完成市区货物配送','负责车辆日常保养与清洁','配合客户完成签收单据'],
 reqs:['持C1及以上驾照，3年以上驾龄','熟悉深圳道路，无重大事故记录','能吃苦、责任心强'],
 welfare:['底薪+趟次提成，多劳多得','车辆保险及保养公司承担','五险','年底安全奖'],
 hr:'张队长',videoPriority:true},

{id:'j6',title:'人事行政文员',company:'广州知行教育科技有限公司',salary:'5-7K',city:'广州',exp:'1-3年',edu:'大专',cat:'文员',
 tags:['双休','五险一金','办公室'],
 desc:'负责招聘支持、考勤核算与日常行政事务。',
 duties:['协助发布招聘信息与安排面试','统计考勤、办理入离职手续','办公用品采购与行政支持'],
 reqs:['熟练使用Office办公软件','沟通表达清晰，做事细致','有人事行政经验优先'],
 welfare:['周末双休','五险一金','年度体检','节日福利'],
 hr:'周女士',videoPriority:true},

{id:'j7',title:'门店店长',company:'领鲜餐饮管理有限公司',salary:'6-8K·包吃住',city:'东莞',exp:'3-5年',edu:'高中/中专',cat:'餐饮服务',
 tags:['包吃住','带团队','晋升快'],
 desc:'负责门店日常运营、员工带教与营业额达成。',
 duties:['负责门店排班、人员管理与培训','把控出品质量与门店卫生','控制成本并完成月度营业额目标'],
 reqs:['3年以上餐饮门店管理经验','有较强沟通与带团队能力','能接受轮班'],
 welfare:['包吃包住','月度营业额奖金','晋升通道清晰','带薪培训'],
 hr:'何店长',videoPriority:true},

{id:'j8',title:'企业客户销售',company:'苏州云启网络科技有限公司',salary:'8-15K·上不封顶',city:'苏州',exp:'1-3年',edu:'大专',cat:'销售',
 tags:['高提成','双休','五险一金'],
 desc:'面向中小企业客户销售SaaS产品，公司提供客户资源。',
 duties:['通过电话/线上沟通开发意向客户','跟进客户需求并促成签约','维护老客户，完成续约'],
 reqs:['1年以上B端销售经验','抗压能力强，目标感强','普通话标准，沟通顺畅'],
 welfare:['无责任底薪4K + 高提成','周末双休 + 五险一金','新人培训与师徒带教','季度旅游'],
 hr:'孙经理',videoPriority:false}
];

const SEED_VIDEOS=[
{id:'v1',name:'陈晓雯',expectRole:'文员',exp:'3年经验',city:'深圳',salary:'6-8K',
 intro:'3年人事行政经验，熟悉招聘流程与考勤核算，性格细致有耐心，希望能长期稳定发展。',
 grad:'linear-gradient(135deg,#5B8CFF,#9B6BFF)',likes:128,liked:false,fav:false,
 status:'已通过',duration:52,ts:Date.now()-3600e3*5,coStatus:'待查看'},
{id:'v2',name:'刘志强',expectRole:'司机',exp:'6年经验',city:'东莞',salary:'8-12K',
 intro:'C1驾照6年零事故，熟悉东莞深圳城配线路，能吃苦，可长期跑长途。',
 grad:'linear-gradient(135deg,#FF9A62,#FF6B6B)',likes:96,liked:false,fav:false,
 status:'已通过',duration:44,ts:Date.now()-3600e3*9,coStatus:'待查看'},
{id:'v3',name:'赵梦琪',expectRole:'销售',exp:'2年经验',city:'广州',salary:'8-15K',
 intro:'2年B端销售，擅长电话开发与客户维护，连续三个季度业绩前十。',
 grad:'linear-gradient(135deg,#45D9C0,#2BB3A3)',likes:210,liked:false,fav:false,
 status:'已通过',duration:58,ts:Date.now()-3600e3*14,coStatus:'待查看'},
{id:'v4',name:'王海涛',expectRole:'制造业',exp:'5年经验',city:'惠州',salary:'7-9K',
 intro:'5年数控加工经验，会编程会调机，能带新人上手，希望找稳定的长期岗位。',
 grad:'linear-gradient(135deg,#7A8BFF,#4B6BFB)',likes:73,liked:false,fav:false,
 status:'已通过',duration:47,ts:Date.now()-3600e3*20,coStatus:'待查看'},
{id:'v5',name:'孙丽敏',expectRole:'餐饮服务',exp:'4年经验',city:'东莞',salary:'6-8K',
 intro:'从服务员做到门店主管，擅长团队带教与门店成本管控，抗压能力强。',
 grad:'linear-gradient(135deg,#FFB65C,#FF7A45)',likes:154,liked:false,fav:false,
 status:'已通过',duration:39,ts:Date.now()-3600e3*26,coStatus:'待查看'},
{id:'v6',name:'吴俊杰',expectRole:'仓储物流',exp:'3年经验',city:'苏州',salary:'5-7K',
 intro:'熟悉WMS系统与出入库流程，持叉车证，做事踏实认真，能接受加班。',
 grad:'linear-gradient(135deg,#56C7FF,#3A86FF)',likes:61,liked:false,fav:false,
 status:'已通过',duration:50,ts:Date.now()-3600e3*32,coStatus:'待查看'}
];

const SEED_CHATS=[
{id:'c1',name:'李小姐',sub:'东莞精诚智造 · HR',avatar:'李',color:'#1B6CFF',unread:2,ts:Date.now()-1800e3,
 msgs:[
  {from:'them',text:'你好，看了你的视频自我介绍，整体形象很符合我们的岗位要求～',t:Date.now()-3600e3},
  {from:'them',text:'方便明天下午2点来厂里面谈吗？地址我发你。',t:Date.now()-1800e3}
 ]},
{id:'c2',name:'刘经理',sub:'深南智能电子 · 招聘主管',avatar:'刘',color:'#FF7A45',unread:1,ts:Date.now()-7200e3,
 msgs:[
  {from:'them',text:'我们这边长白班为主，包住，月综合6K左右，有意向可以聊聊。',t:Date.now()-7200e3}
 ]},
{id:'c3',name:'系统通知',sub:'VideoHire',avatar:'系',color:'#8B5CF6',unread:0,ts:Date.now()-86400e3,
 msgs:[
  {from:'them',text:'欢迎来到视频招聘站！上传一段60秒视频自我介绍，让HR直接看见你 ✨',t:Date.now()-86400e3}
 ]}
];

const SEED_RESUME={
  name:'张伟',gender:'男',birth:'1996',phone:'13800001234',city:'东莞',
  expectRole:'制造业',expectSalary:'7-10K',
  works:[{company:'东莞华信精密五金有限公司',position:'CNC操作工',start:'2020-03',end:'2023-06',desc:'负责数控车床操作、首件检验与设备日常保养。'}],
  edus:[{school:'东莞理工学校',major:'机械加工技术',degree:'中专'}],
  skills:['数控车床','机械识图','叉车证']
};

const SEED_COMPANY={
  name:'深南智能电子有限公司',industry:'电子制造',size:'500-999人',
  intro:'专注消费电子精密组装与测试，拥有恒温无尘车间，长期为一线品牌代工。'
};

const SEED_COMPANY_JOBS=[
 {id:'cj1',title:'SMT操作员',company:'深南智能电子有限公司',salary:'6-8K',city:'深圳',exp:'1-3年',edu:'中专/中技',cat:'电子装配',
  tags:['包住','五险','带薪培训'],desc:'负责SMT产线设备操作与上料换料。',
  duties:['按SOP操作SMT设备','完成上料、换料与首件确认','记录生产数据'],
  reqs:['有SMT经验优先','能接受两班倒','工作认真细致'],
  welfare:['包住','五险','夜班补贴'],hr:'刘经理',videoPriority:true,online:true,ts:Date.now()-3600e3*30},
 {id:'cj2',title:'生产线组长',company:'深南智能电子有限公司',salary:'7-9.5K',city:'深圳',exp:'3-5年',edu:'高中/中专',cat:'电子装配',
  tags:['包住','管理岗','晋升'],desc:'带领15人产线，负责产能与品质达成。',
  duties:['安排产线人员与工位','跟踪产能与不良率','培训新员工'],
  reqs:['3年以上电子厂产线管理经验','沟通协调能力强','能吃苦'],
  welfare:['包住','五险','季度奖金'],hr:'刘经理',videoPriority:true,online:true,ts:Date.now()-3600e3*40}
];

/* ==================== 道具遮脸 定义 ==================== */
const MASKS=[
  {id:'none',       name:'无',       type:'none',   free:true},
  {id:'pixel',      name:'马赛克',   type:'pixel',  free:true, base:0.52, aspect:0.78, shape:'rect'},
  {id:'blur',       name:'高斯模糊', type:'blur',   free:true, base:0.56, aspect:0.78, shape:'ellipse'},
  {id:'panda',      name:'熊猫头',   type:'vector', art:'panda',     free:true, base:0.50, aspect:1},
  {id:'dog',        name:'狗头',     type:'vector', art:'dog',       free:true, base:0.50, aspect:1},
  {id:'cat',        name:'猫脸',     type:'vector', art:'cat',       free:true, base:0.50, aspect:1},
  {id:'smile',      name:'笑脸',     type:'vector', art:'smile',     free:true, base:0.48, aspect:1},
  {id:'sunglasses', name:'墨镜',     type:'vector', art:'glasses',   free:true, base:0.66, aspect:0.55},
  {id:'bar',        name:'黑打码条', type:'bar',    free:true, base:0.66, aspect:0.20},
  {id:'hearts',     name:'爱心星星', type:'vector', art:'hearts',    free:true, base:0.54, aspect:1},
  {id:'solid',      name:'纯色色块', type:'solid',  free:true, base:0.50, aspect:0.72, color:'#3B4152'},
  {id:'pixelface',  name:'像素表情', type:'vector', art:'pixelface', free:true, base:0.46, aspect:1}
];
const MASK_MAP={};
MASKS.forEach(m=>{MASK_MAP[m.id]=m;});

let unlockedMasks=[];
function isMaskUnlocked(id){
  const m=MASK_MAP[id];
  if(!m) return false;
  return !!m.free || unlockedMasks.indexOf(id)>=0;
}
function unlockMask(id){
  if(!MASK_MAP[id]) return;
  if(unlockedMasks.indexOf(id)<0){
    unlockedMasks.push(id);
    LS.set('unlockedMasks',unlockedMasks);
  }
}
function maskUnlockedCount(){
  return MASKS.filter(m=>isMaskUnlocked(m.id)).length;
}

/* 每个道具记住上次使用的尺寸/旋转/透明度/强度/位置/形状 */
let maskPrefs=LS.get('maskPrefs',{})||{};
if(!maskPrefs||typeof maskPrefs!=='object') maskPrefs={};
const MASK_DEFAULTS={size:1,rot:0,alpha:1,intensity:12,x:0.5,y:0.36,shape:'ellipse'};
function loadMaskPref(id){
  const m=MASK_MAP[id]||{};
  const p=maskPrefs[id]||{};
  const defInt=(m.type==='blur')?20:16;
  return {
    size:p.size!=null?p.size:MASK_DEFAULTS.size,
    rot:p.rot!=null?p.rot:MASK_DEFAULTS.rot,
    alpha:p.alpha!=null?p.alpha:MASK_DEFAULTS.alpha,
    intensity:p.intensity!=null?p.intensity:defInt,
    x:p.x!=null?p.x:MASK_DEFAULTS.x,
    y:p.y!=null?p.y:MASK_DEFAULTS.y,
    shape:p.shape||m.shape||'ellipse'
  };
}
function rememberMaskPref(st){
  if(!st||!st.id) return;
  maskPrefs[st.id]={
    size:st.size,rot:st.rot,alpha:st.alpha,
    intensity:st.intensity,x:st.x,y:st.y,shape:st.shape||'ellipse'
  };
  LS.set('maskPrefs',maskPrefs);
}

/* 离屏画布（马赛克 / 模糊采样用） */
const _maskOff=document.createElement('canvas');
const _maskOffCtx=_maskOff.getContext('2d');
const _blurTmp=document.createElement('canvas');
const _blurTmpCtx=_blurTmp.getContext('2d');
const _blurSm=document.createElement('canvas');
const _blurSmCtx=_blurSm.getContext('2d');
const _blurA=document.createElement('canvas');   /* 1/4 降采样 */
const _blurACtx=_blurA.getContext('2d');
const _blurB=document.createElement('canvas');   /* 1/8 降采样 */
const _blurBCtx=_blurB.getContext('2d');

/* 噪点纹理（用于纯色块 / 打码条，去掉廉价的纯白感） */
let _noiseCanvas=null;
const _noisePatCache=new WeakMap();
function noisePattern(ctx){
  if(!_noiseCanvas){
    const c=document.createElement('canvas'); c.width=64; c.height=64;
    const cc=c.getContext('2d');
    const d=cc.createImageData(64,64);
    for(let i=0;i<d.data.length;i+=4){
      const v=(Math.random()*255)|0;
      d.data[i]=v; d.data[i+1]=v; d.data[i+2]=v; d.data[i+3]=34;
    }
    cc.putImageData(d,0,0);
    _noiseCanvas=c;
  }
  let p=_noisePatCache.get(ctx);
  if(!p){
    try{ p=ctx.createPattern(_noiseCanvas,'repeat'); }catch(e){ p=null; }
    if(p) _noisePatCache.set(ctx,p);
  }
  return p;
}

function roundRectPath(c,x,y,w,h,r){
  r=Math.max(0,Math.min(r,w/2,h/2));
  c.beginPath();
  c.moveTo(x+r,y);
  c.arcTo(x+w,y,x+w,y+h,r);
  c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);
  c.arcTo(x,y,x+w,y,r);
  c.closePath();
}

function maskBoxFor(W,H,st){
  const m=MASK_MAP[st.id];
  if(!m || m.type==='none') return null;
  const size=st.size||1;
  /* ---- 自动跟踪：由人脸框推导遮脸区域（外扩 8% 边距，盖住下巴） ---- */
  if(st.face && st.face.w>0){
    const fw=st.face.w*W, fh=st.face.h*H;
    const cx=st.face.x*W, cy=st.face.y*H;
    const pad=1.12*size;
    let w,h;
    if(m.type==='vector' || m.type==='solid'){
      const s=Math.max(fw,fh)*pad;
      w=s; h=s*(m.aspect||1);
    }else{
      w=fw*pad*1.28; h=fh*pad*1.10;
    }
    return {w:w,h:h,cx:cx,cy:cy};
  }
  /* ---- 手动自由拖动 ---- */
  const base=m.base||0.52;
  const aspect=m.aspect||0.78;
  const w=W*base*size;
  const h=w*aspect;
  const cx=(st.x!=null?st.x:0.5)*W;
  const cy=(st.y!=null?st.y:0.36)*H;
  return {w:w,h:h,cx:cx,cy:cy};
}

/* ---------- 通用图形工具 ---------- */
function maskShapePath(c,w,h,shape){
  if(shape==='rect'){
    roundRectPath(c,-w/2,-h/2,w,h,Math.min(w,h)*0.16);
  }else{
    c.beginPath();
    c.ellipse(0,0,Math.max(1,w/2),Math.max(1,h/2),0,0,Math.PI*2);
    c.closePath();
  }
}
function circlePath(c,x,y,r){ c.beginPath(); c.arc(x,y,Math.max(0.2,r),0,Math.PI*2); c.closePath(); }
function shadowOn(c){ c.shadowColor='rgba(0,0,0,.35)'; c.shadowBlur=6; c.shadowOffsetY=2; }
function shadowOff(c){ c.shadowColor='rgba(0,0,0,0)'; c.shadowBlur=0; c.shadowOffsetY=0; }
function heartPath(c,cx,cy,s){
  c.beginPath();
  c.moveTo(cx,cy+s*0.55);
  c.bezierCurveTo(cx+s*1.15,cy-s*0.35,cx+s*0.55,cy-s*1.15,cx,cy-s*0.42);
  c.bezierCurveTo(cx-s*0.55,cy-s*1.15,cx-s*1.15,cy-s*0.35,cx,cy+s*0.55);
  c.closePath();
}
function starPath(c,cx,cy,r,rot){
  c.beginPath();
  for(let i=0;i<10;i++){
    const a=rot+i*Math.PI/5-Math.PI/2;
    const rr=(i%2===0)?r:r*0.44;
    const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr;
    if(i===0) c.moveTo(x,y); else c.lineTo(x,y);
  }
  c.closePath();
}

/* ---------- 矢量道具（全部自绘，不使用 emoji 字体） ---------- */
const ARTS={};

ARTS.panda=function(c){
  c.fillStyle='#2b2b2b';
  circlePath(c,29,30,15); c.fill();
  circlePath(c,71,30,15); c.fill();
  shadowOn(c);
  c.fillStyle='#FFFFFF';
  circlePath(c,50,52,35);
  c.fill();
  shadowOff(c);
  c.lineWidth=2; c.strokeStyle='#3a3a3a'; c.stroke();
  c.fillStyle='#2b2b2b';
  c.beginPath(); c.ellipse(37,45,10.5,12.5,-0.34,0,Math.PI*2); c.fill();
  c.beginPath(); c.ellipse(63,45,10.5,12.5,0.34,0,Math.PI*2); c.fill();
  c.fillStyle='#FFFFFF';
  circlePath(c,37,45,3.6); c.fill();
  circlePath(c,63,45,3.6); c.fill();
  c.fillStyle='#111';
  circlePath(c,37.9,46,1.9); c.fill();
  circlePath(c,63.9,46,1.9); c.fill();
  c.fillStyle='#2b2b2b';
  c.beginPath(); c.ellipse(50,60,5.6,4.1,0,0,Math.PI*2); c.fill();
  c.strokeStyle='#3a3a3a'; c.lineWidth=2; c.lineCap='round'; c.lineJoin='round';
  c.beginPath();
  c.moveTo(50,63.5); c.lineTo(50,67.5);
  c.moveTo(50,67.5); c.quadraticCurveTo(45.5,72.5,41.5,68.5);
  c.moveTo(50,67.5); c.quadraticCurveTo(54.5,72.5,58.5,68.5);
  c.stroke();
  c.fillStyle='rgba(255,140,150,.32)';
  circlePath(c,25,60,6); c.fill();
  circlePath(c,75,60,6); c.fill();
};

ARTS.dog=function(c){
  c.fillStyle='#8B5A2B';
  c.save(); c.translate(19,34); c.rotate(-0.42);
  c.beginPath(); c.ellipse(0,0,9.5,19,0,0,Math.PI*2); c.fill(); c.restore();
  c.save(); c.translate(81,34); c.rotate(0.42);
  c.beginPath(); c.ellipse(0,0,9.5,19,0,0,Math.PI*2); c.fill(); c.restore();
  shadowOn(c);
  c.fillStyle='#C98A4B';
  circlePath(c,50,50,33);
  c.fill();
  shadowOff(c);
  c.lineWidth=2; c.strokeStyle='#7A4E23'; c.stroke();
  c.fillStyle='#F3DDC2';
  c.beginPath(); c.ellipse(50,64,20,14,0,0,Math.PI*2); c.fill();
  c.fillStyle='#2b2118';
  circlePath(c,38,43,4.3); c.fill();
  circlePath(c,62,43,4.3); c.fill();
  c.fillStyle='#fff';
  circlePath(c,39.4,41.6,1.5); c.fill();
  circlePath(c,63.4,41.6,1.5); c.fill();
  c.fillStyle='#2b2118';
  c.beginPath(); c.ellipse(50,57,6.8,5,0,0,Math.PI*2); c.fill();
  c.strokeStyle='#8B6136'; c.lineWidth=1.8; c.lineCap='round';
  c.beginPath();
  c.moveTo(50,62); c.lineTo(50,66);
  c.moveTo(50,66); c.quadraticCurveTo(44.5,70.5,40.5,66);
  c.moveTo(50,66); c.quadraticCurveTo(55.5,70.5,59.5,66);
  c.stroke();
  c.fillStyle='#E9697A';
  c.beginPath(); c.ellipse(50,73,5.6,4.6,0,0,Math.PI*2); c.fill();
};

ARTS.cat=function(c){
  c.fillStyle='#F0A24B';
  c.beginPath(); c.moveTo(24,38); c.lineTo(31,12); c.lineTo(48,29); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(76,38); c.lineTo(69,12); c.lineTo(52,29); c.closePath(); c.fill();
  c.fillStyle='#F7C6C6';
  c.beginPath(); c.moveTo(30,33); c.lineTo(33.5,19); c.lineTo(43,29); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(70,33); c.lineTo(66.5,19); c.lineTo(57,29); c.closePath(); c.fill();
  shadowOn(c);
  c.fillStyle='#F5A94E';
  circlePath(c,50,52,33);
  c.fill();
  shadowOff(c);
  c.lineWidth=2; c.strokeStyle='#B36A1E'; c.stroke();
  c.fillStyle='#2f2418';
  c.beginPath(); c.ellipse(38,47,4.4,5.6,0,0,Math.PI*2); c.fill();
  c.beginPath(); c.ellipse(62,47,4.4,5.6,0,0,Math.PI*2); c.fill();
  c.fillStyle='#fff';
  circlePath(c,39.2,45.4,1.6); c.fill();
  circlePath(c,63.2,45.4,1.6); c.fill();
  c.fillStyle='#E9697A';
  c.beginPath(); c.moveTo(50,59); c.lineTo(46.5,64); c.lineTo(53.5,64); c.closePath(); c.fill();
  c.strokeStyle='#8A5320'; c.lineWidth=1.6; c.lineCap='round';
  c.beginPath();
  c.moveTo(50,64); c.lineTo(50,66.5);
  c.moveTo(50,66.5); c.quadraticCurveTo(46,70,43,66.8);
  c.moveTo(50,66.5); c.quadraticCurveTo(54,70,57,66.8);
  c.stroke();
  c.strokeStyle='rgba(110,70,25,.62)'; c.lineWidth=1.4;
  [57,62,67].forEach((y,i)=>{
    c.beginPath(); c.moveTo(30,y); c.lineTo(13,y-4+i*3); c.stroke();
    c.beginPath(); c.moveTo(70,y); c.lineTo(87,y-4+i*3); c.stroke();
  });
};

ARTS.smile=function(c){
  shadowOn(c);
  c.fillStyle='#FFD166';
  circlePath(c,50,50,35);
  c.fill();
  shadowOff(c);
  c.lineWidth=2; c.strokeStyle='#D99B1F'; c.stroke();
  c.fillStyle='#3a2c10';
  c.beginPath(); c.ellipse(38,43,4.2,5.2,0,0,Math.PI*2); c.fill();
  c.beginPath(); c.ellipse(62,43,4.2,5.2,0,0,Math.PI*2); c.fill();
  c.fillStyle='#fff';
  circlePath(c,39.3,41.4,1.6); c.fill();
  circlePath(c,63.3,41.4,1.6); c.fill();
  c.strokeStyle='#3a2c10'; c.lineWidth=3; c.lineCap='round';
  c.beginPath(); c.arc(50,54,17,0.28*Math.PI,0.72*Math.PI); c.stroke();
  c.fillStyle='rgba(255,120,120,.3)';
  circlePath(c,26,58,6.5); c.fill();
  circlePath(c,74,58,6.5); c.fill();
};

ARTS.glasses=function(c){
  const lens=function(x){
    const g=c.createLinearGradient(x,20,x+40,80);
    g.addColorStop(0,'#3f4855'); g.addColorStop(0.55,'#1a1f27'); g.addColorStop(1,'#0b0e12');
    roundRectPath(c,x,20,40,46,16);
    c.fillStyle=g; c.fill();
    c.lineWidth=3.2; c.strokeStyle='#15181e'; c.stroke();
    c.save();
    roundRectPath(c,x,20,40,46,16); c.clip();
    c.globalAlpha=.34; c.fillStyle='#fff';
    c.beginPath(); c.moveTo(x-6,52); c.lineTo(x+15,16); c.lineTo(x+27,16); c.lineTo(x+6,52); c.closePath(); c.fill();
    c.globalAlpha=.15;
    c.beginPath(); c.moveTo(x+18,64); c.lineTo(x+41,26); c.lineTo(x+48,26); c.lineTo(x+25,64); c.closePath(); c.fill();
    c.restore();
  };
  lens(6); lens(54);
  c.strokeStyle='#1f232b'; c.lineWidth=4; c.lineCap='round';
  c.beginPath(); c.moveTo(46,38); c.quadraticCurveTo(50,32,54,38); c.stroke();
  c.beginPath(); c.moveTo(8,40); c.lineTo(1,36); c.stroke();
  c.beginPath(); c.moveTo(92,40); c.lineTo(99,36); c.stroke();
};

ARTS.hearts=function(c){
  /* 深色半透明底，避免"贴纸感" */
  c.save();
  c.globalAlpha=.34;
  c.fillStyle='#10131A';
  c.beginPath(); c.ellipse(50,50,50,50,0,0,Math.PI*2); c.fill();
  c.restore();
  const spots=[[50,18,9.5],[24,34,7.5],[76,34,7.5],[18,63,8.5],[82,63,8.5],[50,82,9.5]];
  spots.forEach((s,i)=>{
    c.save();
    c.translate(s[0],s[1]); c.rotate((i%3-1)*0.22);
    heartPath(c,0,0,s[2]);
    c.fillStyle=(i%2)?'#FF6B8B':'#FF4D6A';
    c.fill();
    c.restore();
  });
  [[50,50,10,0.25],[35,51,5,-0.3],[65,52,4.6,0.5]].forEach(s=>{
    starPath(c,s[0],s[1],s[2],s[3]);
    c.fillStyle='#FFD166'; c.fill();
  });
};

const PIXEL_FACE=[
  '..####..',
  '.######.',
  '##.##.##',
  '##.##.##',
  '########',
  '#.####.#',
  '.#....#.',
  '..####..'
];
ARTS.pixelface=function(c){
  const n=8, cell=100/n, g=1.6;
  c.fillStyle='#FFD166';
  for(let r=0;r<n;r++){
    const row=PIXEL_FACE[r]||'';
    for(let q=0;q<n;q++){
      if(row.charAt(q)==='#'){
        roundRectPath(c,q*cell+g/2,r*cell+g/2,cell-g,cell-g,2);
        c.fill();
      }
    }
  }
};

/* ---------- 打码：真实像素块降采样 ---------- */
/* ---------- 打码：真像素化（块内为真实采样色） ---------- */
function drawPixelMask(ctx,W,H,b,st){
  /* 强度 = 像素块边长（8~40px） */
  const block=Math.max(8,Math.min(40,Math.round(st.intensity||16)));
  const rw=Math.max(8,Math.round(b.w)), rh=Math.max(8,Math.round(b.h));
  const cols=Math.max(3,Math.round(rw/block));
  const rows=Math.max(2,Math.round(rh/block));
  const sx=b.cx-rw/2, sy=b.cy-rh/2;

  if(_maskOff.width!==cols) _maskOff.width=cols;
  if(_maskOff.height!==rows) _maskOff.height=rows;
  const oc=_maskOffCtx;
  oc.setTransform(1,0,0,1,0,0);
  oc.imageSmoothingEnabled=false;
  oc.clearRect(0,0,cols,rows);
  /* 缩小到 块数 尺寸 → 每个像素就是一个色块 */
  try{ oc.drawImage(ctx.canvas,sx,sy,rw,rh,0,0,cols,rows); }catch(e){}

  const rot=(st.rot||0)*Math.PI/180;
  ctx.save();
  ctx.translate(b.cx,b.cy);
  ctx.rotate(rot);
  maskShapePath(ctx,rw,rh,st.shape||'ellipse');
  ctx.clip();
  ctx.rotate(-rot);                 /* 采样内容保持正方向 */
  ctx.imageSmoothingEnabled=false;  /* 硬边放大 */
  try{ ctx.drawImage(_maskOff,0,0,cols,rows,-rw/2,-rh/2,rw,rh); }catch(e){}
  ctx.imageSmoothingEnabled=true;
  ctx.restore();
}

/* ---------- 打码：多级降采样高斯模糊（不使用 CSS filter，iOS 一致） ---------- */
function drawBlurMask(ctx,W,H,b,st){
  const strength=Math.max(6,Math.min(40,Math.round(st.intensity||20)));
  const rw=Math.max(10,Math.round(b.w)), rh=Math.max(10,Math.round(b.h));
  const sx=b.cx-rw/2, sy=b.cy-rh/2;
  const src=ctx.canvas;

  /* 第 1 级：缩到 1/N */
  const d1=Math.max(3,Math.round(strength/4));
  const w1=Math.max(2,Math.round(rw/d1)), h1=Math.max(2,Math.round(rh/d1));
  const A=_blurA, AC=_blurACtx;
  if(A.width!==w1) A.width=w1;
  if(A.height!==h1) A.height=h1;
  AC.setTransform(1,0,0,1,0,0);
  AC.imageSmoothingEnabled=true;
  AC.clearRect(0,0,w1,h1);
  try{ AC.drawImage(src,sx,sy,rw,rh,0,0,w1,h1); }catch(e){}

  /* 第 2 级：再缩一半 */
  const w2=Math.max(2,Math.round(w1/2)), h2=Math.max(2,Math.round(h1/2));
  const B=_blurB, BC=_blurBCtx;
  if(B.width!==w2) B.width=w2;
  if(B.height!==h2) B.height=h2;
  BC.setTransform(1,0,0,1,0,0);
  BC.imageSmoothingEnabled=true;
  BC.clearRect(0,0,w2,h2);
  try{ BC.drawImage(A,0,0,w1,h1,0,0,w2,h2); }catch(e){}

  /* 放大回原尺寸 + 多次偏移叠加，做出实糊效果 */
  const T=_blurTmp, TC=_blurTmpCtx;
  if(T.width!==rw) T.width=rw;
  if(T.height!==rh) T.height=rh;
  TC.setTransform(1,0,0,1,0,0);
  TC.globalCompositeOperation='source-over';
  TC.globalAlpha=1;
  TC.imageSmoothingEnabled=true;
  TC.clearRect(0,0,rw,rh);
  try{ TC.drawImage(B,0,0,w2,h2,0,0,rw,rh); }catch(e){}
  const off=Math.max(1,Math.round(strength/7));
  const offs=[[-off,0],[off,0],[0,-off],[0,off],[-off,-off],[off,off]];
  TC.globalAlpha=0.42;
  offs.forEach(o=>{ try{ TC.drawImage(B,0,0,w2,h2,o[0],o[1],rw,rh); }catch(e){} });
  TC.globalAlpha=1;

  /* 边缘 radial 羽化 8% */
  const feather=Math.max(6,rw*0.08);
  TC.globalCompositeOperation='destination-in';
  TC.save();
  TC.translate(rw/2,rh/2);
  TC.scale(1,rh/rw);
  const r=rw/2;
  const g=TC.createRadialGradient(0,0,Math.max(0,r-feather*2.2),0,0,r);
  g.addColorStop(0,'rgba(0,0,0,1)');
  g.addColorStop(0.72,'rgba(0,0,0,0.96)');
  g.addColorStop(1,'rgba(0,0,0,0)');
  TC.fillStyle=g;
  TC.fillRect(-r-4,-r-4,r*2+8,r*2+8);
  TC.restore();
  TC.globalCompositeOperation='source-over';

  ctx.save();
  ctx.translate(b.cx,b.cy);
  ctx.rotate((st.rot||0)*Math.PI/180);
  try{ ctx.drawImage(T,-rw/2,-rh/2); }catch(e){}
  ctx.restore();
}

function drawBarMask(ctx,b){
  const r=Math.min(b.h*0.20,10);
  const ga=ctx.globalAlpha;
  ctx.save();
  const g=ctx.createLinearGradient(0,-b.h/2,0,b.h/2);
  g.addColorStop(0,'rgba(18,20,26,.94)');
  g.addColorStop(1,'rgba(6,8,12,.92)');
  ctx.fillStyle=g;
  roundRectPath(ctx,-b.w/2,-b.h/2,b.w,b.h,r);
  ctx.fill();
  ctx.clip();
  const pat=noisePattern(ctx);
  if(pat){ ctx.globalAlpha=ga; ctx.fillStyle=pat; ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h); }
  ctx.restore();
  ctx.globalAlpha=ga;
}
function drawSolidMask(ctx,b,m){
  const r=Math.min(b.w,b.h)*0.28;
  const ga=ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha=ga*0.94;
  ctx.fillStyle=m.color||'#3B4152';
  roundRectPath(ctx,-b.w/2,-b.h/2,b.w,b.h,r);
  ctx.fill();
  ctx.globalAlpha=ga;
  ctx.clip();
  const pat=noisePattern(ctx);
  if(pat){ ctx.fillStyle=pat; ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h); }
  const lg=ctx.createLinearGradient(0,-b.h/2,0,b.h/2);
  lg.addColorStop(0,'rgba(255,255,255,.10)');
  lg.addColorStop(1,'rgba(0,0,0,.20)');
  ctx.fillStyle=lg;
  ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h);
  ctx.restore();
  ctx.globalAlpha=ga;
}
function drawVectorMask(ctx,b,m){
  const art=ARTS[m.art];
  if(!art) return;
  const W=b.w,H=b.h;
  ctx.save();
  ctx.transform(W/100,0,0,H/100,-W/2,-H/2);
  art(ctx);
  ctx.restore();
}

/* 把遮脸层绘制到主 canvas（合成画面 → 会被烘焙进录制的视频） */
function drawMaskLayer(ctx,W,H,st){
  const m=MASK_MAP[st.id];
  if(!m || m.type==='none') return;
  const b=maskBoxFor(W,H,st);
  if(!b || b.w<4) return;
  ctx.save();
  ctx.globalAlpha=(st.alpha==null?1:st.alpha);
  ctx.translate(b.cx,b.cy);
  ctx.rotate((st.rot||0)*Math.PI/180);
  if(m.type==='pixel') drawPixelMask(ctx,W,H,b,st);
  else if(m.type==='blur') drawBlurMask(ctx,W,H,b,st);
  else if(m.type==='bar') drawBarMask(ctx,b);
  else if(m.type==='solid') drawSolidMask(ctx,b,m);
  else drawVectorMask(ctx,b,m);
  ctx.restore();
}

/* 播放时的 DOM 兜底层（canvas 录制失败时） */
/* 播放时的 DOM 兜底层（canvas 录制失败时）—— 同样用 canvas 绘制，保证观感一致 */
function maskOverlayHTML(v){
  if(!v||!v.maskId) return '';
  const m=MASK_MAP[v.maskId];
  if(!m || m.type==='none') return '';
  const size=v.maskSize||1;
  const x=(v.maskX!=null?v.maskX:0.5)*100;
  const y=(v.maskY!=null?v.maskY:0.36)*100;
  const rot=v.maskRot||0;
  const alpha=(v.maskAlpha==null?1:v.maskAlpha);
  const aspect=m.aspect||0.78;
  const live=(m.type==='pixel'||m.type==='blur')?1:0;
  const pos='left:'+x.toFixed(2)+'%;top:'+y.toFixed(2)+'%;'
    +'transform:translate(-50%,-50%) rotate('+rot+'deg);opacity:'+alpha+';';
  const wPct=((m.base||0.5)*100*size).toFixed(2);
  return '<div class="maskdom" style="'+pos+'width:'+wPct+'%;aspect-ratio:'+aspect+'">'
    +'<canvas data-maskcv="1" data-mid="'+m.id+'" data-int="'+(v.maskIntensity||12)+'"'
    +' data-shape="'+(v.maskShape||m.shape||'ellipse')+'" data-live="'+live+'"></canvas></div>';
}

/* 静态遮脸预览（矢量 / 纯色 / 打码条） */
function renderStaticMask(cv,m,st){
  const W=cv.width,H=cv.height;
  const c=cv.getContext('2d');
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,W,H);
  try{
    if(m.type==='bar'){
      c.fillStyle='#0b0d11';
      roundRectPath(c,0,0,W,H,Math.min(H*0.18,10));
      c.fill();
    }else if(m.type==='solid'){
      c.fillStyle=m.color||'#3B4152';
      roundRectPath(c,0,0,W,H,Math.min(W,H)*0.28);
      c.fill();
    }else if(m.type==='vector' && ARTS[m.art]){
      c.save();
      c.transform(W/100,0,0,H/100,0,0);
      ARTS[m.art](c);
      c.restore();
    }
  }catch(e){}
}

/* 动态遮脸（打码 / 模糊），从 video 直接采样 */
function renderLiveMask(c,W,H,videoEl,sx,sy,sw,sh,m,st){
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,W,H);
  c.save();
  if(st.shape==='rect') roundRectPath(c,0,0,W,H,Math.min(W,H)*0.16);
  else { c.beginPath(); c.ellipse(W/2,H/2,W/2,H/2,0,0,Math.PI*2); }
  c.clip();
  if(m.type==='pixel'){
    const cols=Math.max(6,Math.min(24,Math.round(st.intensity||12)));
    const rows=Math.max(2,Math.round(cols*H/W));
    if(_maskOff.width!==cols) _maskOff.width=cols;
    if(_maskOff.height!==rows) _maskOff.height=rows;
    const oc=_maskOffCtx;
    oc.setTransform(1,0,0,1,0,0);
    oc.imageSmoothingEnabled=false;
    oc.clearRect(0,0,cols,rows);
    try{ oc.drawImage(videoEl,sx,sy,sw,sh,0,0,cols,rows); }catch(e){}
    c.imageSmoothingEnabled=false;
    try{ c.drawImage(_maskOff,0,0,cols,rows,0,0,W,H); }catch(e){}
    c.imageSmoothingEnabled=true;
  }else{
    const rad=Math.max(6,Math.min(40,Math.round(st.intensity||22)));
    try{
      c.filter='blur('+rad+'px)';
      c.drawImage(videoEl,sx,sy,sw,sh,0,0,W,H);
      c.filter='none';
    }catch(e){
      try{ c.drawImage(videoEl,sx,sy,sw,sh,0,0,W,H); }catch(err){}
    }
  }
  c.restore();
}

function mountMaskCanvas(cv){
  if(cv.__mounted) return;
  cv.__mounted=true;
  const m=MASK_MAP[cv.dataset.mid];
  if(!m) return;
  const st={
    id:m.id,size:1,rot:0,alpha:1,
    intensity:parseFloat(cv.dataset.int)||12,
    shape:cv.dataset.shape||m.shape||'ellipse'
  };
  const scope=cv.parentElement&&cv.parentElement.parentElement;
  const videoEl=scope?scope.querySelector('video'):null;
  const live=cv.dataset.live==='1';

  function sizeCanvas(){
    const rect=cv.getBoundingClientRect();
    const w=Math.max(40,Math.min(420,Math.round((rect.width||120)*2)));
    const h=Math.max(20,Math.min(420,Math.round((rect.height||120)*2)));
    if(cv.width!==w) cv.width=w;
    if(cv.height!==h) cv.height=h;
  }

  if(!live || !videoEl){ sizeCanvas(); renderStaticMask(cv,m,st); return; }

  let raf=null;
  function frame(){
    if(!cv.isConnected){ raf=null; return; }
    sizeCanvas();
    const W=cv.width,H=cv.height;
    const c=cv.getContext('2d');
    if(videoEl.readyState>=2 && videoEl.videoWidth){
      const host=scope;
      const hRect=host.getBoundingClientRect();
      const vRect=cv.getBoundingClientRect();
      const vw=videoEl.videoWidth, vh=videoEl.videoHeight;
      /* 按 video 的 object-fit 决定取样：contain 用 min（完整视野，不放大裁切） */
      let fitStyle='contain';
      try{ fitStyle=(getComputedStyle(videoEl).objectFit||'contain'); }catch(e){}
      const useCover=(fitStyle==='cover');
      const scale=(useCover
        ? Math.max(hRect.width/vw, hRect.height/vh)
        : Math.min(hRect.width/vw, hRect.height/vh))||1;
      const visW=hRect.width/scale, visH=hRect.height/scale;
      const offX=(vw-visW)/2, offY=(vh-visH)/2;
      const sx=offX+(vRect.left-hRect.left)/scale;
      const sy=offY+(vRect.top-hRect.top)/scale;
      const sw=vRect.width/scale, sh=vRect.height/scale;
      if(sw>1&&sh>1) renderLiveMask(c,W,H,videoEl,sx,sy,sw,sh,m,st);
    }
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
}

function initMaskOverlays(root){
  $$('canvas[data-maskcv]',root||document).forEach(mountMaskCanvas);
}

function maskTagHTML(v){
  if(!v||!v.maskId) return '';
  const m=MASK_MAP[v.maskId];
  if(!m) return '';
  const locked=!m.free && !isMaskUnlocked(m.id);
  return '<span class="masktag">🎭 '+(locked?'会员道具':'道具遮脸')+'</span>';
}

/* ==================== 人脸自动跟踪（MediaPipe Tasks Vision） ==================== */
const FaceTracker=(function(){
  const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL='https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
  let detector=null, promise=null;
  let frame=0, raw=null, smooth=null, lastGood=0;
  const api={state:'idle'};   /* idle | loading | ready | none | failed */

  api.ensure=function(){
    if(detector){ api.state='ready'; return Promise.resolve(detector); }
    if(promise) return promise;
    if(api.state==='failed') return Promise.reject(new Error('face-tracker-failed'));
    api.state='loading';
    promise=(async()=>{
      try{
        const vision=await import(CDN+'/vision_bundle.mjs');
        const fileset=await vision.FilesetResolver.forVisionTasks(CDN+'/wasm');
        const opts={ runningMode:'VIDEO', minDetectionConfidence:0.5 };
        try{
          detector=await vision.FaceDetector.createFromOptions(fileset,Object.assign({
            baseOptions:{ modelAssetPath:MODEL, delegate:'GPU' }
          },opts));
        }catch(e){
          detector=await vision.FaceDetector.createFromOptions(fileset,Object.assign({
            baseOptions:{ modelAssetPath:MODEL, delegate:'CPU' }
          },opts));
        }
        api.state='ready';
        return detector;
      }catch(err){
        detector=null;
        api.state='failed';
        promise=null;
        throw err;
      }
    })();
    return promise;
  };

  /* 每 3 帧检测一次（≈10fps），其余帧 lerp 0.35 平滑 */
  api.tick=function(video){
    if(!detector) return null;
    const now=performance.now();
    frame++;
    if(frame%3===0 && video && video.readyState>=2 && video.videoWidth){
      try{
        const res=detector.detectForVideo(video,now);
        const list=(res&&res.detections)||[];
        const vw=video.videoWidth, vh=video.videoHeight;
        let best=null, bestScore=-1;
        for(let i=0;i<list.length;i++){
          const bb=list[i].boundingBox;
          if(!bb||!bb.width||!bb.height) continue;
          const cx=(bb.originX+bb.width/2)/vw;
          const cy=(bb.originY+bb.height/2)/vh;
          const area=(bb.width/vw)*(bb.height/vh);
          const bias=1-Math.min(1,Math.hypot(cx-0.5,cy-0.42));
          const score=area*0.72+bias*0.28;
          if(score>bestScore){
            bestScore=score;
            best={x:bb.originX/vw,y:bb.originY/vh,w:bb.width/vw,h:bb.height/vh};
          }
        }
        if(best){ raw=best; lastGood=now; api.state='ready'; }
        else if(now-lastGood>500){ raw=null; api.state='none'; }
      }catch(e){ /* 忽略单帧异常 */ }
    }
    if(raw){
      if(!smooth) smooth={x:raw.x,y:raw.y,w:raw.w,h:raw.h};
      else{
        smooth.x+=(raw.x-smooth.x)*0.35;
        smooth.y+=(raw.y-smooth.y)*0.35;
        smooth.w+=(raw.w-smooth.w)*0.35;
        smooth.h+=(raw.h-smooth.h)*0.35;
      }
      return smooth;
    }
    return null;
  };

  api.reset=function(){ frame=0; raw=null; smooth=null; lastGood=0; };
  api.release=function(){
    try{ if(detector&&detector.close) detector.close(); }catch(e){}
    detector=null; promise=null;
    api.state='idle';
    api.reset();
  };
  return api;
})();

/* ==================== state ==================== */
let role='seeker', city='东莞', cat='全部', q='', feedSort='推荐';
let resume, videos, chats, applications, company, companyJobs;
const tabScroll={};
let savedFeedScroll=0;

function seedIfNeeded(){
  if(LS.get('seeded')) return;
  LS.set('seeded',true);
  LS.set('role','seeker');
  LS.set('city','东莞');
  LS.set('resume',SEED_RESUME);
  LS.set('videos',SEED_VIDEOS);
  LS.set('chats',SEED_CHATS);
  LS.set('applications',[]);
  LS.set('company',SEED_COMPANY);
  LS.set('companyJobs',SEED_COMPANY_JOBS);
  LS.set('unlockedMasks',[]);
}

function loadState(){
  role=LS.get('role','seeker');
  city=LS.get('city','东莞');
  resume=LS.get('resume',SEED_RESUME);
  videos=LS.get('videos',SEED_VIDEOS);
  chats=LS.get('chats',SEED_CHATS);
  applications=LS.get('applications',[]);
  company=LS.get('company',SEED_COMPANY);
  companyJobs=LS.get('companyJobs',SEED_COMPANY_JOBS);
  unlockedMasks=LS.get('unlockedMasks',[]);
  if(!Array.isArray(videos)) videos=[];
  if(!Array.isArray(chats)) chats=[];
  if(!Array.isArray(applications)) applications=[];
  if(!Array.isArray(companyJobs)) companyJobs=[];
  if(!Array.isArray(unlockedMasks)) unlockedMasks=[];
}
const saveVideos=()=>LS.set('videos',videos);
const saveChats=()=>LS.set('chats',chats);
const saveResume=()=>{ LS.set('resume',resume); queueResumeSync(); };
const saveApplications=()=>LS.set('applications',applications);
const saveCompany=()=>LS.set('company',company);
const saveCompanyJobs=()=>LS.set('companyJobs',companyJobs);

async function loadVideoURLs(){
  for(const v of videos){
    if(!v.hasBlob) continue;
    try{
      const b=await idbGet(v.id);
      if(b){ videoURLs[v.id]=URL.createObjectURL(b); }
    }catch(e){ idbOK=false; }
  }
}

/* ==================== derived ==================== */
function allJobs(){
  const extra=companyJobs.filter(j=>j.online!==false);
  return SEED_JOBS.concat(extra);
}
function myVideos(){ return videos.filter(v=>v.mine); }
function hasVideoResume(){ return myVideos().length>0; }
function unreadCount(){ return chats.reduce((n,c)=>n+(c.unread||0),0); }

/* ==================== toast / modal ==================== */
let toastTimer=null;
function toast(msg,icon){
  const t=$('#toast');
  t.innerHTML=(icon?`<span class="tic">${icon}</span>`:'')+esc(msg);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'),1900);
}

/* ---------- 分享链接（/r/{token} 免登录页）---------- */
async function shareResume(){
  if(!(account&&account.token)){
    toast('请先登录','🔒');
    openGate('login',{mandatory:false});
    return;
  }
  try{ await pushResume(); }catch(e){}
  const res=await apiPost('/api/v1/share',{});
  if(!(res.ok&&res.data&&res.data.token)){
    toast('生成分享链接失败，请稍后再试','⚠️');
    return;
  }
  showShareSheet(location.origin+'/r/'+res.data.token);
}
function showShareSheet(url){
  const old=$('#shareSheet'); if(old) old.remove();
  const d=document.createElement('div');
  d.id='shareSheet';
  d.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(12,16,26,.55);display:flex;align-items:flex-end;justify-content:center';
  d.innerHTML='<div style="background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:20px 18px 28px">'
   +'<div style="font-size:16px;font-weight:700;margin-bottom:6px">简历分享链接</div>'
   +'<div style="font-size:12px;color:#8b93a5;line-height:1.6;margin-bottom:14px">对方打开即可看你的简历，不用登录，不显示手机号。</div>'
   +'<input id="shareUrl" readonly value="'+url+'" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #e3e8f0;border-radius:10px;font-size:13px;color:#1b2333"/>'
   +'<div style="display:flex;gap:10px;margin-top:14px">'
   +'<button id="shareCopy" style="flex:1;padding:13px;border:0;border-radius:12px;background:#1B6CFF;color:#fff;font-size:14px;font-weight:600">复制链接</button>'
   +'<button id="shareClose" style="flex:0 0 88px;padding:13px;border:0;border-radius:12px;background:#f0f3f8;color:#475067;font-size:14px">关闭</button>'
   +'</div></div>';
  document.body.appendChild(d);
  $('#shareClose').onclick=function(){ d.remove(); };
  d.addEventListener('click',function(e){ if(e.target===d) d.remove(); });
  $('#shareCopy').onclick=async function(){
    const inp=$('#shareUrl');
    try{ await navigator.clipboard.writeText(url); }
    catch(e){ try{ inp.select(); document.execCommand('copy'); }catch(_){} }
    toast('链接已复制，发给 HR 即可','🔗');
  };
}
function confirmDialog(title,text,okText){
  return new Promise(res=>{
    const m=document.createElement('div');
    m.className='modal-mask';
    m.innerHTML=`<div class="modal"><button class="md-x" data-x="0" aria-label="关闭"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button><div class="mtitle">${esc(title)}</div><div class="mtext">${esc(text)}</div>
      <div class="mbtns"><button class="btn ghost" data-x="0">取消</button><button class="btn primary" data-x="1">${esc(okText||'确定')}</button></div></div>`;
    phone().appendChild(m);
    requestAnimationFrame(()=>m.classList.add('show'));
    m.addEventListener('click',e=>{
      let v=null;
      const b=e.target.closest&&e.target.closest('[data-x]');
      if(b) v=b.dataset.x;
      else if(e.target===m) v='0';
      if(v===null) return;
      m.classList.remove('show');
      setTimeout(()=>m.remove(),220);
      res(v==='1');
    });
  });
}

    /* 浏览器工具栏底色跟随页面背景，避免底部一条纯黑 */
    function syncThemeColor(){
      try{
        const bg=(getComputedStyle(document.documentElement).getPropertyValue('--bg')||'').trim()||'#F4F6FA';
        document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',bg));
      }catch(e){}
    }

    window.__vhToast = function(m,i){ try{ toast(m,i); }catch(e){} };

    /* ==================== 外观主题：浅色 / 深色 / 经典 / 跟随系统 ==================== */
    const THEMES=[{k:'light',n:'浅色'},{k:'dark',n:'深色'},{k:'classic',n:'经典'},{k:'auto',n:'跟随系统'}];
    function themeSaved(){
      const t=LS.get('theme','auto');
      return THEMES.some(x=>x.k===t)?t:'auto';
    }
    function themeEffective(t){
      if(t!=='auto') return t;
      try{ return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'; }catch(e){ return 'light'; }
    }
    function themeLabel(t){
      const f=THEMES.filter(x=>x.k===t)[0];
      return f?f.n:'跟随系统';
    }
    function applyTheme(t,save){
      if(save) LS.set('theme',t);
      const eff=themeEffective(t);
      const c=document.documentElement;
      c.setAttribute('data-theme',t);
      c.classList.toggle('t-dark',eff==='dark');
      c.classList.toggle('t-classic',eff==='classic');
      c.style.colorScheme=(eff==='dark')?'dark':'light';
      document.querySelectorAll('[data-theme-pick]').forEach(b=>b.classList.toggle('on',b.dataset.themePick===t));
      setTimeout(syncThemeColor,20);
    }
    function themeBarHTML(){
      const cur=themeSaved();
      return '<div class="card pad"><div class="secttl">外观</div>'
        +'<div class="themebar">'
        +THEMES.map(t=>'<button class="themechip'+(t.k===cur?' on':'')+'" data-theme-pick="'+t.k+'">'+t.n+'</button>').join('')
        +'</div></div>';
    }

    /* ==================== 显示：字体大小 / 背景色 ==================== */
    const FSS=[{k:'s',n:'小'},{k:'m',n:'标准'},{k:'l',n:'大'},{k:'xl',n:'特大'}];
    const FSV={s:0.9,m:1,l:1.08,xl:1.16};
    const BGS=[
      {k:'default',n:'默认',c:'#F4F6FA',d:'#0F1216',cc:'#F5F0E6'},
      {k:'warm',n:'米白',c:'#FAF5EA',d:'#14110B',cc:'#FBF2DE'},
      {k:'blue',n:'淡蓝',c:'#EDF3FE',d:'#0B1220',cc:'#EEF2FB'},
      {k:'green',n:'淡绿',c:'#EDF7EF',d:'#0C1512',cc:'#F1F6EC'},
      {k:'gray',n:'浅灰',c:'#EFF1F4',d:'#12151A',cc:'#F2F0EA'}
    ];
    function fsSaved(){ const v=LS.get('fs','m'); return FSV[v]?v:'m'; }
    function bgSaved(){ const v=LS.get('bg','default'); return BGS.some(x=>x.k===v)?v:'default'; }
    function applyFS(k,save){
      const key=FSV[k]?k:'m';
      if(save) LS.set('fs',key);
      document.documentElement.style.setProperty('--fs',String(FSV[key]));
      document.querySelectorAll('[data-fs-pick]').forEach(b=>b.classList.toggle('on',b.dataset.fsPick===key));
    }
    function applyBG(k,save){
      const key=BGS.some(x=>x.k===k)?k:'default';
      if(save) LS.set('bg',key);
      const c=document.documentElement;
      if(key==='default') c.removeAttribute('data-bg'); else c.setAttribute('data-bg',key);
      document.querySelectorAll('[data-bg-pick]').forEach(b=>b.classList.toggle('on',b.dataset.bgPick===key));
      setTimeout(syncThemeColor,20);
    }
    function displaySettingsHTML(){
      const f=fsSaved(), b=bgSaved();
      const eff=(document.documentElement.classList.contains('t-dark')?'d':(document.documentElement.classList.contains('t-classic')?'cc':'c'));
      return '<div class="card pad"><div class="secttl">显示</div>'
        +'<div class="setrow"><span class="setlb">字体大小</span><div class="fsseg">'
        +FSS.map(x=>'<button class="segbtn'+(x.k===f?' on':'')+'" data-fs-pick="'+x.k+'">'+x.n+'</button>').join('')
        +'</div></div>'
        +'<div class="setrow"><span class="setlb">背景色</span><div class="bgdots">'
        +BGS.map(x=>'<button class="bgdot'+(x.k===b?' on':'')+'" data-bg-pick="'+x.k+'" aria-label="'+x.n+'" title="'+x.n+'" style="background:'+x[eff]+'"></button>').join('')
        +'</div></div>'
        +'<div class="sethint">字号和背景色只对这台手机生效，换设备各自记住。</div>'
        +'</div>';
    }
    document.addEventListener('click',e=>{
      const fb=e.target.closest&&e.target.closest('[data-fs-pick]');
      if(fb){ applyFS(fb.dataset.fsPick,true); toast('字体大小已调整','🔤'); return; }
      const bb=e.target.closest&&e.target.closest('[data-bg-pick]');
      if(bb){ applyBG(bb.dataset.bgPick,true); toast('背景色已更换','🎨'); return; }
    });
    applyFS(fsSaved(),false);
    applyBG(bgSaved(),false);
    document.addEventListener('click',e=>{
      const b=e.target.closest&&e.target.closest('[data-theme-pick]');
      if(!b) return;
      const k=b.dataset.themePick;
      applyTheme(k,true);
      toast('已切换到「'+themeLabel(k)+'」','🎨');
    });
    try{
      const mq=matchMedia('(prefers-color-scheme: dark)');
      const onSys=()=>{ if(themeSaved()==='auto') applyTheme('auto'); setTimeout(syncThemeColor,30); };
      if(mq.addEventListener) mq.addEventListener('change',onSys);
      else if(mq.addListener) mq.addListener(onSys);
    }catch(e){}
    applyTheme(themeSaved());

    /* ==================== page stack ==================== */
const pageStack=[];
const pagesEl=()=>$('#pagestack');

function pushPage(opts){
  const el=document.createElement('div');
  el.className='subpage'+(opts.full?' dark':'')+(opts.cls?' '+opts.cls:'');
  el.innerHTML=
    (opts.full?'':`<header class="subhd"><button class="iconbtn" data-act="back">${I.back}</button><h1>${esc(opts.title||'')}</h1><div class="hdspacer"></div></header>`)
    +`<div class="subbody">${opts.html||''}</div>`
    +(opts.bar?`<div class="subbar">${opts.bar}</div>`:'');
  pagesEl().appendChild(el);
  void el.offsetWidth;
  el.classList.add('active');
      pageStack.push({el,onClose:opts.onClose});
      syncThemeColor();
      const pwaTip=document.getElementById('pwaTip');
      if(pwaTip) pwaTip.style.display='none';
      pushHist();
  if(opts.onMount) opts.onMount(el);
  return el;
}
function popPage(silent){
  const p=pageStack.pop();
  if(!p) return;
  if(!silent) dropHist();
  if(typeof p.onClose==='function'){ try{p.onClose();}catch(e){} }
      p.el.classList.remove('active');
      setTimeout(()=>{ if(p.el.parentNode) p.el.remove(); },260);
      if(!pageStack.length){
        syncThemeColor();
        const pwaTip=document.getElementById('pwaTip');
        if(pwaTip) pwaTip.style.display='';
      }
}

/* ==================== tabs ==================== */
const TABS=[
  {id:'jobs',label:'职位',icon:I.briefcase},
  {id:'msg',label:'消息',icon:I.chat},
  {id:'me',label:'我的',icon:I.user}
];
let currentTab='jobs';

function renderTabbar(){
  const un=unreadCount();
  $('#tabbar').innerHTML=TABS.map(t=>`
    <button class="tabbtn ${t.id===currentTab?'on':''}" data-act="tab" data-tab="${t.id}">
      ${t.icon}<span>${t.label}</span>
      ${t.id==='msg'&&un?`<span class="badge-dot">${un>99?'99+':un}</span>`:''}
    </button>`).join('');
}
function switchTab(name){
  const cur=$('.tabpage.active');
  if(cur){
    if(cur.id==='tab-video'){
      const f=cur.querySelector('.feed'); if(f) savedFeedScroll=f.scrollTop;
    } else tabScroll[cur.id]=cur.scrollTop;
  }
  currentTab=name;
  $$('.tabpage').forEach(p=>p.classList.toggle('active',p.id==='tab-'+name));
  const nx=$('#tab-'+name);
  if(nx){
    if(name==='video'){
      const f=nx.querySelector('.feed');
      if(f){ f.scrollTop=savedFeedScroll; setupFeedObserver(); }
    } else if(tabScroll[nx.id]!=null){
      nx.scrollTop=tabScroll[nx.id];
    }
  }
  renderTabbar();
}

/* ==================== 职位页 ==================== */
function renderJobs(){
  const el=$('#tab-jobs');
  el.innerHTML=`
    <div class="jobs-hd">
      <div class="hd-row">
        <div class="logo"><i>V</i>视频招聘站</div>
        <button class="rolechip" data-act="switchRole">${role==='seeker'?'求职者':'企业'}${I.down}</button>
      </div>
      <div class="searchbox">${I.search}<input id="jobSearch" type="search" placeholder="搜索职位 / 公司 / 城市" value="${esc(q)}"></div>
      <div class="chips" id="cityChips">
        ${CITIES.map(c=>`<button class="chip ${c===city?'on':''}" data-act="setCity" data-city="${c}">${c}</button>`).join('')}
      </div>
      <div class="chips" id="catChips">
        ${CATS.map(c=>`<button class="chip ${c===cat?'on':''}" data-act="setCat" data-cat="${c}">${c}</button>`).join('')}
      </div>
    </div>
    <button class="cta" data-act="openRecorder">
      <div class="cta-ic">${I.camera}</div>
      <div class="cta-tx"><b>拍一段 60 秒视频，让 HR 直接看见你</b><span>视频简历优先推荐给招聘方 →</span></div>
    </button>
    ${loginBanner()}
    ${unverifiedBanner()}
    <div id="jobList"></div>
    <div style="height:16px"></div>
  `;
  const inp=$('#jobSearch',el);
  inp.addEventListener('input',()=>{ q=inp.value.trim(); renderJobList(); });
  renderJobList();
}

function renderJobList(){
  const list=$('#jobList');
  if(!list) return;
  const kw=q.toLowerCase();
  const items=allJobs().filter(j=>{
    if(kw){
      const s=(j.title+' '+j.company+' '+j.city+' '+j.cat+' '+(j.tags||[]).join(' ')).toLowerCase();
      if(s.indexOf(kw)<0) return false;
    } else {
      if(j.city!==city) return false;
    }
    if(cat!=='全部' && j.cat!==cat) return false;
    return true;
  });

  if(!items.length){
    list.innerHTML=`<div class="empty">
      <div class="eic">${I.search}</div>
      <p>没有找到匹配的职位<br>换个城市或关键词试试</p>
      <button class="btn ghost" data-act="resetFilters">重置筛选</button>
    </div>`;
    return;
  }
  const VICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 10.5l4.5-2.6v8.2L15 13.5"/><rect x="3" y="6" width="12" height="12" rx="2.5"/></svg>';
  list.innerHTML=items.map(j=>`
    <button class="jobcard" data-act="openJob" data-id="${j.id}">
      <div class="jc-r1">
        <h3 class="jc-title">${esc(j.title)}</h3>
        <div class="jc-salary">${esc(j.salary)}</div>
      </div>
      <div class="jc-comp">
        <b>${esc(j.company)}</b>
        ${j.videoPriority?`<span class="jc-vtag">${VICON}视频优先</span>`:''}
      </div>
      <div class="jc-meta">
        <span>${esc(j.city)}</span><span>${esc(j.exp)}</span><span>${esc(j.edu)}</span>
        ${(j.tags&&j.tags.length?j.tags.slice(0,2):[]).map(t=>`<span class="jc-tag">${esc(t)}</span>`).join('')}
      </div>
    </button>`).join('');
}

/* ==================== 视频流 ==================== */
function vcardHTML(v){
  const url=videoURLs[v.id];
  const media=url
    ? `<video class="vvid" src="${url}" playsinline muted loop preload="auto"></video>`
    : `<div class="vph" style="background:${v.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'}">
         <div class="vph-ava">${esc((v.name||'·').charAt(0))}</div>
         <div class="vph-row">${I.userO}<span>视频自我介绍</span></div>
       </div>`;
  const domMask=(v.maskId && !v.maskBaked)?maskOverlayHTML(v):'';
  const tag=maskTagHTML(v);
  return `<div class="vcard" data-id="${v.id}">
    ${media}
    ${domMask}
    <div class="vshade"></div>
    <div class="vinfo">
      ${tag?`<div>${tag}</div>`:''}
      <div class="vname">
        ${esc(v.anonymous?'匿名用户':v.name)}
        ${v.mine?'<span class="mebadge">我</span>':''}
        ${v.status==='审核中'?'<span class="pendbadge">审核中</span>':''}
      </div>
      <div class="vintro">${esc(v.intro||v.title||'')}</div>
      <div class="vmeta">${esc(v.expectRole)} · ${esc(v.exp)} · ${esc(v.city)} · ${esc(v.salary)}</div>
    </div>
    <div class="vactions">
      <button class="vact ${v.liked?'liked':''}" data-act="like" data-id="${v.id}">${v.liked?I.heartF:I.heart}<span>${v.likes||0}</span></button>
      <button class="vact" data-act="dm" data-id="${v.id}">${I.chat}<span>私信</span></button>
      <button class="vact" data-act="candProfile" data-id="${v.id}">${I.user}<span>资料</span></button>
      <button class="vact ${v.fav?'liked':''}" data-act="fav" data-id="${v.id}">${v.fav?I.starF:I.star}<span>收藏</span></button>
    </div>
    ${url?`<button class="mutebtn" data-act="mute" data-id="${v.id}">${I.speaker}</button>`:''}
  </div>`;
}

function renderFeed(){
  const el=$('#tab-video');
  let list=videos.slice();
  if(feedSort==='最新') list.sort((a,b)=>(b.ts||0)-(a.ts||0));
  else list.sort((a,b)=>(b.mine?1:0)-(a.mine?1:0)||((b.likes||0)-(a.likes||0)));

  el.innerHTML=`
    <div class="feed-top">
      <button class="btn ghost" style="padding:6px 10px;font-size:calc(11.5px*var(--fs,1));border-radius:9px;margin-right:8px" data-act="tab" data-tab="me">返回</button>
      <div class="seg">
        <button class="${feedSort==='推荐'?'on':''}" data-act="feedSort" data-sort="推荐">推荐</button>
        <button class="${feedSort==='最新'?'on':''}" data-act="feedSort" data-sort="最新">最新</button>
      </div>
      <div class="rolehint">${role==='seeker'?'求职者视角':'企业视角'}</div>
    </div>
    <div class="feed" id="feed">
      ${list.length?list.map(vcardHTML).join(''):`<div class="vcard"><div class="vph" style="background:#22262e">
         <div class="vph-row">${I.userO}<span>还没有视频简历</span></div></div></div>`}
    </div>`;
  initMaskOverlays(el);
  setupFeedObserver();
}

let feedObserver=null;
function setupFeedObserver(){
  if(feedObserver){ feedObserver.disconnect(); feedObserver=null; }
  const feed=$('#feed');
  if(!feed) return;
  const cards=$$('.vcard',feed);
  if(!('IntersectionObserver' in window)){
    const v=feed.querySelector('video'); if(v) v.play().catch(()=>{});
    return;
  }
  feedObserver=new IntersectionObserver(entries=>{
    entries.forEach(en=>{
      const vid=en.target.querySelector('video');
      if(!vid) return;
      if(en.isIntersecting && en.intersectionRatio>0.6){
        vid.play().catch(()=>{});
      } else {
        vid.pause();
      }
    });
  },{root:feed,threshold:[0,0.6,0.9]});
  cards.forEach(c=>feedObserver.observe(c));
}

/* ==================== 消息 ==================== */
function lastMsg(c){
  const m=c.msgs&&c.msgs.length?c.msgs[c.msgs.length-1]:null;
  if(!m) return '暂无消息';
  if(m.card) return '[视频简历]';
  return m.text;
}
function renderMsg(){
  const el=$('#tab-msg');
  el.innerHTML=`
    <div class="pghead">消息</div>
    <div class="chatlist">
      ${chats.length?chats.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).map(c=>`
        <button class="chatrow" data-act="openChat" data-id="${c.id}">
          <div class="cavatar" style="background:${c.color||'#1B6CFF'}">${esc(c.avatar||c.name.charAt(0))}</div>
          <div class="cbody">
            <div class="crow"><span class="cname">${esc(c.name)}</span><span class="ctime">${fmtTime(c.ts)}</span></div>
            <div class="csub">${esc(lastMsg(c))}</div>
          </div>
          ${c.unread?`<span class="badge">${c.unread}</span>`:''}
        </button>`).join(''):`<div class="empty"><div class="eic">${I.chat}</div><p>还没有会话</p></div>`}
    </div>`;
}

function openChat(id){
  const c=chats.find(x=>x.id===id);
  if(!c) return;
  c.unread=0; saveChats(); renderMsg(); renderTabbar();

  const el=pushPage({
    title:c.name,
    html:`<div class="chatbody" id="chatBody">${chatMsgsHTML(c)}</div>`,
    bar:`<div class="chatbar">
        <input id="chatInput" type="text" placeholder="发消息…" autocomplete="off">
        <button class="sendbtn" data-act="sendMsg" data-id="${c.id}">${I.send}</button>
      </div>`,
    onMount:root=>{
      const body=$('#chatBody',root);
      body.scrollTop=body.scrollHeight;
      const inp=$('#chatInput',root);
      inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); doSend(c.id); } });
    }
  });
  el.dataset.chatid=id;
}
function chatMsgsHTML(c){
  return c.msgs.map(m=>{
    const me=m.from==='me';
    if(m.card){
      return `<div class="bubble-row ${me?'me':''}">
        <div class="bub-ava" style="background:${me?'#1B6CFF':'#8B5CF6'}">${me?esc((resume.name||'我').charAt(0)):'V'}</div>
        <div class="bub" style="padding:0;overflow:hidden;background:${me?'#1B6CFF':'#fff'}">
          <div style="display:flex;gap:10px;align-items:center;padding:10px 12px">
            <div style="width:44px;height:56px;border-radius:9px;background:${m.card.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'};display:grid;place-items:center;color:#fff;font-weight:800">${esc((m.card.name||'·').charAt(0))}</div>
            <div style="text-align:left">
              <div style="font-size:calc(11.5px*var(--fs,1));font-weight:700;color:${me?'#fff':'#111'}">${esc(m.card.title||'视频自我介绍')}</div>
              <div style="font-size:calc(10px*var(--fs,1));color:${me?'rgba(255,255,255,.75)':'#999'};margin-top:3px">${m.card.duration||0}秒 · 点击查看</div>
            </div>
          </div>
        </div>
      </div>`;
    }
    return `<div class="bubble-row ${me?'me':''}">
      <div class="bub-ava" style="background:${me?'#1B6CFF':(c.color||'#8B5CF6')}">${me?esc((resume.name||'我').charAt(0)):esc(c.avatar||c.name.charAt(0))}</div>
      <div class="bub">${esc(m.text)}</div>
    </div>`;
  }).join('');
}
function doSend(cid){
  const inp=$('#chatInput');
  if(!inp) return;
  const txt=inp.value.trim();
  if(!txt) return;
  const c=chats.find(x=>x.id===cid);
  if(!c) return;
  c.msgs.push({from:'me',text:txt,t:Date.now()});
  c.ts=Date.now();
  saveChats();
  inp.value='';
  const body=$('#chatBody');
  if(body){ body.innerHTML=chatMsgsHTML(c); body.scrollTop=body.scrollHeight; }
  renderMsg();
  // 模拟对方回一条
  setTimeout(()=>{
    if(!document.body.contains($('#chatBody'))) return;
    c.msgs.push({from:'them',text:'收到，我这边看一下，稍后回复你～',t:Date.now()});
    c.ts=Date.now(); saveChats();
    const b=$('#chatBody');
    if(b){ b.innerHTML=chatMsgsHTML(c); b.scrollTop=b.scrollHeight; }
    renderMsg();
  },1400);
}

/* ==================== 我的 ==================== */
function completeness(){
  let pct=0;
  if(hasVideoResume()) pct+=60;
  const fields=[resume.name,resume.gender,resume.birth,resume.phone,resume.city,resume.expectRole,resume.expectSalary];
  let filled=fields.filter(x=>x&&String(x).trim()).length;
  if(resume.works&&resume.works.length) filled++;
  if(resume.edus&&resume.edus.length) filled++;
  if(resume.skills&&resume.skills.length) filled++;
  const total=10;
  pct+=Math.round(filled/total*40);
  return Math.min(100,pct);
}

function renderMe(){
  const el=$('#tab-me');
  if(role==='seeker') renderMeSeeker(el); else renderMeCompany(el);
}

function renderMeSeeker(el){
  const pct=completeness();
  const myv=myVideos();
  const circ=2*Math.PI*24;
  el.innerHTML=`
    ${loginBanner()}
    <div class="mehero">
      <div class="meavatar">${esc((resume.name||'我').charAt(0))}</div>
      <div class="men">
        <div class="mename">${esc(resume.name||'未填写姓名')}${isSeekerVerified()?'<span class="ag-badge ok">'+(seekerAuth&&seekerAuth.provider==='aliyun'?'已实名 · 权威核验':'已实名')+'</span>':'<span class="ag-badge no">未实名</span>'}</div>
        <div class="merole">期望：${esc(resume.expectRole||'未填写')} · ${esc(resume.expectSalary||'面议')}</div>
      </div>
      <div class="ringwrap">
        <svg viewBox="0 0 58 58">
          <circle cx="29" cy="29" r="24" fill="none" stroke="#E9EDF5" stroke-width="4.5"/>
          <circle cx="29" cy="29" r="24" fill="none" stroke="#1857D6" stroke-width="4.5" stroke-linecap="round"
            stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ*(1-pct/100)).toFixed(1)}"/>
        </svg>
        <div class="rpct"><b>${pct}%</b><i>完整度</i></div>
      </div>
    </div>

    <div class="mebody">
      <div class="card pad">
        <div class="secttl">我的视频简历
          <button class="btn ghost" style="padding:6px 12px;font-size:calc(11px*var(--fs,1));border-radius:9px" data-act="openRecorder">+ 录制</button>
        </div>
        ${myv.length?myv.map(v=>`
          <div class="myvid">
            <div class="myvid-thumb" data-act="playMyVideo" data-id="${v.id}" style="background:${v.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'}">
              ${videoURLs[v.id]?`<video src="${videoURLs[v.id]}#t=0.1" muted playsinline preload="metadata"></video>`:`<span>${esc((v.name||'我').charAt(0))}</span>`}
              <i class="playicon">${I.play}</i>
            </div>
            <div class="myvid-body">
              <div class="myvid-title">${esc(v.title||'我的视频自我介绍')}</div>
              <div class="myvid-meta">${v.duration||0} 秒 · ${esc(v.expectRole||'')} · ${fmtDate(v.ts)}${v.maskId?' · 🎭 道具遮脸':''}</div>
              <span class="statusbadge ${v.status==='已通过'?'ok':'pending'}">${esc(v.status)}</span>
            </div>
                <button class="btn ghost" style="padding:6px 12px;font-size:calc(10.5px*var(--fs,1));border-radius:9px;flex:0 0 auto" data-act="updateMyVideo" data-id="${v.id}">更新</button>
          </div>`).join(''):`
          <div class="empty" style="padding:20px 10px 10px">
            <div class="eic">${I.video}</div>
            <p>还没有视频简历<br>录一段 60 秒视频，投递成功率提升 3 倍</p>
            <button class="btn primary" data-act="openRecorder">立即录制</button>
          </div>`}
      </div>

      <div class="card pad">
        <div class="secttl">文字简历</div>
        <button class="rowline" data-act="openResumeEdit">
          <span class="rl">${I.file}编辑简历资料</span><span class="chev">${I.chev}</span>
        </button>
        <button class="rowline" data-act="previewResume">
          <span class="rl">${I.user}预览简历</span><span class="chev">${I.chev}</span>
        </button>
        <button class="rowline" data-act="shareResume">
          <span class="rl">🔗 分享简历链接（免登录查看）</span><span class="chev">${I.chev}</span>
        </button>
        <button class="rowline" data-act="tab" data-tab="video">
          <span class="rl">${I.video}看视频简历</span><span class="chev">${I.chev}</span>
        </button>
        <button class="rowline" data-act="openApplications">
          <span class="rl">${I.briefcase}我的投递 (${applications.length})</span><span class="chev">${I.chev}</span>
        </button>
      </div>

      <div class="card pad">
        <button class="rowline" data-act="openMasks" style="border-bottom:0">
          <span class="rl">${I.star}我的道具</span>
          <span style="display:flex;align-items:center;gap:6px;font-size:calc(11px*var(--fs,1));color:#999">
            共 ${MASKS.length-1} 种<span class="chev">${I.chev}</span>
          </span>
        </button>
      </div>

      <div class="card pad">
        <button class="rowline" data-act="openAuthCenter" style="border-bottom:0">
          <span class="rl">${I.user}账号与实名认证</span>
          <span style="display:flex;align-items:center;gap:6px;font-size:calc(11px*var(--fs,1));color:#999">${isSeekerVerified()?'<span class="ag-badge ok">'+(seekerAuth&&seekerAuth.provider==='aliyun'?'已实名 · 权威核验':'已实名')+'</span>':'<span class="ag-badge no">待认证</span>'}${I.chev}</span>
        </button>
      </div>

      <div class="card pad">
        <button class="rowline" data-act="switchRole" style="border-bottom:0">
          <span class="rl">${I.building}切换到企业端</span><span class="chev">${I.chev}</span>
        </button>
      </div>

      ${themeBarHTML()}
      ${displaySettingsHTML()}
      <div style="text-align:center;font-size:calc(10px*var(--fs,1));color:#B9BFCC;padding:6px 0 10px">VideoHire · 实名版 v1.7</div>
    </div>`;
}

function renderMeCompany(el){
  const received=videos.slice(0,8);
  el.innerHTML=`
    <div class="mehero" style="background:linear-gradient(135deg,#1F2A44,#3B4F7A)">
      <div class="meavatar" style="border-radius:16px">${esc(company.name.charAt(0))}</div>
      <div class="men">
        <div class="mename" style="font-size:calc(14.5px*var(--fs,1))">${esc(company.name)}${isCompanyVerified()?'<span class="ag-badge ok">已认证</span>':'<span class="ag-badge no">未认证</span>'}</div>
        <div class="merole">${esc(company.industry)} · ${esc(company.size)}</div>
      </div>
    </div>

    <div class="co-stats">
      <div class="co-stat"><b>${companyJobs.filter(j=>j.online!==false).length}</b><span>在线职位</span></div>
      <div class="co-stat"><b>${received.length}</b><span>收到视频简历</span></div>
      <div class="co-stat"><b>${applications.length}</b><span>收到投递</span></div>
    </div>

    <div class="mebody">
      <div class="card pad">
        <div class="secttl">公司信息</div>
        <div class="field"><label>公司名称</label><input class="input" data-co="name" value="${esc(company.name)}"></div>
        <div class="row2">
          <div class="field"><label>行业</label><input class="input" data-co="industry" data-combo="industry" value="${esc(company.industry)}" placeholder="选择或输入行业"></div>
          <div class="field"><label>规模</label><input class="input" data-co="size" value="${esc(company.size)}"></div>
        </div>
        <div class="field" style="margin-bottom:0"><label>公司简介</label><textarea class="input" data-co="intro">${esc(company.intro)}</textarea></div>
      </div>

      <div class="card pad">
        <div class="secttl">我的职位
          <button class="btn ghost" style="padding:6px 12px;font-size:calc(11px*var(--fs,1));border-radius:9px" data-act="publishJob">+ 发布</button>
        </div>
        ${companyJobs.length?companyJobs.map(j=>`
          <div class="myvid" style="align-items:flex-start">
            <div class="myvid-body">
              <div class="myvid-title">${esc(j.title)}</div>
              <div class="myvid-meta">${esc(j.salary)} · ${esc(j.city)} · ${esc(j.exp)}</div>
              <span class="statusbadge ${j.online!==false?'ok':'no'}">${j.online!==false?'在线':'已下线'}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">
              <button class="btn ghost" style="padding:6px 10px;font-size:calc(10.5px*var(--fs,1));border-radius:8px" data-act="toggleJob" data-id="${j.id}">${j.online!==false?'下线':'上线'}</button>
              <button class="btn danger" style="padding:6px 10px;font-size:calc(10.5px*var(--fs,1));border-radius:8px" data-act="delJob" data-id="${j.id}">删除</button>
            </div>
          </div>`).join(''):`<div class="empty" style="padding:16px 0"><p>还没有发布职位</p></div>`}
      </div>

      <div class="card pad">
        <div class="secttl">收到的视频简历</div>
        ${received.length?received.map(v=>`
          <button class="myvid" data-act="coViewVideo" data-id="${v.id}" style="border:0;background:none;width:100%;text-align:left;align-items:center">
            <div class="myvid-thumb" style="background:${v.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'}">
              ${videoURLs[v.id]?`<video src="${videoURLs[v.id]}#t=0.1" muted playsinline preload="metadata"></video>`:`<span>${esc((v.name||'·').charAt(0))}</span>`}
              <i class="playicon">${I.play}</i>
            </div>
            <div class="myvid-body">
              <div class="myvid-title">${esc(v.anonymous?'匿名用户':v.name)}</div>
              <div class="myvid-meta">${esc(v.expectRole)} · ${v.duration||0}秒${v.maskId?' · 🎭':''}</div>
              <span class="statusbadge ${v.coStatus==='已通过'?'ok':(v.coStatus==='不合适'?'no':'pending')}">${esc(v.coStatus||'待查看')}</span>
            </div>
            <span class="chev" style="color:#C6CBD6">${I.chev}</span>
          </button>`).join(''):`<div class="empty" style="padding:16px 0"><p>暂时还没有收到视频简历</p></div>`}
      </div>

      <div class="card pad">
        <button class="rowline" data-act="openAuthCenter" style="border-bottom:0">
          <span class="rl">${I.user}账号与实名认证</span>
          <span style="display:flex;align-items:center;gap:6px;font-size:calc(11px*var(--fs,1));color:#999">${isCompanyVerified()?'<span class="ag-badge ok">已认证</span>':'<span class="ag-badge no">待认证</span>'}${I.chev}</span>
        </button>
        <button class="rowline" data-act="switchRole" style="border-bottom:0">
          <span class="rl">${I.briefcase}切换到求职端</span><span class="chev">${I.chev}</span>
        </button>
      </div>

      <div class="card pad">
        <div class="secttl">小贴士</div>
        <div style="font-size:calc(11px*var(--fs,1));color:#666;line-height:1.8">
          · 视频简历的查看率比纯文字简历高 <b style="color:#1B6CFF">3.2 倍</b><br>
          · 建议在 24 小时内回复候选人，转化更高<br>
          · 主动打招呼时可附上岗位亮点与薪资范围
        </div>
      </div>

      <div class="card pad">
        <button class="rowline" data-act="switchRole" style="border-bottom:0">
          <span class="rl">${I.user}切换到求职者端</span><span class="chev">${I.chev}</span>
        </button>
      </div>

      ${themeBarHTML()}
      ${displaySettingsHTML()}
      <div style="text-align:center;font-size:calc(10px*var(--fs,1));color:#B9BFCC;padding:6px 0 10px">VideoHire · 实名版 v1.7</div>
    </div>`;
  wireCombos(el);
}

/* ==================== 道具缩略预览 ==================== */
function drawMaskThumb(cv,m){
  if(!m||!cv) return;
  const W=cv.width, H=cv.height;
  const c=cv.getContext('2d');
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,W,H);
  c.save();
  if(m.type==='none'){
    c.strokeStyle='rgba(255,255,255,.75)'; c.lineWidth=3;
    circlePath(c,W/2,H/2,W*0.3); c.stroke();
    c.beginPath(); c.moveTo(W*0.29,H*0.71); c.lineTo(W*0.71,H*0.29); c.stroke();
    c.restore(); return;
  }
  if(m.type==='pixel'){
    const n=6, cell=W/n;
    for(let y=0;y<n;y++){
      for(let x=0;x<n;x++){
        const v=((x*7+y*13)%9)/9;
        const g=Math.round(88+v*112);
        c.fillStyle='rgb('+g+','+g+','+(g+10)+')';
        c.fillRect(x*cell,y*cell,cell,cell);
      }
    }
    c.restore(); return;
  }
  if(m.type==='blur'){
    try{
      const g=c.createLinearGradient(0,0,W,H);
      g.addColorStop(0,'#8fa3c8'); g.addColorStop(.5,'#c9b6d8'); g.addColorStop(1,'#7f8ea8');
      c.fillStyle=g; c.fillRect(0,0,W,H);
      if(typeof c.filter==='string'){
        c.filter='blur(7px)';
        c.fillStyle='rgba(255,255,255,.55)'; circlePath(c,W*0.4,H*0.42,W*0.2); c.fill();
        c.fillStyle='rgba(40,40,60,.4)'; circlePath(c,W*0.62,H*0.58,W*0.17); c.fill();
        c.filter='none';
      }
    }catch(e){}
    c.restore(); return;
  }
  c.translate(W/2,H/2);
  const bw=W*0.84, bh=Math.max(8,bw*(m.aspect||1));
  if(m.type==='bar'){
    c.fillStyle='#0b0d11';
    roundRectPath(c,-bw/2,-bh/2,bw,bh,Math.min(bh*0.18,8));
    c.fill();
  }else if(m.type==='solid'){
    c.fillStyle=m.color||'#3B4152';
    roundRectPath(c,-bw/2,-bh/2,bw,bh,Math.min(bw,bh)*0.28);
    c.fill();
  }else if(m.type==='vector' && ARTS[m.art]){
    c.transform(bw/100,0,0,bh/100,-bw/2,-bh/2);
    ARTS[m.art](c);
  }
  c.restore();
}

/* ==================== 我的道具 ==================== */
function maskItemHTMLFor(m){
  const un=isMaskUnlocked(m.id);
  return `<button class="mp-item ${un?'':'lock'}" data-act="tapMask" data-maskid="${m.id}">
    ${(!m.free&&!un)?'<i class="mp-lock">🔒</i>':''}
    <canvas data-thumb="${m.id}" width="80" height="80"></canvas>
    <span class="mp-nm">${esc(m.name)}</span>
    ${!m.free?'<i class="mp-badge">会员</i>':''}
  </button>`;
}
function openMasksPage(){
  const html=`<div class="form">
    <div class="subcard" style="display:flex;align-items:center;justify-content:space-between">
      <div style="font-size:calc(12.5px*var(--fs,1));font-weight:700">遮脸道具</div>
      <div style="font-size:calc(11px*var(--fs,1));color:#999" id="maskStat">共 ${MASKS.length-1} 种</div>
    </div>
    <div class="subcard">
      <div class="mp-grid" style="margin-bottom:0">${MASKS.filter(m=>m.type!=='none').map(maskItemHTMLFor).join('')}</div>
    </div>
    <div class="hint" style="padding:0 4px;margin-top:0">
      道具仅在录制视频简历时使用，默认不遮脸。遮脸效果会被直接合成进视频画面，
      导出、转发以及企业端看到的都是遮脸版本。仅供娱乐 / 隐私保护，请勿用于冒用他人身份。
    </div>
  </div>`;
  pushPage({title:'我的道具',html,onMount:el=>{
    $$('canvas[data-thumb]',el).forEach(cv=>drawMaskThumb(cv,MASK_MAP[cv.dataset.thumb]));
  }});
}

/* ==================== 职位详情 ==================== */
function openJobDetail(id){
  const job=allJobs().find(j=>j.id===id);
  if(!job){ toast('职位不存在'); return; }
  const isCompany=role==='company';
  const applied=applications.some(a=>a.jobId===id);
  const hasV=hasVideoResume();

  const html=`
    <div class="jd-head">
      <h2 class="jd-title">${esc(job.title)}</h2>
      <div class="jd-salary">${esc(job.salary)}</div>
      <div class="jd-company">
        <div class="jd-logo">${esc(job.company.charAt(0))}</div>
        <div>
          <div class="jd-cname">${esc(job.company)}</div>
          <div class="jd-csub">${esc(job.cat)} · ${esc(job.city)} · ${esc(job.edu)}</div>
        </div>
      </div>
      <div class="jd-tags">${(job.tags||[]).map(t=>`<span class="jd-tag">${esc(t)}</span>`).join('')}</div>
    </div>
    <div class="jd-sec"><h3>职位描述</h3><p>${esc(job.desc)}</p></div>
    <div class="jd-sec"><h3>岗位职责</h3><ul>${(job.duties||[]).map(d=>`<li>${esc(d)}</li>`).join('')}</ul></div>
    <div class="jd-sec"><h3>任职要求</h3><ul>${(job.reqs||[]).map(d=>`<li>${esc(d)}</li>`).join('')}</ul></div>
    <div class="jd-sec"><h3>福利待遇</h3><ul>${(job.welfare||[]).map(d=>`<li>${esc(d)}</li>`).join('')}</ul></div>
    <div class="jd-sec">
      <h3>招聘负责人</h3>
      <div class="jd-hr"><div class="ha">${esc(job.hr.charAt(0))}</div>
        <div><div style="font-size:calc(12.5px*var(--fs,1));font-weight:700">${esc(job.hr)}</div>
        <div style="font-size:calc(10.5px*var(--fs,1));color:#999;margin-top:2px">在线 · 平均1小时回复</div></div>
      </div>
    </div>
    <div style="height:10px"></div>
  `;

  let bar;
  if(isCompany){
    bar=`<button class="btn primary block" data-act="editJob" data-id="${id}">编辑职位</button>`;
  }else{
    const label=applied?'已投递':(hasV?'用视频简历投递':'投递简历');
    bar=`<button class="btn primary block" ${applied?'disabled':''} data-act="apply" data-id="${id}">${label}</button>`;
  }
  pushPage({title:'职位详情',html,bar});
}

/* ==================== 投递 ==================== */
function applyJob(id){
  if(!requireSeeker('投递简历')) return;
  const job=allJobs().find(j=>j.id===id);
  if(!job) return;
  if(applications.some(a=>a.jobId===id)){ toast('你已经投递过该职位'); return; }
  const hasV=hasVideoResume();
  const mv=myVideos()[0];
  applications.unshift({
    jobId:id,title:job.title,company:job.company,ts:Date.now(),
    status:'已投递',withVideo:hasV,masked:!!(hasV&&mv&&mv.maskId)
  });
  saveApplications();

  // 写入消息
  let c=chats.find(x=>x.name===job.hr&&x.sub.indexOf(job.company)>=0);
  if(!c){
    c={id:uid('c'),name:job.hr,sub:job.company+' · HR',avatar:job.hr.charAt(0),
       color:'#1B6CFF',unread:1,ts:Date.now(),msgs:[]};
    chats.unshift(c);
  }
  c.msgs.push({from:'me',text:`我投递了「${job.title}」岗位${hasV?'，并附上了视频自我介绍。':'。'}`,t:Date.now()});
  if(hasV){
    const mv=myVideos()[0];
    c.msgs.push({from:'me',card:{name:mv.name,title:mv.title||'我的视频自我介绍',duration:mv.duration,grad:mv.grad},t:Date.now()});
  }
  c.msgs.push({from:'them',text:'收到你的简历，我们会尽快查看并联系你～',t:Date.now()});
  c.ts=Date.now();
  saveChats();
  renderMsg(); renderTabbar();

  popPage();
  setTimeout(()=>{
    toast(hasV?'视频简历投递成功！':'投递成功！','✅');
  },120);
}

/* ==================== 我的投递 ==================== */
function openApplications(){
  const html=applications.length?`
    <div class="form">
      ${applications.map(a=>`
        <button class="card pad" data-act="openJob" data-id="${a.jobId}" style="width:100%;text-align:left;border:0;margin-bottom:10px;display:block">
          <div style="display:flex;justify-content:space-between;gap:10px">
            <div style="font-size:calc(13.5px*var(--fs,1));font-weight:700">${esc(a.title)}</div>
            <span class="statusbadge ${a.status==='邀面试'?'ok':(a.status==='已查看'?'pending':'no')}">${esc(a.status)}</span>
          </div>
          <div style="font-size:calc(11px*var(--fs,1));color:#666;margin-top:6px">${esc(a.company)}</div>
          <div style="font-size:calc(10.5px*var(--fs,1));color:#999;margin-top:6px">投递时间 ${fmtDate(a.ts)} ${a.withVideo?'· 已附视频简历':''}${a.masked?' · 已遮脸':''}</div>
        </button>`).join('')}
    </div>`
    :`<div class="empty">
        <div class="eic">${I.briefcase}</div>
        <p>还没有投递记录<br>去首页看看有没有合适的岗位</p>
        <button class="btn primary" data-act="gotoJobs">去看职位</button>
      </div>`;
  pushPage({title:'我的投递',html});
}

/* ==================== 简历编辑 ==================== */
function openResumeEdit(){
  pushPage({
    title:'编辑文字简历',
    html:`<div class="form" id="rform"></div>`,
    bar:`<button class="btn primary block" data-act="saveResumeDone">保存并返回</button>`,
    onMount:root=>{
      const box=$('#rform',root);
      renderResumeForm(box);
      box.addEventListener('input',e=>{
        const f=e.target.dataset.field;
        if(!f) return;
        setPath(resume,f,e.target.value);
        saveResume();
      });
      box.addEventListener('click',e=>{
        const b=e.target.closest('[data-rf]');
        if(!b) return;
        const act=b.dataset.rf;
        if(act==='addWork'){ resume.works=resume.works||[]; resume.works.push({company:'',position:'',start:'',end:'',desc:''}); saveResume(); renderResumeForm(box); }
        else if(act==='delWork'){ resume.works.splice(+b.dataset.i,1); saveResume(); renderResumeForm(box); }
        else if(act==='addEdu'){ resume.edus=resume.edus||[]; resume.edus.push({school:'',major:'',degree:''}); saveResume(); renderResumeForm(box); }
        else if(act==='delEdu'){ resume.edus.splice(+b.dataset.i,1); saveResume(); renderResumeForm(box); }
        else if(act==='addSkill'){
          const inp=$('#skillInput',box);
          if(inp && inp.value.trim()){
            resume.skills=resume.skills||[];
            resume.skills.push(inp.value.trim());
            inp.value='';
            saveResume(); renderResumeForm(box);
          }
        }
        else if(act==='delSkill'){ resume.skills.splice(+b.dataset.i,1); saveResume(); renderResumeForm(box); }
      });
    }
  });
}
function setPath(obj,path,val){
  const parts=path.split('.');
  let o=obj;
  for(let i=0;i<parts.length-1;i++) o=o[parts[i]];
  o[parts[parts.length-1]]=val;
}
function renderResumeForm(box){
  resume.works=resume.works||[];
  resume.edus=resume.edus||[];
  resume.skills=resume.skills||[];
  box.innerHTML=`
    <div class="subcard">
      <div class="row2">
        <div class="field"><label>姓名</label><input class="input" data-field="name" value="${esc(resume.name)}" placeholder="请输入姓名"></div>
        <div class="field"><label>性别</label>
          <select class="input" data-field="gender">
            <option ${resume.gender==='男'?'selected':''}>男</option>
            <option ${resume.gender==='女'?'selected':''}>女</option>
          </select>
        </div>
      </div>
      <div class="row2">
        <div class="field"><label>出生年份</label><input class="input" type="tel" data-field="birth" value="${esc(resume.birth)}" placeholder="如 1996"></div>
        <div class="field"><label>手机号</label><input class="input" type="tel" data-field="phone" value="${esc(resume.phone)}" placeholder="11 位手机号"></div>
      </div>
      <div class="row2">
        <div class="field"><label>所在城市</label>
          <select class="input" data-field="city">${citySelectHTML(resume.city)}</select>
        </div>
        <div class="field"><label>期望岗位</label>
          <input class="input" data-field="expectRole" data-combo="role" value="${esc(resume.expectRole)}" placeholder="选择或输入岗位">
        </div>
      </div>
      <div class="row2">
        <div class="field"><label>期望行业</label>
          <input class="input" data-field="expectIndustry" data-combo="industry" value="${esc(resume.expectIndustry||'')}" placeholder="选择或输入行业">
        </div>
        <div class="field" style="margin-bottom:0"><label>期望薪资</label><input class="input" data-field="expectSalary" value="${esc(resume.expectSalary)}" placeholder="如 7-10K"></div>
      </div>
    </div>

    <div class="subcard">
      <div class="secttl">工作经历
        <button class="btn ghost" style="padding:6px 12px;font-size:calc(11px*var(--fs,1));border-radius:9px" data-rf="addWork">+ 添加</button>
      </div>
      ${resume.works.map((w,i)=>`
        <div class="entry-block">
          <button class="entry-del" data-rf="delWork" data-i="${i}">${I.close}</button>
          <div class="field"><label>公司名称</label><input class="input" data-field="works.${i}.company" value="${esc(w.company)}"></div>
          <div class="row2">
            <div class="field"><label>职位</label><input class="input" data-field="works.${i}.position" value="${esc(w.position)}"></div>
            <div class="field"><label>起止</label>
              <div class="row2" style="gap:6px">
                <input class="input" data-field="works.${i}.start" value="${esc(w.start)}" placeholder="2020-03">
                <input class="input" data-field="works.${i}.end" value="${esc(w.end)}" placeholder="2023-06">
              </div>
            </div>
          </div>
          <div class="field" style="margin-bottom:0"><label>工作描述</label><textarea class="input" data-field="works.${i}.desc" style="min-height:64px">${esc(w.desc)}</textarea></div>
        </div>`).join('') || '<div style="font-size:calc(11px*var(--fs,1));color:#999">暂无工作经历</div>'}
    </div>

    <div class="subcard">
      <div class="secttl">教育经历
        <button class="btn ghost" style="padding:6px 12px;font-size:calc(11px*var(--fs,1));border-radius:9px" data-rf="addEdu">+ 添加</button>
      </div>
      ${resume.edus.map((e,i)=>`
        <div class="entry-block">
          <button class="entry-del" data-rf="delEdu" data-i="${i}">${I.close}</button>
          <div class="field"><label>学校</label><input class="input" data-field="edus.${i}.school" data-combo="school" value="${esc(e.school)}" placeholder="输入或选择学校"></div>
          <div class="row2">
            <div class="field" style="margin-bottom:0"><label>专业</label><input class="input" data-field="edus.${i}.major" value="${esc(e.major)}"></div>
            <div class="field" style="margin-bottom:0"><label>学历</label>
              <select class="input" data-field="edus.${i}.degree">
                ${['初中','高中/中专','大专','本科','硕士'].map(d=>`<option ${d===e.degree?'selected':''}>${d}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>`).join('') || '<div style="font-size:calc(11px*var(--fs,1));color:#999">暂无教育经历</div>'}
    </div>

    <div class="subcard">
      <div class="secttl">技能标签</div>
      <div class="row2">
        <input class="input" id="skillInput" placeholder="如 数控车床 / 叉车证">
        <button class="btn ghost" style="flex:0 0 auto;padding:0 16px" data-rf="addSkill">添加</button>
      </div>
      <div class="skillchips">
        ${resume.skills.map((s,i)=>`<span class="skillchip">${esc(s)}<button data-rf="delSkill" data-i="${i}">×</button></span>`).join('')}
      </div>
    </div>
  `;
  wireCombos(box);
}

/* ==================== 简历预览 ==================== */
function openResumePreview(){
  const mv=myVideos()[0];
  const url=mv?videoURLs[mv.id]:null;
  const html=`
    <div class="rprev">
      ${mv?`<div class="rprev-video">
        ${url?`<video src="${url}" controls playsinline></video>`
             :`<div class="vph" style="background:${mv.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'}">
                 <div class="vph-ava" style="width:80px;height:80px;font-size:calc(30.5px*var(--fs,1))">${esc((mv.name||'我').charAt(0))}</div>
                 <div class="vph-row">${I.userO}<span>视频自我介绍</span></div>
               </div>`}
      </div>`:''}

      <div class="rprev-hd">
        <div class="rprev-ava">${esc((resume.name||'我').charAt(0))}</div>
        <div>
          <div class="pv-name">${esc(resume.name||'未填写')}</div>
          <div class="pv-sub">${esc(resume.gender||'')} · ${resume.birth?esc(resume.birth)+'年':''} · ${esc(resume.city||'')}</div>
        </div>
      </div>

      <div class="subcard">
        <div class="pv-sec"><h4>求职意向</h4>
          <div class="pv-item"><div class="t1">${esc(resume.expectRole||'未填写')}</div>
          <div class="t2">期望薪资 ${esc(resume.expectSalary||'面议')} · ${esc(resume.city||'')}</div></div>
        </div>
        <div class="pv-sec"><h4>联系方式</h4>
          <div class="pv-item"><div class="t1">${esc(resume.phone||'未填写')}</div></div>
        </div>
        <div class="pv-sec"><h4>工作经历</h4>
          ${(resume.works||[]).length?resume.works.map(w=>`
            <div class="pv-item">
              <div class="t1">${esc(w.company||'')}</div>
              <div class="t2">${esc(w.position||'')} · ${esc(w.start||'')} ~ ${esc(w.end||'')}</div>
              ${w.desc?`<div class="t3">${esc(w.desc)}</div>`:''}
            </div>`).join(''):'<div class="t2">暂无</div>'}
        </div>
        <div class="pv-sec"><h4>教育经历</h4>
          ${(resume.edus||[]).length?resume.edus.map(e=>`
            <div class="pv-item">
              <div class="t1">${esc(e.school||'')}</div>
              <div class="t2">${esc(e.major||'')} · ${esc(e.degree||'')}</div>
            </div>`).join(''):'<div class="t2">暂无</div>'}
        </div>
        <div class="pv-sec"><h4>技能标签</h4>
          <div class="skillchips" style="margin-top:0">
            ${(resume.skills||[]).map(s=>`<span class="skillchip">${esc(s)}</span>`).join('')||'<span style="font-size:calc(11px*var(--fs,1));color:#999">暂无</span>'}
          </div>
        </div>
      </div>
    </div>`;
  pushPage({
    title:'预览简历',html,
    bar:`<button class="btn primary block" data-act="shareResume">${I.share}分享简历链接</button>`
  });
}

/* ==================== 录制 ==================== */
let recReplaceId=null;
function openRecorder(replaceId){
  recReplaceId=replaceId||null;
  pushPage({full:true,onMount:mountRecorder});
}

function mountRecorder(pageEl){
  const root=document.createElement('div');
  root.className='rec';
  pageEl.querySelector('.subbody').appendChild(root);

  let stream=null, mr=null, chunks=[], mime='', blob=null, recUrl=null;
  let canvasStream=null;
  let facing='user', recording=false, paused=false, rafId=null;
  let accumulated=0, tickStart=0, elapsed=0;
  let tipTimer=null, countdownTimer=null;
  let renderRaf=null, dragging=false, panelOpen=false, maskBaked=false;
  let ephemeral=false;
  /* 这三个变量原先未声明，strict mode 下赋值会抛 ReferenceError，
     进而让 mountRecorder 中断、按钮永远绑不上 —— 补上声明 */
  let autoTrack=true, trackStatus='off', lastFaceDisp=null;
  const maskState={id:null,size:1,rot:0,alpha:1,intensity:12,x:0.5,y:0.36,shape:'ellipse'};

  const formData={
    title:'我的视频自我介绍',
    expectRole:resume.expectRole||'制造业',
    intro:'',
    salary:resume.expectSalary||'面议',
    city:resume.city||'东莞',
    exp:'1-3年',
    agree:false,
    anonymous:false,
    anonCompany:false
  };

  root.innerHTML=`
    <!-- ===== 1 intro ===== -->
    <section class="rstep on" data-step="intro">
          <div class="rintro">
            <div class="recnav">
              <button id="recBack" aria-label="返回">${I.back}</button>
              <button id="recBackClose" aria-label="关闭">${I.close}</button>
            </div>
            <h2>拍一段 60 秒视频<br>让 HR 直接看见你</h2>
        <ul class="rtips">
          <li><b>1</b><span>时长建议 30–60 秒，太长 HR 不一定看完</span></li>
          <li><b>2</b><span>找光线良好的地方，正对镜头，背景干净整洁</span></li>
          <li><b>3</b><span>想清楚一句话：我是谁 + 我会做什么 + 我想找什么岗</span></li>
          <li><b>4</b><span>不想露脸？点录制页左下角「遮脸」选个打码道具，默认为「不遮脸」，随时可开关</span></li>
        </ul>
      </div>
      <div class="rbtns">
        <button class="btn primary big" id="btnAuth">${I.camera} 开始录制</button>
        <button class="btn ghost big" id="btnUpload">从相册选择视频</button>
        <input type="file" id="fileVideo" accept="video/*" hidden>
        <p class="rnote" id="idbNote"></p>
      </div>
    </section>

    <!-- ===== 2 camera ===== -->
    <section class="rstep" data-step="cam">
      <div class="camwrap">
        <video id="camVideo" playsinline autoplay muted></video>
        <canvas id="camCanvas"></canvas>
        <div class="faceframe" id="faceFrame"></div>
        <div class="rechd2">
          <button id="recClose">${I.close}</button>
          <span class="camtitle">视频自我介绍</span>
          <button id="recSwitch">${I.switchcam}</button>
        </div>
        <div class="ringwrap2" id="ringWrap">
          <svg class="ring2" id="ringSvg" viewBox="0 0 66 66">
            <circle class="bgc" cx="33" cy="33" r="29"/>
            <circle class="fgc" id="ringFg" cx="33" cy="33" r="29" stroke-dasharray="${(2*Math.PI*29).toFixed(1)}" stroke-dashoffset="${(2*Math.PI*29).toFixed(1)}"/>
          </svg>
          <span class="ringtime" id="ringTime">60s</span>
        </div>
        <div class="camTips" id="camTips">正对镜头，微笑一下 😊</div>
        <div class="camctrl">
          <div class="camctrl-slot">
            <button class="minibtn" id="btnMask" title="道具遮脸">遮脸</button>
            <button class="minibtn" id="btnPause" hidden>暂停</button>
          </div>
          <button class="recbtn" id="btnRec"><i></i></button>
          <div class="camctrl-slot" style="justify-content:flex-end">
            <button class="minibtn" id="btnCancelRec" hidden>取消</button>
          </div>
        </div>
        <div class="countdown" id="countdown"><span>3</span></div>

        <div class="maskpanel" id="maskPanel">
          <div class="mp-handle" id="mpHandle"><i></i></div>
          <div class="mp-hd"><span>遮脸道具</span><button id="mpClose">×</button></div>
          <div class="mp-body">
            <div class="mp-track">
              <div class="mp-track-l"><b>自动跟踪人脸</b><span class="mp-tstate" id="mpTState">—</span></div>
              <label class="switch"><input type="checkbox" id="mpTrack" checked><i></i></label>
            </div>
            <div class="mp-priv">仅供娱乐 / 隐私保护，请勿用于冒用他人身份</div>
            <div class="mp-strip" id="mpStrip"></div>
            <div class="mp-ctrl" id="mpCtrl">
              <div class="mp-shape" id="mpShapeRow">
                <label>形状</label>
                <button data-shape="ellipse">椭圆</button>
                <button data-shape="rect">圆角矩形</button>
              </div>
              <div class="mp-sl"><label>大小</label><input type="range" id="mpSize" min="40" max="160" value="100"><span id="mpSizeVal">100%</span></div>
              <div class="mp-sl"><label>旋转</label><input type="range" id="mpRot" min="-180" max="180" value="0"><span id="mpRotVal">0°</span></div>
              <div class="mp-sl"><label>透明</label><input type="range" id="mpAlpha" min="30" max="100" value="100"><span id="mpAlphaVal">100%</span></div>
              <div class="mp-sl" id="mpIntenRow"><label id="mpIntenLab">强度</label><input type="range" id="mpInten" min="8" max="40" value="16"><span id="mpIntenVal">16块</span></div>
              <div class="mp-btnrow">
                <button class="btn ghost" id="mpReset">重置调节</button>
                <button class="btn ghost" id="mpNone">不遮脸</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ===== 3 playback ===== -->
    <section class="rstep" data-step="play">
      <div class="rplay">
        <div class="rplay-vwrap">
          <video id="playVideo" controls playsinline></video>
          <div id="playMask" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:hidden;border-radius:16px"></div>
        </div>
        <div class="rplay-info">已录制 <b id="playDur">0</b> 秒</div>
        <div style="display:flex;gap:10px;margin-top:auto">
          <button class="btn ghost big" id="btnRedo" style="flex:1">重录</button>
          <button class="btn primary big" id="btnNext" style="flex:1.4">下一步</button>
        </div>
      </div>
    </section>

    <!-- ===== 4 form ===== -->
    <section class="rstep" data-step="form" style="background:var(--bg)">
      <header class="subhd" style="background:var(--bg)">
        <button class="iconbtn" id="formBack">${I.back}</button>
        <h1>完善视频简历</h1><div class="hdspacer"></div>
      </header>
      <div class="form" id="recForm"></div>
      <div style="padding:0 14px calc(20px + var(--sab))">
        <button class="btn primary block" id="btnPublish" disabled>发布视频简历</button>
      </div>
    </section>
  `;

  const steps=$$('.rstep',root);
  function showStep(name){
    steps.forEach(s=>s.classList.toggle('on',s.dataset.step===name));
  }

  /* ============================================================
     通用容错工具 + 关键按钮：最优先就绪
     后面任何初始化抛错，都不会影响这几个按钮可用
  ============================================================ */
  function safe(fn,label){
    try{ return fn(); }
    catch(e){ console.warn('[VideoHire] '+(label||'init')+' 失败',e); return null; }
  }
  function on(sel,ev,fn){
    const el=$(sel,root);
    if(el) el.addEventListener(ev,fn);
    return el;
  }
  function setCamLoading(flag){
    const t=$('#camTips',root);
    if(!t) return;
    if(flag){
      if(t.__orig==null) t.__orig=t.textContent;
      t.textContent='正在启动相机…';
    }else if(t.__orig!=null){
      t.textContent=t.__orig;
      t.__orig=null;
    }
  }

  let startupWatchdog=null;
  function armStartupWatchdog(){
    clearTimeout(startupWatchdog);
    startupWatchdog=setTimeout(()=>{
      const cur=$('.rstep.on',root);
      if(!cur || cur.dataset.step!=='cam') toast('相机启动超时，可试试从相册选择视频');
    },1500);
  }
  function disarmStartupWatchdog(){
    if(startupWatchdog){ clearTimeout(startupWatchdog); startupWatchdog=null; }
  }

  on('#btnAuth','click',()=>{
    armStartupWatchdog();
    try{
      const p=startCamera();
      if(p && p.catch) p.catch(err=>{
        console.warn('[VideoHire] startCamera',err);
        disarmStartupWatchdog();
        toast('相机启动失败，可试试从相册选择视频');
      });
    }catch(err){
      console.warn('[VideoHire] startCamera',err);
      disarmStartupWatchdog();
      toast('相机启动失败，可试试从相册选择视频');
    }
  });
  on('#btnUpload','click',()=>{ const fi=$('#fileVideo',root); if(fi) fi.click(); });
  /* 全屏页没有 header，返回/关闭键单独绑 */
  on('#recBack','click',()=>{ disarmStartupWatchdog(); safe(cleanupStream,'cleanupStream'); safe(closePanel,'closePanel'); popPage(); });
  on('#recBackClose','click',()=>{ disarmStartupWatchdog(); safe(cleanupStream,'cleanupStream'); safe(closePanel,'closePanel'); popPage(); });
  on('#recClose','click',()=>{
    disarmStartupWatchdog();
    safe(cleanupStream,'cleanupStream');
    safe(closePanel,'closePanel');
    safe(()=>showStep('intro'),'showStep');
  });
  on('#recSwitch','click',()=>{
    try{
      const p=switchCamera();
      if(p && p.catch) p.catch(err=>{ console.warn(err); toast('切换摄像头失败'); });
    }catch(err){ console.warn(err); toast('切换摄像头失败'); }
  });

  const canvas=$('#camCanvas',root);
  const ctx=canvas.getContext('2d');

  function cleanupStream(){
    if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; }
    if(canvasStream){ try{ canvasStream.getVideoTracks().forEach(t=>t.stop()); }catch(e){} canvasStream=null; }
    if(rafId) cancelAnimationFrame(rafId);
    if(tipTimer) clearInterval(tipTimer);
    if(countdownTimer) clearTimeout(countdownTimer);
    stopRenderLoop();
    /* 释放人脸检测器 */
    try{ FaceTracker.release(); }catch(e){}
    lastFaceDisp=null;
    trackStatus='off';
    maskState.face=null;
  }
  const onCloseHandler=()=>{
    cleanupStream();
    try{
      window.removeEventListener('resize',onViewportChange);
      window.removeEventListener('orientationchange',onViewportChange);
      if(window.visualViewport) window.visualViewport.removeEventListener('resize',onViewportChange);
    }catch(e){}
    if(recUrl){ try{URL.revokeObjectURL(recUrl);}catch(e){} }
  };
  pageStack[pageStack.length-1].onClose=onCloseHandler;

  /* --- IDB note --- */
  safe(()=>{
    if(!idbOK){
      const n=$('#idbNote',root);
      if(n) n.textContent='提示：本次关闭页面后视频不会保留（浏览器存储不可用）';
    }
  },'idbNote');

  /* ============================================================
     道具面板
  ============================================================ */
  const panel=$('#maskPanel',root);

  const strip=$('#mpStrip',root);

  function renderStrip(){
    if(!strip) return;
    safe(()=>{
      strip.innerHTML=MASKS.map(m=>{
        const isOn=(m.type==='none')?!maskState.id:(maskState.id===m.id);
        return `<button class="mp-thumb ${isOn?'on':''}" data-mask="${m.id}">
          <span class="th"><canvas data-thumb="${m.id}" width="88" height="88"></canvas></span>
          <span class="nm">${esc(m.name)}</span>
        </button>`;
      }).join('');
    },'renderStrip.html');
    /* 每个缩略图独立 try/catch：单个画失败只跳过该卡片 */
    safe(()=>{
      $$('canvas[data-thumb]',strip).forEach(cv=>{
        try{ drawMaskThumb(cv,MASK_MAP[cv.dataset.thumb]); }
        catch(e){ console.warn('[VideoHire] 道具缩略图绘制失败:',cv&&cv.dataset&&cv.dataset.thumb,e); }
      });
    },'renderStrip.thumbs');
  }
  function syncMaskCtrls(){
    const m=maskState.id?MASK_MAP[maskState.id]:null;
    const has=!!m && m.type!=='none';
    const ctrl=$('#mpCtrl',root);
    if(ctrl) ctrl.style.display=has?'block':'none';
    const shapeRow=$('#mpShapeRow',root);
    if(shapeRow) shapeRow.style.display=(has&&(m.type==='pixel'||m.type==='blur'))?'flex':'none';
    $$('#mpShapeRow button',root).forEach(b=>{
      b.classList.toggle('on',b.dataset.shape===(maskState.shape||'ellipse'));
    });
    const showInt=has&&(m.type==='pixel'||m.type==='blur');
    const row=$('#mpIntenRow',root);
    if(row) row.style.display=showInt?'flex':'none';
    const it=$('#mpInten',root);
    if(it&&showInt){
      if(m.type==='blur'){ it.min=6; it.max=40; }
      else { it.min=8; it.max=40; }
      it.value=Math.round(maskState.intensity);
    }
    const lab=$('#mpIntenLab',root);
    if(lab) lab.textContent=(m&&m.type==='blur')?'模糊':'强度';
    const itv=$('#mpIntenVal',root);
    if(itv) itv.textContent=(m&&m.type==='blur')
      ?(Math.round(maskState.intensity)+'px')
      :(Math.round(maskState.intensity)+'块');
    const ff=$('#faceFrame',root);
    if(ff) ff.style.display=has?'none':'block';
    const sz=$('#mpSize',root);
    if(sz) sz.value=Math.round(maskState.size*100);
    const szv=$('#mpSizeVal',root);
    if(szv) szv.textContent=Math.round(maskState.size*100)+'%';
    const rt=$('#mpRot',root);
    if(rt) rt.value=Math.round(maskState.rot);
    const rtv=$('#mpRotVal',root);
    if(rtv) rtv.textContent=Math.round(maskState.rot)+'°';
    const al=$('#mpAlpha',root);
    if(al) al.value=Math.round(maskState.alpha*100);
    const alv=$('#mpAlphaVal',root);
    if(alv) alv.textContent=Math.round(maskState.alpha*100)+'%';
    updateTrackState();
  }

  function updateTrackState(){
    const el=$('#mpTState',root);
    if(!el) return;
    let txt='', cls='mp-tstate';
    if(!autoTrack){ txt='手动拖动'; }
    else if(FaceTracker.state==='loading'){ txt='正在启动人脸跟踪…'; }
    else if(FaceTracker.state==='failed'){ txt='自动跟踪不可用，已切到手动'; cls+=' off'; }
    else if(trackStatus==='tracking'){ txt='跟踪中'; cls+=' on'; }
    else if(trackStatus==='searching'){ txt='未检测到人脸（停在上次位置）'; cls+=' off'; }
    else if(!maskState.id){ txt='未选择道具'; }
    else { txt='等待画面…'; }
    if(el.__t!==txt){ el.__t=txt; el.textContent=txt; }
    if(el.className!==cls) el.className=cls;
  }
  function selectMask(id){
    const m=(id&&id!=='none')?MASK_MAP[id]:null;
    if(!m || m.type==='none'){
      maskState.id=null;
      renderStrip(); syncMaskCtrls();
      return;
    }
    const p=loadMaskPref(id);
    maskState.id=id;
    maskState.size=p.size;
    maskState.rot=p.rot;
    maskState.alpha=p.alpha;
    maskState.intensity=p.intensity;
    maskState.x=p.x;
    maskState.y=p.y;
    maskState.shape=p.shape;
    maskState.dx=0;
    maskState.dy=0;
    maskState.face=null;
    if(autoTrack){
      safe(()=>{
        FaceTracker.ensure().catch(()=>safe(updateTrackState,'updateTrackState'));
      },'faceTracker');
    }
    safe(renderStrip,'renderStrip');
    safe(syncMaskCtrls,'syncMaskCtrls');
  }
  function openPanel(){
    panelOpen=true;
    if(panel) panel.classList.add('open');
    if(autoTrack){
      safe(()=>{
        FaceTracker.ensure().catch(()=>safe(updateTrackState,'updateTrackState'));
      },'faceTracker');
    }
    safe(renderStrip,'renderStrip');
    safe(syncMaskCtrls,'syncMaskCtrls');
  }
  function closePanel(){ panelOpen=false; panel.classList.remove('open'); }

  /* 道具面板初始化：任何一块失败只跳过，不中断整个录制页 */
  safe(renderStrip,'renderStrip');
  safe(syncMaskCtrls,'syncMaskCtrls');

  on('#maskPanel','click',e=>{
    safe(()=>{
      const b=e.target.closest('[data-mask]');
      if(!b) return;
      const mid=b.dataset.mask;
      const prev=maskState.id;
      selectMask(mid);
      if(maskState.id && maskState.id!==prev){
        toast('已选择「'+MASK_MAP[maskState.id].name+'」，可拖动调整位置');
      }
    },'maskPanel.click');
  });

  on('#mpClose','click',closePanel);
  on('#btnMask','click',()=>{ panelOpen?closePanel():openPanel(); });
  on('#mpNone','click',()=>{ selectMask('none'); toast('已关闭道具，将录制原图'); });
  on('#mpReset','click',()=>{
    if(!maskState.id) return;
    maskState.size=MASK_DEFAULTS.size;
    maskState.rot=MASK_DEFAULTS.rot;
    maskState.alpha=MASK_DEFAULTS.alpha;
    maskState.intensity=(MASK_MAP[maskState.id]&&MASK_MAP[maskState.id].type==='blur')?20:16;
    maskState.x=MASK_DEFAULTS.x;
    maskState.y=MASK_DEFAULTS.y;
    maskState.dx=0;
    maskState.dy=0;
    rememberMaskPref(maskState);
    safe(syncMaskCtrls,'syncMaskCtrls');
    toast('已重置该道具参数');
  });

  /* 自动跟踪开关 */
  function bindTrackToggle(){
    const chk=$('#mpTrack',root);
    if(!chk) return;
    chk.checked=autoTrack;
    chk.addEventListener('change',()=>{
      autoTrack=chk.checked;
      if(autoTrack){
        FaceTracker.reset();
        lastFaceDisp=null;
        FaceTracker.ensure().catch(()=>{
          autoTrack=false;
          chk.checked=false;
          toast('自动跟踪不可用，已切到手动');
          safe(updateTrackState,'updateTrackState');
        });
      }else{
        maskState.face=null;
      }
      safe(updateTrackState,'updateTrackState');
    });
  }
  safe(bindTrackToggle,'bindTrackToggle');
  safe(updateTrackState,'updateTrackState');

  safe(()=>{
    on('#mpSize','input',e=>{
      maskState.size=(+e.target.value)/100;
      const v=$('#mpSizeVal',root); if(v) v.textContent=e.target.value+'%';
      rememberMaskPref(maskState);
    });
    on('#mpRot','input',e=>{
      maskState.rot=+e.target.value;
      const v=$('#mpRotVal',root); if(v) v.textContent=e.target.value+'°';
      rememberMaskPref(maskState);
    });
    on('#mpAlpha','input',e=>{
      maskState.alpha=(+e.target.value)/100;
      const v=$('#mpAlphaVal',root); if(v) v.textContent=e.target.value+'%';
      rememberMaskPref(maskState);
    });
    on('#mpInten','input',e=>{
      maskState.intensity=+e.target.value;
      const mm=maskState.id?MASK_MAP[maskState.id]:null;
      const v=$('#mpIntenVal',root);
      if(v) v.textContent=(mm&&mm.type==='blur')?(e.target.value+'px'):(e.target.value+'块');
      rememberMaskPref(maskState);
    });
    $$('#mpShapeRow button',root).forEach(b=>{
      b.addEventListener('click',()=>{
        maskState.shape=b.dataset.shape;
        rememberMaskPref(maskState);
        safe(syncMaskCtrls,'syncMaskCtrls');
      });
    });
  },'maskSliderBindings');

  /* 下滑关闭 */
  function bindDrawerDrag(){
    const handle=$('#mpHandle',root);
    let startY=null, moved=0;
    handle.addEventListener('pointerdown',e=>{
      startY=e.clientY; moved=0;
      panel.style.transition='none';
      try{ handle.setPointerCapture(e.pointerId); }catch(err){}
    });
    handle.addEventListener('pointermove',e=>{
      if(startY==null) return;
      moved=Math.max(0,e.clientY-startY);
      panel.style.transform='translateY('+moved+'px)';
    });
    const finish=e=>{
      if(startY==null) return;
      panel.style.transition='';
      panel.style.transform='';
      const shouldClose=moved>80;
      startY=null;
      if(shouldClose) closePanel();
      try{ handle.releasePointerCapture(e.pointerId); }catch(err){}
    };
    handle.addEventListener('pointerup',finish);
    handle.addEventListener('pointercancel',finish);
  }
  safe(bindDrawerDrag,'bindDrawerDrag');

  /* ============================================================
     画面合成 & 拖动遮脸层
  ============================================================ */
  /* ---- 用 JS 计算 contain 显示尺寸（不依赖 canvas 的 CSS object-fit） ----
     位图 = 摄像头原始分辨率；显示尺寸 = 等比缩放到容器内并居中，四周留黑边。
     绝不 cover 裁切，绝不二次放大。 */
  let lastFitKey='';
  function fitCanvas(vw,vh){
    if(!vw||!vh) return;
    const wrap=root.querySelector('.camwrap');
    if(!wrap) return;
    const cw=wrap.clientWidth, ch=wrap.clientHeight;
    if(!cw||!ch) return;
    const s=Math.min(cw/vw, ch/vh)||1;
    const w=Math.round(vw*s), h=Math.round(vh*s);
    const left=Math.round((cw-w)/2), top=Math.round((ch-h)/2);
    const key=w+'x'+h+'@'+left+','+top;
    if(key===lastFitKey) return;
    lastFitKey=key;
    canvas.style.width=w+'px';
    canvas.style.height=h+'px';
    canvas.style.left=left+'px';
    canvas.style.top=top+'px';
  }
  function refitCanvas(){
    if(canvas.width&&canvas.height) fitCanvas(canvas.width,canvas.height);
  }
  function onViewportChange(){
    refitCanvas();
    fitPlayMask();
  }
  window.addEventListener('resize',onViewportChange);
  window.addEventListener('orientationchange',onViewportChange);
  if(window.visualViewport) window.visualViewport.addEventListener('resize',onViewportChange);

  function drawFrame(){
    const v=$('#camVideo',root);
    if(!v || !v.videoWidth || !v.videoHeight) return;
    /* 画布位图尺寸 = 摄像头视频原始分辨率（预览、captureStream 录制、回放比例完全一致） */
    const W=v.videoWidth, H=v.videoHeight;
    if(canvas.width!==W) canvas.width=W;
    if(canvas.height!==H) canvas.height=H;
    fitCanvas(W,H);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,W,H);
    if(facing==='user'){ ctx.translate(W,0); ctx.scale(-1,1); }
    try{ ctx.drawImage(v,0,0,W,H); }catch(e){}
    ctx.restore();
    updateTrack(v);
    // 遮脸层（不镜像，道具方向正常）
    if(maskState.id) drawMaskLayer(ctx,W,H,maskState);
  }

  /* 每帧更新：人脸检测 / 平滑 / 道具落点 */
  function updateTrack(v){
    if(!maskState.id){ maskState.face=null; trackStatus='off'; updateTrackState(); return; }
    if(!autoTrack){ maskState.face=null; trackStatus='off'; updateTrackState(); return; }
    if(FaceTracker.state==='idle'){ FaceTracker.ensure().catch(()=>{ updateTrackState(); }); }
    const fb=FaceTracker.tick(v);
    if(fb){
      lastFaceDisp={ x:1-(fb.x+fb.w/2), y:fb.y+fb.h/2, w:fb.w, h:fb.h };
      trackStatus='tracking';
    }else if(FaceTracker.state==='failed'){
      autoTrack=false;
      const chk=$('#mpTrack',root); if(chk) chk.checked=false;
      maskState.face=null;
      trackStatus='off';
      toast('自动跟踪不可用，已切到手动');
      updateTrackState();
      return;
    }else{
      trackStatus=lastFaceDisp?'searching':'none';
    }
    if(lastFaceDisp){
      maskState.face={
        x:lastFaceDisp.x+(maskState.dx||0),
        y:lastFaceDisp.y+(maskState.dy||0),
        w:lastFaceDisp.w,
        h:lastFaceDisp.h
      };
    }else{
      maskState.face=null;
    }
    updateTrackState();
  }
  function startRenderLoop(){
    if(renderRaf) return;
    const loop=()=>{ drawFrame(); renderRaf=requestAnimationFrame(loop); };
    renderRaf=requestAnimationFrame(loop);
  }
  function stopRenderLoop(){
    if(renderRaf){ cancelAnimationFrame(renderRaf); renderRaf=null; }
  }

  function moveMaskTo(e){
    const rect=canvas.getBoundingClientRect();
    const cw=rect.width, ch=rect.height;
    if(!cw||!ch) return;
    const W=canvas.width||1, H=canvas.height||1;
    /* canvas 显示尺寸已与位图严格等比（JS contain 定位），直接按 rect 与位图比例换算 */
    const px=(e.clientX-rect.left)*(W/cw);
    const py=(e.clientY-rect.top)*(H/ch);
    const nx=px/W, ny=py/H;
    if(autoTrack && maskState.face && lastFaceDisp){
      /* 跟踪中：拖动 = 相对人脸做微调（偏移量保留） */
      maskState.dx=Math.max(-0.7,Math.min(0.7,nx-lastFaceDisp.x));
      maskState.dy=Math.max(-0.7,Math.min(0.7,ny-lastFaceDisp.y));
    }else{
      maskState.x=Math.min(0.98,Math.max(0.02,nx));
      maskState.y=Math.min(0.98,Math.max(0.02,ny));
    }
  }
  const pointers={};
  let pinchStart=null;

  canvas.addEventListener('pointerdown',e=>{
    if(!maskState.id||recording) return;
    e.preventDefault();
    pointers[e.pointerId]={x:e.clientX,y:e.clientY};
    try{ canvas.setPointerCapture(e.pointerId); }catch(err){}
    const keys=Object.keys(pointers);
    if(keys.length===1){
      dragging=true;
      moveMaskTo(e);
    }else if(keys.length>=2){
      dragging=false;
      const a=pointers[keys[0]], b=pointers[keys[1]];
      pinchStart={dist:Math.hypot(a.x-b.x,a.y-b.y)||1, size:maskState.size};
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(!maskState.id||recording) return;
    if(pointers[e.pointerId]){ pointers[e.pointerId].x=e.clientX; pointers[e.pointerId].y=e.clientY; }
    const keys=Object.keys(pointers);
    if(keys.length>=2 && pinchStart){
      const a=pointers[keys[0]], b=pointers[keys[1]];
      const d=Math.hypot(a.x-b.x,a.y-b.y);
      let s=pinchStart.size*(d/pinchStart.dist);
      s=Math.min(1.6,Math.max(0.4,s));
      maskState.size=Math.round(s*100)/100;
      const sz=$('#mpSize',root); if(sz) sz.value=Math.round(maskState.size*100);
      const szv=$('#mpSizeVal',root); if(szv) szv.textContent=Math.round(maskState.size*100)+'%';
      return;
    }
    if(dragging) moveMaskTo(e);
  });
  const endPointer=e=>{
    if(pointers[e.pointerId]) delete pointers[e.pointerId];
    if(Object.keys(pointers).length<2) pinchStart=null;
    if(dragging){ dragging=false; rememberMaskPref(maskState); }
    try{ canvas.releasePointerCapture(e.pointerId); }catch(err){}
  };
  canvas.addEventListener('pointerup',endPointer);
  canvas.addEventListener('pointercancel',endPointer);

  /* ============================================================
     摄像头 / 录制
  ============================================================ */
  /* btnAuth / btnUpload 已在 mountRecorder 开头绑定，避免后续初始化异常导致失效 */
  $('#fileVideo',root).addEventListener('change',e=>{
    const f=e.target.files&&e.target.files[0];
    if(!f) return;
    blob=f;
    maskBaked=false;
    if(recUrl) URL.revokeObjectURL(recUrl);
    recUrl=URL.createObjectURL(f);
    showPlayback(recUrl,0);
  });

  function camErrText(err){
    const n=(err&&err.name)||'';
    if(n==='NotAllowedError'||n==='SecurityError') return '请在系统设置里允许相机和麦克风权限';
    if(n==='NotFoundError'||n==='OverconstrainedError') return '没有检测到可用的摄像头';
    if(n==='NotReadableError'||n==='AbortError') return '摄像头被其他应用占用，请关闭后重试';
    if(n==='NotSupportedError') return '当前浏览器不支持摄像头采集';
    return '无法访问摄像头'+(n?'（'+n+'）':'');
  }

  async function startCamera(){
    /* getUserMedia 必须在 click 的同步调用栈里发起（iOS Safari 限制），
       所以先发起请求，再切 UI —— 绝不能放进 setTimeout / 其它 Promise 之后 */
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      disarmStartupWatchdog();
      toast('当前浏览器不支持摄像头，请从相册选择视频');
      const fi0=$('#fileVideo',root); if(fi0) fi0.click();
      return;
    }
    if(!window.MediaRecorder){
      disarmStartupWatchdog();
      toast('当前浏览器不支持录制，请从相册选择视频');
      const fi1=$('#fileVideo',root); if(fi1) fi1.click();
      return;
    }

    let req;
    try{
      req=navigator.mediaDevices.getUserMedia({
        video:{facingMode:facing,width:{ideal:720},height:{ideal:1280}},
        audio:true
      });
    }catch(err){
      req=Promise.reject(err);
    }

    /* 立刻切到摄像头页 + 加载态，让点击有明确反馈 */
    safe(()=>showStep('cam'),'showStep');
    safe(()=>setCamLoading(true),'setCamLoading');

    try{
      stream=await req;
    }catch(err){
      console.warn('[VideoHire] getUserMedia 失败',err);
      disarmStartupWatchdog();
      safe(()=>setCamLoading(false),'setCamLoading');
      safe(()=>showStep('intro'),'showStep');
      toast(camErrText(err)+'，也可以从相册选择视频');
      return;
    }

    disarmStartupWatchdog();
    const cv=$('#camVideo',root);
    if(cv){
      cv.srcObject=stream;
      cv.muted=true;
      try{ await cv.play(); }catch(e){}
    }
    safe(()=>setCamLoading(false),'setCamLoading');
    safe(refitCanvas,'refitCanvas');
    setTimeout(()=>safe(refitCanvas,'refitCanvas'),300);
    safe(startRenderLoop,'startRenderLoop');
    safe(startTips,'startTips');
    safe(syncMaskCtrls,'syncMaskCtrls');
    safe(()=>{
      if(autoTrack) FaceTracker.ensure().catch(()=>safe(updateTrackState,'updateTrackState'));
    },'faceTracker');
  }

  function startTips(){
    const tips=['正对镜头，微笑一下 😊','光线充足，让 HR 看清你的脸','一句话说清：我是谁 + 会什么 + 想找什么岗'];
    let i=0;
    const el=$('#camTips',root);
    if(tipTimer) clearInterval(tipTimer);
    tipTimer=setInterval(()=>{
      i=(i+1)%tips.length;
      el.style.opacity='0';
      setTimeout(()=>{ el.textContent=tips[i]; el.style.opacity='1'; },320);
    },3200);
  }

  function pickMime(){
    if(!window.MediaRecorder) return '';
    const cands=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];
    for(const t of cands){
      try{ if(MediaRecorder.isTypeSupported(t)) return t; }catch(e){}
    }
    return '';
  }

  function startCountdownThenRecord(){
    const cd=$('#countdown',root);
    cd.classList.add('on');
    let n=3;
    cd.innerHTML='<span>'+n+'</span>';
    const tick=()=>{
      n--;
      if(n>0){
        cd.innerHTML='<span>'+n+'</span>';
        countdownTimer=setTimeout(tick,800);
      }else{
        cd.classList.remove('on');
        beginRecord();
      }
    };
    countdownTimer=setTimeout(tick,800);
  }

  function beginRecord(){
    mime=pickMime();
    chunks=[];
    maskBaked=false;

    let recStream=stream;
    /* 有道具时用 canvas 合成流（把遮脸层烘焙进视频） */
    if(maskState.id && canvas && typeof canvas.captureStream==='function'){
      try{
        /* 录制前再次同步画布分辨率，确保烘焙出的视频与预览完全一致 */
        const cvs=$('#camVideo',root);
        if(cvs && cvs.videoWidth && cvs.videoHeight){
          if(canvas.width!==cvs.videoWidth) canvas.width=cvs.videoWidth;
          if(canvas.height!==cvs.videoHeight) canvas.height=cvs.videoHeight;
          fitCanvas(cvs.videoWidth,cvs.videoHeight);
        }
        canvasStream=canvas.captureStream(30);
        const vt=canvasStream.getVideoTracks();
        if(vt && vt.length){
          recStream=new MediaStream(vt.concat(stream.getAudioTracks()));
          maskBaked=true;
        }else{
          canvasStream=null;
        }
      }catch(err){
        canvasStream=null;
        recStream=stream;
        maskBaked=false;
      }
    }

    try{
      mr = mime ? new MediaRecorder(recStream,{mimeType:mime,videoBitsPerSecond:2500000})
                : new MediaRecorder(recStream);
    }catch(e){
      try{
        recStream=stream;
        maskBaked=false;
        mr=new MediaRecorder(stream);
      }catch(e2){
        toast('录制启动失败，请使用相册选择视频');
        return;
      }
    }

    mr.ondataavailable=e=>{ if(e.data&&e.data.size) chunks.push(e.data); };
    mr.onstop=()=>{
      const type=(mr&&mr.mimeType)||mime||'video/webm';
      blob=new Blob(chunks,{type});
      if(recUrl){ try{URL.revokeObjectURL(recUrl);}catch(e){} }
      recUrl=URL.createObjectURL(blob);
      showPlayback(recUrl,elapsed);
    };
    try{ mr.start(1000); }catch(e){ toast('录制失败'); return; }

    recording=true; paused=false; accumulated=0; elapsed=0;
    $('#ringWrap',root).classList.add('on');
    $('#ringSvg',root).classList.remove('warn');
    $('#btnRec',root).classList.add('rec');
    $('#btnPause',root).hidden=false;
    $('#btnMask',root).hidden=true;
    $('#btnPause',root).textContent='暂停';
    $('#btnCancelRec',root).hidden=false;
    $('#recSwitch',root).style.display='none';
    if(panelOpen) closePanel();
    setRing(0);
    startTimer();
  }

  const CIRC=2*Math.PI*29;
  function setRing(frac){
    const c=$('#ringFg',root); if(!c) return;
    c.setAttribute('stroke-dashoffset',String(CIRC*(1-frac)));
  }
  function startTimer(){
    tickStart=performance.now();
    const loop=()=>{
      if(paused) return;
      const now=performance.now();
      const total=accumulated+(now-tickStart)/1000;
      elapsed=total;
      const frac=Math.min(total/60,1);
      setRing(frac);
      const remain=Math.max(0,Math.ceil(60-total));
      const rt=$('#ringTime',root);
      if(rt) rt.textContent=remain+'s';
      const rs=$('#ringSvg',root);
      if(total>=50){
        if(rs) rs.classList.add('warn');
        const t=$('#camTips',root);
        if(t) t.textContent='⏰ 即将结束，记得说一句"谢谢"收尾';
      }else{
        if(rs) rs.classList.remove('warn');
      }
      if(total>=60){ stopRecord(); return; }
      rafId=requestAnimationFrame(loop);
    };
    rafId=requestAnimationFrame(loop);
  }

  function pauseRecord(){
    if(!mr||!recording) return;
    if(!paused){
      try{ mr.pause(); }catch(e){}
      paused=true;
      accumulated+= (performance.now()-tickStart)/1000;
      if(rafId) cancelAnimationFrame(rafId);
      $('#btnPause',root).textContent='继续';
    }else{
      try{ mr.resume(); }catch(e){}
      paused=false;
      tickStart=performance.now();
      $('#btnPause',root).textContent='暂停';
      startTimer();
    }
  }

  function stopRecord(){
    if(rafId) cancelAnimationFrame(rafId);
    if(!mr) return;
    if(mr.state!=='inactive'){ try{ mr.stop(); }catch(e){} }
    recording=false;
    /* 录制结束，释放检测器 */
    try{ FaceTracker.release(); }catch(e){}
    lastFaceDisp=null;
    trackStatus='off';
    maskState.face=null;
    $('#btnRec',root).classList.remove('rec');
    $('#btnPause',root).hidden=true;
    $('#btnMask',root).hidden=false;
    $('#btnCancelRec',root).hidden=true;
    $('#ringWrap',root).classList.remove('on');
  }

  /* 回放用 contain 显示：把遮罩层对齐到视频真实显示区域，保证和录制时一致 */
  function fitPlayMask(){
    const pv=$('#playVideo',root), pm=$('#playMask',root);
    if(!pv||!pm) return;
    const wrap=pv.parentElement;
    if(!wrap) return;
    const vw=pv.videoWidth, vh=pv.videoHeight;
    const vr=pv.getBoundingClientRect(), wr=wrap.getBoundingClientRect();
    if(!vw||!vh||!vr.width||!vr.height){
      pm.style.left='0'; pm.style.top='0'; pm.style.width='100%'; pm.style.height='100%';
      return;
    }
    const s=Math.min(vr.width/vw, vr.height/vh)||1;
    const w=vw*s, h=vh*s;
    pm.style.width=w+'px';
    pm.style.height=h+'px';
    pm.style.left=(vr.left-wr.left+(vr.width-w)/2)+'px';
    pm.style.top=(vr.top-wr.top+(vr.height-h)/2)+'px';
  }

  function showPlayback(url,dur){
    cleanupStream();
    const pv=$('#playVideo',root);
    pv.src=url;
    pv.onloadedmetadata=()=>{
      const d=(pv.duration&&isFinite(pv.duration))?Math.round(pv.duration):Math.round(dur||0);
      elapsed=d||Math.round(dur||0);
      $('#playDur',root).textContent=String(elapsed);
      safe(fitPlayMask,'fitPlayMask');
    };
    setTimeout(()=>{ if(!elapsed||!isFinite(elapsed)){ $('#playDur',root).textContent=String(Math.round(dur||0)); } },600);

    // 未烘焙成功时，预览层用 DOM 遮罩兜底
    const pm=$('#playMask',root);
    if(pm){
      pm.innerHTML=(maskState.id && !maskBaked)?maskOverlayHTML({
        maskId:maskState.id,maskSize:maskState.size,maskX:maskState.x,maskY:maskState.y,
        maskIntensity:maskState.intensity,maskRot:maskState.rot,maskAlpha:maskState.alpha,
        maskShape:maskState.shape
      }):'';
      initMaskOverlays(pm);
      safe(fitPlayMask,'fitPlayMask');
      pv.addEventListener('loadeddata',()=>safe(fitPlayMask,'fitPlayMask'));
    }
    showStep('play');
  }

  /* --- camera controls（recClose / recSwitch 已在函数开头绑定） --- */
  on('#btnRec','click',()=>{
    if(!recording) startCountdownThenRecord();
  });
  on('#btnPause','click',pauseRecord);
  on('#btnCancelRec','click',()=>{
    if(mr&&mr.state!=='inactive'){ try{ mr.onstop=null; mr.stop(); }catch(e){} }
    if(rafId) cancelAnimationFrame(rafId);
    recording=false; elapsed=0; accumulated=0; chunks=[];
    $('#btnRec',root).classList.remove('rec');
    $('#btnPause',root).hidden=true;
    $('#btnMask',root).hidden=false;
    $('#btnCancelRec',root).hidden=true;
    $('#ringWrap',root).classList.remove('on');
    setRing(0);
  });

  async function switchCamera(){
    if(recording) return;
    facing=facing==='user'?'environment':'user';
    safe(cleanupStream,'cleanupStream');
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing},audio:true});
      const cv=$('#camVideo',root);
      if(cv){
        cv.srcObject=stream;
        await cv.play().catch(()=>{});
      }
      lastFitKey='';
      safe(refitCanvas,'refitCanvas');
      setTimeout(()=>safe(refitCanvas,'refitCanvas'),300);
      safe(startRenderLoop,'startRenderLoop');
    }catch(e){
      console.warn('[VideoHire] switchCamera',e);
      toast('切换摄像头失败');
    }
  }

  /* --- redo / next --- */
  on('#btnRedo','click',()=>{
    if(recUrl){ try{URL.revokeObjectURL(recUrl);}catch(e){} recUrl=null; }
    blob=null; elapsed=0;
    armStartupWatchdog();
    try{
      const p=startCamera();
      if(p && p.catch) p.catch(err=>{ console.warn(err); disarmStartupWatchdog(); });
    }catch(err){ console.warn(err); disarmStartupWatchdog(); }
  });

  on('#btnNext','click',()=>{ renderForm(); showStep('form'); });
  on('#formBack','click',()=>showStep('play'));

  /* ============================================================
     发布表单
  ============================================================ */
  function renderForm(){
    const box=$('#recForm',root);
    const curMask=maskState.id?MASK_MAP[maskState.id]:null;
    box.innerHTML=`
      <div class="subcard">
        <div class="field"><label>视频标题</label>
          <input class="input" id="fTitle" value="${esc(formData.title)}" placeholder="我的视频自我介绍"></div>
        <div class="row2">
          <div class="field"><label>期望岗位</label>
            <select class="input" id="fRole">${roleSelectHTML(formData.expectRole)}</select>
          </div>
          <div class="field"><label>期望薪资</label>
            <input class="input" id="fSalary" value="${esc(formData.salary)}" placeholder="如 7-10K"></div>
        </div>
        <div class="row2">
          <div class="field"><label>城市</label>
            <select class="input" id="fCity">${citySelectHTML(formData.city)}</select>
          </div>
          <div class="field"><label>工作经验</label>
            <select class="input" id="fExp">
              ${['应届/无经验','1年经验','2年经验','3年经验','5年经验','8年以上'].map(x=>`<option ${x===formData.exp?'selected':''}>${x}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field" style="margin-bottom:0">
          <label>一句话介绍（限 30 字）<span id="introCount" style="float:right;color:#B9BFCC">${formData.intro.length}/30</span></label>
          <textarea class="input" id="fIntro" maxlength="30" style="min-height:64px" placeholder="例：3年数控经验，会调机会编程，想找稳定的长期岗位">${esc(formData.intro)}</textarea>
        </div>
      </div>

      <div class="subcard">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div style="font-size:calc(12px*var(--fs,1))">🎭 遮脸道具：<b>${curMask?esc(curMask.name):'未使用'}</b></div>
          ${curMask?'<span class="vtag">已遮脸</span>':''}
        </div>
        <div style="font-size:calc(10.5px*var(--fs,1));color:#999;margin-top:8px;line-height:1.6">
          遮脸不影响内容审核，视频仍需通过审核后展示。
        </div>
        <div style="height:1px;background:var(--line);margin:12px 0"></div>
        <div class="switchrow" style="padding:0">
          <div>
            <div style="font-size:calc(12.5px*var(--fs,1));font-weight:700">对同公司/同城市隐藏我的身份</div>
            <div style="font-size:calc(10.5px*var(--fs,1));color:#999;margin-top:4px">开启后匿名投递（演示环境）</div>
          </div>
          <label class="switch"><input type="checkbox" id="fAnonCo" ${formData.anonCompany?'checked':''}><i></i></label>
        </div>
      </div>

      <div class="subcard">
        <div class="switchrow" style="padding-top:0">
          <div>
            <div style="font-size:calc(12.5px*var(--fs,1));font-weight:700">匿名展示（遮脸 / 只显示昵称）</div>
            <div style="font-size:calc(10.5px*var(--fs,1));color:#999;margin-top:4px">开启后仅在你投递的企业处可见真实信息</div>
          </div>
          <label class="switch"><input type="checkbox" id="fAnon" ${formData.anonymous?'checked':''}><i></i></label>
        </div>
        <div style="height:1px;background:var(--line);margin:4px 0 12px"></div>
        <label class="checkrow">
          <input type="checkbox" id="fAgree" ${formData.agree?'checked':''}>
          <span>我同意将此视频用于求职展示，公开展示真实姓名与视频</span>
        </label>
      </div>
      ${ephemeral?`<div style="font-size:calc(10.5px*var(--fs,1));color:#E8621F;padding:0 4px 12px">⚠️ 浏览器存储不可用，本次关闭页面后视频不会保留</div>`:''}
    `;
    const btn=$('#btnPublish',root);
    btn.disabled=!formData.agree;

    const bind=(id,key,ev)=>{
      const el2=$('#'+id,box); if(!el2) return;
      el2.addEventListener(ev||'input',()=>{
        formData[key]=el2.value;
        if(key==='intro'){ const c=$('#introCount',box); if(c) c.textContent=el2.value.length+'/30'; }
      });
    };
    bind('fTitle','title'); bind('fRole','expectRole','change');
    bind('fSalary','salary'); bind('fCity','city','change');
    bind('fExp','exp','change'); bind('fIntro','intro');

    $('#fAnon',box).addEventListener('change',e=>{ formData.anonymous=e.target.checked; });
    $('#fAnonCo',box).addEventListener('change',e=>{ formData.anonCompany=e.target.checked; });
    $('#fAgree',box).addEventListener('change',e=>{
      formData.agree=e.target.checked;
      btn.disabled=!e.target.checked;
    });
  }

  on('#btnPublish','click',async ()=>{
    const btn=$('#btnPublish',root);
    if(!btn) return;
    btn.disabled=true; btn.textContent='发布中…';
    const id=recReplaceId||uid('v');
    const grads=['linear-gradient(135deg,#5B8CFF,#9B6BFF)','linear-gradient(135deg,#FF9A62,#FF6B6B)','linear-gradient(135deg,#45D9C0,#2BB3A3)','linear-gradient(135deg,#7A8BFF,#4B6BFB)'];
    const curMask=maskState.id?MASK_MAP[maskState.id]:null;
    const meta={
      id, mine:true, name:resume.name||'我',
      title:formData.title||'我的视频自我介绍',
      expectRole:formData.expectRole, exp:formData.exp, city:formData.city,
      salary:formData.salary, intro:formData.intro||'（暂无一句话介绍）',
      anonymous:formData.anonymous,
      anonCompany:!!formData.anonCompany,
      grad:grads[Math.floor(Math.random()*grads.length)],
      likes:0, liked:false, fav:false, status:'审核中', coStatus:'待查看',
      duration:Math.round(elapsed||0), ts:Date.now(),
      hasBlob:!!blob, hasVideo:!!blob,
      /* ---- 道具遮脸 ---- */
      maskId: maskState.id||null,
      maskName: curMask?curMask.name:'',
      maskUnlocked: maskState.id?isMaskUnlocked(maskState.id):false,
      maskSize: maskState.size,
      maskRot: maskState.rot,
      maskAlpha: maskState.alpha,
      maskX: maskState.x,
      maskY: maskState.y,
      maskIntensity: maskState.intensity,
      maskShape: maskState.shape,
      maskBaked: !!maskBaked
    };
    if(blob){
      try{
        await idbPut(id,blob);
        videoURLs[id]=recUrl||URL.createObjectURL(blob);
      }catch(e){
        idbOK=false; ephemeral=true;
        memoryBlobs[id]=blob;
        videoURLs[id]=recUrl||URL.createObjectURL(blob);
      }
    }
    const rid=recReplaceId;
    if(rid){ const idx=videos.findIndex(x=>x.id===rid); if(idx>=0) videos[idx]=meta; else videos.unshift(meta); }
    else videos.unshift(meta);
    recReplaceId=null;
    saveVideos();
    if(recUrl) recUrl=null; // 已转交
    cleanupStream();

    // 关闭录制页
    popPage();
    renderFeed(); renderMe(); renderTabbar();
    savedFeedScroll=0;
    switchTab('video');
    setTimeout(()=>{ toast(rid?'已更新你的视频简历 ❤':'发布成功，审核通过后将展示在视频流 ❤','🎉'); },260);
  });
}

/* ==================== 视频播放全屏弹窗 ==================== */
function playVideoModal(id){
  const v=videos.find(x=>x.id===id);
  if(!v) return;
  const url=videoURLs[id];
  const mask=document.createElement('div');
  mask.className='modal-mask';
  mask.style.padding='0';
  mask.innerHTML=`<div style="position:absolute;inset:0;background:#000;display:flex;flex-direction:column">
     <div style="display:flex;justify-content:flex-end;padding:calc(10px + var(--sat)) 14px 8px">
       <button class="iconbtn" style="color:#fff;background:rgba(255,255,255,.14)" data-close="1">${I.close}</button>
     </div>
     <div style="flex:1;position:relative;overflow:hidden">
       ${url?`<video src="${url}" controls autoplay playsinline style="width:100%;height:100%;object-fit:contain;background:#000"></video>`
            :`<div class="vph" style="background:${v.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'}">
                <div class="vph-ava">${esc((v.name||'我').charAt(0))}</div>
                <div class="vph-row">${I.userO}<span>视频自我介绍</span></div>
              </div>`}
       ${(url && v.maskId && !v.maskBaked)?maskOverlayHTML(v):''}
     </div>
     <div style="padding:14px 16px calc(18px + var(--sab));color:#fff">
       <div>${maskTagHTML(v)}</div>
       <div style="font-size:calc(15px*var(--fs,1));font-weight:800">${esc(v.name)}</div>
       <div style="font-size:calc(11px*var(--fs,1));color:#B9BFCC;margin-top:6px">${esc(v.expectRole)} · ${esc(v.exp)} · ${esc(v.city)} · ${esc(v.salary)}</div>
       <div style="font-size:calc(11.5px*var(--fs,1));color:#DDE1EA;margin-top:8px;line-height:1.6">${esc(v.intro||'')}</div>
     </div>
   </div>`;
  phone().appendChild(mask);
  initMaskOverlays(mask);
  requestAnimationFrame(()=>mask.classList.add('show'));
  const closeAll=()=>{
    const vid=mask.querySelector('video'); if(vid) vid.pause();
    mask.classList.remove('show');
    setTimeout(()=>mask.remove(),220);
  };
  mask.addEventListener('click',e=>{
    if(e.target.closest('[data-close]')) closeAll();
  });
}

/* ==================== 候选人资料页 ==================== */
function openCandProfile(id){
  const v=videos.find(x=>x.id===id);
  if(!v) return;
  const html=`
    <div class="rprev">
      <div class="rprev-hd">
        <div class="rprev-ava" style="background:${v.grad||'linear-gradient(135deg,#1B6CFF,#7B61FF)'}">${esc((v.name||'·').charAt(0))}</div>
        <div>
          <div class="pv-name">${esc(v.anonymous?'匿名用户':v.name)}</div>
          <div class="pv-sub">${esc(v.expectRole)} · ${esc(v.exp)} · ${esc(v.city)}</div>
        </div>
      </div>
      ${maskTagHTML(v)?`<div style="margin-bottom:10px">${maskTagHTML(v)}</div>`:''}
      <div class="subcard">
        <div class="pv-sec" style="margin-top:0"><h4>自我介绍</h4>
          <div class="pv-item"><div class="t3">${esc(v.intro||'')}</div></div>
        </div>
        <div class="pv-sec"><h4>求职意向</h4>
          <div class="pv-item"><div class="t1">${esc(v.expectRole)}</div>
          <div class="t2">期望薪资 ${esc(v.salary)} · ${esc(v.city)} · ${esc(v.exp)}</div></div>
        </div>
        <div class="pv-sec"><h4>视频简历</h4>
          <div class="pv-item"><div class="t2">时长 ${v.duration||0} 秒 · ${esc(v.status||'已通过')}${v.maskId?' · 🎭 '+(v.maskName||'道具遮脸'):''}</div></div>
        </div>
      </div>
    </div>`;
  pushPage({
    title:'候选人资料',html,
    bar:`<button class="btn ghost" style="flex:0 0 auto;padding:12px 16px" data-act="dm" data-id="${id}">${I.chat}</button>
         <button class="btn primary block" data-act="dm" data-id="${id}">打招呼</button>`
  });
}

/* ==================== 企业端：发布职位 ==================== */
function openPublishJob(){
  if(!requireCompany('发布职位')) return;
  pushPage({
    title:'发布职位',
    html:`<div class="form">
      <div class="subcard">
        <div class="field"><label>职位名称</label><input class="input" id="pjTitle" placeholder="如 SMT操作员"></div>
        <div class="row2">
          <div class="field"><label>薪资</label><input class="input" id="pjSalary" placeholder="如 6-8K"></div>
          <div class="field"><label>城市</label>
            <select class="input" id="pjCity">${citySelectHTML(company.city||'东莞')}</select></div>
        </div>
        <div class="field"><label>所属行业</label>
          <input class="input" id="pjIndustry" data-combo="industry" placeholder="选择或输入行业"></div>
        <div class="row2">
          <div class="field"><label>经验</label>
            <select class="input" id="pjExp">${['经验不限','1-3年','3-5年','5年以上'].map(x=>`<option>${x}</option>`).join('')}</select></div>
          <div class="field"><label>学历</label>
            <select class="input" id="pjEdu">${['学历不限','高中/中专','大专','本科'].map(x=>`<option>${x}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>职位类别</label>
          <select class="input" id="pjCat">${CATS.filter(c=>c!=='全部').map(c=>`<option>${c}</option>`).join('')}</select></div>
        <div class="field"><label>具体工种</label>
          <input class="input" id="pjRole" data-combo="role" placeholder="选择或输入工种"></div>
        <div class="field" style="margin-bottom:0"><label>职位描述</label>
          <textarea class="input" id="pjDesc" placeholder="简单描述工作内容与要求"></textarea></div>
      </div>
    </div>`,
    bar:`<button class="btn primary block" data-act="doPublishJob">发布</button>`,
    onMount:root=>{ wireCombos(root); }
  });
}

/* ==================== 事件分发 ==================== */
document.addEventListener('click',async function(e){
  const t=e.target.closest('[data-act]');
  if(!t) return;
  const act=t.dataset.act;
  const id=t.dataset.id;

  switch(act){
    case 'tab':
      switchTab(t.dataset.tab);
      break;

    case 'back':
      popPage();
      break;

    case 'switchRole':{
      role = role==='seeker'?'company':'seeker';
      LS.set('role',role);
      renderJobs(); renderFeed(); renderMe(); renderTabbar();
      toast(role==='seeker'?'已切换为求职者身份':'已切换为企业身份','🔁');
      break;
    }

    case 'agOpen':
      openGate(t.dataset.who==='login'?'login':(t.dataset.who==='company'?'company':'seeker'));
      break;

    case 'openAuthCenter':
      openAuthCenter();
      break;

    case 'logout':
      confirmDialog('退出登录','退出后需要重新用手机号登录；本机保存的简历、投递记录和认证信息不会删除。','退出').then(function(ok){
        if(!ok) return;
        account=null; LS.del('account');
        gateState.step='login';
        gateState.phone=LS.get('lastPhone','')||'';
        gateState.code=''; gateState.smsToken=''; gateState.agree=false;
        closeGate();
        while(pageStack.length) popPage();
        switchTab('jobs');
        refreshAll();
        toast('已退出登录','👋');
        openGate('login',{mandatory:true});
      });
      break;

    case 'setCity':
      city=t.dataset.city; LS.set('city',city);
      $$('#cityChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.city===city));
      renderJobList();
      break;

    case 'setCat':
      cat=t.dataset.cat;
      $$('#catChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.cat===cat));
      renderJobList();
      break;

    case 'resetFilters':
      q=''; cat='全部';
      const si=$('#jobSearch'); if(si) si.value='';
      $$('#catChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.cat==='全部'));
      renderJobList();
      break;

    case 'gotoJobs':
      popPage();
      setTimeout(()=>switchTab('jobs'),120);
      break;

    case 'openRecorder':
      openRecorder();
      break;

    case 'updateMyVideo':
      openRecorder(t.dataset.id);
      break;

    /* ---------- 道具 ---------- */
    case 'openMasks':
      openMasksPage();
      break;

    case 'tapMask':{
      const mid=t.dataset.maskid;
      const m=MASK_MAP[mid];
      if(!m) break;
      if(isMaskUnlocked(mid)){ toast('该道具已解锁，可在录制时使用'); break; }
      const ok=await confirmDialog('解锁会员道具','¥2 解锁该道具（演示环境，不实际扣费）','确认解锁');
      if(!ok) break;
      unlockMask(mid);
      t.classList.remove('lock');
      const lk=t.querySelector('.mp-lock'); if(lk) lk.remove();
      const st=$('#maskStat'); if(st) st.textContent='已解锁 '+maskUnlockedCount()+'/'+MASKS.length;
      renderMe();
      toast('道具已解锁','🎉');
      break;
    }

    case 'openJob':
      openJobDetail(id);
      break;

    case 'apply':
      applyJob(id);
      break;

    case 'like':{
      const v=videos.find(x=>x.id===id);
      if(!v) break;
      v.liked=!v.liked;
      v.likes=(v.likes||0)+(v.liked?1:-1);
      if(v.likes<0) v.likes=0;
      saveVideos();
      rerenderFeedCard(id);
      break;
    }

    case 'fav':{
      const v=videos.find(x=>x.id===id);
      if(!v) break;
      v.fav=!v.fav; saveVideos();
      rerenderFeedCard(id);
      toast(v.fav?'已收藏该视频简历':'已取消收藏');
      break;
    }

    case 'mute':{
      const card=t.closest('.vcard');
      if(!card) break;
      const vid=card.querySelector('video');
      if(!vid) break;
      vid.muted=!vid.muted;
      if(!vid.muted){ vid.play().catch(()=>{}); }
      t.innerHTML=vid.muted?I.speaker:I.mute;
      $$('#feed video').forEach(o=>{ if(o!==vid) o.muted=true; });
      break;
    }

    case 'feedSort':
      feedSort=t.dataset.sort;
      savedFeedScroll=0;
      renderFeed();
      break;

    case 'dm':{
      const v=videos.find(x=>x.id===id);
      if(!v) break;
      let c=chats.find(x=>x.name===v.name);
      if(!c){
        c={id:uid('c'),name:v.name,sub:(v.expectRole||'候选人')+' · 求职者',avatar:(v.name||'·').charAt(0),
           color:'#1B6CFF',unread:0,ts:Date.now(),msgs:[{from:'them',text:v.intro||'你好！',t:Date.now()}]};
        chats.unshift(c);
        saveChats();
      }
      renderMsg(); renderTabbar();
      openChat(c.id);
      break;
    }

    case 'candProfile':
      openCandProfile(id);
      break;

    case 'openChat':
      openChat(id);
      break;

    case 'sendMsg':
      doSend(t.dataset.id);
      break;

    case 'playMyVideo':
      playVideoModal(id);
      break;

    case 'shareResume':
      shareResume();
      break;
    case 'openResumeEdit':
      openResumeEdit();
      break;

    case 'saveResumeDone':
      saveResume();
      popPage();
      renderMe();
      toast('简历已保存','✅');
      break;

    case 'previewResume':
      openResumePreview();
      break;

    case 'shareResume':
      toast('上线后可分享简历链接','🔗');
      break;

    case 'openApplications':
      openApplications();
      break;

    case 'publishJob':
      openPublishJob();
      break;

    case 'doPublishJob':{
      const title=$('#pjTitle').value.trim();
      if(!title){ toast('请填写职位名称'); break; }
      const j={
        id:uid('cj'), title,
        company:company.name,
        salary:$('#pjSalary').value.trim()||'面议',
        city:$('#pjCity').value,
        exp:$('#pjExp').value,
        edu:$('#pjEdu').value,
        cat:$('#pjCat').value,
        industry:($('#pjIndustry')?$('#pjIndustry').value.trim():''),
        role:($('#pjRole')?$('#pjRole').value.trim():''),
        tags:['五险一金','包住'],
        desc:$('#pjDesc').value.trim()||'详情面谈',
        duties:[$('#pjDesc').value.trim()||'按岗位要求完成日常工作'],
        reqs:['能吃苦耐劳，服从安排','有相关经验者优先'],
        welfare:['五险一金','包住','节日福利'],
        hr:'招聘负责人',videoPriority:true,online:true,ts:Date.now()
      };
      companyJobs.unshift(j); saveCompanyJobs();
      popPage(); renderMe(); renderJobs();
      toast('职位已发布','🎉');
      break;
    }

    case 'toggleJob':{
      const j=companyJobs.find(x=>x.id===id);
      if(!j) break;
      j.online=(j.online===false);
      saveCompanyJobs(); renderMe(); renderJobs();
      toast(j.online?'职位已上线':'职位已下线');
      break;
    }

    case 'delJob':{
      const j=companyJobs.find(x=>x.id===id);
      if(!j) break;
      const ok=await confirmDialog('删除职位','确定要删除「'+j.title+'」吗？','删除');
      if(!ok) break;
      companyJobs=companyJobs.filter(x=>x.id!==id);
      saveCompanyJobs(); renderMe(); renderJobs();
      toast('已删除');
      break;
    }

    case 'editJob':
      toast('演示版暂不支持在线编辑职位');
      break;

    case 'coViewVideo':{
      if(!requireCompany('查看候选人简历')) break;
      const v=videos.find(x=>x.id===id);
      if(!v) break;
      pushPage({
        title:'视频简历',
        html:`<div style="padding:14px">
          <div class="rprev-video" style="max-height:360px">
            ${videoURLs[id]?`<video src="${videoURLs[id]}" controls autoplay playsinline></video>`
              :`<div class="vph" style="background:${v.grad||'linear-gradient(135deg,#6a8cff,#a06bff)'}">
                  <div class="vph-ava">${esc((v.name||'·').charAt(0))}</div>
                  <div class="vph-row">${I.userO}<span>视频自我介绍</span></div>
                </div>`}
            ${(videoURLs[id] && v.maskId && !v.maskBaked)?maskOverlayHTML(v):''}
          </div>
          <div class="subcard">
            <div>${maskTagHTML(v)}</div>
            <div style="font-size:calc(15px*var(--fs,1));font-weight:800">${esc(v.anonymous?'匿名用户':v.name)}</div>
            <div style="font-size:calc(11px*var(--fs,1));color:#999;margin-top:6px">${esc(v.expectRole)} · ${esc(v.exp)} · ${esc(v.city)} · ${esc(v.salary)}</div>
            <div style="font-size:calc(11.5px*var(--fs,1));color:#444;margin-top:10px;line-height:1.7">${esc(v.intro||'')}</div>
            <div style="font-size:calc(10.5px*var(--fs,1));color:#999;margin-top:10px">时长 ${v.duration||0} 秒${v.maskId?' · 🎭 已遮脸':''}</div>
          </div>
          <div style="display:flex;gap:10px">
            <button class="btn ghost" style="flex:1" data-act="coSetStatus" data-id="${id}" data-s="不合适">不合适</button>
            <button class="btn primary" style="flex:1.4" data-act="coSetStatus" data-id="${id}" data-s="已通过">通过并打招呼</button>
          </div>
        </div>`,
        onMount:el=>initMaskOverlays(el)
      });
      break;
    }

    case 'coSetStatus':{
      const v=videos.find(x=>x.id===id);
      if(!v) break;
      v.coStatus=t.dataset.s;
      saveVideos();
      popPage();
      renderMe();
      if(t.dataset.s==='已通过'){
        setTimeout(()=>{
          let c=chats.find(x=>x.name===v.name);
          if(!c){
            c={id:uid('c'),name:v.name,sub:(v.expectRole||'候选人')+' · 求职者',avatar:(v.name||'·').charAt(0),
               color:'#1B6CFF',unread:0,ts:Date.now(),msgs:[]};
            chats.unshift(c);
          }
          c.msgs.push({from:'them',text:'你好，你的视频简历很不错，方便聊聊吗？',t:Date.now()});
          c.ts=Date.now(); saveChats(); renderMsg(); renderTabbar();
          openChat(c.id);
        },160);
      }else{
        toast('已标记为不合适');
      }
      break;
    }
  }
});

/* 企业信息实时保存 */
document.addEventListener('input',e=>{
  const k=e.target.dataset.co;
  if(!k) return;
  company[k]=e.target.value;
  saveCompany();
});

/* 输入框聚焦滚动到可视区 */
document.addEventListener('focusin',e=>{
  const t=e.target;
  if(t && t.matches && t.matches('input,textarea,select')){
    setTimeout(()=>{
      try{ t.scrollIntoView({block:'center',behavior:'smooth'}); }catch(err){}
    },320);
  }
});

/* 重新渲染单张视频卡（保持滚动位置） */
function rerenderFeedCard(id){
  const v=videos.find(x=>x.id===id);
  if(!v) return;
  const feed=$('#feed');
  if(!feed) return;
  const card=feed.querySelector('.vcard[data-id="'+id+'"]');
  if(!card) return;
  const tmp=document.createElement('div');
  tmp.innerHTML=vcardHTML(v);
  const nw=tmp.firstElementChild;
  const oldVid=card.querySelector('video');
  const wasPlaying=oldVid && !oldVid.paused;
  card.replaceWith(nw);
  initMaskOverlays(nw);
  if(wasPlaying){ const nv=nw.querySelector('video'); if(nv) nv.play().catch(()=>{}); }
  if(feedObserver){ feedObserver.disconnect(); $$('.vcard',feed).forEach(c=>feedObserver.observe(c)); }
}

/* ==================== 账号 · 实名认证 ==================== */

const DEMO_SMS_CODE=null; /* v166：888888 / devCode 回退已下线，登录只认真后端 */
/* ---------- 后端核验（EdgeOne Functions）---------- */
const apiState={mode:'unknown',sms:'unknown'};
async function apiHealth(){
  try{
    const r=await fetch('/api/v1/health',{cache:'no-store'});
    if(!r.ok) throw 0;
    const j=await r.json();
    apiState.mode=(j&&j.ok)?'server':'local';
    apiState.sms=(j&&j.ok)?'server':'local';
  }catch(e){ apiState.mode='local'; apiState.sms='local'; }
  return apiState;
}
async function apiPost(path,body){
  const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  let j=null;
  try{ j=await r.json(); }catch(e){ j=null; }
  return {ok:r.ok,status:r.status,data:j};
}
/* ---------- 简历上云（真后端 /api/v1，Bearer token）---------- */
function authHeaders(){
  const h={'content-type':'application/json'};
  if(account&&account.token) h['authorization']='Bearer '+account.token;
  return h;
}
function resumeToServer(){
  const r=resume||{};
  const w=(r.works&&r.works[0])||{};
  const e=(r.edus&&r.edus[0])||{};
  const y=parseInt(String(r.birth||'').slice(0,4),10);
  return {
    name:r.name||'',
    phone:(account&&account.phone)||r.phone||'',
    expect_job:r.expectRole||'',
    city:r.city||'',
    birth_year:(y>=1940&&y<=2015)?y:null,
    expect_salary:r.expectSalary||'',
    onboard_time:r.onboard||'',
    education:e.degree||'',
    major:e.major||'',
    last_company:w.company||'',
    last_title:w.position||'',
    last_from:w.start||'',
    last_to:w.end||'',
    last_desc:w.desc||'',
    skills:(r.skills||[]).slice(0,3)
  };
}
function resumeFromServer(s){
  if(!s) return;
  resume=resume||{};
  const set=(k,v)=>{ if(v!=null&&String(v).trim()!=='') resume[k]=v; };
  set('name',s.name); set('city',s.city); set('expectRole',s.expect_job);
  set('expectSalary',s.expect_salary);
  if(s.birth_year) resume.birth=String(s.birth_year);
  if(s.education||s.major){
    resume.edus=resume.edus&&resume.edus.length?resume.edus:[{school:'',major:'',degree:''}];
    if(s.education) resume.edus[0].degree=s.education;
    if(s.major) resume.edus[0].major=s.major;
  }
  if(s.last_company||s.last_title){
    resume.works=resume.works&&resume.works.length?resume.works:[{company:'',position:'',start:'',end:'',desc:''}];
    if(s.last_company) resume.works[0].company=s.last_company;
    if(s.last_title) resume.works[0].position=s.last_title;
    if(s.last_from) resume.works[0].start=s.last_from;
    if(s.last_to) resume.works[0].end=s.last_to;
    if(s.last_desc) resume.works[0].desc=s.last_desc;
  }
  if(Array.isArray(s.skills)&&s.skills.length) resume.skills=s.skills;
  LS.set('resume',resume);
}
let resumeSyncTimer=null, resumeSyncing=false, resumeDirty=false;
function queueResumeSync(){
  if(!(account&&account.token)) return;
  clearTimeout(resumeSyncTimer);
  resumeSyncTimer=setTimeout(pushResume,1200);
}
async function pushResume(){
  if(!(account&&account.token)) return;
  if(resumeSyncing){ resumeDirty=true; return; }
  resumeSyncing=true;
  try{
    const r=await fetch('/api/v1/resume',{method:'PUT',headers:authHeaders(),body:JSON.stringify(resumeToServer())});
    if(r.status===401){ account&&(account.token=''); saveAccount(); }
  }catch(e){}
  resumeSyncing=false;
  if(resumeDirty){ resumeDirty=false; pushResume(); }
}
async function pullResume(){
  if(!(account&&account.token)) return null;
  try{
    const r=await fetch('/api/v1/resume',{headers:authHeaders(),cache:'no-store'});
    if(!r.ok) return null;
    const j=await r.json();
    if(j&&j.resume) resumeFromServer(j.resume);
    return j&&j.resume;
  }catch(e){ return null; }
}
let account = LS.get('account',null);
let seekerAuth = LS.get('seekerAuth',null);
let companyAuth = LS.get('companyAuth',null);
let gateState={step:'login',who:'seeker',phone:'',code:'',agree:false,upload:'',smsToken:''};

const saveAccount=()=>LS.set('account',account);
const saveSeekerAuth=()=>LS.set('seekerAuth',seekerAuth);
const saveCompanyAuth=()=>LS.set('companyAuth',companyAuth);

function isPhone(p){ return /^1[3-9]\d{9}$/.test(String(p||'').trim()); }
function maskPhone(p){ return p? String(p).replace(/^(\d{3})\d{4}(\d{4})$/,'$1 **** $2') : ''; }
function maskId(s){ s=String(s||''); return s.length>8 ? s.slice(0,4)+'**********'+s.slice(-4) : s; }

/* 18 位身份证：校验位 + 出生日期 + 年龄 */
function idCardOk(id){
  id=String(id||'').trim().toUpperCase();
  if(!/^\d{17}[\dX]$/.test(id)) return false;
  const w=[7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2];
  const c=['1','0','X','9','8','7','6','5','4','3','2'];
  let s=0;
  for(let i=0;i<17;i++) s+=parseInt(id[i],10)*w[i];
  if(c[s%11]!==id[17]) return false;
  const y=+id.slice(6,10), m=+id.slice(10,12), d=+id.slice(12,14);
  if(y<1900||y>2100||m<1||m>12||d<1||d>31) return false;
  const dt=new Date(y,m-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==m-1||dt.getDate()!==d) return false;
  const age=new Date().getFullYear()-y;
  if(age<16||age>100) return false;
  return true;
}

/* 18 位统一社会信用代码（GB 32100-2015 校验位） */
function usccOk(code){
  code=String(code||'').replace(/\s/g,'').toUpperCase();
  if(code.length!==18) return false;
  const CH='0123456789ABCDEFGHJKLMNPQRTUWXY';
  const w=[1,3,9,27,19,26,16,17,20,29,25,13,8,24,10,30,28];
  let s=0;
  for(let i=0;i<17;i++){
    const v=CH.indexOf(code[i]);
    if(v<0) return false;
    s+=v*w[i];
  }
  let c=31-(s%31);
  if(c===31) c=0;
  return CH[c]===code[17];
}

/* 认证跟着手机号走：换个手机号登录，之前的实名不算数 */
function isSeekerVerified(){
  if(!(seekerAuth&&seekerAuth.status==='ok')) return false;
  if(account&&seekerAuth.phone&&seekerAuth.phone!==account.phone) return false;
  return true;
}
function isCompanyVerified(){
  if(!(companyAuth&&companyAuth.status==='ok')) return false;
  if(account&&companyAuth.phone&&companyAuth.phone!==account.phone) return false;
  return true;
}
function roleVerified(r){ return r==='seeker'?isSeekerVerified():isCompanyVerified(); }

function refreshAll(){
  renderJobs(); renderFeed(); renderMsg(); renderMe(); renderTabbar();
}

/* ---------- 弹层 ---------- */
const IC_BACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
const IC_X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';

/* 弹层窗口：返回栈 + 关闭键 + 安卓物理返回键 + 键盘避让 */
let gateStack=[], gateResume=null, gateMandatory=false;
/* 统一历史栈：弹层与子页面各占一格，安卓返回键逐层退 */
let histDepth=0, histGuard=false;
function pushHist(){
  try{ history.pushState({vh:1},''); histDepth++; }catch(e){}
}
function dropHist(){
  if(histDepth<=0) return;
  histDepth--; histGuard=true;
  try{ history.back(); }catch(e){ histGuard=false; }
}
function syncGateKeys(){
  const b=$('#agBack');
  if(b) b.style.visibility=(gateStack.length||gateState.step!=='login')?'visible':'hidden';
}

function openGate(step, opts){
  const wantMandatory=!!(opts&&opts.mandatory);
  let g=$('#authGate');
  if(!g){
    g=document.createElement('div');
    g.id='authGate';
    g.setAttribute('role','dialog');
    g.setAttribute('aria-modal','true');
    g.innerHTML='<div class="ag-bar">'
      +'<button class="ag-nav ag-back" id="agBack" type="button" aria-label="返回">'+IC_BACK+'</button>'
      +'<button class="ag-nav ag-x" id="agClose" type="button" aria-label="关闭">'+IC_X+'</button>'
      +'</div>'
      +'<div class="ag-scroll" id="agScroll"></div>';
    phone().appendChild(g);
    const bk=$('#agBack'), cl=$('#agClose');
    if(bk) bk.addEventListener('click',gateBack);
    if(cl) cl.addEventListener('click',function(){ if(gateMandatory) return; closeGate(); });
    document.addEventListener('keydown',function(e){
      if(e.key!=='Escape') return;
      if(gateMandatory) return;
      const gg=$('#authGate');
      if(gg&&gg.classList.contains('on')) closeGate();
    });
  }
  const st=step||'login';
  const isOpen=g.classList.contains('on');
  /* 强制流程（先登录、再实名）：不给关闭键和返回键，安卓物理返回键也退不掉 */
  if(wantMandatory) gateMandatory=true;
  else if(!isOpen) gateMandatory=false;
  const gbar=g.querySelector('.ag-bar');
  if(gbar) gbar.style.display=gateMandatory?'none':'';
  if(isOpen&&gateState.step!==st) gateStack.push(gateState.step);
  if(!isOpen) gateStack=[];
  gateState.step=st;
  if(st==='login'){
    gateState.code=''; gateState.smsToken=''; gateState.agree=false;
    if(!gateState.phone) gateState.phone=LS.get('lastPhone','')||'';
  }
  g.classList.add('on');
  /* 装到主屏幕的提示条不压在弹层上 */
  const tip=document.getElementById('pwaTip');
  if(tip) tip.style.visibility='hidden';
  pushHist();
  drawGate();
  const sc=$('#agScroll'); if(sc) sc.scrollTop=0;
  syncGateKeys();
}
function gateBack(){
  if(gateMandatory) return;
  if(gateStack.length){
    gateState.step=gateStack.pop();
    drawGate();
    syncGateKeys();
    const sc=$('#agScroll'); if(sc) sc.scrollTop=0;
    return;
  }
  closeGate();
}
function closeGate(silent, force){
  if(gateMandatory&&!force) return;
  const g=$('#authGate');
  if(g){
    g.classList.remove('on');
    g.style.removeProperty('--kb');
  }
  gateStack=[]; gateResume=null; gateMandatory=false;
  const tip=document.getElementById('pwaTip');
  if(tip) tip.style.visibility='';
  syncGateKeys();
  if(!silent) dropHist();
}
function finishLogin(msg,icon){
  const f=gateResume;
  gateResume=null;
  gateMandatory=false;
  closeGate();
  refreshAll();
  if(msg) toast(msg,icon||'👋');
  if(typeof f==='function'){ setTimeout(function(){ try{ f(); }catch(e){} },280); }
}
function gateErr(msg){
  const e=$('#agErr');
  if(e){ e.textContent=msg; e.classList.add('on'); }
  toast(msg,'!');
}
function tryAutoLogin(){
  if(gateState.step!=='login') return;
  if(gateState.code.length!==6||!gateState.agree) return;
  setTimeout(function(){
    if(gateState.step==='login'&&gateState.code.length===6&&gateState.agree) doLogin();
  },160);
}
function hintAgree(){
  const row=$('#lgAgreeRow');
  if(row){
    row.classList.add('shake');
    setTimeout(function(){ row.classList.remove('shake'); },600);
  }
  toast('请先勾选《用户服务协议》与《隐私政策》','!');
}

function gateTop(title,sub){
  return '<div class="ag-top">'
    +'<div class="ag-logo">V</div>'
    +'<div class="ag-h1">'+title+'</div>'
    +'<div class="ag-sub">'+sub+'</div>'
  +'</div>';
}

function drawGate(){
  const g=$('#authGate');
  if(!g) return;
  const st=gateState.step;
  let html='';

  if(st==='login'){
    const who=gateState.who||'seeker';
    const lastPhone=LS.get('lastPhone','');
    const demo=apiState.sms!=='aliyun';
    html='<div class="lg-hero">'
      +'<div class="lg-logo">V</div>'
      +'<div class="lg-brand">视频招聘站</div>'
      +'<div class="lg-slogan">录一段视频，让好工作先看见你</div>'
    +'</div>'
    +'<div class="lg-who">'
      +'<button class="lg-who-b'+(who==='seeker'?' on':'')+'" data-gwho="seeker">我要找工作</button>'
      +'<button class="lg-who-b'+(who==='company'?' on':'')+'" data-gwho="company">我要招人</button>'
    +'</div>'
    +'<div class="ag-form">'
      +'<div class="ag-f"><label class="ag-lbl">手机号</label>'
        +'<div class="lg-phone"><span class="lg-cc">+86</span>'
          +'<input class="lg-inp" id="lgPhone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="请输入 11 位手机号" value="'+esc(gateState.phone)+'"></div>'
        +(lastPhone&&!gateState.phone?'<button class="lg-recall" id="lgRecall">上次登录 '+maskPhone(lastPhone)+' · 一键填入</button>':'')
      +'</div>'
      +'<div class="ag-f"><label class="ag-lbl">短信验证码</label>'
        +'<div class="lg-code">'
          +'<input class="lg-inp" id="lgCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 位验证码" value="'+esc(gateState.code)+'">'
          +'<button class="lg-get" id="lgGet">获取验证码</button>'
        +'</div>'
        +(demo?'<div class="lg-demo">演示环境未接短信通道：验证码固定 <b>888888</b>，点「获取验证码」后自动填入</div>':'')
      +'</div>'
      +'<div class="ag-agree" id="lgAgreeRow">'
        +'<div class="ag-box'+(gateState.agree?' on':'')+'" id="lgAgree"></div>'
        +'<div>我已阅读并同意 <b data-doc="terms" role="link">《用户服务协议》</b> 与 <b data-doc="privacy" role="link">《隐私政策》</b>；未注册的手机号将自动创建账号</div>'
      +'</div>'
      +'<div class="ag-err" id="agErr"></div>'
    +'</div>'
    +'<div class="ag-cta"><button class="btn primary block" id="lgSubmit">登录 / 注册</button></div>'
    +'<div class="lg-alt">首次用手机号登录即完成注册，登录后需实名认证才能使用。<br>登录一次，本机长期有效，下次打开直接进主界面。</div>';

  }else if(st==='profile'){
    const isS=(gateState.who||role)!=='company';
    html=gateTop(isS?'完善求职资料':'完善企业资料',
      isS?'资料填得越全，企业回复越快，30 秒搞定。':'填好企业信息，就能发布职位、查看候选人。')
    +'<div class="ag-form">'
      +(isS
        ?'<div class="ag-f"><label class="ag-lbl">姓名</label><input class="ag-inp" id="pfName" placeholder="真实姓名" value="'+esc((resume&&resume.name)||'')+'"></div>'
         +'<div class="ag-f"><label class="ag-lbl">求职意向</label><input class="ag-inp" id="pfWant" placeholder="如：CNC 操机 / 质检 / 普工" value="'+esc((resume&&resume.expectRole)||'')+'"></div>'
         +'<div class="ag-f"><label class="ag-lbl">期望城市</label><input class="ag-inp" id="pfCity" placeholder="如：东莞" value="'+esc(city||'')+'"></div>'
        :'<div class="ag-f"><label class="ag-lbl">企业全称</label><input class="ag-inp" id="pfCo" placeholder="与营业执照一致" value="'+esc((company&&company.name)||'')+'"></div>'
         +'<div class="ag-f"><label class="ag-lbl">你的姓名</label><input class="ag-inp" id="pfHr" placeholder="HR / 负责人姓名" value=""></div>'
         +'<div class="ag-f"><label class="ag-lbl">所在城市</label><input class="ag-inp" id="pfCity" placeholder="如：东莞" value="'+esc(city||'')+'"></div>')
      +'<div class="ag-err" id="agErr"></div>'
    +'</div>'
    +'<div class="ag-cta"><button class="btn primary block" id="pfSave">完成，进入首页</button></div>'
    +'<div class="ag-cta" style="padding-top:10px"><button class="btn ghost block" id="pfSkip">先跳过</button></div>';

  }else if(st==='pick'){
    html=gateTop('选择认证身份',maskPhone(account&&account.phone)+' 已注册。求职者和企业两类身份都需要实名，可先认证一个，另一个到「我的 → 账号与实名」里补。')
    +'<div class="ag-role">'
      +'<button class="ag-card" data-g="pick" data-who="seeker">'
        +'<div class="ag-ci">'+I.user+'</div>'
        +'<div style="flex:1"><div class="ag-ct">我是求职者</div>'
        +'<div class="ag-cd">实名后即可投递简历、录制视频简历，企业端会看到「已实名」标识。</div></div>'
        +'<span class="ag-badge '+(isSeekerVerified()?'ok':'no')+'">'+(isSeekerVerified()?'已实名':'待认证')+'</span>'
      +'</button>'
      +'<button class="ag-card" data-g="pick" data-who="company">'
        +'<div class="ag-ci">'+I.building+'</div>'
        +'<div style="flex:1"><div class="ag-ct">我是企业 / HR</div>'
        +'<div class="ag-cd">营业执照 + 法人实名认证后，才能发布职位、查看候选人简历。</div></div>'
        +'<span class="ag-badge '+(isCompanyVerified()?'ok':'no')+'">'+(isCompanyVerified()?'已认证':'待认证')+'</span>'
      +'</button>'
    +'</div>'
    +'<div class="ag-note">企业认证需营业执照上的企业全称与 18 位统一社会信用代码。</div>';

  }else if(st==='seeker'){
    html=gateTop('求职者实名认证','姓名与身份证号需一致，投递时企业会看到「已实名」标识。')
    +'<div class="ag-form">'
      +'<div class="ag-f"><label class="ag-lbl">真实姓名</label>'
        +'<input class="ag-inp" id="agName" placeholder="与身份证一致" value="'+esc(seekerAuth?seekerAuth.name:"")+'"></div>'
      +'<div class="ag-f"><label class="ag-lbl">身份证号</label>'
        +'<input class="ag-inp" id="agIdNo" maxlength="18" placeholder="18 位身份证号" value="'+esc(seekerAuth?seekerAuth.idNo:"")+'"></div>'
      +'<div class="ag-f"><label class="ag-lbl">身份证人像面（选填）</label>'
        +'<label class="ag-upload" for="agFile"><span class="ag-up-i">＋</span><span id="agFileName">上传照片，仅本机保存</span></label>'
        +'<input type="file" id="agFile" accept="image/*" hidden></div>'
      +'<div class="ag-err" id="agErr"></div>'
    +'</div>'
    +'<div class="ag-cta"><button class="btn primary block" id="agSubmitSeeker">提交实名认证</button></div>'
    +'<div class="ag-note">'+(apiState.mode==='aliyun'?'提交后由阿里云实人认证核验姓名与身份证号是否一致。':'当前仅校验身份证号的校验位，配置密钥后自动切换权威核验。')+'身份证号不做对外公开。</div>';

  }else if(st==='company'){
    html=gateTop('企业认证','营业执照信息需与工商登记一致，认证通过后才能发布职位、查看候选人。')
    +'<div class="ag-form">'
      +'<div class="ag-f"><label class="ag-lbl">企业全称</label>'
        +'<input class="ag-inp" id="agCoName" placeholder="与营业执照一致" value="'+esc(companyAuth?companyAuth.name:(company?company.name:""))+'"></div>'
      +'<div class="ag-f"><label class="ag-lbl">统一社会信用代码</label>'
        +'<input class="ag-inp" id="agUscc" maxlength="18" placeholder="18 位统一社会信用代码" value="'+esc(companyAuth?companyAuth.uscc:"")+'"></div>'
      +'<div class="ag-f"><label class="ag-lbl">法定代表人 / HR 姓名</label>'
        +'<input class="ag-inp" id="agLegal" placeholder="实名经办人姓名" value="'+esc(companyAuth?companyAuth.legal:"")+'"></div>'
      +'<div class="ag-f"><label class="ag-lbl">经办人身份证号</label>'
        +'<input class="ag-inp" id="agLegalId" maxlength="18" placeholder="18 位身份证号" value="'+esc(companyAuth?companyAuth.legalId:"")+'"></div>'
      +'<div class="ag-f"><label class="ag-lbl">营业执照（选填）</label>'
        +'<label class="ag-upload" for="agFile"><span class="ag-up-i">＋</span><span id="agFileName">上传营业执照照片，仅本机保存</span></label>'
        +'<input type="file" id="agFile" accept="image/*" hidden></div>'
      +'<div class="ag-err" id="agErr"></div>'
    +'</div>'
    +'<div class="ag-cta"><button class="btn primary block" id="agSubmitCompany">提交企业认证</button></div>'
    +'<div class="ag-note">'+(apiState.mode==='aliyun'?'提交后由阿里云核验企业名称与统一社会信用代码是否一致。':'当前仅校验统一社会信用代码的校验位，配置密钥后自动切换工商核验。')+'</div>';

  }else if(st==='doc'){
    const d=GATE_DOCS[gateState.doc||'terms']||GATE_DOCS.terms;
    html='<div class="ag-docwrap">'
      +'<div class="ag-doc-h">'+d.title+'</div>'
      +'<div class="ag-doc-meta">更新日期：2026 年 12 月 1 日</div>'
      +'<div class="ag-doc">'+d.html+'</div>'
    +'</div>';
  }

  const sc=$('#agScroll');
  if(sc){ sc.innerHTML=html; sc.scrollTop=0; }
  bindGate();
  syncGateKeys();
}

/* 协议正文 */
const GATE_DOCS={
  terms:{
    title:'用户服务协议',
    html:'<p>欢迎使用视频招聘站。请在使用前阅读本协议，注册或登录即表示你同意本协议全部内容。</p>'
      +'<h4>一、账号与身份</h4>'
      +'<p>你使用本人手机号接收验证码登录，手机号即为账号。请确保手机号为本人所有，因转借、转让造成的损失由你自行承担。</p>'
      +'<h4>二、实名与信息真实性</h4>'
      +'<p>求职者需提交本人姓名与身份证号完成实名认证，企业需提交营业执照信息与经办人实名信息。你承诺所提交的资料真实、准确、有效，不得冒用他人身份或伪造企业资质。</p>'
      +'<h4>三、发布内容规范</h4>'
      +'<p>视频简历、职位信息、聊天内容不得含有虚假招聘、收费押金、传销、色情、歧视性内容或其他违反法律法规的信息。一经发现，平台可下架内容、限制功能直至封禁账号。</p>'
      +'<h4>四、平台责任边界</h4>'
      +'<p>平台提供信息展示与撮合服务，不对招聘方的实际用工行为、薪酬发放承担担保责任。请在入职前核实企业资质，签订书面劳动合同。</p>'
      +'<h4>五、协议变更</h4>'
      +'<p>协议内容如有更新，将在站内公告。继续使用即视为接受更新后的协议。</p>'
  },
  privacy:{
    title:'隐私政策',
    html:'<p>我们只收集为你提供招聘服务所必需的信息，并按最小必要原则处理。</p>'
      +'<h4>一、我们收集什么</h4>'
      +'<p>手机号（登录与身份识别）、姓名与身份证号（实名认证）、求职意向与视频简历（投递给企业）、企业名称与统一社会信用代码（企业认证）。</p>'
      +'<h4>二、如何使用</h4>'
      +'<p>实名信息仅用于本站身份标识与真实性核验，身份证号在页面上一律脱敏显示，不对外公开，也不会展示给招聘方。</p>'
      +'<h4>三、共享范围</h4>'
      +'<p>只有你主动投递时，你的简历与视频才会发送给对应的招聘企业。除此之外不向第三方出售或共享你的个人信息，法律法规另有规定的除外。</p>'
      +'<h4>四、存储与删除</h4>'
      +'<p>数据存储于中国境内服务器。你可以随时在「我的 → 账号与实名」查看、更正资料，或申请删除账号与全部数据。</p>'
      +'<h4>五、本机数据</h4>'
      +'<p>登录状态、简历草稿等保存在你设备的本地存储中，退出登录或清除浏览器数据后即被删除。</p>'
  }
};

function bindGate(){
  const ph=$('#lgPhone');
  if(ph) ph.addEventListener('input',function(){
    const v=ph.value.replace(/\D/g,'').slice(0,11);
    ph.value=v; gateState.phone=v;
    if(v.length===11){
      const ci=$('#lgCode');
      if(ci&&!gateState.smsToken) setTimeout(function(){ try{ci.focus();}catch(e){} },120);
    }
  });
  const codeInp=$('#lgCode');
  if(codeInp) codeInp.addEventListener('input',function(){
    const v=codeInp.value.replace(/\D/g,'').slice(0,6);
    codeInp.value=v; gateState.code=v;
    /* 填满 6 位且已同意协议：自动登录（BOSS / 智联同款） */
    if(v.length===6){
      if(gateState.agree) tryAutoLogin(); else hintAgree();
    }
  });
  const recall=$('#lgRecall');
  if(recall) recall.addEventListener('click',function(){
    const lp=LS.get('lastPhone','');
    if(!lp) return;
    gateState.phone=lp;
    drawGate();
  });
  const getBtn=$('#lgGet');
  if(getBtn) getBtn.addEventListener('click',function(){ sendSmsCode(getBtn); });
  const agree=$('#lgAgree');
  if(agree) agree.addEventListener('click',function(){
    gateState.agree=!gateState.agree;
    agree.classList.toggle('on',gateState.agree);
    /* 先勾协议、后填/自动填验证码，勾上的那一刻直接登录 */
    if(gateState.agree) tryAutoLogin();
  });
  const loginBtn=$('#lgSubmit');
  if(loginBtn) loginBtn.addEventListener('click',doLogin);
  const pfSave=$('#pfSave');
  if(pfSave) pfSave.addEventListener('click',saveProfile);
  const pfSkip=$('#pfSkip');
  if(pfSkip) pfSkip.addEventListener('click',function(){
    finishLogin('已进入首页','👋');
  });
  $$('[data-gwho]').forEach(function(b){
    b.addEventListener('click',function(){
      gateState.who=b.dataset.gwho;
      drawGate();
    });
  });
  const submitSeeker=$('#agSubmitSeeker');
  if(submitSeeker) submitSeeker.addEventListener('click',submitSeekerAuth);
  const submitCompany=$('#agSubmitCompany');
  if(submitCompany) submitCompany.addEventListener('click',submitCompanyAuth);
  const file=$('#agFile');
  if(file) file.addEventListener('change',function(){
    const f=file.files&&file.files[0];
    if(!f) return;
    gateState.upload=f.name;
    const n=$('#agFileName');
    if(n) n.textContent=f.name+' · 已选择';
  });
  $$('[data-g="pick"]').forEach(function(btn){
    btn.addEventListener('click',function(){
      gateState.step = btn.dataset.who==='company' ? 'company' : 'seeker';
      drawGate();
    });
  });
  const skip=$('#agSkip');
  if(skip) skip.addEventListener('click',function(){
    finishLogin();
  });
  $$('[data-doc]').forEach(function(b){
    b.addEventListener('click',function(e){
      e.preventDefault(); e.stopPropagation();
      gateState.doc=b.dataset.doc;
      gateStack.push(gateState.step==='doc'?'login':gateState.step);
      gateState.step='doc';
      drawGate();
      syncGateKeys();
      const sc=$('#agScroll'); if(sc) sc.scrollTop=0;
    });
  });
}

/* 发送验证码：必须拿到 token 才能登录，避免绕过校验 */
async function sendSmsCode(btn){
  if(!isPhone(gateState.phone)){
    gateErr('请先填写正确的 11 位手机号');
    const p=$('#lgPhone'); if(p) p.focus();
    return;
  }
  if(btn.disabled) return;
  btn.disabled=true; btn.textContent='发送中…';
  const res=await apiPost('/api/v1/auth/send-code',{phone:gateState.phone});
  if(!(res.ok&&res.data&&res.data.ok)){
    const d=res.data||{};
    if(res.status===429){
      let wait=parseInt(d.retryAfter,10); if(!(wait>0)) wait=60;
      gateErr('操作太频繁，请 '+(wait>=60?Math.ceil(wait/60)+' 分钟':wait+' 秒')+'后再试');
      btn.disabled=true; btn.textContent=wait+'s 后可重发';
      let l=wait;
      const tk=function(){
        const el=$('#lgGet');
        if(!el||!document.body.contains(el)) return;
        if(l<=0){ el.disabled=false; el.textContent='重新获取'; return; }
        el.textContent=l+'s 后可重发'; l--; setTimeout(tk,1000);
      };
      setTimeout(tk,1000);
      return;
    }
    gateErr(d.message||'验证码发送失败，请稍后再试');
    btn.disabled=false; btn.textContent='获取验证码';
    return;
  }
  gateState.smsToken='1';
  apiState.sms='server';
  if(res.data.devCode){
    gateState.code=String(res.data.devCode);
    const ci=$('#lgCode'); if(ci) ci.value=gateState.code;
    toast('验证码已发送（内测号自动填入），5 分钟内有效','📩');
    tryAutoLogin();
  }else{
    toast('验证码已发送，请查收短信','📩');
  }
  let left=60;
  const el=$('#lgGet');
  const tick=function(){
    if(!el||!document.body.contains(el)) return;
    if(left<=0){ el.disabled=false; el.textContent='重新获取'; return; }
    el.disabled=true;
    el.textContent=left+'s 后重发';
    left--;
    setTimeout(tick,1000);
  };
  tick();
}

async function doLogin(){
  const p=String(gateState.phone||'').trim();
  const c=String(gateState.code||'').trim();
  const btn=$('#lgSubmit');
  if(!isPhone(p)){
    gateErr('请输入正确的 11 位手机号');
    const el=$('#lgPhone'); if(el) el.focus();
    return;
  }
  if(!gateState.smsToken){
    gateErr('请先点「获取验证码」');
    const el=$('#lgGet'); if(el) el.focus();
    return;
  }
  if(c.length!==6){
    gateErr('请输入 6 位短信验证码');
    const el=$('#lgCode'); if(el) el.focus();
    return;
  }
  if(!gateState.agree){ gateErr('请先勾选同意《用户服务协议》与《隐私政策》'); return; }
  if(btn){ btn.disabled=true; btn.textContent='登录中…'; }
  const res=await apiPost('/api/v1/auth/verify',{phone:p,code:c});
  if(btn){ btn.disabled=false; btn.textContent='登录 / 注册'; }
  if(!(res.ok&&res.data&&res.data.ok)){
    const d=res.data||{};
    let msg='验证码不正确，请重新获取';
    if(d.error==='bad_code') msg='验证码不正确或已过期，请重新获取';
    else if(d.message) msg=d.message;
    gateErr(msg);
    return;
  }
  const prevPhone=account&&account.phone;
  const isNew=!prevPhone||prevPhone!==p;
  account={phone:p,at:Date.now(),role:gateState.who||'seeker'};
  saveAccount();
  LS.set('lastPhone',p);
  role=account.role;
  LS.set('role',role);
  gateState.code=''; gateState.smsToken='';
  /* 登录一次就长期免登录：手机号 + 本机凭证存在本地，下次打开直接进 */
  account.token=res.data.token||'';
  account.uid=(res.data.user&&res.data.user.id)||null;
  account.loginAt=Date.now();
  saveAccount();
  await pullResume();
  /* 先登录、再实名：没实名的直接进实名认证，不让进主界面 */
  /* v166：实名按需——登录不再硬拦，投递/传视频/申请认证时才要求 */
  finishLogin('欢迎回来');
}

/* 新用户首次登录后补资料（可跳过） */
function saveProfile(){
  const isS=(gateState.who||role)!=='company';
  const cityEl=$('#pfCity');
  const c=cityEl?cityEl.value.trim():'';
  if(isS){
    const nEl=$('#pfName'), wEl=$('#pfWant');
    const n=nEl?nEl.value.trim():'';
    const w=wEl?wEl.value.trim():'';
    if(n.length<2) return gateErr('请填写姓名');
    if(!w) return gateErr('请填写求职意向');
    resume=resume||{};
    resume.name=n;
    resume.expectRole=w;
    saveResume();
  }else{
    const coEl=$('#pfCo'), hrEl=$('#pfHr');
    const co=coEl?coEl.value.trim():'';
    const hr=hrEl?hrEl.value.trim():'';
    if(co.length<4) return gateErr('请填写企业全称');
    if(hr.length<2) return gateErr('请填写你的姓名');
    company=company||{};
    company.name=co;
    company.hr=hr;
    saveCompany();
  }
  if(c){ city=c; LS.set('city',c); }
  finishLogin('资料已保存','✅');
}

async function submitSeekerAuth(){
  const nameEl=$('#agName'), idEl=$('#agIdNo'), btn=$('#agSubmitSeeker');
  const name=nameEl?nameEl.value.trim():'';
  const id=idEl?idEl.value.trim().toUpperCase():'';
  if(name.length<2) return gateErr('请填写真实姓名');
  if(!idCardOk(id)) return gateErr('身份证号校验不通过，请核对');
  if(btn){ btn.disabled=true; btn.textContent='核验中…'; }
  const res=await apiPost('/api/verify/id',{name:name,idNo:id});
  if(btn){ btn.disabled=false; btn.textContent='提交实名认证'; }
  if(res.status===400){ return gateErr((res.data&&res.data.error)||'实名信息校验不通过'); }
  if(res.data&&res.data.ok===false){ return gateErr((res.data&&res.data.message)||'姓名与身份证号不一致，请核对'); }
  const provider=res.data&&res.data.provider==='aliyun'?'aliyun':'local';
  seekerAuth={name:name,idNo:id,upload:gateState.upload||'',at:Date.now(),status:'ok',provider:provider,phone:(account&&account.phone)||''};
  saveSeekerAuth();
  if(resume){ resume.name=name; saveResume(); }
  finishAuth('seeker');
}

async function submitCompanyAuth(){
  const nmEl=$('#agCoName'), usEl=$('#agUscc'), lgEl=$('#agLegal'), liEl=$('#agLegalId'), btn=$('#agSubmitCompany');
  const nm=nmEl?nmEl.value.trim():'';
  const uscc=usEl?usEl.value.trim().toUpperCase():'';
  const legal=lgEl?lgEl.value.trim():'';
  const lid=liEl?liEl.value.trim().toUpperCase():'';
  if(nm.length<4) return gateErr('请填写营业执照上的企业全称');
  if(!usccOk(uscc)) return gateErr('统一社会信用代码校验不通过，请核对 18 位');
  if(legal.length<2) return gateErr('请填写法定代表人 / HR 姓名');
  if(!idCardOk(lid)) return gateErr('经办人身份证号校验不通过');
  if(btn){ btn.disabled=true; btn.textContent='核验中…'; }
  const res=await apiPost('/api/verify/company',{name:nm,uscc:uscc,legalId:lid,userId:(account&&account.phone)||''});
  if(btn){ btn.disabled=false; btn.textContent='提交企业认证'; }
  if(res.status===400){ return gateErr((res.data&&res.data.error)||'企业信息校验不通过'); }
  if(res.data&&res.data.ok===false){ return gateErr((res.data&&res.data.message)||'企业名称与信用代码不一致，请核对营业执照'); }
  const cprovider=res.data&&res.data.provider==='aliyun'?'aliyun':'local';
  companyAuth={name:nm,uscc:uscc,legal:legal,legalId:lid,upload:gateState.upload||'',at:Date.now(),status:'ok',provider:cprovider,phone:(account&&account.phone)||''};
  saveCompanyAuth();
  if(company){ company.name=nm; saveCompany(); }
  finishAuth('company');
}

function finishAuth(which){
  if(which==='seeker'&&!isCompanyVerified()) role='seeker';
  if(which==='company'&&!isSeekerVerified()) role='company';
  LS.set('role',role);
  gateState.upload='';
  gateMandatory=false;
  closeGate();
  refreshAll();
  toast(which==='seeker'?'实名认证通过':'企业认证通过','✅');
}

/* ---------- 功能拦截 ---------- */
function requireSeeker(action){
  if(!account){
    gateResume=function(){ requireSeeker(action); };
    openGate('login');
    return false;
  }
  if(!isSeekerVerified()){
    confirmDialog('需要实名认证','「'+action+'」要求求职者已完成实名认证。认证只需姓名和身份证号，一分钟内完成。','去实名认证').then(function(ok){
      if(ok) openGate('seeker');
    });
    return false;
  }
  return true;
}
function requireCompany(action){
  if(!account){
    gateResume=function(){ requireCompany(action); };
    openGate('login');
    return false;
  }
  if(!isCompanyVerified()){
    confirmDialog('需要企业认证','「'+action+'」要求企业已完成营业执照认证。请准备企业全称、统一社会信用代码和经办人身份证号。','去认证').then(function(ok){
      if(ok) openGate('company');
    });
    return false;
  }
  return true;
}

/* ---------- 未登录提示条（登录过一次就不再出现） ---------- */
function loginBanner(){
  if(account) return '';
  return '<button class="vfybar vfybar-login" data-act="agOpen" data-who="login">'
    +'<span class="vfybar-i">'+I.user+'</span>'
    +'<span class="vfybar-t"><b>还没登录</b><span>登录后可投递简历、保存进度，只登录一次</span></span>'
    +'<span class="vfybar-go">登录/注册'+I.chev+'</span>'
  +'</button>';
}

/* ---------- 未认证提示条 ---------- */
function unverifiedBanner(){
  if(!account) return '';
  if(roleVerified(role)) return '';
  const isS=role==='seeker';
  return '<button class="vfybar" data-act="agOpen" data-who="'+role+'">'
    +'<span class="vfybar-i">'+(isS?I.user:I.building)+'</span>'
    +'<span class="vfybar-t"><b>'+(isS?'未实名认证':'未完成企业认证')+'</b>'
    +'<span>'+(isS?'实名后才能投递简历':'认证后才能发布职位、查看候选人')+'</span></span>'
    +'<span class="vfybar-go">去认证'+I.chev+'</span>'
  +'</button>';
}

/* ---------- 账号与实名 页面 ---------- */
function openAuthCenter(){
  const sOk=isSeekerVerified(), cOk=isCompanyVerified();
  const row=function(who,title,desc,ok,extra){
    return '<div class="acctrow">'
      +'<div style="flex:1;min-width:0">'
        +'<div class="acct-t">'+title+(ok?'<span class="ag-badge ok">已认证</span>':'<span class="ag-badge no">待认证</span>')+'</div>'
        +'<div class="acct-d">'+(ok?extra:desc)+'</div>'
      +'</div>'
      +'<button class="btn '+(ok?'ghost':'primary')+'" style="padding:7px 13px;font-size:calc(11px*var(--fs,1));border-radius:9px;flex:0 0 auto" data-act="agOpen" data-who="'+who+'">'+(ok?'查看/更新':'去认证')+'</button>'
    +'</div>';
  };
  pushPage({
    title:'账号与实名',
    html:'<div class="form">'
      +'<div class="subcard">'
        +'<div class="acctrow" style="border-bottom:0">'
          +'<div style="flex:1"><div class="acct-t">登录手机号</div><div class="acct-d">'+maskPhone(account?account.phone:'')+'</div></div>'
          +'<span class="ag-badge ok">已注册</span>'
        +'</div>'
      +'</div>'
      +'<div class="subcard">'
        +'<div class="secttl">身份认证</div>'
        +row('seeker','求职者实名',(seekerAuth?'姓名 '+esc(seekerAuth.name)+' · 证件 '+maskId(seekerAuth.idNo):'实名后才能投递简历、上传视频简历'),sOk,(seekerAuth?'姓名 '+esc(seekerAuth.name)+' · 证件 '+maskId(seekerAuth.idNo):''))
        +row('company','企业认证',(companyAuth?'企业 '+esc(companyAuth.name)+' · 代码 '+esc(companyAuth.uscc):'认证后才能发布职位、查看候选人'),cOk,(companyAuth?'企业 '+esc(companyAuth.name)+' · 代码 '+esc(companyAuth.uscc):''))
      +'</div>'
      +'<button class="rowline card pad" data-act="logout" style="justify-content:center;color:#C0392B;font-weight:600;font-size:calc(12px*var(--fs,1))">退出登录</button>'
    +'</div>'
  });
}

/* ---------- 安卓物理返回键：先关弹层，再退页面 ---------- */
window.addEventListener('popstate',function(){
  if(histGuard){ histGuard=false; return; }
  if(histDepth>0) histDepth--;
  const g=$('#authGate');
  if(g&&g.classList.contains('on')){
    if(gateMandatory){ pushHist(); return; }
    closeGate(true); return;
  }
  if(pageStack.length){ popPage(true); }
});

/* ---------- 键盘弹起时把输入框顶到可见区（iOS / 安卓 / 鸿蒙） ---------- */
(function(){
  if(!window.visualViewport) return;
  const vv=window.visualViewport;
  const upd=function(){
    const g=$('#authGate');
    if(!g||!g.classList.contains('on')) return;
    const kb=Math.max(0,(window.innerHeight||0)-vv.height-(vv.offsetTop||0));
    g.style.setProperty('--kb',Math.round(kb)+'px');
  };
  vv.addEventListener('resize',upd);
  vv.addEventListener('scroll',upd);
})();

/* ==================== boot ==================== */
function withTimeout(p,ms,label){
  return Promise.race([
    Promise.resolve(p).catch(e=>{ console.warn('[VideoHire] boot 步骤失败:',label,e); return null; }),
    new Promise(res=>setTimeout(()=>{ console.warn('[VideoHire] boot 超时:',label); res(null); },ms))
  ]);
}
async function boot(){
  /* 首屏绝不卡在 IndexedDB / 接口上：每一步都兜底，2.5 秒强制放行 */
  try{ seedIfNeeded(); }catch(e){ console.warn('[VideoHire] seedIfNeeded 失败',e); }
  try{ loadState(); }catch(e){ console.warn('[VideoHire] loadState 失败',e); }
  await withTimeout(Promise.all([loadVideoURLs(), apiHealth()]),2500,'init');
  [renderTabbar,renderJobs,renderFeed,renderMsg,renderMe].forEach(fn=>{
    try{ fn(); }catch(e){ console.warn('[VideoHire] 渲染失败',fn&&fn.name,e); }
  });
  try{ switchTab('jobs'); }catch(e){ console.warn('[VideoHire] switchTab 失败',e); }
  /* 先注册登录、再实名：没有账号必须先登录；登录了但没实名，直接进实名页。
     登录一次后 account 存在本地，之后打开不再问。 */
  if(!account){
    openGate('login',{mandatory:true});
  }else if(!roleVerified(role)){
    openGate(role==='company'?'company':'seeker',{mandatory:true});
  }
}
boot().catch(e=>{
  console.warn('[VideoHire] boot 未捕获异常',e);
  try{ showErrorBar('启动异常：'+(e&&e.message?e.message:e)); }catch(_e){}
  [renderTabbar,renderJobs,renderFeed,renderMsg,renderMe].forEach(fn=>{ try{ fn(); }catch(_e){} });
  try{ switchTab('jobs'); }catch(_e){}
});

})();

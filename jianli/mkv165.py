
p='app.v164.js'
s=open(p,encoding='utf-8').read()
I='    '
old_err="""    window.addEventListener('error',e=>{
      const m=(e&&(e.message||(e.error&&e.error.message)))||'';
      console.warn('[VideoHire] 未捕获错误',m);
      if(isNoise(m)) return;
      showErrorBar('页面出错了，请刷新重试');
    });
    window.addEventListener('unhandledrejection',e=>{
      const r0=e&&e.reason;
      const m=(r0&&(r0.message||r0.name))||String(r0||'');
      console.warn('[VideoHire] 未处理的 Promise 拒绝',m);
      if(isNoise(m)) return;
      showErrorBar('页面出错了，请刷新重试');
    });"""
new_err="""    function errText(m,where){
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
    });"""
assert old_err in s, 'err block'
s=s.replace(old_err,new_err,1)

old_boot="""async function boot(){
  seedIfNeeded();
  loadState();
  await Promise.all([loadVideoURLs(), apiHealth()]);
  renderTabbar();
  renderJobs();
  renderFeed();
  renderMsg();
  renderMe();
  switchTab('jobs');"""
new_boot="""function withTimeout(p,ms,label){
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
  try{ switchTab('jobs'); }catch(e){ console.warn('[VideoHire] switchTab 失败',e); }"""
assert old_boot in s, 'boot block'
s=s.replace(old_boot,new_boot,1)

old_call="\nboot();\n\n})();"
new_call="""boot().catch(e=>{
  console.warn('[VideoHire] boot 未捕获异常',e);
  try{ showErrorBar('启动异常：'+(e&&e.message?e.message:e)); }catch(_e){}
  [renderTabbar,renderJobs,renderFeed,renderMsg,renderMe].forEach(fn=>{ try{ fn(); }catch(_e){} });
  try{ switchTab('jobs'); }catch(_e){}
});

})();"""
assert old_call in s, 'boot call'
s=s.replace(old_call,new_call,1)
open('app.v165.js','w',encoding='utf-8').write(s)
print('written',len(s))

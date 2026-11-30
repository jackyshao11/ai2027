const crypto=require('crypto');const fs=require('fs');
const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){let s='RX78';for(let i=0;i<3;i++){let g='';for(let j=0;j<4;j++)g+=A[crypto.randomInt(A.length)];s+='-'+g;}return s;}
function norm(s){return String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');}
const SALT='rx1978-afdian-v2|';
function pool(n){const seen=new Set(),list=[],hashes=[];
 while(list.length<n){const c=code();if(seen.has(c))continue;seen.add(c);list.push(c);hashes.push(crypto.createHash('sha256').update(SALT+norm(c)).digest('hex'));}
 return {list,hashes};}
const perm=pool(+process.argv[2]||300), year=pool(+process.argv[3]||300);
fs.writeFileSync('/home/sprite/work/out/rx1978-codes-perm.txt',perm.list.join('\n')+'\n');
fs.writeFileSync('/home/sprite/work/out/rx1978-codes-year.txt',year.list.join('\n')+'\n');
const js='/* 爱发电激活码校验表（只存 SHA-256，不含明文码）。\n   perm = 永久码，year = 一年码（从首次激活起算 365 天）。\n   要加码：改 tools/generate-codes.js 里的数量后重跑，覆盖本文件即可。 */\nwindow.RX_KEYS = {\n  salt: ' + JSON.stringify(SALT) + ',\n  perm: [\n' + perm.hashes.map(h=>"    '"+h+"'").join(',\n') + '\n  ],\n  year: [\n' + year.hashes.map(h=>"    '"+h+"'").join(',\n') + '\n  ]\n};\n';
fs.writeFileSync('/home/sprite/work/ai2027/radio/src/keys.js',js);
console.log('perm',perm.list[0],'year',year.list[0],'n',perm.list.length,year.list.length);

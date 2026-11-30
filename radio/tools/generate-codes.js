const crypto=require('crypto');const fs=require('fs');
const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){let s='RX78';for(let i=0;i<3;i++){let g='';for(let j=0;j<4;j++)g+=A[crypto.randomInt(A.length)];s+='-'+g;}return s;}
function norm(s){return String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');}
const SALT='rx1978-afdian-v1|';
const n=300, seen=new Set(), list=[], hashes=[];
while(list.length<n){const c=code();if(seen.has(c))continue;seen.add(c);list.push(c);hashes.push(crypto.createHash('sha256').update(SALT+norm(c)).digest('hex'));}
fs.writeFileSync('/home/sprite/work/out/rx1978-codes.txt',list.join('\n')+'\n');
fs.writeFileSync('/home/sprite/work/out/rx1978-hashes.json',JSON.stringify(hashes));
console.log(list[0],list[1],hashes[0].slice(0,16),hashes.length);
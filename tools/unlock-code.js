#!/usr/bin/env node
// 离线解锁码生成器：不依赖任何服务器
// 用法：node tools/unlock-code.js ABCD23
const CODE_SECRET = 'rx1978-4f2a9c-olly';
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function fnv(str, seed) {
  let h = (seed >>> 0) || 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}
function b32(n, len) {
  let s = '';
  for (let i = 0; i < len; i++) { s += B32.charAt(n & 31); n = n >>> 5; }
  return s;
}
const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function codeFor(dev) {
  const d = norm(dev);
  return b32(fnv(CODE_SECRET + '|' + d + '|a', 0x811c9dc5), 4) + '-' +
         b32(fnv(CODE_SECRET + '|' + d + '|b', 0x1b873593), 4);
}

const dev = process.argv[2];
if (!dev) {
  console.log('用法: node tools/unlock-code.js <设备码>');
  process.exit(1);
}
console.log(codeFor(dev));

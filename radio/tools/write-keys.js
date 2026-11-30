const fs=require('fs');
const h=JSON.parse(fs.readFileSync('/home/sprite/work/out/rx1978-hashes.json','utf8'));
const src='/* 爱发电激活码校验表（只存 SHA-256，不含明文码）。\n   改价/换码时用 genkeys.js 重新生成即可。 */\nwindow.RX_KEYS = {\n  salt: \'rx1978-afdian-v1|\',\n  plan: \'永久\',\n  hashes: [\n' + h.map(x=>'    \''+x+'\'').join(',\n') + '\n  ]\n};\n';
fs.writeFileSync('/home/sprite/work/ai2027/radio/src/keys.js', src);
console.log(src.length);
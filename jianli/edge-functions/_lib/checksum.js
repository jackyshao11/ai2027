// 校验位（服务端再算一遍，别信前端）
export function idCardOk(v) {
  v = String(v || '').toUpperCase();
  if (!/^\d{17}[\dX]$/.test(v)) return false;
  const w = [7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2];
  const c = ['1','0','X','9','8','7','6','5','4','3','2'];
  let s = 0;
  for (let i = 0; i < 17; i++) s += (+v[i]) * w[i];
  if (c[s % 11] !== v[17]) return false;
  const y = +v.slice(6,10), m = +v.slice(10,12), d = +v.slice(12,14);
  const dt = new Date(Date.UTC(y, m-1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m-1 || dt.getUTCDate() !== d) return false;
  const age = (Date.now() - dt.getTime()) / 31557600000;
  return age >= 16 && age <= 80;
}

export function usccOk(v) {
  v = String(v || '').toUpperCase();
  if (!/^[0-9A-HJ-NPQRTUWXY]{18}$/.test(v)) return false;
  const chars = '0123456789ABCDEFGHJKLMNPQRTUWXY';
  const w = [1,3,9,27,19,26,16,17,20,29,25,13,8,24,10,30,28];
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const idx = chars.indexOf(v[i]);
    if (idx < 0) return false;
    sum += idx * w[i];
  }
  const c = 31 - (sum % 31);
  return chars[c === 31 ? 0 : c] === v[17];
}

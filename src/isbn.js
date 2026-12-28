export function digito13(s) { let t = 0; for (let i = 0; i < 12; i++) t += +s[i] * (i % 2 ? 3 : 1); return String((10 - t % 10) % 10); }
export function normalizar(bruto) {
  const s = String(bruto || '').toUpperCase().replace(/[^0-9X]/g, '');
  if (/^97[89]\d{10}$/.test(s)) return digito13(s) === s[12] ? s : null;
  if (/^\d{9}[\dX]$/.test(s)) {
    let t = 0; for (let i = 0; i < 10; i++) t += (s[i] === 'X' ? 10 : +s[i]) * (10 - i);
    if (t % 11) return null;
    const b = '978' + s.slice(0, 9); return b + digito13(b);
  }
  return null;
}
export function para10(i13) {
  if (!i13?.startsWith('978')) return null;
  const b = i13.slice(3, 12); let t = 0; for (let i = 0; i < 9; i++) t += +b[i] * (10 - i);
  const d = (11 - t % 11) % 11; return b + (d === 10 ? 'X' : d);
}
const R = { I: 1, V: 5, X: 10, L: 50, C: 100 };
export function numeroVolume(v) {
  const s = String(v ?? '').trim().toUpperCase();
  if (/^\d+$/.test(s)) return +s;
  if (!/^[IVXLC]+$/.test(s)) return null;
  let n = 0; for (let i = 0; i < s.length; i++) n += R[s[i]] < (R[s[i + 1]] || 0) ? -R[s[i]] : R[s[i]];
  return n;
}

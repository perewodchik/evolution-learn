// Number formatting shared by pages.
const nf = new Intl.NumberFormat('ru-RU');
export function fmtYear(y) {
  if (y < 0.5) return 'сегодня';
  if (y >= 1e9) {
    const d = y >= 2e9 ? 1 : 2;
    return `${(y / 1e9).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d })} млрд`;
  }
  if (y >= 1e6) return `${nf.format(Math.round(y / 1e6))} млн`;
  if (y >= 1e3) return `${nf.format(Math.round(y / 1e3))} тыс`;
  return nf.format(Math.round(y));
}
export function fmtSize(m) {
  if (m < 1e-3) return `${nf.format(Math.max(1, Math.round(m * 1e6)))} мкм`;
  if (m < 1e-2) return `${(m * 1e3).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} мм`;
  if (m < 1) return `${nf.format(Math.round(m * 100))} см`;
  return `${m.toLocaleString('ru-RU', { maximumFractionDigits: m < 10 ? 1 : 0 })} м`;
}

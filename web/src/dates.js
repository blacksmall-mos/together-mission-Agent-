/** 日期工具：只按年月日构造，避免时区把 11-08 算成 11-07 */

export function shiftDate(dateStr, delta) {
  const [y, m, d] = (dateStr || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/** '2026-11-08' → '11.08' */
export function shortDate(dateStr) {
  return (dateStr || '').slice(5).replace('-', '.');
}

/** 取日期部分（published_at 是 ISO 带时区的字符串） */
export function dayOf(iso) {
  return (iso || '').slice(0, 10);
}

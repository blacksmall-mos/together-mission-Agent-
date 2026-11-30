/**
 * 视觉 token：重要性三档（左侧色条 / 分数胶囊）、类别色（小圆点 + 淡底胶囊）。
 * 颜色只在这里定义，组件里不要再写死色值。
 */
export const LEVEL = {
  high: {
    bar: 'bg-gradient-to-b from-rose-500 to-red-400',
    text: 'text-rose-600',
    chip: 'bg-rose-50 text-rose-600 ring-rose-500/15',
    dot: 'bg-rose-500',
    label: '高',
    medal: '①',
  },
  mid: {
    bar: 'bg-gradient-to-b from-amber-400 to-orange-300',
    text: 'text-amber-600',
    chip: 'bg-amber-50 text-amber-700 ring-amber-500/20',
    dot: 'bg-amber-400',
    label: '中',
    medal: '②',
  },
  low: {
    bar: 'bg-gradient-to-b from-slate-300 to-slate-200',
    text: 'text-slate-500',
    chip: 'bg-slate-100 text-slate-500 ring-slate-900/5',
    dot: 'bg-slate-400',
    label: '低',
    medal: '③',
  },
};

export const CAT_CHIP = {
  ticket: 'bg-rose-50 text-rose-600 ring-rose-500/15',
  official: 'bg-indigo-50 text-indigo-600 ring-indigo-500/15',
  schedule: 'bg-sky-50 text-sky-600 ring-sky-500/15',
  hot_topic: 'bg-fuchsia-50 text-fuchsia-600 ring-fuchsia-500/15',
  other: 'bg-slate-100 text-slate-500 ring-slate-900/5',
};

export const CAT_DOT = {
  ticket: 'bg-rose-500',
  official: 'bg-indigo-500',
  schedule: 'bg-sky-500',
  hot_topic: 'bg-fuchsia-500',
  other: 'bg-slate-400',
};

export const CAT_LABEL = {
  ticket: '开票',
  official: '官宣',
  schedule: '行程',
  hot_topic: '热点',
  other: '其他',
};

export const FLY_COLOR = {
  red: '#dc2626',
  orange: '#ea580c',
  grey: '#64748b',
  blue: '#2563eb',
  green: '#16a34a',
  warning: '#d97706',
  info: '#475569',
  comment: '#94a3b8',
};

const pad = (n) => String(n).padStart(2, '0');

export function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtClock(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function fmtMs(ms) {
  if (ms === null || ms === undefined) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

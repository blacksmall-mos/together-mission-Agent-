import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import { shiftDate, shortDate } from '../dates';

const MAX_LOOKBACK = 30;
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** 'YYYY-MM' ± n 月 */
function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function DateRangePicker({ view, today, marks = {}, onChange }) {
  const base = today || new Date().toISOString().slice(0, 10);
  const minDate = shiftDate(base, -(MAX_LOOKBACK - 1));
  const yesterday = shiftDate(base, -1);
  const beforeYesterday = shiftDate(base, -2);

  /** 打开时的初始选区：跟随当前视图（今天=单日，近 7 天=这 7 天） */
  const initialDraft = () => {
    if (view.mode === 'custom') return { from: view.from, to: view.to };
    if (view.mode === '7d') return { from: shiftDate(base, -6), to: base };
    return { from: base, to: base };
  };

  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [draft, setDraft] = useState(initialDraft);
  const [anchor, setAnchor] = useState((view.to || base).slice(0, 7));
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // 打开时对齐当前视图，并按剩余空间决定向上还是向下展开
  useEffect(() => {
    if (!open) return;
    setDraft(initialDraft());
    setAnchor((view.to || base).slice(0, 7));
    const b = boxRef.current?.getBoundingClientRect();
    if (b) {
      const below = window.innerHeight - b.bottom;
      setUp(below < 400 && b.top > below);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, view.mode, view.from, view.to, base]);

  const isDay = (d) => view.mode === 'custom' && view.from === d && view.to === d;

  const presets = [
    { key: 'today', label: '今天', active: view.mode === 'today', next: { mode: 'today' } },
    { key: 'yesterday', label: '昨天', active: isDay(yesterday), next: { mode: 'custom', from: yesterday, to: yesterday } },
    { key: 'before', label: '前天', active: isDay(beforeYesterday), next: { mode: 'custom', from: beforeYesterday, to: beforeYesterday } },
    { key: 'week', label: '近 7 天', active: view.mode === '7d', next: { mode: '7d' } },
  ];

  const label = view.mode === 'custom'
    ? (view.from === view.to ? shortDate(view.from) : `${shortDate(view.from)}–${shortDate(view.to)}`)
    : view.mode === '7d' ? '近 7 天' : '今天';

  const [year, month] = anchor.split('-').map(Number);
  const startPad = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells = [
    ...Array.from({ length: startPad }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${anchor}-${String(i + 1).padStart(2, '0')}`),
  ];

  const rangeCount = useMemo(() => {
    let n = 0;
    for (const [d, c] of Object.entries(marks)) {
      if (d >= draft.from && d <= draft.to) n += Number(c) || 0;
    }
    return n;
  }, [marks, draft]);

  const canPrev = shiftMonth(anchor, -1) >= minDate.slice(0, 7);
  const canNext = shiftMonth(anchor, 1) <= base.slice(0, 7);

  const apply = (next) => {
    onChange(next);
    setOpen(false);
  };

  /** 点第一下选单日，再点一天扩成区间；区间状态下再点则重新开始 */
  const pick = (d) => {
    setDraft((cur) => {
      if (cur.from === cur.to) {
        if (d === cur.from) return cur;
        return d > cur.from ? { from: cur.from, to: d } : { from: d, to: cur.to };
      }
      return { from: d, to: d };
    });
  };

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11.5px] transition ${
          view.mode === 'custom'
            ? 'bg-indigo-50 font-medium text-indigo-700 ring-1 ring-indigo-500/20'
            : 'bg-white text-slate-600 shadow-card ring-1 ring-slate-900/[0.08] hover:text-slate-900'
        }`}
      >
        <Icon name="calendar" className="h-3.5 w-3.5" />
        <span className="tabular-nums">{label}</span>
        <Icon name="chevron" className={`h-3 w-3 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="选择时间范围"
          className={`${
            up ? 'pop-in-up bottom-[calc(100%+8px)]' : 'pop-in top-[calc(100%+8px)]'
          } absolute right-0 z-40 w-[280px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white p-2 shadow-lift ring-1 ring-slate-900/[0.08]`}
        >
          <div className="flex flex-wrap gap-1 px-0.5">
            {presets.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => apply(p.next)}
                className={`rounded-full px-2 py-1 text-[11px] transition ${
                  p.active
                    ? 'bg-indigo-50 font-medium text-indigo-700 ring-1 ring-indigo-500/20'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-2 border-t border-slate-900/[0.06] pt-1.5">
            <div className="flex items-center justify-between px-0.5">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => setAnchor(shiftMonth(anchor, -1))}
                aria-label="上个月"
                className="grid h-6 w-6 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent"
              >
                <Icon name="chevron" className="h-3 w-3 rotate-90" />
              </button>
              <span className="text-[11.5px] font-medium tabular-nums text-slate-600">{`${year} 年 ${month} 月`}</span>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => setAnchor(shiftMonth(anchor, 1))}
                aria-label="下个月"
                className="grid h-6 w-6 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent"
              >
                <Icon name="chevron" className="h-3 w-3 -rotate-90" />
              </button>
            </div>

            <div className="mt-1 grid grid-cols-7 gap-y-0.5">
              {WEEKDAYS.map((w) => (
                <div key={w} className="grid h-5 place-items-center text-[10px] text-slate-300">{w}</div>
              ))}
              {cells.map((d, i) => {
                if (!d) return <div key={`pad-${i}`} />;
                const disabled = d < minDate || d > base;
                const count = Number(marks[d]) || 0;
                const inRange = d >= draft.from && d <= draft.to;
                const edge = d === draft.from || d === draft.to;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={disabled}
                    onClick={() => pick(d)}
                    title={count ? `${d} · ${count} 条归档` : `${d} · 无归档`}
                    className={`mx-auto flex h-8 w-8 flex-col items-center justify-center rounded-lg text-[11.5px] tabular-nums transition ${
                      edge
                        ? 'bg-indigo-600 font-medium text-white'
                        : inRange
                          ? 'bg-indigo-50 text-indigo-700'
                          : disabled
                            ? 'text-slate-200'
                            : count
                              ? 'text-slate-700 hover:bg-slate-100'
                              : 'text-slate-400 hover:bg-slate-50'
                    } ${d === base && !edge && !inRange ? 'ring-1 ring-slate-900/10' : ''}`}
                  >
                    <span>{Number(d.slice(8))}</span>
                    <span
                      className={`mt-[2px] h-1 w-1 rounded-full ${
                        edge ? 'bg-white/80' : count ? 'bg-indigo-500' : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-1.5 border-t border-slate-900/[0.06] px-0.5 pt-2">
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="font-medium tabular-nums text-slate-600">
                {shortDate(draft.from)}
                {draft.from === draft.to ? '' : `–${shortDate(draft.to)}`}
              </span>
              <span className="tabular-nums text-slate-400">{rangeCount} 条归档</span>
            </div>
            <button
              type="button"
              onClick={() => apply({ mode: 'custom', from: draft.from, to: draft.to })}
              className="mt-1.5 h-8 w-full rounded-lg bg-slate-900 text-[12px] font-medium text-white transition hover:bg-slate-800 active:scale-[0.99]"
            >
              查看这段时间
            </button>
            <p className="mt-1.5 text-[10px] leading-[1.7] text-slate-400">
              圆点 = 当天发布过条目；再点一天可圈成区间。「今天」看的是当天那份日报（含近 7 天回看窗口）。
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

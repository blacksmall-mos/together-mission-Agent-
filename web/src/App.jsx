import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import TopBar from './components/TopBar';
import Hero from './components/Hero';
import FilterTabs from './components/FilterTabs';
import ArtistChips from './components/ArtistChips';
import ReportCard from './components/ReportCard';
import RunLogBar from './components/RunLogBar';
import PushPreview from './components/PushPreview';
import EmptyState from './components/EmptyState';
import DateRangePicker from './components/DateRangePicker';
import Icon from './components/Icon';
import { shiftDate, shortDate, dayOf } from './dates';

const HISTORY_DAYS = 7;
/** 一次取回 30 天归档：日期选择器可以回看更早的日报 / 条目 */
const REPORT_WINDOW = 30;

const toMarks = (list = []) => Object.fromEntries(list.map((d) => [d.date, d.count]));

/** 从 URL 还原视图：?from&to 优先，其次 ?range=today|7d（兼容老的 3d） */
function readView() {
  const p = new URLSearchParams(window.location.search);
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const from = p.get('from');
  const to = p.get('to');
  if (isDate(from) && isDate(to)) return { mode: 'custom', from, to };
  const r = p.get('range');
  return { mode: r === '7d' || r === '3d' ? '7d' : 'today' };
}

/** 近 N 天：按 id 去重（同一事件只出现一次，归属最新的那份日报），按发布时间倒序 */
function mergeReports(reports) {
  const seen = new Set();
  const merged = [];
  for (const { date, report } of reports) {
    for (const item of report.items || []) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push({ ...item, report_date: date });
    }
  }
  return merged.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
}

export default function App() {
  const [meta, setMeta] = useState(null);
  const [report, setReport] = useState(null);
  const [reports, setReports] = useState([]);
  const [push, setPush] = useState(null);
  const [logs, setLogs] = useState([]);
  const [dayMarks, setDayMarks] = useState({});
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState(readView);
  const [artistFilter, setArtistFilter] = useState(
    () => new URLSearchParams(window.location.search).get('artist') || 'all',
  );

  /** 切换时间视图时同步 URL，方便直接分享「某天 / 近七天 / 只看某位艺人」 */
  const changeView = (next) => {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.delete('from');
    url.searchParams.delete('to');
    url.searchParams.delete('range');
    if (next.mode === 'custom') {
      url.searchParams.set('from', next.from);
      url.searchParams.set('to', next.to);
    } else if (next.mode === '7d') {
      url.searchParams.set('range', '7d');
    }
    window.history.replaceState({}, '', url);
  };

  const changeArtist = (name) => {
    setArtistFilter(name);
    const url = new URL(window.location.href);
    if (name === 'all') url.searchParams.delete('artist');
    else url.searchParams.set('artist', name);
    window.history.replaceState({}, '', url);
  };
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [m, r, rs, l, p, d] = await Promise.allSettled([
      api.meta(), api.report(), api.reports(REPORT_WINDOW), api.runlog(5), api.lastpush(), api.days(REPORT_WINDOW),
    ]);
    if (m.status === 'fulfilled') setMeta(m.value);
    if (r.status === 'fulfilled') setReport(r.value.report);
    else if (r.reason?.status !== 404) setError(r.reason.message);
    if (rs.status === 'fulfilled') setReports(rs.value.reports || []);
    if (l.status === 'fulfilled') setLogs(l.value.logs || []);
    if (p.status === 'fulfilled') setPush(p.value.push);
    if (d.status === 'fulfilled') setDayMarks(toMarks(d.value.days));
    setLoading(false);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshLogs = async () => {
    try {
      const l = await api.runlog(5);
      setLogs(l.logs || []);
    } catch { /* 日志失败不影响主流程 */ }
  };

  const handleRun = async () => {
    if (running) return;
    setRunning(true);
    setError(null);
    try {
      const res = await api.run();
      setReport(res.report);
      setFilter('all');
      setToast(`生成完成：采集 ${res.stats.raw_count} 条 → 合并 ${res.stats.dedup_count} 条 → 收录 ${res.stats.final_count} 条`);
      const [rs, ds] = await Promise.all([
        api.reports(REPORT_WINDOW).catch(() => null),
        api.days(REPORT_WINDOW).catch(() => null),
      ]);
      if (rs) setReports(rs.reports || []);
      if (ds) setDayMarks(toMarks(ds.days));
      await refreshLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const handlePush = async () => {
    if (pushing) return;
    setPushing(true);
    setError(null);
    try {
      const res = await api.push();
      if (!res.ok) throw new Error(res.error || '推送失败');
      const p = await api.lastpush();
      setPush(p.push);
      setToast(res.type === 'mock' ? '已写入本地预览（mock 通道）' : '已推送到 webhook');
      await refreshLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setPushing(false);
    }
  };

  const todayItems = report?.items || [];
  const allItems = useMemo(() => mergeReports(reports), [reports]);
  /** 今日 = 当天那份日报；近七天 = 最近 7 天的日报；自定义日期 = 按条目发布时间筛选 */
  const rangeItems = useMemo(() => {
    if (view.mode === 'today') return todayItems;
    if (view.mode === '7d') {
      const cutoff = shiftDate(report?.date, -(HISTORY_DAYS - 1));
      return cutoff ? allItems.filter((it) => !it.report_date || it.report_date >= cutoff) : allItems;
    }
    return allItems.filter((it) => {
      const d = dayOf(it.published_at);
      return d >= view.from && d <= view.to;
    });
  }, [view, todayItems, allItems, report]);

  /** 艺人顺序跟随配置，再补上数据里出现但配置里没有的 */
  const artists = useMemo(() => {
    const present = new Set(rangeItems.map((it) => it.artist).filter(Boolean));
    const ordered = (meta?.artists || []).filter((name) => present.has(name));
    const extra = [...present].filter((name) => !ordered.includes(name));
    return [...ordered, ...extra];
  }, [rangeItems, meta]);

  /** 选中的艺人不在当前数据里（比如刚跑完换了批数据），静默回退到全部；首屏数据未到时不动，避免冲掉分享链接 */
  useEffect(() => {
    if (artistFilter === 'all' || !report) return;
    if (artists.includes(artistFilter)) return;
    setArtistFilter('all');
    const url = new URL(window.location.href);
    url.searchParams.delete('artist');
    window.history.replaceState({}, '', url);
  }, [artistFilter, artists, report]);

  /** 分面计数：艺人 chip 上的数字 = 当前类别筛选下该艺人的条数 */
  const categoryScoped = useMemo(() => {
    if (filter === 'all') return rangeItems;
    if (filter === 'important') return rangeItems.filter((it) => it.level === 'high');
    return rangeItems.filter((it) => it.category === filter);
  }, [rangeItems, filter]);

  const artistCounts = useMemo(() => {
    const c = { all: categoryScoped.length };
    for (const it of categoryScoped) {
      if (!it.artist) continue;
      c[it.artist] = (c[it.artist] || 0) + 1;
    }
    return c;
  }, [categoryScoped]);

  const scoped = useMemo(
    () => (artistFilter === 'all' ? rangeItems : rangeItems.filter((it) => it.artist === artistFilter)),
    [rangeItems, artistFilter],
  );

  const counts = useMemo(() => {
    const c = { all: scoped.length, important: 0, ticket: 0, official: 0, schedule: 0, hot_topic: 0, other: 0 };
    for (const it of scoped) {
      if (it.level === 'high') c.important += 1;
      if (c[it.category] !== undefined) c[it.category] += 1;
    }
    return c;
  }, [scoped]);

  const filtered = useMemo(() => {
    const base = filter === 'all'
      ? scoped
      : filter === 'important'
        ? scoped.filter((it) => it.level === 'high')
        : scoped.filter((it) => it.category === filter);
    // 列表按重要性优先、同分再按发布时间倒序 —— 与顶部 TOP 3 的排序口径保持一致
    return [...base].sort(
      (a, b) => (b.importance ?? 0) - (a.importance ?? 0) || new Date(b.published_at) - new Date(a.published_at),
    );
  }, [scoped, filter]);

  /** 跨天视图按日期分组：日报视图按日报日期，自定义区间按条目发布时间 */
  const groups = useMemo(() => {
    if (view.mode === 'today') return [{ date: report?.date || null, items: filtered }];
    const keyOf = view.mode === 'custom'
      ? (it) => dayOf(it.published_at) || '-'
      : (it) => it.report_date || report?.date || '-';
    const map = new Map();
    for (const it of filtered) {
      const key = keyOf(it);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(it);
    }
    return [...map.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([date, items]) => ({ date, items }));
  }, [filtered, view, report]);

  return (
    <div className="relative min-h-screen pb-16">
      {/* 顶部一层极淡的追光，给大片暖白底一点纵深 */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(70%_60%_at_50%_-10%,rgba(99,102,241,0.10),transparent_70%),radial-gradient(45%_40%_at_88%_0%,rgba(244,63,94,0.05),transparent_70%)]"
      />

      <TopBar
        onRun={handleRun}
        onRefresh={loadAll}
        running={running}
        loading={loading}
        meta={meta}
        mode={meta?.webhook_type}
      />

      <main className="pt-4">
        {error && (
          <div className="mx-auto max-w-[760px] px-4 sm:px-6">
            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50/90 px-3.5 py-3 text-[12.5px] leading-5 text-rose-700 shadow-card ring-1 ring-rose-600/10 backdrop-blur">
              <span className="mt-px text-rose-400" aria-hidden>⚠</span>
              <span className="min-w-0 flex-1 break-words">{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="shrink-0 rounded-full px-1 text-rose-400 transition hover:text-rose-600"
                aria-label="关闭"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="mx-auto max-w-[760px] space-y-3.5 px-4 sm:px-6">
            <div className="skeleton h-[248px] rounded-[20px]" />
            <div className="skeleton h-[44px] rounded-full" />
            <div className="skeleton h-[56px] rounded-2xl" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-[118px] rounded-2xl" />
            ))}
          </div>
        ) : report ? (
          <>
            <div className="mx-auto max-w-[760px] px-4 sm:px-6">
              <Hero report={report} />
            </div>

            {/* 筛选条：整屏宽吸顶，内容仍与卡片列对齐 */}
            <div className="sticky top-0 z-20 mt-3.5 border-b border-slate-900/[0.06] bg-canvas/80 backdrop-blur-xl">
              <div className="mx-auto max-w-[760px] px-4 py-2.5 sm:px-6">
                <ArtistChips artists={artists} value={artistFilter} onChange={changeArtist} counts={artistCounts} />

                <div className="mt-2 flex items-center gap-2.5">
                  <div className="min-w-0 flex-1">
                    <FilterTabs value={filter} onChange={setFilter} counts={counts} />
                  </div>

                  <DateRangePicker view={view} today={report?.date} marks={dayMarks} onChange={changeView} />
                </div>
              </div>
            </div>

            <div className="mx-auto max-w-[760px] space-y-3.5 px-4 pt-4 sm:px-6">
              <div className="space-y-5">
                {groups.map((group, gi) => (
                  <div key={group.date || 'today'} className="space-y-2.5">
                    {group.date && (
                      <div className="flex items-center gap-2.5 px-0.5 pt-1">
                        <span className="text-[11.5px] font-medium tabular-nums text-slate-600">{group.date}</span>
                        {group.date === report.date && (
                          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-600 ring-1 ring-emerald-600/15">
                            今天
                          </span>
                        )}
                        <span className="text-[10.5px] text-slate-400">{group.items.length} 条</span>
                        <span className="h-px flex-1 bg-gradient-to-r from-slate-900/10 to-transparent" aria-hidden />
                      </div>
                    )}
                    {group.items.map((it, i) => (
                      <ReportCard key={it.id} item={it} index={i + gi * 3} />
                    ))}
                  </div>
                ))}

                {filtered.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-300/80 bg-white/60 px-6 py-12 text-center">
                    <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-400">
                      <Icon name="spark" className="h-5 w-5" />
                    </span>
                    <p className="mt-3 text-[13px] text-slate-500">
                      {view.mode === 'custom'
                        ? `${shortDate(view.from)}${view.from === view.to ? '' : `–${shortDate(view.to)}`} 没有${artistFilter === 'all' ? '' : `「${artistFilter}」的`}条目`
                        : artistFilter === 'all' ? '该筛选条件下暂无条目' : `「${artistFilter}」在该筛选条件下暂无条目`}
                    </p>
                    <p className="mt-1 text-[11.5px] text-slate-400">
                      {view.mode === 'custom' ? '试试换个日期区间或放宽类别' : '试试切换艺人或类别'}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-3.5 pt-1">
                <RunLogBar logs={logs} meta={meta} />
                <PushPreview push={push} onPush={handlePush} pushing={pushing} meta={meta} />
              </div>

              <div className="mt-2 border-t border-slate-900/[0.06] pt-4">
                <p className="text-center text-[10.5px] leading-[1.9] text-slate-400">
                  数据来源：官方微博 / 工作室公告 / 票务平台 / 微博热搜
                  <span className="mx-1.5 text-slate-300" aria-hidden>·</span>
                  演示环境：真实艺人名 + 虚构事件，逐条标注「演示」
                  <br />
                  合规说明：不绕过登录态与反爬，采集频率 ≤ 1 次/30 分钟，仅推送到私有 webhook，不对外二次分发。
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="mx-auto max-w-[760px] px-4 py-4 sm:px-6">
            <EmptyState onRun={handleRun} running={running} />
          </div>
        )}
      </main>

      {toast && (
        <div className="toast-in fixed bottom-6 left-1/2 z-40 rounded-full bg-slate-900/92 px-4 py-2 text-[12px] text-white shadow-lift ring-1 ring-white/10 backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}


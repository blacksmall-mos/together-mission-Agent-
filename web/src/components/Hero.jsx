import { fmtTime } from '../theme';

function Pill({ tone, children }) {
  const tones = {
    ok: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
    warn: 'bg-amber-50 text-amber-700 ring-amber-600/15',
    muted: 'bg-slate-100/80 text-slate-500 ring-slate-900/5',
  };
  const dots = { ok: 'bg-emerald-500', warn: 'bg-amber-500', muted: 'bg-slate-400' };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-medium ring-1 ${tones[tone]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[tone]}`} aria-hidden />
      {children}
    </span>
  );
}

export default function Hero({ report }) {
  if (!report) return null;
  const degraded = report.generation?.mode === 'local_fallback';
  const demo = report.stats?.demo;
  const top3 = report.top3 || [];

  const stats = [
    { label: '采集原始', value: report.stats?.raw_count ?? '—' },
    { label: '合并重复', value: report.stats?.dedup_count ?? '—', accent: 'text-rose-500' },
    { label: '收录条目', value: report.stats?.final_count ?? '—' },
    { label: '高重要级', value: report.stats?.high_count ?? '—', accent: 'text-red-500' },
  ];

  return (
    <section className="relative overflow-hidden rounded-[20px] bg-white shadow-card ring-1 ring-slate-900/[0.06]">
      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-rose-400" aria-hidden />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(115%_85%_at_0%_0%,rgba(99,102,241,0.07),transparent_58%),radial-gradient(85%_65%_at_100%_0%,rgba(244,63,94,0.055),transparent_58%)]"
      />

      <div className="relative px-5 pb-5 pt-4 sm:px-6 sm:pt-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <h2 className="text-[10.5px] font-semibold tracking-[0.18em] text-slate-400">今日总览</h2>
          <span className="text-[12px] font-medium tabular-nums text-slate-500">{report.date}</span>
          <span className="text-[12px] text-slate-300">·</span>
          <span className="text-[11.5px] text-slate-400">生成于 {fmtTime(report.generated_at)}</span>

          <span className="ml-auto flex items-center gap-1.5">
            {degraded ? <Pill tone="warn">本地降级版</Pill> : <Pill tone="ok">DeepSeek 摘要</Pill>}
            {demo && <Pill tone="muted">演示数据</Pill>}
          </span>
        </div>

        <p className="mt-3.5 text-pretty text-[15px] leading-[1.85] text-slate-700 sm:text-[15.5px]">{report.overall_summary}</p>

        {top3.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-2xl bg-white/70 ring-1 ring-slate-900/[0.05]">
            <div className="flex items-center justify-between px-3.5 pt-2.5">
              <span className="text-[10.5px] font-semibold tracking-[0.14em] text-slate-400">TOP 3 置顶</span>
              <span className="text-[10.5px] text-slate-300">按重要性排序</span>
            </div>

            <ul className="divide-y divide-slate-900/[0.045] px-1.5 pb-1.5 pt-0.5">
              {top3.map((t, i) => (
                <li key={t.id} className="flex items-start gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-white">
                  <span className="mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-[7px] bg-slate-900 text-[10.5px] font-semibold tabular-nums text-white shadow-sm">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium leading-[1.6] text-slate-800">{t.title}</span>
                    {t.reason && (
                      <span className="mt-0.5 block text-[11.5px] leading-[1.6] text-slate-400">{t.reason}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 grid grid-cols-4 divide-x divide-slate-900/[0.06] rounded-xl bg-slate-50/70 py-3 ring-1 ring-slate-900/[0.04]">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0 px-3 first:pl-3.5">
              <div className={`text-[19px] font-semibold leading-none tabular-nums tracking-tight ${s.accent || 'text-slate-900'}`}>
                {s.value}
              </div>
              <div className="mt-1.5 truncate text-[10.5px] tracking-wide text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[10.5px] leading-[1.75] text-slate-400">
          AI 生成，可能出错，请以官方发布为准
          {demo ? '；当前为虚构演示数据' : ''}。重复信息已合并 {report.stats?.dedup_count ?? 0} 条 /{' '}
          {report.stats?.duplicate_groups ?? 0} 组
          {report.stats?.real_count > 0
            ? `；本次真实信源 ${report.stats.real_count} 条、演示兜底 ${report.stats.demo_count} 条`
            : ''}。
        </p>
      </div>
    </section>
  );
}

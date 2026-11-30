import { useState } from 'react';
import { fmtClock, fmtMs } from '../theme';
import Icon from './Icon';

function Dot({ ok, na }) {
  if (na) return <span className="text-slate-300">—</span>;
  return ok ? (
    <span className="inline-flex items-center gap-1 text-emerald-600">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />✓
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-rose-500">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden />✗
    </span>
  );
}

export default function RunLogBar({ logs = [], meta }) {
  const [open, setOpen] = useState(false);
  const latest = logs[0];

  const summary = latest
    ? `最近运行 ${fmtClock(latest.run_at)} · 采集 ${latest.raw_count ?? '—'} 条 · 合并 ${latest.dedup_count ?? '—'} 条 · 摘要${
      latest.summary_ok ? '成功' : '降级'
    } · 推送${latest.push_ok === null || latest.push_ok === undefined ? '未执行' : latest.push_ok ? '成功' : '失败'}`
    : '暂无运行记录';

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-900/[0.06]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-left transition-colors hover:bg-slate-50/70"
      >
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
          <Icon name="gear" className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[12px] text-slate-500">{summary}</span>
        <span className="shrink-0 rounded-full bg-slate-50 px-2 py-0.5 text-[10.5px] text-slate-400 ring-1 ring-slate-900/5">
          {logs.length} 次记录
        </span>
        <span className={`shrink-0 text-[10px] text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-900/[0.05] px-4 py-3">
          {logs.length === 0 ? (
            <p className="text-[12px] text-slate-400">还没有运行记录，点击「立即生成」跑一次。</p>
          ) : (
            <table className="w-full text-left text-[11.5px] text-slate-500">
              <thead className="text-[10.5px] tracking-wide text-slate-400">
                <tr>
                  <th className="pb-2 font-medium">时间</th>
                  <th className="pb-2 font-medium">触发</th>
                  <th className="pb-2 text-right font-medium">采集</th>
                  <th className="pb-2 text-right font-medium">合并</th>
                  <th className="pb-2 text-center font-medium">摘要</th>
                  <th className="pb-2 text-center font-medium">推送</th>
                  <th className="pb-2 text-right font-medium">耗时</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l, i) => (
                  <tr key={`${l.run_at}-${i}`} className="border-t border-slate-900/[0.04] transition-colors hover:bg-slate-50/60">
                    <td className="py-1.5 tabular-nums text-slate-600">{fmtClock(l.run_at)}</td>
                    <td className="py-1.5">{l.trigger || '—'}</td>
                    <td className="py-1.5 text-right tabular-nums">{l.raw_count ?? '—'}</td>
                    <td className="py-1.5 text-right tabular-nums">{l.dedup_count ?? '—'}</td>
                    <td className="py-1.5 text-center"><Dot ok={l.summary_ok} /></td>
                    <td className="py-1.5 text-center">
                      <Dot ok={l.push_ok} na={l.push_ok === null || l.push_ok === undefined} />
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{fmtMs(l.durations?.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-900/[0.05] pt-2.5 text-[10.5px] text-slate-400">
            <span>定时任务：{meta?.cron || '0 9 * * *'}（{meta?.tz || 'Asia/Shanghai'}）</span>
            <span>推送通道：{meta?.webhook_label || '本地预览'}</span>
            <span>模型：{meta?.llm_configured ? meta?.llm_model : '本地模板'}</span>
          </div>
        </div>
      )}
    </section>
  );
}

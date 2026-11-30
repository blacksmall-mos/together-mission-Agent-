import { useState } from 'react';
import { LEVEL, CAT_CHIP, CAT_DOT, fmtTime } from '../theme';
import Icon from './Icon';

export default function ReportCard({ item, index = 0 }) {
  const [open, setOpen] = useState(false);
  const lv = LEVEL[item.level] || LEVEL.low;
  const merged = (item.merged_from || 1) > 1;

  // 类别 + 艺人：桌面端在标题右侧，窄屏移到标题下方整行，避免把标题挤成两三个字
  const chips = (
    <>
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[10.5px] font-medium ring-1 ${
          CAT_CHIP[item.category] || CAT_CHIP.other
        }`}
      >
        <span className={`h-1 w-1 rounded-full ${CAT_DOT[item.category] || CAT_DOT.other}`} aria-hidden />
        {item.category_label}
      </span>
      <span className="rounded-full bg-slate-50 px-2 py-[3px] text-[10.5px] text-slate-500 ring-1 ring-slate-900/5">
        {item.artist}
      </span>
    </>
  );

  return (
    <article
      className="rise group relative overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-900/[0.06] transition duration-200 hover:-translate-y-px hover:shadow-lift"
      style={{ animationDelay: `${Math.min(index, 12) * 22}ms` }}
    >
      {/* 左侧重要性色条 */}
      <span className={`absolute inset-y-0 left-0 w-[3px] ${lv.bar}`} aria-hidden />

      <div className="py-3.5 pl-[18px] pr-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-pretty text-[15.5px] font-semibold leading-[1.5] tracking-[-0.005em] text-slate-900">
            {item.title}
          </h3>
          <div className="mt-0.5 hidden shrink-0 items-center gap-1 sm:flex">{chips}</div>
        </div>

        <div className="mt-1.5 flex items-center gap-1 sm:hidden">{chips}</div>

        <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.7] text-slate-500">{item.ai_summary}</p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-[11.5px] text-slate-400 sm:gap-x-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-[3px] text-[10.5px] font-medium ring-1 ${lv.chip}`}
          >
            <span className={`h-1 w-1 rounded-full ${lv.dot}`} aria-hidden />
            {lv.label} · {item.importance}
          </span>

          <span className="text-slate-400">{item.source_name}</span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden>·</span>
          <span className="tabular-nums">{fmtTime(item.published_at)}</span>

          {merged && (
            <>
              <span className="hidden text-slate-300 sm:inline" aria-hidden>·</span>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="rounded-full bg-rose-50 px-2 py-[3px] text-[10.5px] font-medium text-rose-600 ring-1 ring-rose-500/15 transition hover:bg-rose-100"
              >
                合并 {item.merged_from}
                <span className="max-sm:hidden"> 源</span> {open ? '▴' : '▾'}
              </button>
            </>
          )}

          {item.is_new && (
            <span className="rounded-full bg-emerald-50 px-1.5 py-[3px] text-[10px] font-medium text-emerald-600 ring-1 ring-emerald-600/15">
              新
            </span>
          )}

          {item.is_demo && (
            <span className="rounded-full bg-slate-100 px-1.5 py-[3px] text-[10px] text-slate-500 ring-1 ring-slate-900/5">
              演示
            </span>
          )}

          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer noopener"
              title="演示数据：链接指向该平台的真实搜索页"
              className="ml-auto inline-flex items-center gap-1 rounded-full text-[11.5px] font-medium text-indigo-600 transition hover:text-indigo-500 max-sm:ml-0 max-sm:basis-full max-sm:justify-end"
            >
              查看原文
              <Icon
                name="external"
                className="h-3 w-3 transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px"
              />
            </a>
          )}
        </div>

        {open && merged && (
          <div className="mt-2.5 rounded-xl bg-slate-50/80 p-3 text-[12px] text-slate-500 ring-1 ring-slate-900/[0.05]">
            <div className="mb-1.5 text-[10.5px] font-semibold tracking-wide text-slate-400">
              合并来源（保留最早来源与最全正文）
            </div>
            <ul className="space-y-1">
              {(item.merged_sources || []).map((s, i) => (
                <li key={`${s.source_name}-${i}`} className="flex items-center gap-2">
                  <span className="inline-block h-1 w-1 rounded-full bg-slate-300" aria-hidden />
                  <span className="text-slate-600">{s.source_name}</span>
                  <span className="tabular-nums text-slate-400">{fmtTime(s.published_at)}</span>
                  {s.url && (
                    <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-indigo-500 hover:underline">
                      原文
                    </a>
                  )}
                </li>
              ))}
            </ul>
            {item.score_reason && (
              <div className="mt-2 border-t border-slate-900/[0.05] pt-2 text-[10.5px] text-slate-400">
                打分依据：{item.score_reason}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

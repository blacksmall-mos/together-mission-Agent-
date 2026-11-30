import Icon from './Icon';

export default function TopBar({ onRun, onRefresh, running, loading, meta, mode }) {
  const artists = meta?.artists?.join(' · ') || '读取配置中…';
  // 窄屏放不下「艺人 · 模型 · 通道」三段，只留艺人，其余在 sm 以上再出现
  const metaBits = (
    <>
      <span className="hidden h-[3px] w-[3px] shrink-0 rounded-full bg-slate-600 sm:block" aria-hidden />
      <span className="hidden shrink-0 sm:inline">{meta?.llm_configured ? 'DeepSeek' : '本地降级'}</span>
      {mode === 'mock' && (
        <>
          <span className="hidden h-[3px] w-[3px] shrink-0 rounded-full bg-slate-600 sm:block" aria-hidden />
          <span className="hidden shrink-0 sm:inline">推送预览</span>
        </>
      )}
    </>
  );

  return (
    <header className="relative z-30 overflow-hidden border-b border-white/[0.06] bg-ink text-white">
      {/* 顶部两团低饱和光晕，避免大面积纯黑 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_140%_at_0%_-30%,rgba(99,102,241,0.30),transparent_58%),radial-gradient(90%_120%_at_100%_-10%,rgba(168,85,247,0.18),transparent_60%)]"
      />

      <div className="relative mx-auto flex max-w-[760px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/90 ring-1 ring-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
            <Icon name="news" className="h-[18px] w-[18px]" />
          </span>

          <div className="min-w-0">
            <h1 className="truncate text-[15.5px] font-semibold tracking-tight">追星日报看板</h1>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-400">
              <span className="truncate">{artists}</span>
              {metaBits}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={running || loading}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[12.5px] text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon name="refresh" className={`h-3.5 w-3.5 ${loading ? 'spin' : ''}`} />
            <span className="hidden sm:inline">刷新</span>
          </button>

          <button
            type="button"
            onClick={onRun}
            disabled={running}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-indigo-500 to-indigo-600 px-3 py-1.5 text-[12.5px] font-medium text-white shadow-glow ring-1 ring-white/10 transition hover:from-indigo-400 hover:to-indigo-500 active:scale-[0.98] disabled:cursor-wait disabled:from-indigo-500/50 disabled:to-indigo-600/50 disabled:shadow-none"
          >
            {running ? (
              <>
                <span className="spin inline-block h-3 w-3 rounded-full border-2 border-white/30 border-t-white" aria-hidden />
                生成中…
              </>
            ) : (
              <>
                <Icon name="spark" className="h-3.5 w-3.5" />
                立即生成
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

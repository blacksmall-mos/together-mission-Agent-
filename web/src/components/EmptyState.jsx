import Icon from './Icon';

export default function EmptyState({ onRun, running }) {
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-white px-6 py-14 text-center shadow-card ring-1 ring-slate-900/[0.06]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,rgba(99,102,241,0.08),transparent_65%)]"
      />
      <div className="relative">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-glow">
          <Icon name="news" className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-slate-800">还没有今天的日报</h2>
        <p className="mx-auto mt-2 max-w-[380px] text-pretty text-[12.5px] leading-6 text-slate-500">
          点击「立即生成」跑一次完整链路：采集 → 清洗去重 → 重要性打分 → DeepSeek 摘要 → 写日报。
          也可以用 <code className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11.5px] text-slate-600">npm run pipeline</code> 在终端执行。
        </p>
        <button
          type="button"
          onClick={onRun}
          disabled={running}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-indigo-500 to-indigo-600 px-4 py-2 text-[12.5px] font-medium text-white shadow-glow ring-1 ring-white/10 transition hover:from-indigo-400 hover:to-indigo-500 active:scale-[0.98] disabled:cursor-wait disabled:from-indigo-500/50 disabled:to-indigo-600/50 disabled:shadow-none"
        >
          {running ? (
            <>
              <span className="spin inline-block h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white" aria-hidden />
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
    </section>
  );
}

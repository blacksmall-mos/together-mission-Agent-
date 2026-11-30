/**
 * 艺人筛选：≥2 位艺人时才出现。
 * 计数与类别 Tab 联动——先选「开票」，这里显示的就是每位艺人今天的开票条数。
 */
export default function ArtistChips({ artists, value, onChange, counts }) {
  if (!artists) return null;
  // 只有一位艺人时不必占位；但若筛选已生效，仍要露出「全部艺人」让用户能退出
  const filtered = value && value !== 'all';
  if (artists.length < 2 && !filtered) return null;

  const chip = (key, label) => {
    const active = value === key;
    const count = counts?.[key] ?? 0;
    return (
      <button
        key={key}
        type="button"
        onClick={() => onChange(key)}
        aria-pressed={active}
        className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] transition ${
          active
            ? 'bg-indigo-600 font-medium text-white shadow-[0_4px_12px_-6px_rgba(79,70,229,0.9)]'
            : count === 0
              ? 'text-slate-400 hover:text-slate-500'
              : 'text-slate-600 hover:bg-white hover:text-slate-900'
        }`}
      >
        {label}
        <span className={`text-[10px] tabular-nums ${active ? 'text-white/65' : 'text-slate-400'}`}>{count}</span>
      </button>
    );
  };

  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-[10px] font-medium tracking-[0.14em] text-slate-400">只看</span>
      <div className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 py-0.5 no-scrollbar">
        {chip('all', '全部艺人')}
        {artists.map((name) => chip(name, name))}
      </div>
    </div>
  );
}

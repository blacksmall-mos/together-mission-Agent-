const TABS = [
  { key: 'all', label: '全部' },
  { key: 'important', label: '重要' },
  { key: 'ticket', label: '开票' },
  { key: 'official', label: '官宣' },
  { key: 'schedule', label: '行程' },
  { key: 'hot_topic', label: '热点' },
];

export default function FilterTabs({ value, onChange, counts }) {
  return (
    <div className="edge-fade -mx-1 flex items-center gap-0.5 overflow-x-auto px-1 no-scrollbar">
      {TABS.map((tab) => {
        const active = value === tab.key;
        const count = counts?.[tab.key] ?? 0;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            aria-pressed={active}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12.5px] transition ${
              active
                ? 'bg-slate-900 font-medium text-white shadow-sm'
                : 'text-slate-500 hover:bg-white/70 hover:text-slate-900'
            }`}
          >
            {tab.label}
            <span className={`text-[10.5px] tabular-nums ${active ? 'text-white/55' : 'text-slate-400'}`}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}

export { TABS };

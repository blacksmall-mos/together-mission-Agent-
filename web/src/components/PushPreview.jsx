import { useState } from 'react';
import { FLY_COLOR, fmtClock } from '../theme';
import Icon from './Icon';

/* 轻量渲染飞书 lark_md：只处理 <font color>、**加粗**、[文字](链接) */
function Rich({ text }) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const bold = p.match(/^\*\*([^*]+)\*\*$/);
        if (bold) return <strong key={i} className="font-semibold text-slate-800">{bold[1]}</strong>;
        const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          return (
            <a key={i} href={link[2]} target="_blank" rel="noreferrer noopener" className="text-indigo-600 hover:underline">
              {link[1]}
            </a>
          );
        }
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

function renderLark(text) {
  const out = [];
  const re = /<font color=['"]?([\w#]+)['"]?>([\s\S]*?)<\/font>/g;
  let last = 0;
  let m;
  let key = 0;
  while ((m = re.exec(String(text || '')))) {
    if (m.index > last) out.push(<Rich key={`t${key++}`} text={text.slice(last, m.index)} />);
    out.push(
      <span key={`f${key++}`} style={{ color: FLY_COLOR[m[1]] || 'inherit' }}>
        <Rich text={m[2]} />
      </span>,
    );
    last = re.lastIndex;
  }
  if (last < String(text || '').length) out.push(<Rich key={`t${key++}`} text={text.slice(last)} />);
  return out;
}

export default function PushPreview({ push, onPush, pushing, meta }) {
  const [open, setOpen] = useState(true);
  const card = push?.payload?.card;
  const elements = card?.elements || [];
  const channel = meta?.webhook_label || '本地预览 (mock)';

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-900/[0.06]">
      <div className="flex items-center gap-2.5 px-4 py-3">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-500">
            <Icon name="send" className="h-3.5 w-3.5" />
          </span>
          <span className="shrink-0 text-[12px] font-medium text-slate-700">推送卡片预览</span>
          <span className="max-w-[45%] truncate rounded-full bg-slate-50 px-2 py-0.5 text-[10.5px] text-slate-500 ring-1 ring-slate-900/5">
            {channel}
          </span>
          {push?.sent_at && <span className="hidden shrink-0 text-[10.5px] tabular-nums text-slate-400 sm:inline">{fmtClock(push.sent_at)}</span>}
          <span className={`ml-auto shrink-0 text-[10px] text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>
            ▾
          </span>
        </button>
        <button
          type="button"
          onClick={onPush}
          disabled={pushing}
          className="shrink-0 rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-white shadow-sm transition hover:bg-slate-700 active:scale-[0.98] disabled:opacity-50"
        >
          {pushing ? '推送中…' : '立即推送'}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-900/[0.05] px-4 py-3">
          {!card ? (
            <p className="text-[12px] leading-6 text-slate-400">
              还没有推送记录。点击「立即推送」用当前通道发一次 —— mock 通道不会联网，只把卡片写入本地并在下方按真实格式渲染。
            </p>
          ) : (
            <div className="overflow-hidden rounded-xl ring-1 ring-slate-900/[0.08]">
              <div className="flex items-center gap-2 bg-gradient-to-r from-[#2f6bff] to-[#4f8bff] px-3 py-2 text-white">
                <span className="truncate text-[12.5px] font-medium">{card.header?.title?.content}</span>
                <span className="ml-auto shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[9.5px] tracking-wide">飞书卡片</span>
              </div>
              <div className="relative">
                <div className="max-h-[560px] space-y-2 overflow-y-auto bg-white px-3 py-2.5">
                {elements.map((el, i) => {
                  if (el.tag === 'hr') return <div key={i} className="h-px bg-slate-900/[0.06]" />;
                  if (el.tag === 'note') {
                    return (
                      <p key={i} className="text-[11px] leading-5 text-slate-400">
                        {(el.elements || []).map((e) => e.content).join(' ')}
                      </p>
                    );
                  }
                  return (
                    <div key={i} className="whitespace-pre-wrap text-[12px] leading-[1.7] text-slate-600">
                      {renderLark(el.text?.content)}
                    </div>
                  );
                })}
                </div>
                {elements.length > 6 && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white to-transparent" aria-hidden />
                )}
              </div>
              {elements.length > 6 && (
                <p className="border-t border-slate-900/[0.05] bg-slate-50/60 px-3 py-1 text-[10.5px] text-slate-400">
                  卡片较长，上方区域内可滚动查看完整内容
                </p>
              )}
            </div>
          )}

          {push?.response?.note && (
            <p className="mt-2 text-[11px] text-slate-400">{push.response.note}</p>
          )}
          {push?.error && <p className="mt-2 text-[11px] text-rose-500">{push.error}</p>}
        </div>
      )}
    </section>
  );
}

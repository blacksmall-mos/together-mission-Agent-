import { ENV, hasApiKey } from './env.js';
import { clampText, truncateAtSentence, normalizeSpace, msSince, logWarn } from './utils.js';
import { CATEGORY_LABEL } from './scorer.js';

/**
 * DeepSeek 摘要层（PRD P0-5 + §7.5 + §11 降级方案）。
 * 关键约束：
 *  - response_format=json_object + temperature=0.3 + 严格 schema 校验；
 *  - 30s 超时 + 1 次重试；
 *  - 任何失败（无 Key / 超时 / 限流 / 非法 JSON / 字段缺失）都降级为本地模板日报，绝不抛错中断链路。
 */

const SYSTEM_PROMPT = `你是一名娱乐资讯编辑，负责为粉丝生成"艺人每日日报"。你会收到若干条已去重的资讯条目，
每条含 title、content、category、importance。请遵守：
1. 只依据给定条目生成内容，不得编造、不得引入条目外的信息。
2. 输出严格的 JSON，结构如下，不要输出任何 JSON 以外的文字：
{
  "overall_summary": "字符串，不超过200字，概括今日最重要动态",
  "top3": [{"id": "条目id", "title": "条目标题", "reason": "入选理由，不超过30字"}],
  "items": [{"id": "条目id", "ai_summary": "不超过60字的单条摘要"}]
}
3. ai_summary 必须忠实转述原条目，涉及演出/开票信息必须保留时间、地点、票价等关键数字；不超过55字，并以句号结尾。
4. 语气客观，不使用夸张营销词汇。`;

export function buildUserPrompt({ artistLabel, date, items }) {
  const compact = items.map((it) => ({
    id: it.id,
    title: it.title,
    content: clampText(it.content, 300),
    category: it.category,
    importance: it.importance,
  }));
  return `以下是 ${artistLabel} 在 ${date} 的资讯条目（共 ${compact.length} 条）：
${JSON.stringify(compact)}
请按系统指令生成日报 JSON。`;
}

/* ---------------- 调用 ---------------- */

async function callDeepSeek(messages, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${ENV.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ENV.apiKey}`,
      },
      body: JSON.stringify({
        model: ENV.model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages,
      }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 180)}`);
    const json = JSON.parse(text);
    const content = json?.choices?.[0]?.message?.content;
    if (!content) throw new Error('返回 choices[0].message.content 为空');
    return { content, usage: json.usage || null };
  } finally {
    clearTimeout(timer);
  }
}

export function parseJsonLoose(content) {
  let s = String(content).trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) throw new Error('未找到 JSON 对象');
  return JSON.parse(s.slice(start, end + 1));
}

/* ---------------- 本地模板降级 ---------------- */

export function localItemSummary(item) {
  const text = normalizeSpace(item.content) || normalizeSpace(item.title);
  return truncateAtSentence(text, 60);
}

export function localTop3(items) {
  return [...items]
    .sort((a, b) => (b.importance - a.importance) || (new Date(b.published_at) - new Date(a.published_at)))
    .slice(0, 3)
    .map((it) => ({
      id: it.id,
      title: it.title,
      reason: `${CATEGORY_LABEL[it.category] || '其他'}·重要度 ${it.importance}`,
    }));
}

export function localOverallSummary({ items, date }) {
  const n = items.length;
  const tickets = items.filter((i) => i.category === 'ticket');
  const official = items.filter((i) => i.category === 'official');
  const parts = [`${date} 共收录 ${n} 条动态。`];
  if (tickets.length) parts.push(`开票 ${tickets.length} 条：${tickets.slice(0, 2).map((i) => i.title).join('；')}。`);
  if (official.length) parts.push(`官宣 ${official.length} 条，其中「${official[0].title}」值得关注。`);
  const rest = items.filter((i) => !['ticket', 'official'].includes(i.category));
  if (rest.length) parts.push(`另有行程/热点 ${rest.length} 条。`);
  parts.push('（本地降级版摘要，未经 AI 生成）');
  return clampText(parts.join(''), 200);
}

/* ---------------- 主入口 ---------------- */

/**
 * @param {{items:Array, date:string, artistLabel:string, timeoutMs?:number}} args
 * @returns {Promise<{overall_summary:string, top3:Array, items:Array<{id,ai_summary}>, summary_ok:boolean, degraded_reason:string|null, model:string, elapsed_ms:number, usage:object|null}>}
 */
export async function summarizeDaily({ items, date, artistLabel, timeoutMs = ENV.timeoutMs }) {
  const started = Date.now();
  const fallback = (reason) => ({
    overall_summary: localOverallSummary({ items, date }),
    top3: localTop3(items),
    items: items.map((it) => ({ id: it.id, ai_summary: localItemSummary(it) })),
    summary_ok: false,
    degraded_reason: reason,
    model: 'local-template',
    elapsed_ms: msSince(started),
    usage: null,
  });

  if (!hasApiKey) return fallback('未配置 DEEPSEEK_API_KEY，使用本地模板日报');
  if (!items.length) return fallback('没有可摘要的条目');

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: buildUserPrompt({ artistLabel, date, items }) },
  ];

  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const { content, usage } = await callDeepSeek(messages, timeoutMs);
      const raw = parseJsonLoose(content);
      const byId = new Map(items.map((it) => [it.id, it]));
      if (!raw || typeof raw !== 'object') throw new Error('返回不是 JSON 对象');

      const summaries = new Map();
      for (const row of Array.isArray(raw.items) ? raw.items : []) {
        if (row && typeof row.id === 'string' && byId.has(row.id) && row.ai_summary) {
          summaries.set(row.id, truncateAtSentence(row.ai_summary, 60));
        }
      }

      const top3 = (Array.isArray(raw.top3) ? raw.top3 : [])
        .filter((t) => t && typeof t.id === 'string' && byId.has(t.id))
        .slice(0, 3)
        .map((t) => ({
          id: t.id,
          title: byId.get(t.id).title,
          reason: clampText(t.reason || '', 30),
        }));

      const missing = items.filter((it) => !summaries.has(it.id));
      if (missing.length) logWarn(`AI 漏掉 ${missing.length} 条摘要，已用本地摘要补齐`);

      return {
        overall_summary: truncateAtSentence(raw.overall_summary || '', 200) || localOverallSummary({ items, date }),
        top3: top3.length ? top3 : localTop3(items),
        items: items.map((it) => ({
          id: it.id,
          ai_summary: summaries.get(it.id) || localItemSummary(it),
        })),
        summary_ok: true,
        degraded_reason: missing.length ? `${missing.length} 条摘要由本地补齐` : null,
        model: ENV.model,
        elapsed_ms: msSince(started),
        usage,
      };
    } catch (err) {
      lastError = err;
      const isAbort = err.name === 'AbortError';
      logWarn(`DeepSeek 第 ${attempt} 次调用失败：${isAbort ? `超时（${timeoutMs}ms）` : err.message}`);
    }
  }

  return fallback(`DeepSeek 调用失败：${lastError?.name === 'AbortError' ? '超时' : lastError?.message || '未知错误'}`);
}

import { ENV, hasWebhook } from './env.js';
import { FILES, writeJson, isoInTz, clampText, displayTime, logWarn } from './utils.js';

/**
 * 推送层（PRD P0-6 / P1-1 / P1-4 / §11）。
 * mock：不联网，把真实格式的卡片写入 data/last_push.json，看板可直接预览；
 * feishu：飞书自定义机器人 interactive 卡片（按艺人分节，P1-1）；
 * wecom：企业微信 markdown 消息。
 */

export const TYPE_LABEL = { mock: '本地预览 (mock)', feishu: '飞书', wecom: '企业微信' };

const LEVEL_COLOR = { high: 'red', mid: 'orange', low: 'grey' };
const MAX_PER_SECTION = 6;
const MEDAL = ['①', '②', '③'];

function itemLine(it) {
  const color = LEVEL_COLOR[it.level] || 'grey';
  const link = it.url ? ` [原文](${it.url})` : '';
  const merged = it.merged_from > 1 ? ` · 合并${it.merged_from}源` : '';
  return `【${it.category_label}】<font color='${color}'>${it.title}</font>\n${it.ai_summary}\n${it.source_name} · ${displayTime(it.published_at)}${merged}${link}`;
}

/** 按艺人分节；顺序参考 report.sections，条目以实际 items 为准（推送可能只含新增条目） */
export function sectionsOf(report) {
  const items = report.items || [];
  const order = Array.isArray(report.sections) ? report.sections.map((s) => s.artist) : [];
  const rank = (name) => {
    const i = order.indexOf(name);
    return i === -1 ? 999 : i;
  };
  const artists = [...new Set(items.map((it) => it.artist))].sort((a, b) => rank(a) - rank(b));
  return artists.map((artist) => ({ artist, items: items.filter((it) => it.artist === artist) }));
}

/** 推送时 items 可能只含「新增」条目，Top3 仍引用全量条目，这里合并一个查找表 */
function itemLookup(report) {
  const map = new Map();
  for (const it of report.push_item_index || []) map.set(it.id, it);
  for (const it of report.items || []) map.set(it.id, it);
  return map;
}

export function buildFeishuCard(report) {
  const stats = report.stats || {};
  const demo = stats.demo ? ' · 演示数据（虚构）' : '';
  const lookup = itemLookup(report);

  const top3Text = (report.top3 || []).length
    ? report.top3.map((t, i) => {
      const it = lookup.get(t.id);
      const color = LEVEL_COLOR[it?.level] || 'grey';
      return `<font color='${color}'>${MEDAL[i] || `${i + 1}.`}</font> **${t.title}**\n　${t.reason}`;
    }).join('\n')
    : '今日暂无高优信息';

  const elements = [
    { tag: 'div', text: { tag: 'lark_md', content: `**今日总览**\n${report.overall_summary}` } },
    { tag: 'hr' },
    { tag: 'div', text: { tag: 'lark_md', content: `**Top3 置顶**\n${top3Text}` } },
    { tag: 'hr' },
  ];

  if (!(report.items || []).length) {
    elements.push({
      tag: 'div',
      text: { tag: 'lark_md', content: '**今日无新增条目**\n此前推送过的事件不再重复发送，可在看板查看完整历史。' },
    });
    elements.push({ tag: 'hr' });
  }

  for (const sec of sectionsOf(report)) {
    const list = sec.items.slice(0, MAX_PER_SECTION);
    const rest = sec.items.length - list.length;
    const title = sec.artist ? `**📍 ${sec.artist}**（${sec.items.length} 条）` : '**📋 今日条目**';
    const body = list.map(itemLine).join('\n\n');
    const tail = rest > 0 ? `\n\n…该艺人还有 ${rest} 条，请在看板查看` : '';
    elements.push({ tag: 'div', text: { tag: 'lark_md', content: `${title}\n\n${body}${tail}` } });
    elements.push({ tag: 'hr' });
  }

  const metaText = report.push_meta
    ? ` · 本次新增 ${report.push_meta.new} 条${report.push_meta.skipped ? `（${report.push_meta.skipped} 条此前已推送，未重复发送）` : ''}`
    : '';

  elements.push({
    tag: 'note',
    elements: [{
      tag: 'plain_text',
      content: `AI生成，可能有误，请以官方为准${demo} · 采集 ${stats.raw_count} 条 / 合并重复 ${stats.dedup_count} 条 → ${stats.final_count} 条${metaText} · ${report.date}`,
    }],
  });

  return {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true, enable_forward: false },
      header: {
        template: 'blue',
        title: { tag: 'plain_text', content: `📰 ${report.date} 追星日报` },
      },
      elements,
    },
  };
}

export function buildWecomMarkdown(report) {
  const stats = report.stats || {};
  const lines = [
    `## 📰 ${report.date} 追星日报`,
    `> ${report.overall_summary}`,
    '',
    '**Top3 置顶**',
    ...(report.top3 || []).map((t, i) => {
      const it = itemLookup(report).get(t.id);
      return `${i + 1}. <font color="warning">${t.title}</font> — ${t.reason}${it?.url ? ` [原文](${it.url})` : ''}`;
    }),
    '',
  ];

  for (const sec of sectionsOf(report)) {
    if (sec.artist) lines.push(`### 📍 ${sec.artist}（${sec.items.length} 条）`);
    for (const it of sec.items.slice(0, MAX_PER_SECTION)) {
      const color = it.level === 'high' ? 'warning' : 'info';
      lines.push(`**【${it.category_label}】<font color="${color}">${it.title}</font>**`);
      lines.push(`> ${it.ai_summary}`);
      lines.push(`<font color="comment">${it.source_name} · ${displayTime(it.published_at)}${it.merged_from > 1 ? ` · 合并${it.merged_from}源` : ''}</font>`);
      lines.push('');
    }
  }

  const wecomMeta = report.push_meta
    ? `本次新增 ${report.push_meta.new} 条${report.push_meta.skipped ? `（${report.push_meta.skipped} 条此前已推送）` : ''}。`
    : '';
  lines.push(`${wecomMeta}采集 ${stats.raw_count} 条 / 合并重复 ${stats.dedup_count} 条 → ${stats.final_count} 条。AI生成，可能有误，请以官方为准。`);
  return { msgtype: 'markdown', markdown: { content: clampText(lines.join('\n'), 4000) } };
}

export function buildPayload(type, report) {
  if (type === 'wecom') return buildWecomMarkdown(report);
  return buildFeishuCard(report);
}

async function postJson(url, payload, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch { /* 非 JSON 响应 */ }
    const code = body?.code ?? body?.errcode ?? body?.StatusCode ?? 0;
    const ok = res.ok && Number(code) === 0;
    return { ok, status: res.status, body: body ?? clampText(text, 200) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {object} report daily_report
 * @param {{type?:string, url?:string}} [opts]
 */
export async function pushReport(report, opts = {}) {
  const type = (opts.type || ENV.webhookType || 'mock').toLowerCase();
  const url = opts.url !== undefined ? opts.url : ENV.webhookUrl;
  const result = { ok: false, type, sent_at: isoInTz(), error: null, payload: null, response: null };

  if (!report) {
    result.error = '没有可推送的日报';
    return result;
  }

  result.payload = buildPayload(type, report);

  if (type === 'mock') {
    result.ok = true;
    result.response = { note: 'mock 通道：未发起网络请求，卡片已写入 data/last_push.json' };
    await writeJson(FILES.lastPush, { ...result, report_date: report.date });
    return result;
  }

  if (!/^https:\/\/.+/i.test(url || '')) {
    result.error = `WEBHOOK_URL 不是合法的 https 地址（当前：${url || '空'}）`;
    logWarn(result.error);
    await writeJson(FILES.lastPush, { ...result, report_date: report.date });
    return result;
  }

  try {
    const res = await postJson(url, result.payload);
    result.ok = res.ok;
    result.response = res.body;
    if (!res.ok) result.error = `webhook 返回失败：HTTP ${res.status} ${JSON.stringify(res.body).slice(0, 160)}`;
  } catch (err) {
    result.error = err.name === 'AbortError' ? 'webhook 请求超时' : `webhook 请求失败：${err.message}`;
  }

  await writeJson(FILES.lastPush, { ...result, report_date: report.date });
  return result;
}

export { hasWebhook };

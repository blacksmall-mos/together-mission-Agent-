import { CATEGORY_LABEL, CATEGORY_ORDER } from './scorer.js';
import { clampText, truncateAtSentence } from './utils.js';

/**
 * 日报组装（PRD §7.3 daily_report.json 结构）。
 * 额外提供 groups（按类别分组 id）与 sections（按艺人分节，用于 P1-1 多艺人日报分节）。
 */

function byArtistSections(items) {
  const map = new Map();
  for (const it of items) {
    if (!map.has(it.artist)) map.set(it.artist, []);
    map.get(it.artist).push(it);
  }
  return [...map.entries()]
    .map(([artist, list]) => ({
      artist,
      count: list.length,
      high_count: list.filter((i) => i.level === 'high').length,
      ids: list.map((i) => i.id),
      top_title: list[0]?.title || '',
    }))
    .sort((a, b) => b.count - a.count);
}

function categoryGroups(items) {
  const groups = Object.fromEntries(CATEGORY_ORDER.map((c) => [c, []]));
  for (const it of items) {
    if (!groups[it.category]) groups[it.category] = [];
    groups[it.category].push(it.id);
  }
  return groups;
}

export function buildReport({
  items, summary, stats, date, generatedAt, artists, degraded,
}) {
  const summaryById = new Map((summary.items || []).map((s) => [s.id, s.ai_summary]));

  const reportItems = items.map((it) => ({
    id: it.id,
    artist: it.artist,
    title: it.title,
    category: it.category,
    category_label: CATEGORY_LABEL[it.category] || '其他',
    importance: it.importance,
    level: it.level,
    ai_summary: summaryById.get(it.id) || truncateAtSentence(it.content, 60),
    source_name: it.source_name,
    source_type: it.source_type,
    url: it.url,
    published_at: it.published_at,
    merged_from: it.merged_from || 1,
    merged_sources: it.merged_sources || [],
    score_reason: it.score_reason,
    is_demo: it.is_demo !== false,
    is_new: it.is_new !== false,
  }));

  const byCategory = {};
  for (const c of CATEGORY_ORDER) byCategory[c] = reportItems.filter((i) => i.category === c).length;

  return {
    date,
    generated_at: generatedAt,
    artists: artists || [],
    overall_summary: clampText(summary.overall_summary || '', 200),
    top3: summary.top3 || [],
    items: reportItems,
    groups: categoryGroups(reportItems),
    sections: byArtistSections(reportItems),
    by_category: byCategory,
    stats: {
      raw_count: stats.raw_count,
      dedup_count: stats.dedup_count,
      final_count: reportItems.length,
      duplicate_groups: reportItems.filter((i) => i.merged_from > 1).length,
      new_count: reportItems.filter((i) => i.is_new).length,
      real_count: stats.real_count ?? 0,
      demo_count: stats.demo_count ?? reportItems.filter((i) => i.is_demo).length,
      data_mode: stats.mode || 'hybrid',
      high_count: reportItems.filter((i) => i.level === 'high').length,
      demo: reportItems.some((i) => i.is_demo),
      sources: stats.sources || [],
    },
    generation: {
      mode: degraded ? 'local_fallback' : 'deepseek',
      model: summary.model || 'local-template',
      summary_ok: summary.summary_ok !== false,
      degraded_reason: summary.degraded_reason || null,
      usage: summary.usage || null,
      disclaimer: 'AI 生成，可能出错，请以官方发布为准；演示数据为虚构内容。',
    },
  };
}

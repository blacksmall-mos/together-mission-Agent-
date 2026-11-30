import { normalizeSpace } from './utils.js';

/**
 * 重要性打分（PRD P0-4 + §7.6 规则表）。
 * 在 PRD 词表基础上小幅补充（先行曲/定档/发行/联名/上线），避免「新歌上线」这类明显官宣被漏判成 other。
 * 打分策略：标题优先命中；标题未命中再看正文（标题是编辑的意图声明，正文常混入无关关键词）。
 */

export const RULES = [
  { score: 100, category: 'ticket', label: '开票', words: ['开票', '售票', '购票', '抢票', '返场', '加场'] },
  { score: 80, category: 'official', label: '官宣', words: ['官宣', '新专辑', '发布会', '首唱', '先行曲', '定档', '发行', '联名', '上线'] },
  { score: 60, category: 'schedule', label: '行程', words: ['行程', '机场', '巡演', '演出安排', '彩排'] },
  { score: 40, category: 'hot_topic', label: '热点', words: ['超话', '热搜', '粉丝破亿', '话题榜'] },
];

export const CATEGORY_LABEL = {
  ticket: '开票',
  official: '官宣',
  schedule: '行程',
  hot_topic: '热点',
  other: '其他',
};

export const CATEGORY_ORDER = ['ticket', 'official', 'schedule', 'hot_topic', 'other'];

const FALLBACK = { score: 30, category: 'other', label: '其他', words: [], matched: [], field: 'none' };

function matchIn(text, rule) {
  const hay = String(text || '').toLowerCase();
  const hits = rule.words.filter((w) => hay.includes(w.toLowerCase()));
  return hits.length ? hits : null;
}

function bestOf(hayTitle, hayContent) {
  let best = null;
  for (const rule of RULES) {
    const hits = matchIn(hayTitle, rule);
    if (hits) {
      if (!best || rule.score > best.score) best = { ...rule, matched: hits, field: 'title' };
    }
  }
  if (!best) {
    for (const rule of RULES) {
      const hits = matchIn(hayContent, rule);
      if (hits) {
        if (!best || rule.score > best.score) best = { ...rule, matched: hits, field: 'content' };
      }
    }
  }
  return best;
}

export function levelOf(importance) {
  if (importance >= 80) return 'high';
  if (importance >= 50) return 'mid';
  return 'low';
}

export function scoreItem(item) {
  const hit = bestOf(normalizeSpace(item.title), normalizeSpace(item.content)) || FALLBACK;
  const importance = hit.score;
  return {
    ...item,
    category: hit.category,
    category_label: CATEGORY_LABEL[hit.category] || '其他',
    importance,
    level: levelOf(importance),
    score_reason: hit.matched.length
      ? `命中「${hit.matched.join('、')}」(${hit.field === 'title' ? '标题' : '正文'}) → ${importance} 分`
      : '未命中关键词，归为其他 → 30 分',
  };
}

/** 打分并按重要性 → 时间新者优先排序 */
export function scoreItems(items) {
  return items
    .map(scoreItem)
    .sort((a, b) => (b.importance - a.importance) || (new Date(b.published_at) - new Date(a.published_at)));
}

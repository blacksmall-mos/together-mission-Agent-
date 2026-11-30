import { normalizeSpace } from './utils.js';

/**
 * 清洗去重层（PRD P0-3）。
 * ① 标题归一化：NFKC 全半角统一 → 小写 → 去标点/emoji/空白 → 去艺人名
 * ② 相似度：字符二元组（bigram）的 Jaccard 与包含度，取较大值（>=0.7 视为同一事件）
 * ③ 聚类合并：同艺人内并查集聚类，保留最早来源的标题与链接，取最全的正文
 */

const PUNCT = /[^\p{L}\p{N}]+/gu;

export function normalizeTitle(title, aliases = []) {
  let t = String(title || '').normalize('NFKC').toLowerCase().replace(PUNCT, '');
  for (const alias of aliases) {
    const a = String(alias || '').normalize('NFKC').toLowerCase().replace(PUNCT, '');
    if (a) t = t.split(a).join('');
  }
  return t;
}

export function bigrams(s) {
  const set = new Set();
  if (!s) return set;
  if (s.length < 2) { set.add(s); return set; }
  for (let i = 0; i < s.length - 1; i += 1) set.add(s.slice(i, i + 2));
  return set;
}

/** 返回 { score, jaccard, containment, inter } */
export function similarity(a, b) {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return { score: 0, jaccard: 0, containment: 0, inter: 0 };
  let inter = 0;
  for (const g of A) if (B.has(g)) inter += 1;
  const jaccard = inter / (A.size + B.size - inter);
  const containment = inter / Math.min(A.size, B.size);
  return { score: Math.max(jaccard, containment), jaccard, containment, inter };
}

class UnionFind {
  constructor(n) { this.parent = Array.from({ length: n }, (_, i) => i); }
  find(x) {
    let root = x;
    while (this.parent[root] !== root) { this.parent[root] = this.parent[this.parent[root]]; root = this.parent[root]; }
    return root;
  }
  union(a, b) {
    const ra = this.find(a); const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}

function mergeCluster(cluster) {
  const sorted = [...cluster].sort((a, b) => new Date(a.published_at) - new Date(b.published_at));
  const rep = sorted[0];
  const longest = [...cluster].sort((a, b) => (b.content || '').length - (a.content || '').length)[0];
  return {
    ...rep,
    title: rep.title,
    content: longest.content || rep.content,
    url: rep.url || longest.url || '',
    merged_from: cluster.length,
    merged_sources: sorted.map((it) => ({
      source_name: it.source_name,
      url: it.url,
      published_at: it.published_at,
    })),
    merge_note: cluster.length > 1
      ? `合并 ${cluster.length} 个信源，保留最早来源「${rep.source_name}」`
      : '',
  };
}

/**
 * @param {Array} items 原始条目
 * @param {Object} opts { threshold, minOverlap, aliasesByArtist }
 * @returns {{items:Array, removed:number, pairs:Array}}
 */
export function dedupe(items, opts = {}) {
  const threshold = Number(opts.threshold ?? 0.7);
  const minOverlap = Number(opts.minOverlap ?? 5);
  const aliasesByArtist = opts.aliasesByArtist || {};

  const groups = new Map();
  for (const item of items) {
    const key = item.artist || '未知';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }

  const merged = [];
  const pairs = [];

  for (const [artist, group] of groups) {
    const aliases = aliasesByArtist[artist] || [artist];
    const norm = group.map((it) => normalizeTitle(it.title, aliases));
    const uf = new UnionFind(group.length);

    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const sim = similarity(norm[i], norm[j]);
        if (sim.score >= threshold && sim.inter >= minOverlap) {
          uf.union(i, j);
          pairs.push({
            artist,
            a: group[i].title,
            b: group[j].title,
            score: Number(sim.score.toFixed(2)),
            jaccard: Number(sim.jaccard.toFixed(2)),
            containment: Number(sim.containment.toFixed(2)),
          });
        }
      }
    }

    const buckets = new Map();
    for (let i = 0; i < group.length; i += 1) {
      const root = uf.find(i);
      if (!buckets.has(root)) buckets.set(root, []);
      buckets.get(root).push(group[i]);
    }
    for (const cluster of buckets.values()) merged.push(mergeCluster(cluster));
  }

  merged.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));

  return {
    items: merged,
    removed: items.length - merged.length,
    pairs: pairs.sort((a, b) => b.score - a.score),
  };
}

export { normalizeSpace };

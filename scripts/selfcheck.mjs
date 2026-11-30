/**
 * 管道自检脚本：不依赖网络与 LLM，验证「采集 → 去重 → 打分」是否达标题。
 * 用法：node scripts/selfcheck.mjs
 */
process.env.DATA_MODE = process.env.DATA_MODE || 'demo'; // 强制离线，只用种子样本

const { readJson, FILES, displayTime } = await import('../src/utils.js');
const { collect } = await import('../src/collector.js');
const { dedupe } = await import('../src/cleaner.js');
const { scoreItems, CATEGORY_LABEL } = await import('../src/scorer.js');

const conf = await readJson(FILES.artists, { artists: [] });
const artists = (conf.artists || []).filter((a) => a.enabled !== false);
const aliasesByArtist = Object.fromEntries(artists.map((a) => [a.name, [a.name, ...(a.aliases || [])]]));

const collected = await collect({ artists, fetchCfg: conf.fetch || {} });
const deduped = dedupe(collected.items, { threshold: 0.7, minOverlap: 5, aliasesByArtist });
const scored = scoreItems(deduped.items);

const line = (s) => console.log(s);
line(`\n采集：${collected.items.length} 条（raw）`);
line(`去重：合并 ${deduped.removed} 条 → ${deduped.items.length} 条`);
line(`打分：${scored.length} 条\n`);

line('—— 命中阈值的相似对（前 10）——');
for (const p of deduped.pairs.slice(0, 10)) {
  line(`  ${p.score}  jaccard=${p.jaccard} contain=${p.containment}\n     A: ${p.a}\n     B: ${p.b}`);
}

line('\n—— 去重后条目（按重要性）——');
for (const it of scored) {
  line(`  [${String(it.importance).padStart(3)}|${it.level.padEnd(4)}|${(CATEGORY_LABEL[it.category] || '').padEnd(2)}] ${displayTime(it.published_at)}  ${it.artist}  ${it.title}${it.merged_from > 1 ? `  ← 合并${it.merged_from}` : ''}`);
  line(`         ${it.score_reason}`);
}

const fails = [];
if (collected.items.length < 15) fails.push(`raw < 15（实际 ${collected.items.length}）`);
if (deduped.removed !== 5) fails.push(`去重条数应为 5（实际 ${deduped.removed}）`);
if (scored.length !== 13) fails.push(`最终条数应为 13（实际 ${scored.length}）`);
const ticket = scored.filter((s) => s.category === 'ticket');
if (!ticket.length || ticket.some((t) => t.importance !== 100 || t.level !== 'high')) fails.push('开票条目未达 100/high');
const mergedCount = scored.filter((s) => s.merged_from > 1).length;
if (mergedCount < 3) fails.push(`merged_from>1 的条目应 >= 3（实际 ${mergedCount}）`);
const cats = new Set(scored.map((s) => s.category));
for (const c of ['ticket', 'official', 'schedule', 'hot_topic']) if (!cats.has(c)) fails.push(`缺少类别 ${c}`);

line('');
if (fails.length) {
  console.error('✗ 自检未通过：');
  for (const f of fails) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('✓ 自检通过：raw 18 → 去重 13，四类齐全，开票条目 100/high');

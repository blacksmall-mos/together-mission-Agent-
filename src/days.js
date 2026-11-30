import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, ensureDir, readJson, writeJson, isoInTz } from './utils.js';

/**
 * 按天归档：把条目按「发布时间」落到 data/days/YYYY-MM-DD.json。
 *
 * 和 data/reports/<date>.json 的区别：
 *   reports = 某天 9 点生成的那份日报（含近 7 天回看窗口，跨天重叠）
 *   days    = 某一天真正发生的条目（按发布时间归位，跨天不重叠）
 *
 * 一条条目只属于一天：若同一 id 这次带着新的发布时间出现（演示种子按「相对今天」生成日期时会这样），
 * 会从旧日期文件里移走，保证「日历上的数字」和「点进去看到的条数」一致。
 */

export const DAYS_DIR = path.join(DATA_DIR, 'days');
const INDEX_FILE = path.join(DAYS_DIR, 'index.json');
const DATE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

const dayOf = (iso) => String(iso || '').slice(0, 10);
const fileOf = (date) => path.join(DAYS_DIR, `${date}.json`);

async function writeDay(date, items) {
  const merged = items.sort(
    (a, b) => (b.importance ?? 0) - (a.importance ?? 0) || new Date(b.published_at) - new Date(a.published_at),
  );
  await writeJson(fileOf(date), {
    date,
    updated_at: isoInTz(),
    count: merged.length,
    high_count: merged.filter((it) => it.level === 'high').length,
    items: merged,
  });
  return merged.length;
}

/** 把一批条目并入各自的日期文件，返回受影响的日期 */
export async function archiveDays(items = []) {
  await ensureDir(DAYS_DIR);
  const index = await readJson(INDEX_FILE, null);
  const ids = index?.ids || {};

  const byDate = new Map();
  const stale = new Map(); // 旧日期 -> 需要移走的 id 集合

  for (const it of items) {
    const d = dayOf(it.published_at);
    if (!DATE_RE.test(`${d}.json`)) continue;
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d).push(it);

    const prev = ids[it.id];
    if (prev && prev !== d) {
      if (!stale.has(prev)) stale.set(prev, new Set());
      stale.get(prev).add(it.id);
    }
    ids[it.id] = d;
  }

  // 先从旧日期文件里摘掉“搬走”的条目，空了就删文件
  for (const [date, set] of stale) {
    const old = await readJson(fileOf(date), null);
    if (!old?.items) continue;
    const kept = old.items.filter((it) => !set.has(it.id));
    if (kept.length) await writeDay(date, kept);
    else await fs.unlink(fileOf(date)).catch(() => {});
  }

  const touched = [];
  for (const [date, list] of byDate) {
    const prev = await readJson(fileOf(date), null);
    const map = new Map((prev?.items || []).map((it) => [it.id, it]));
    for (const it of list) map.set(it.id, it);
    const count = await writeDay(date, [...map.values()]);
    touched.push({ date, count });
  }

  await writeJson(INDEX_FILE, { updated_at: isoInTz(), ids });
  return touched;
}

/** 有归档的日期，倒序；只返回摘要，不带 items */
export async function listDays(limit = 30) {
  let names = [];
  try {
    names = await fs.readdir(DAYS_DIR);
  } catch {
    return [];
  }
  const dates = names
    .filter((n) => DATE_RE.test(n))
    .map((n) => n.slice(0, 10))
    .sort()
    .reverse()
    .slice(0, Math.max(1, limit));

  const out = [];
  for (const date of dates) {
    const day = await readJson(fileOf(date), null);
    if (!day) continue;
    out.push({
      date,
      count: day.count ?? day.items?.length ?? 0,
      high_count: day.high_count ?? 0,
      updated_at: day.updated_at || null,
    });
  }
  return out;
}

export async function readDay(date) {
  if (!DATE_RE.test(`${date}.json`)) return null;
  return readJson(fileOf(date), null);
}

/** 首次启动时把历史日报里的条目补归档（幂等）；按日报从旧到新回放，新日期覆盖旧日期 */
export async function backfillDays(reports = []) {
  let total = 0;
  for (const { report } of [...reports].reverse()) {
    total += (await archiveDays(report.items || [])).length;
  }
  return total;
}

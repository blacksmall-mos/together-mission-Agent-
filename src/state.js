import { FILES, readJson, writeJson, isoInTz } from './utils.js';
import { ENV } from './env.js';

/**
 * 跨天推送去重（P2）：记录已经推送过的事件 id，避免同一件事连推三天。
 * 存储结构：{ ids: { "<id>": "<首次推送时间>" } }，超过 PUSH_DEDUP_DAYS 天自动清理。
 */

export async function loadPushed() {
  const file = await readJson(FILES.pushed, { ids: {} });
  return file?.ids && typeof file.ids === 'object' ? file.ids : {};
}

export function isPushed(map, id) {
  return Boolean(map && map[id]);
}

/** 把「已推送」写回，并清理过期记录 */
export async function markPushed(ids, keepDays = ENV.pushDedupDays) {
  if (!ids.length) return 0;
  const map = await loadPushed();
  const now = isoInTz();
  for (const id of ids) map[id] = now;

  const cutoff = Date.now() - keepDays * 24 * 3600 * 1000;
  let pruned = 0;
  for (const [key, value] of Object.entries(map)) {
    const t = new Date(value).getTime();
    if (Number.isNaN(t) || t < cutoff) { delete map[key]; pruned += 1; }
  }
  await writeJson(FILES.pushed, { updated_at: now, ids: map });
  return pruned;
}

/** 拆出「本次该推的新条目」与「已推过的旧条目」 */
export function splitFresh(items, pushedMap) {
  const fresh = [];
  const seen = [];
  for (const item of items) {
    if (isPushed(pushedMap, item.id)) seen.push(item);
    else fresh.push(item);
  }
  return { fresh, seen };
}

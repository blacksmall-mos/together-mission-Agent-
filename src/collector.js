import { ENV, usesSeed, usesRealSources } from './env.js';
import {
  FILES, readJson, shortHash, isoInTz, instantByOffset, normalizeSpace, clampText,
} from './utils.js';

/**
 * 采集层。三种模式（DATA_MODE）：
 *  - demo   ：只用种子样本，保证断网/录屏可复现
 *  - live   ：只用真实信源（RSS + 微博热搜），拿不到就回退种子
 *  - hybrid ：真实优先，种子兜底（默认）
 *
 * 设计原则（PRD §2.2）：只读公开信源；不破解登录态；不做对抗性爬虫；
 * 采集频率 ≥ 30 分钟/次；票务页不抓取；所有种子数据带 is_demo 标记。
 */

const UA = 'IdolAgentDemo/1.0 (portfolio demo; low frequency; contact: demo@example.com)';

/* ---------------- RSS（可选，默认关闭） ---------------- */

function decodeEntities(s) {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function stripTags(s) {
  return normalizeSpace(decodeEntities(String(s).replace(/<[^>]+>/g, ' ')));
}

function pick(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? m[1] : '';
}

export function parseRss(xml) {
  const out = [];
  const blocks = String(xml).match(/<item[\s>][\s\S]*?<\/item>/gi)
    || String(xml).match(/<entry[\s>][\s\S]*?<\/entry>/gi)
    || [];
  for (const block of blocks) {
    const title = stripTags(pick(block, 'title'));
    if (!title) continue;
    let link = stripTags(pick(block, 'link'));
    if (!link) {
      const href = block.match(/<link[^>]*href="([^"]+)"/i);
      if (href) link = href[1];
    }
    const dateRaw = stripTags(pick(block, 'pubDate')) || stripTags(pick(block, 'updated')) || stripTags(pick(block, 'published'));
    const content = stripTags(pick(block, 'description') || pick(block, 'summary') || pick(block, 'content'));
    const parsed = dateRaw ? new Date(dateRaw) : new Date();
    out.push({
      title,
      url: link || '',
      content,
      published_at: Number.isNaN(parsed.getTime()) ? isoInTz() : isoInTz(parsed),
    });
  }
  return out;
}

async function fetchWithTimeout(url, timeoutMs, headers = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'user-agent': UA, ...headers },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRss(url, timeoutMs) {
  const xml = await fetchWithTimeout(url, timeoutMs, { accept: 'application/rss+xml, application/xml, text/xml' });
  return parseRss(xml);
}

/* ---------------- 微博热搜（公开榜单，真实信源） ---------------- */

const HOT_SEARCH_URL = 'https://weibo.com/ajax/side/hotSearch';

export async function fetchHotSearch(timeoutMs = 15000) {
  const text = await fetchWithTimeout(HOT_SEARCH_URL, timeoutMs, {
    accept: 'application/json',
    referer: 'https://weibo.com/',
  });
  const json = JSON.parse(text);
  const list = json?.data?.realtime;
  if (!Array.isArray(list)) throw new Error('热搜结构异常');
  return list.map((row, i) => ({
    word: normalizeSpace(row.word),
    note: normalizeSpace(row.note || ''),
    hot: Number(row.num) || 0,
    rank: i + 1,
  }));
}

function hotSearchItem(entry, artistName) {
  // 标题只用热词，不带排名：排名每次刷新都会变，带排名会让同一条热搜每天生成新 id，破坏跨天去重
  const title = `「${entry.word}」登上微博热搜榜`;
  const parts = [`${entry.word} 当前位列微博热搜第 ${entry.rank} 位`];
  if (entry.hot) parts.push(`实时热度 ${entry.hot.toLocaleString('zh-CN')}`);
  if (entry.note) parts.push(entry.note);
  return {
    artist: artistName,
    title,
    content: `${parts.join('，')}。`,
    source_type: 'hot_search',
    source_name: '微博热搜',
    url: `https://s.weibo.com/weibo?q=${encodeURIComponent(entry.word)}`,
    published_at: isoInTz(),
    is_demo: false,
  };
}

/* ---------------- 主流程 ---------------- */

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 艺名匹配：中文名用「包含」，纯 ASCII 别名要求词边界。
 * 否则 "JJ" 会命中 "ZmjjKK" 这类无关热搜（实测踩过）。
 */
function matchArtist(field, aliases) {
  const lower = String(field || '').toLowerCase();
  return aliases.some((alias) => {
    if (!alias) return false;
    const a = String(alias).toLowerCase();
    if (/^[a-z0-9][a-z0-9 .&'-]*$/i.test(a)) {
      return new RegExp(`(^|[^a-z0-9])${escapeRe(a)}([^a-z0-9]|$)`).test(lower);
    }
    return lower.includes(a);
  });
}

function seedPublishedAt(raw) {
  if (raw.day_offset !== undefined && raw.day_offset !== null) {
    return isoInTz(instantByOffset(Number(raw.day_offset), raw.time || '09:00'));
  }
  return raw.published_at || isoInTz();
}

function toItem(raw, artistName, collectedAt, sourceType) {
  const title = normalizeSpace(raw.title);
  const sourceName = normalizeSpace(raw.source_name || '未知信源');
  return {
    id: shortHash(`${artistName}|${sourceName}|${title}`),
    artist: artistName,
    title,
    content: clampText(raw.content || '', 500),
    source_type: raw.source_type || sourceType,
    source_name: sourceName,
    url: raw.url || '',
    published_at: raw.published_at || seedPublishedAt(raw),
    collected_at: collectedAt,
    is_demo: raw.is_demo !== false,
    demo_group: raw.demo_group || null,
  };
}

/**
 * @returns {Promise<{items:Array, stats:Object, warnings:string[]}>}
 */
export async function collect({ artists = [], fetchCfg = {} } = {}) {
  const collectedAt = isoInTz();
  const warnings = [];
  const items = [];
  const seen = new Set();
  const bySource = {
    seed_sample: 0, official_rss: 0, hot_search: 0, ticket_page: 0, skipped_stale: 0,
  };

  const lookbackDays = Number(fetchCfg.lookback_days ?? 7);
  const cutoff = Date.now() - lookbackDays * 24 * 3600 * 1000;
  const timeoutMs = Number(fetchCfg.timeout_ms ?? 15000);
  const maxPerSource = Number(fetchCfg.max_items_per_source ?? 20);

  const push = (item, bucket) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    items.push(item);
    if (bucket) bySource[bucket] += 1;
    return true;
  };

  // ---- 真实信源 1：微博热搜榜单 ----
  if (usesRealSources) {
    try {
      const hot = await fetchHotSearch(timeoutMs);
      for (const artist of artists) {
        if (artist.enabled === false) continue;
        const aliases = [artist.name, ...(artist.aliases || [])];
        const hits = hot.filter((e) => matchArtist(e.word, aliases)).slice(0, maxPerSource);
        for (const entry of hits) {
          push(toItem(hotSearchItem(entry, artist.name), artist.name, collectedAt, 'hot_search'), 'hot_search');
        }
      }
    } catch (err) {
      warnings.push(`微博热搜采集失败：${err.name === 'AbortError' ? '超时' : err.message}`);
    }
  }

  // ---- 真实信源 2：RSS（仅艺人显式配置时） ----
  if (usesRealSources) {
    for (const artist of artists) {
      if (artist.enabled === false) continue;
      if (!artist.sources?.official_rss || !Array.isArray(artist.rss_urls) || !artist.rss_urls.length) continue;
      for (const rssUrl of artist.rss_urls) {
        try {
          const rows = await fetchRss(rssUrl, timeoutMs);
          let added = 0;
          for (const row of rows.slice(0, maxPerSource)) {
            const item = toItem({ ...row, is_demo: false }, artist.name, collectedAt, 'official_rss');
            if (new Date(item.published_at).getTime() < cutoff) continue;
            if (push(item, 'official_rss')) added += 1;
          }
          if (!added) warnings.push(`RSS 未命中「${artist.name}」：${rssUrl}`);
        } catch (err) {
          warnings.push(`RSS 采集失败：${rssUrl}（${err.name === 'AbortError' ? '超时' : err.message}）`);
        }
      }
    }
  }

  // ---- 种子样本（demo 必开；live 兜底） ----
  const realCount = items.length;
  const needSeed = usesSeed || (ENV.dataMode === 'live' && realCount === 0);
  if (needSeed) {
    if (ENV.dataMode === 'live' && realCount === 0) {
      warnings.push('真实信源未返回内容，已回退演示种子数据（看板会标「演示」）');
    }
    const seedFile = await readJson(FILES.seed, { items: [] });
    const seedItems = Array.isArray(seedFile?.items) ? seedFile.items : [];
    for (const artist of artists) {
      if (artist.enabled === false) continue;
      if (artist.sources?.seed_sample === false) continue;
      const aliases = [artist.name, ...(artist.aliases || [])];
      for (const raw of seedItems.filter((r) => matchArtist(r.artist, aliases))) {
        const item = toItem(raw, artist.name, collectedAt, 'seed_sample');
        if (new Date(item.published_at).getTime() < cutoff) { bySource.skipped_stale += 1; continue; }
        push(item, 'seed_sample');
      }
    }
  }

  // ---- 票务页：合规上不抓取 ----
  for (const artist of artists) {
    if (artist.sources?.ticket_page) {
      warnings.push(`票务页采集已按合规原则禁用（不抓取第三方票务页面）：${artist.name}`);
    }
  }

  items.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));

  return {
    items,
    stats: {
      total: items.length,
      by_source: bySource,
      real_count: items.filter((i) => !i.is_demo).length,
      demo_count: items.filter((i) => i.is_demo).length,
      mode: ENV.dataMode,
      artists: artists.filter((a) => a.enabled !== false).map((a) => a.name),
      demo: items.some((i) => i.is_demo),
    },
    warnings,
  };
}

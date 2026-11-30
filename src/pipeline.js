import { collect } from './collector.js';
import { dedupe } from './cleaner.js';
import { scoreItems } from './scorer.js';
import { summarizeDaily, localItemSummary, localTop3, localOverallSummary } from './summarizer.js';
import { buildReport } from './report.js';
import { pushReport } from './pusher.js';
import { loadPushed, isPushed, splitFresh, markPushed } from './state.js';
import { archiveReport } from './history.js';
import { archiveDays } from './days.js';
import {
  FILES, readJson, writeJson, isoInTz, dateInTz, msSince, clampText,
  logStep, logOk, logWarn, logErr, logInfo, displayTime,
} from './utils.js';
import { ENV } from './env.js';

/**
 * 完整链路：采集 → 清洗去重 → 打分 → AI 摘要 → 写日报（+ 归档）→ 可选推送（跨天去重）。
 * 单进程内用 running 锁，避免定时任务与手动按钮撞车。
 */

let running = false;
export const isRunning = () => running;

export async function appendRunLog(entry) {
  const file = await readJson(FILES.runLog, { logs: [] });
  const logs = Array.isArray(file?.logs) ? file.logs : [];
  logs.unshift(entry);
  await writeJson(FILES.runLog, { logs: logs.slice(0, 50) });
}

export async function readRunLog(limit = 5) {
  const file = await readJson(FILES.runLog, { logs: [] });
  return (file?.logs || []).slice(0, limit);
}

/** 推送用 Top3：只保留本次新增里的条目，不够就从新增条目里补 */
function top3Of(items, fallbackTop3) {
  const ids = new Set(items.map((i) => i.id));
  const kept = (fallbackTop3 || []).filter((t) => ids.has(t.id));
  if (kept.length >= 3) return kept.slice(0, 3);
  const extra = items
    .filter((i) => !kept.some((k) => k.id === i.id))
    .slice(0, 3 - kept.length)
    .map((i) => ({ id: i.id, title: i.title, reason: `${i.category_label}·重要度 ${i.importance}` }));
  return [...kept, ...extra];
}

/**
 * 推送最新日报（统一入口，CLI / API / 定时都走这里）：
 * 只推「此前没推过」的条目，推完记入 pushed_ids，实现跨天去重。
 */
export async function pushLatestReport(report) {
  const pushed = await loadPushed();
  const { fresh, seen } = splitFresh(report.items || [], pushed);
  const pushMeta = { new: fresh.length, skipped: seen.length };
  const doc = fresh.length === (report.items || []).length
    ? { ...report, push_meta: pushMeta }
    : {
      ...report,
      items: fresh,
      // Top3 仍引用全量条目，留一份索引给推送渲染用；
      // 无新增时也保留当天 Top3 作为提醒，卡片里会单独提示「今日无新增条目」
      top3: fresh.length ? top3Of(fresh, report.top3) : report.top3,
      push_item_index: report.items,
      push_meta: pushMeta,
    };
  const result = await pushReport(doc);
  if (result.ok) await markPushed(fresh.map((i) => i.id), ENV.pushDedupDays);
  return { result, pushMeta };
}

/**
 * @param {{trigger?:string, push?:boolean, verbose?:boolean}} opts
 */
export async function runPipeline({ trigger = 'manual', push = false, verbose = true } = {}) {
  if (running) {
    const err = new Error('已有一次运行正在进行，请稍后再试');
    err.code = 'ALREADY_RUNNING';
    throw err;
  }
  running = true;
  const t0 = Date.now();
  const durations = {};

  try {
    if (verbose) logStep(`开始运行（触发方式：${trigger}，数据模式：${ENV.dataMode}）`);

    const conf = await readJson(FILES.artists, { artists: [] });
    const artists = (conf.artists || []).filter((a) => a.enabled !== false);
    if (!artists.length) throw new Error('config/artists.json 中没有启用的艺人');
    const aliasesByArtist = Object.fromEntries(
      artists.map((a) => [a.name, [a.name, ...(a.aliases || [])]]),
    );
    if (verbose) logInfo(`关注艺人：${artists.map((a) => a.name).join('、')}`);

    const pushed = await loadPushed();

    /* 1. 采集 */
    let t = Date.now();
    const collected = await collect({ artists, fetchCfg: conf.fetch || {} });
    durations.collect = msSince(t);
    await writeJson(FILES.raw, {
      collected_at: isoInTz(),
      count: collected.items.length,
      stats: collected.stats,
      items: collected.items,
    });
    if (verbose) {
      const s = collected.stats.by_source;
      logOk(`采集 ${collected.items.length} 条（真实 ${collected.stats.real_count} / 演示 ${collected.stats.demo_count}；热搜 ${s.hot_search} · RSS ${s.official_rss} · 种子 ${s.seed_sample}）`);
    }
    for (const w of collected.warnings) logWarn(w);

    /* 2. 清洗去重 */
    t = Date.now();
    const deduped = dedupe(collected.items, { threshold: 0.7, minOverlap: 5, aliasesByArtist });
    durations.clean = msSince(t);
    if (verbose) logOk(`去重合并 ${deduped.removed} 条 → 剩余 ${deduped.items.length} 条（${durations.clean}ms）`);

    /* 3. 打分 */
    t = Date.now();
    const scored = scoreItems(deduped.items);
    durations.score = msSince(t);
    if (verbose) logOk(`打分完成，高重要级 ${scored.filter((s) => s.level === 'high').length} 条（${durations.score}ms）`);

    /* 4. AI 摘要 */
    t = Date.now();
    const date = dateInTz();
    const summary = await summarizeDaily({
      items: scored,
      date,
      artistLabel: artists.map((a) => a.name).join('、'),
    });
    durations.summarize = msSince(t);
    if (summary.summary_ok) {
      if (verbose) logOk(`DeepSeek 摘要成功（${summary.model}，${durations.summarize}ms）`);
      if (summary.degraded_reason) logWarn(summary.degraded_reason);
    } else if (verbose) {
      logWarn(`摘要降级为本地模板：${summary.degraded_reason}`);
    }

    /* 5. 组装日报（标记「今日新增」） */
    const withNewFlag = scored.map((it) => ({ ...it, is_new: !isPushed(pushed, it.id) }));
    const newCount = withNewFlag.filter((i) => i.is_new).length;
    const report = buildReport({
      items: withNewFlag,
      summary,
      date,
      generatedAt: isoInTz(),
      artists: artists.map((a) => a.name),
      degraded: !summary.summary_ok,
      stats: {
        raw_count: collected.items.length,
        dedup_count: deduped.removed,
        real_count: collected.stats.real_count,
        demo_count: collected.stats.demo_count,
        mode: collected.stats.mode,
        sources: [...new Set(collected.items.map((i) => i.source_name))],
      },
    });
    await writeJson(FILES.report, report);
    await archiveReport(report);
    /* 按发布时间再落一份「当天发生了什么」，供看板日历与按天回看使用 */
    const dayStats = await archiveDays(report.items);
    if (verbose) {
      logOk(`日报已生成：${report.items.length} 条（其中新增 ${newCount} 条），high ${report.stats.high_count} 条`);
      logInfo(`已归档：data/reports/${date}.json，按天 ${dayStats.length} 份`);
      logInfo(`Top3：${(report.top3 || []).map((t) => t.title).join(' / ')}`);
    }

    /* 6. 推送（只推新增，跨天去重） */
    let pushResult = null;
    let pushMeta = null;
    if (push) {
      t = Date.now();
      const { result, pushMeta: meta } = await pushLatestReport(report);
      pushResult = result;
      pushMeta = meta;
      durations.push = msSince(t);
      if (pushResult.ok) {
        logOk(`推送成功（${pushResult.type}，新增 ${meta.new} 条，跳过已推 ${meta.skipped} 条，${durations.push}ms）`);
      } else {
        logErr(`推送失败：${pushResult.error}`);
      }
    }

    /* 7. 运行日志 */
    const entry = {
      run_at: isoInTz(),
      trigger,
      date,
      mode: ENV.dataMode,
      raw_count: collected.items.length,
      dedup_count: deduped.removed,
      final_count: report.items.length,
      new_count: newCount,
      real_count: collected.stats.real_count,
      demo_count: collected.stats.demo_count,
      high_count: report.stats.high_count,
      summary_ok: !!summary.summary_ok,
      summary_mode: report.generation.mode,
      summary_model: summary.model,
      push_requested: !!push,
      push_ok: pushResult ? pushResult.ok : null,
      push_type: pushResult ? pushResult.type : (push ? ENV.webhookType : null),
      push_new: pushMeta ? pushMeta.new : null,
      push_skipped: pushMeta ? pushMeta.skipped : null,
      push_error: pushResult ? pushResult.error : null,
      durations: { ...durations, total: msSince(t0) },
      warnings: collected.warnings,
    };
    await appendRunLog(entry);

    if (verbose) logStep(`运行结束，总耗时 ${entry.durations.total}ms`);

    return { ok: true, stats: report.stats, report, entry };
  } catch (err) {
    const entry = {
      run_at: isoInTz(),
      trigger,
      date: dateInTz(),
      mode: ENV.dataMode,
      ok: false,
      error: err.message,
      durations: { ...durations, total: msSince(t0) },
    };
    await appendRunLog(entry);
    throw err;
  } finally {
    running = false;
  }
}

export { localItemSummary, localTop3, localOverallSummary, clampText, displayTime };

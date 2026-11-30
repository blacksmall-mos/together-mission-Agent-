#!/usr/bin/env node
import { ENV, hasApiKey, hasWebhook } from './env.js';
import { runPipeline, readRunLog, pushLatestReport } from './pipeline.js';
import { TYPE_LABEL } from './pusher.js';
import { readJson, FILES, isoInTz, displayTime, logStep, logOk, logErr, logWarn, logInfo } from './utils.js';
import { CATEGORY_LABEL } from './scorer.js';

const argv = process.argv.slice(2);
const cmd = (argv[0] || 'all').replace(/^--/, '');
const flags = new Set(argv.slice(1));

const HELP = `
追星/演出信息聚合 Agent

用法: node src/index.js <命令>

命令:
  pipeline [--push]   跑一次完整链路（采集→去重→打分→AI摘要→写日报），--push 追加推送
  push                把最新日报推送到 webhook（mock 通道则写本地预览文件）
  report              在终端打印最新日报
  serve               只启动看板服务（http://127.0.0.1:${ENV.port}）
  cron                只启动定时任务（每日 ${ENV.cronExpr}，触发后自动推送）
  all                 启动看板服务 + 定时任务（默认，演示用）
  selfcheck           仅验证采集/去重/打分，不调用 LLM
`;

function banner() {
  const llm = hasApiKey ? `DeepSeek「${ENV.model}」已配置` : '未配置（走本地模板降级）';
  const webhook = hasWebhook
    ? `${TYPE_LABEL[ENV.webhookType] || ENV.webhookType} 已配置`
    : `${TYPE_LABEL[ENV.webhookType] || ENV.webhookType}`;
  console.log('\n════════════════════════════════════════════');
  console.log('  📰 追星信息聚合 Agent');
  console.log('════════════════════════════════════════════');
  console.log(`  LLM      ：${llm}`);
  console.log(`  推送通道 ：${webhook}`);
  console.log(`  定时任务 ：${ENV.cronExpr}（${ENV.tz}）`);
  console.log('════════════════════════════════════════════');
}

async function cmdPipeline() {
  banner();
  const { report, entry } = await runPipeline({ trigger: 'cli', push: flags.has('--push') });
  console.log('\n──────────────── 日报摘要 ────────────────');
  console.log(report.overall_summary);
  console.log('\nTop3：');
  for (const t of report.top3) console.log(`  · ${t.title}（${t.reason}）`);
  console.log('\n条目：');
  for (const it of report.items) {
    console.log(`  [${it.category_label}] ${it.importance} ${it.title}${it.merged_from > 1 ? `（合并${it.merged_from}源）` : ''}`);
  }
  console.log(`\n统计：raw ${entry.raw_count} → 去重 ${entry.dedup_count} → ${entry.final_count} 条；耗时 ${entry.durations.total}ms`);
}

async function cmdPush() {
  banner();
  const report = await readJson(FILES.report, null);
  if (!report) {
    logErr('还没有日报，请先执行：node src/index.js pipeline');
    process.exitCode = 1;
    return;
  }
  logStep(`推送最新日报（${report.date}，${report.items.length} 条）`);
  const { result, pushMeta } = await pushLatestReport(report);
  if (result.ok) {
    logOk(`推送成功 · 通道 ${TYPE_LABEL[result.type] || result.type} · 新增 ${pushMeta.new} 条 · 跳过已推 ${pushMeta.skipped} 条 · ${displayTime(result.sent_at)}`);
    if (result.type === 'mock') logInfo('mock 通道：卡片已写入 data/last_push.json，可在看板底部预览');
  } else {
    logErr(`推送失败：${result.error}`);
    process.exitCode = 1;
  }
}

async function cmdReport() {
  const report = await readJson(FILES.report, null);
  if (!report) {
    logErr('还没有日报，请先执行：node src/index.js pipeline');
    process.exitCode = 1;
    return;
  }
  console.log(`\n📰 ${report.date} 追星日报（${report.generation.mode === 'deepseek' ? 'DeepSeek' : '本地降级'}）`);
  console.log(`生成时间：${displayTime(report.generated_at)}`);
  console.log(`\n${report.overall_summary}\n`);
  for (const it of report.items) {
    console.log(`▍[${it.category_label}] ${it.title}`);
    console.log(`   ${it.ai_summary}`);
    console.log(`   ${it.source_name} · ${displayTime(it.published_at)}${it.merged_from > 1 ? ` · 合并${it.merged_from}源` : ''}\n`);
  }
  const logs = await readRunLog(3);
  console.log('最近运行：');
  for (const l of logs) {
    console.log(`  ${displayTime(l.run_at)} · ${l.trigger} · raw ${l.raw_count} · 去重 ${l.dedup_count} · 摘要${l.summary_ok ? '✓' : '降级'} · 推送${l.push_ok === null ? '—' : l.push_ok ? '✓' : '✗'}`);
  }
}

async function cmdServe() {
  banner();
  const { startServer } = await import('./server.js');
  await startServer();
}

async function cmdCron() {
  banner();
  const { startScheduler } = await import('./scheduler.js');
  startScheduler({ push: true });
}

async function cmdAll() {
  banner();
  const { startServer } = await import('./server.js');
  const { startScheduler } = await import('./scheduler.js');
  await startServer();
  startScheduler({ push: true });
  console.log('  按 Ctrl+C 停止\n');
}

async function main() {
  switch (cmd) {
    case 'pipeline': return cmdPipeline();
    case 'push': return cmdPush();
    case 'report': return cmdReport();
    case 'serve': return cmdServe();
    case 'cron': return cmdCron();
    case 'all': return cmdAll();
    case 'help': case '-h': case '--help': console.log(HELP); return;
    default:
      console.log(HELP);
      logErr(`未知命令：${cmd}`);
      process.exitCode = 1;
  }
}

main().catch((err) => {
  logErr(err.message);
  if (process.env.DEBUG) console.error(err);
  process.exitCode = 1;
});

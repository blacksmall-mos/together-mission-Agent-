import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ENV, hasApiKey, hasWebhook } from './env.js';
import { runPipeline, readRunLog, appendRunLog, isRunning, pushLatestReport } from './pipeline.js';
import { TYPE_LABEL } from './pusher.js';
import { listRecentReports, archivedDates } from './history.js';
import { listDays, readDay } from './days.js';
import { FILES, readJson, WEB_DIST, isoInTz, displayTime } from './utils.js';
import { CATEGORY_ORDER, CATEGORY_LABEL } from './scorer.js';

/**
 * HTTP 服务（PRD §7.4）。
 * 同时托管看板产物，演示只需一个端口，避免双进程 / 跨域问题。
 */

function noCache(res) {
  res.set('Cache-Control', 'no-store');
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.use((req, res, next) => {
    const t = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/')) {
        console.log(`  ${req.method} ${req.path} → ${res.statusCode} (${Date.now() - t}ms)`);
      }
    });
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, at: isoInTz(), running: isRunning() });
  });

  app.get('/api/meta', async (req, res) => {
    noCache(res);
    const conf = await readJson(FILES.artists, { artists: [] });
    const lastPush = await readJson(FILES.lastPush, null);
    res.json({
      ok: true,
      artists: (conf.artists || []).filter((a) => a.enabled !== false).map((a) => a.name),
      webhook_type: ENV.webhookType,
      webhook_label: TYPE_LABEL[ENV.webhookType] || ENV.webhookType,
      webhook_configured: hasWebhook,
      llm_configured: hasApiKey,
      llm_model: ENV.model,
      cron: ENV.cronExpr,
      tz: ENV.tz,
      data_mode: ENV.dataMode,
      history_days: ENV.historyDays,
      push_dedup_days: ENV.pushDedupDays,
      archived_dates: await archivedDates(),
      categories: CATEGORY_ORDER.map((c) => ({ key: c, label: CATEGORY_LABEL[c] })),
      last_push_at: lastPush?.sent_at || null,
    });
  });

  app.get('/api/reports', async (req, res) => {
    noCache(res);
    const days = Math.min(Number(req.query.days) || ENV.historyDays, 30);
    const reports = await listRecentReports(days);
    if (!reports.length) {
      return res.status(404).json({ ok: false, msg: '尚无历史日报，请先点击「立即生成」' });
    }
    res.json({ ok: true, days, count: reports.length, reports });
  });

  /** 日历用：哪些天有归档、各多少条 */
  app.get('/api/days', async (req, res) => {
    noCache(res);
    const limit = Math.min(Number(req.query.days) || 30, 90);
    const days = await listDays(limit);
    res.json({ ok: true, count: days.length, days });
  });

  /** 按天回看：直接读那一天的归档文件 */
  app.get('/api/day/:date', async (req, res) => {
    noCache(res);
    const day = await readDay(req.params.date);
    if (!day) return res.status(404).json({ ok: false, msg: `没有 ${req.params.date} 的归档` });
    res.json({ ok: true, day });
  });

  app.post('/api/run', async (req, res) => {
    noCache(res);
    try {
      const { stats, report, entry } = await runPipeline({ trigger: 'manual', push: false, verbose: false });
      res.json({ ok: true, stats, report, entry });
    } catch (err) {
      if (err.code === 'ALREADY_RUNNING') return res.status(409).json({ ok: false, msg: err.message });
      console.error('  /api/run 失败:', err);
      res.status(500).json({ ok: false, msg: err.message });
    }
  });

  app.get('/api/report', async (req, res) => {
    noCache(res);
    const report = await readJson(FILES.report, null);
    if (!report) return res.status(404).json({ ok: false, msg: '尚无报告，请先点击「立即生成」或运行 npm run pipeline' });
    res.json({ ok: true, report });
  });

  app.get('/api/runlog', async (req, res) => {
    noCache(res);
    const limit = Math.min(Number(req.query.limit) || 5, 50);
    res.json({ ok: true, logs: await readRunLog(limit) });
  });

  app.get('/api/lastpush', async (req, res) => {
    noCache(res);
    const lastPush = await readJson(FILES.lastPush, null);
    if (!lastPush) return res.status(404).json({ ok: false, msg: '尚未推送过' });
    res.json({ ok: true, push: lastPush });
  });

  app.post('/api/push', async (req, res) => {
    noCache(res);
    const report = await readJson(FILES.report, null);
    if (!report) return res.status(404).json({ ok: false, msg: '尚无报告，无法推送' });
    const { result, pushMeta } = await pushLatestReport(report);
    await appendRunLog({
      run_at: isoInTz(),
      trigger: 'push_only',
      date: report.date,
      raw_count: report.stats?.raw_count ?? null,
      dedup_count: report.stats?.dedup_count ?? null,
      final_count: report.items?.length ?? null,
      new_count: pushMeta.new,
      summary_ok: report.generation?.summary_ok ?? false,
      summary_mode: report.generation?.mode ?? 'unknown',
      push_requested: true,
      push_ok: result.ok,
      push_type: result.type,
      push_new: pushMeta.new,
      push_skipped: pushMeta.skipped,
      push_error: result.error,
      durations: {},
      warnings: [],
    });
    res.json({
      ok: result.ok,
      type: result.type,
      error: result.error,
      sent_at: result.sent_at,
      new: pushMeta.new,
      skipped: pushMeta.skipped,
    });
  });

  /* ---------------- 静态看板 ---------------- */

  const hasDist = fs.existsSync(path.join(WEB_DIST, 'index.html'));
  if (hasDist) {
    app.use(express.static(WEB_DIST, { index: false, maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(WEB_DIST, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res.type('html').send(`<!doctype html><meta charset="utf-8">
<title>追星日报看板</title>
<body style="font-family:system-ui;background:#0f172a;color:#e2e8f0;padding:48px;line-height:1.9">
<h1>📰 追星日报看板</h1>
<p>前端产物尚未构建。请先执行：</p>
<pre style="background:#1e293b;padding:16px;border-radius:8px">npm run build</pre>
<p>构建完成后再访问本页；接口仍可直接调用：<code>GET /api/report</code>。</p>
</body>`);
    });
  }

  app.use((req, res) => {
    res.status(404).json({ ok: false, msg: `未找到 ${req.method} ${req.path}` });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('服务器错误:', err);
    res.status(500).json({ ok: false, msg: err.message });
  });

  return app;
}

export function startServer({ port = ENV.port } = {}) {
  const app = createApp();
  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${port}`;
      console.log(`\n  看板地址：${url}`);
      console.log(`  API：${url}/api/report  ·  ${url}/api/runlog  ·  ${url}/api/meta`);
      resolve(server);
    });
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') reject(new Error(`端口 ${port} 已被占用，请修改 .env 的 PORT`));
      else reject(err);
    });
  });
}

export { displayTime };

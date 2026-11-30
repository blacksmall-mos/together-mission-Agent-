import cron from 'node-cron';
import { ENV } from './env.js';
import { runPipeline } from './pipeline.js';
import { logStep, logOk, logErr, logInfo, logWarn } from './utils.js';

/**
 * 定时任务（PRD P0-6 / G3）。
 * 默认每日 09:00（Asia/Shanghai），可用 .env 的 CRON_EXPR / SCHEDULE_TZ 覆盖。
 */

export function startScheduler({ push = true } = {}) {
  if (!cron.validate(ENV.cronExpr)) {
    throw new Error(`CRON_EXPR 不合法：${ENV.cronExpr}`);
  }

  logInfo(`定时任务已注册：${ENV.cronExpr} · 时区 ${ENV.tz} · 触发后${push ? '自动推送' : '不推送'}`);
  logInfo('提示：验证定时是否生效，可把 .env 里 CRON_EXPR 临时改成 "*/1 * * * *"');

  const task = cron.schedule(ENV.cronExpr, async () => {
    logStep('⏰ 定时任务触发');
    try {
      const { entry } = await runPipeline({ trigger: 'cron', push });
      logOk(`定时运行完成：raw ${entry.raw_count} → 去重 ${entry.dedup_count} → ${entry.final_count} 条；摘要${entry.summary_ok ? '成功' : '降级'}；推送${entry.push_ok === null ? '未执行' : entry.push_ok ? '成功' : '失败'}`);
    } catch (err) {
      logErr(`定时运行失败：${err.message}`);
    }
  }, { scheduled: true, timezone: ENV.tz });

  return task;
}

export { logWarn };

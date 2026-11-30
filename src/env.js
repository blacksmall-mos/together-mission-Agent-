import 'dotenv/config';

function str(key, fallback = '') {
  const v = process.env[key];
  return v === undefined || v === null ? fallback : String(v).trim();
}

function int(key, fallback) {
  const n = Number(str(key, ''));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const PLACEHOLDERS = new Set(['', 'your_key_here', 'your_webhook_here', 'sk-xxx']);

export const ENV = {
  apiKey: str('DEEPSEEK_API_KEY'),
  baseUrl: str('DEEPSEEK_BASE_URL', 'https://api.deepseek.com').replace(/\/+$/, ''),
  model: str('DEEPSEEK_MODEL', 'deepseek-chat'),
  timeoutMs: int('DEEPSEEK_TIMEOUT_MS', 30000),
  webhookType: (str('WEBHOOK_TYPE', 'mock') || 'mock').toLowerCase(),
  webhookUrl: str('WEBHOOK_URL'),
  port: int('PORT', 3000),
  tz: str('SCHEDULE_TZ', 'Asia/Shanghai'),
  cronExpr: str('CRON_EXPR', '0 9 * * *'),

  /** 数据来源模式：demo 只用种子 / live 只用真实源 / hybrid 真实优先+种子兜底 */
  dataMode: (str('DATA_MODE', 'hybrid') || 'hybrid').toLowerCase(),
  /** 同一事件多少天内不重复推送 */
  pushDedupDays: int('PUSH_DEDUP_DAYS', 7),
  /** 看板展示最近几天 */
  historyDays: int('HISTORY_DAYS', 7),
};

/** 真实可用的 Key（排除占位符） */
export const hasApiKey = !PLACEHOLDERS.has(ENV.apiKey.toLowerCase()) && ENV.apiKey.length > 8;

/** 推送是否已配置真实地址 */
export const hasWebhook = ENV.webhookType !== 'mock' && ENV.webhookUrl.length > 8;

export const usesRealSources = ENV.dataMode !== 'demo';
export const usesSeed = ENV.dataMode !== 'live';

import './env.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const CONFIG_DIR = path.join(ROOT, 'config');
export const WEB_DIST = path.join(ROOT, 'dist');

export const FILES = {
  artists: path.join(CONFIG_DIR, 'artists.json'),
  seed: path.join(DATA_DIR, 'seed_sample.json'),
  raw: path.join(DATA_DIR, 'raw_items.json'),
  report: path.join(DATA_DIR, 'daily_report.json'),
  runLog: path.join(DATA_DIR, 'run_log.json'),
  lastPush: path.join(DATA_DIR, 'last_push.json'),
  reportsDir: path.join(DATA_DIR, 'reports'),
  pushed: path.join(DATA_DIR, 'pushed_ids.json'),
};

export const TZ = process.env.SCHEDULE_TZ || 'Asia/Shanghai';

/* ---------------- 文件 ---------------- */

export async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

export async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw new Error(`读取 ${path.basename(file)} 失败: ${err.message}`);
  }
}

export async function writeJson(file, value) {
  await ensureDir(path.dirname(file));
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

/* ---------------- 哈希 / ID ---------------- */

export function shortHash(input, len = 12) {
  return crypto.createHash('sha1').update(String(input)).digest('hex').slice(0, len);
}

/* ---------------- 时间 ---------------- */

function offsetOf(date, tz) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(date);
  const name = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT';
  const m = name.match(/GMT([+-]\d{2}:\d{2})/);
  return m ? m[1] : '+00:00';
}

function offsetMs(date, tz) {
  const s = offsetOf(date, tz);
  const sign = s.startsWith('-') ? -1 : 1;
  const [h, mi] = s.slice(1).split(':').map(Number);
  return sign * (h * 60 + mi) * 60 * 1000;
}

/** 带时区偏移的 ISO 字符串，如 2026-11-06T09:00:12+08:00 */
export function isoInTz(date = new Date(), tz = TZ) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(date);
  const get = (t) => p.find((x) => x.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}${offsetOf(date, tz)}`;
}

/** 当天日期 YYYY-MM-DD（按指定时区） */
export function dateInTz(date = new Date(), tz = TZ) {
  return isoInTz(date, tz).slice(0, 10);
}

/** 由「时区本地日期 + 时分」构造真实时间点 */
export function makeInstant(dateStr, hh = 9, mm = 0, tz = TZ) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const guess = Date.UTC(y, mo - 1, d, hh, mm, 0);
  // 用猜测值求时区偏移，再修正一次（处理 DST 边界）
  let ts = guess - offsetMs(new Date(guess), tz);
  ts = guess - offsetMs(new Date(ts), tz);
  return new Date(ts);
}

/** 相对今天偏移 N 天，并指定时刻 */
export function instantByOffset(dayOffset, time = '09:00', now = new Date(), tz = TZ) {
  const base = dateInTz(now, tz);
  const [y, mo, d] = base.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, mo - 1, d + Number(dayOffset)));
  const dateStr = shifted.toISOString().slice(0, 10);
  const [hh, mm] = String(time).split(':').map(Number);
  return makeInstant(dateStr, hh || 0, mm || 0, tz);
}

/** 展示用 MM-DD HH:mm */
export function displayTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t) => p.find((x) => x.type === t)?.value || '00';
  return `${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

/* ---------------- 日志 ---------------- */

const C = {
  reset: '\x1b[0m', dim: '\x1b[2m', bold: '\x1b[1m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m', gray: '\x1b[90m',
};

export function log(msg, color = '') {
  console.log(color ? `${color}${msg}${C.reset}` : msg);
}

export const logStep = (s) => log(`\n${C.bold}${C.cyan}▌ ${s}${C.reset}`);
export const logOk = (s) => log(`  ${C.green}✓${C.reset} ${s}`);
export const logWarn = (s) => log(`  ${C.yellow}!${C.reset} ${s}`);
export const logErr = (s) => log(`  ${C.red}✗${C.reset} ${s}`);
export const logInfo = (s) => log(`  ${C.gray}${s}${C.reset}`);

/* ---------------- 文本 ---------------- */

export function normalizeSpace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

export function clampText(text, max) {
  const s = normalizeSpace(text);
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

export function truncateAtSentence(text, max) {
  const s = normalizeSpace(text);
  if (s.length <= max) return s;
  const head = s.slice(0, max);
  const cut = Math.max(head.lastIndexOf('。'), head.lastIndexOf('！'), head.lastIndexOf('？'), head.lastIndexOf('；'));
  if (cut >= max * 0.6) return head.slice(0, cut + 1);
  // 兜底截断：优先在逗号处收口，避免出现「…共12000张，限…」这类残句
  const soft = Math.max(head.lastIndexOf('，'), head.lastIndexOf('、'), head.lastIndexOf(','));
  if (soft >= max * 0.6) return `${s.slice(0, soft)}…`;
  // 再退一步也不切数字（PRD 要求开票/票价等关键数字不被截断，允许最多溢出 6 字）
  let end = max - 1;
  if (/\d/.test(s[end - 1] || '') && /\d/.test(s[end] || '')) {
    while (end < s.length && end < max + 6 && /\d/.test(s[end])) end += 1;
  }
  return `${s.slice(0, end)}…`;
}

export function msSince(start) {
  return Date.now() - start;
}

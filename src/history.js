import fs from 'node:fs/promises';
import path from 'node:path';
import { FILES, readJson, writeJson, ensureDir } from './utils.js';

/**
 * 日报归档（P1）：每次运行都按日期落一份 data/reports/YYYY-MM-DD.json，
 * 同一天多次运行以最后一次为准（覆盖），看板据此展示「最近 N 天」。
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

export async function archiveReport(report) {
  await ensureDir(FILES.reportsDir);
  await writeJson(path.join(FILES.reportsDir, `${report.date}.json`), report);
}

/** 最近 days 天的日报，日期倒序 */
export async function listRecentReports(days = 3) {
  let names = [];
  try {
    names = await fs.readdir(FILES.reportsDir);
  } catch {
    return [];
  }
  const dates = names
    .filter((n) => DATE_RE.test(n))
    .map((n) => n.slice(0, 10))
    .sort()
    .reverse()
    .slice(0, days);

  const out = [];
  for (const date of dates) {
    const report = await readJson(path.join(FILES.reportsDir, `${date}.json`), null);
    if (report) out.push({ date, report });
  }
  return out;
}

export async function archivedDates() {
  try {
    return (await fs.readdir(FILES.reportsDir)).filter((n) => DATE_RE.test(n)).map((n) => n.slice(0, 10)).sort();
  } catch {
    return [];
  }
}

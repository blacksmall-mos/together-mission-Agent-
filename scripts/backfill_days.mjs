/**
 * 一次性补齐按天归档：把 data/reports/*.json 里的条目按发布时间写进 data/days/*.json。
 * 幂等，可以重复执行。
 */
import { listRecentReports } from '../src/history.js';
import { archiveDays, listDays } from '../src/days.js';

const reports = await listRecentReports(90);
let n = 0;
// 从旧到新回放：同一事件被重新采集时，日期以最新一份日报为准
for (const { report } of [...reports].reverse()) {
  n += (await archiveDays(report.items || [])).length;
}
const days = await listDays(90);
console.log(`扫描 ${reports.length} 份日报，写入/更新 ${n} 个日期文件`);
for (const d of days) {
  console.log(`  ${d.date}  ${String(d.count).padStart(2)} 条  high ${d.high_count}`);
}

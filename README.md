# 追星 / 演出信息聚合 Agent

> 配置好关注的艺人后，每天早上 9 点自动收到一份 AI 整理的艺人日报 —— 开票、官宣、行程、热点一个不漏，重要的事标红置顶。

一个可本地完整运行的 Demo：**采集 → 清洗去重 → 重要性打分 → DeepSeek 摘要 → 飞书卡片推送 → 单页看板**。
无数据库、无爬虫对抗、单一进程，10 秒内可复现一条完整日报。

![看板](docs/dashboard.png)

看板支持时间范围切换（今天 / 近七天 / 任选日期区间，如 `/?from=2026-11-07&to=2026-11-08`，日期面板上带圆点的就是有归档的日子）与艺人筛选 chips（`/?range=7d&artist=周杰伦` 可直接分享）；旧版界面留下的一张「近三天」跨天合并视图在 `docs/dashboard-3days.png`。

---

## 1. 快速开始

```bash
# 1) 配置（只用占位符，真实 Key 不写进代码）
cp .env.example .env      # Windows: copy .env.example .env
#   编辑 .env：DEEPSEEK_API_KEY=sk-xxx
#   WEBHOOK_TYPE=mock（本地预览）| feishu | wecom
#   DATA_MODE=hybrid（真实优先+种子兜底）| demo（只跑种子）| live（只跑真实源）

# 2) 安装依赖
npm install

# 3) 跑一次完整链路（含推送）
npm run pipeline          # 只生成日报
node src/index.js pipeline --push   # 生成并推送

# 4) 起看板 + 定时任务
npm run dev               # http://127.0.0.1:3000

# 5) 构建前端（改了 web/ 之后）
npm run build
```

**Windows 一键启动（无需 npm）**：双击 `start.cmd`（= 起服务 + 定时），或 `start.cmd pipeline` / `start.cmd push`。

> PowerShell 若报「禁止运行脚本」，是因为执行策略拦了 `npm.ps1`。用 `npm.cmd run dev`，
> 或直接用 `start.cmd`，或在管理员 PowerShell 里 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`。

**没有 DeepSeek Key 也能演示**：`summarizer` 会降级为本地模板日报，链路、看板、推送全部照常，看板标注「本地降级版」。

---

## 2. 命令一览

| 命令 | 作用 |
|---|---|
| `npm run pipeline` | 采集 → 去重 → 打分 → AI 摘要 → 写 `data/daily_report.json` |
| `node src/index.js pipeline --push` | 同上，并推送 |
| `npm run push` | 只把最新日报推到 webhook（mock 通道写本地预览） |
| `npm run dev` | 看板服务 + node-cron 定时任务（每日 09:00） |
| `npm run cron` | 只启动定时任务 |
| `node scripts/selfcheck.mjs` | 只验证采集/去重/打分（不调 LLM，不需要网络） |
| `npm run build` | 构建看板到 `dist/`，由 Express 托管 |

---

## 3. 架构

```
config/artists.json ─┐
data/seed_sample.json┴─► collector ──► cleaner ──► scorer ──► summarizer ──► report ──┬─► pusher ──► 飞书/企微
                        raw_items.json  (去重合并)  (100/80/60/40)  (DeepSeek)     daily_report.json
                                                                                    └─► Express ──► React 看板
                                                                                    └─► node-cron 09:00
```

| 层 | 文件 | 关键点 |
|---|---|---|
| 采集 | `src/collector.js` | 三档 `DATA_MODE`；微博热搜榜单 + RSS（可选）+ 种子兜底；票务页不抓取 |
| 去重 | `src/cleaner.js` | 标题归一化 + 字符 bigram 相似度（Jaccard ∪ 包含度 ≥ 0.7）聚类 |
| 打分 | `src/scorer.js` | 关键词规则 100/80/60/40，标题优先命中，同分按时间新 |
| 摘要 | `src/summarizer.js` | `response_format=json_object`、30s 超时、1 次重试、schema 校验、本地模板降级 |
| 组装 | `src/report.js` | top3 + 按类别分组 + 按艺人分节 + stats（含 real/demo/new 计数） |
| 归档 | `src/history.js` | 每次运行按日期落 `data/reports/YYYY-MM-DD.json`，看板取最近 N 天 |
| 去重状态 | `src/state.js` | `pushed_ids.json` 记录已推事件，跨天不重复推送 |
| 推送 | `src/pusher.js` | 飞书交互卡片 / 企微 markdown / mock 本地预览；只推新增条目 |
| 服务 | `src/server.js` | 6 个 API + 静态看板，单端口 |
| 定时 | `src/scheduler.js` | node-cron，`Asia/Shanghai`，触发后自动推送 |
| 看板 | `web/` | Vite + React + Tailwind，日报 / 近七天 / 日历回看 + 艺人筛选 chips |

---

## 4. 数据结构

**`data/raw_items.json`**（采集原始条目）

```json
{
  "id": "7572b3095005",
  "artist": "周杰伦",
  "title": "周杰伦「嘉年华」世界巡回演唱会成都站 11月15日 12:00 开票",
  "content": "正文前 500 字…",
  "source_type": "seed_sample",
  "source_name": "大麦演出页",
  "url": "https://search.damai.cn/search.htm?keyword=周杰伦嘉年华成都站",
  "published_at": "2026-11-05T10:00:00+08:00",
  "collected_at": "2026-11-06T18:16:00+08:00",
  "is_demo": true
}
```

**`data/daily_report.json`**（最终产物，看板与推送的唯一数据源）

```json
{
  "date": "2026-11-06",
  "generated_at": "2026-11-06T18:16:20+08:00",
  "overall_summary": "≤200 字总览",
  "top3": [{ "id": "…", "title": "…", "reason": "开票信息，时效性高" }],
  "items": [{
    "id": "…", "artist": "周杰伦", "title": "…",
    "category": "ticket", "category_label": "开票",
    "importance": 100, "level": "high",
    "ai_summary": "≤60 字，保留时间/地点/票价数字",
    "source_name": "官方微博", "url": "…",
    "published_at": "…", "merged_from": 4,
    "merged_sources": [{ "source_name": "官方微博", "published_at": "…", "url": "…" }],
    "score_reason": "命中「开票」(标题) → 100 分",
    "is_demo": true
  }],
  "groups": { "ticket": ["id1", "id2"], "official": ["…"] },
  "sections": [{ "artist": "周杰伦", "count": 7, "high_count": 4, "ids": ["…"] }],
  "stats": { "raw_count": 18, "dedup_count": 5, "final_count": 13, "duplicate_groups": 3, "high_count": 7 },
  "generation": { "mode": "deepseek", "model": "deepseek-chat", "summary_ok": true, "usage": { "total_tokens": 2642 } }
}
```

---

## 5. API

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/run` | 手动跑一次全链路（**不推送**），返回 `{ ok, stats, report, entry }`；并发冲突返回 409 |
| GET | `/api/report` | 最新日报；无报告时 404 `{ ok:false, msg }` |
| GET | `/api/reports?days=7` | 最近 N 天日报（归档），返回 `{ reports: [{ date, report }] }` |
| GET | `/api/days?days=30` | 按天归档的索引：`{ days: [{ date, count, high_count, updated_at }] }`，看板日历的圆点来自这里 |
| GET | `/api/day/2026-11-08` | 某一天归档的全部条目（按发布时间归位），无归档时 404 |
| GET | `/api/runlog?limit=5` | 最近运行日志（含各阶段耗时、摘要/推送结果、新增条数） |
| POST | `/api/push` | 推送最新日报的**新增条目**，返回 `{ new, skipped }` |
| GET | `/api/lastpush` | 最近一次推送的原始 payload（看板据此渲染卡片预览） |
| GET | `/api/meta` | 艺人、通道、模型、cron、`DATA_MODE`、已归档日期等 |

---

## 6. 关键设计决策

**1）合规是产品输入，不是事后补丁**
只读公开/官方信源；RSS 适配器默认关闭，不解析登录态；票务页只做「开关+提示」，不抓取；采集频率 ≥ 30 分钟/次；
访问受限一律回退种子样本并打「演示」角标；日报只推私有 webhook，不做二次分发；卡片固定带「AI 生成，以官方为准」。
演示数据用真实艺人名 + 虚构事件，链接指向平台真实搜索页，绝不伪造官方公告深链（详见 §10）。

**2）去重不是「标题完全相等」**
归一化（NFKC → 小写 → 去标点 emoji/空白 → 去艺人名）后取字符 bigram，
用 `max(Jaccard, 包含度)` 作相似度、并查集聚类，阈值 0.7 + 最小重叠 5 个 bigram。
理由：营销号标题常在核心事件前后加料（`…开票，抢票攻略`），纯 Jaccard 会漏；纯包含度会误伤。
合并时保留**最早来源**的标题/链接与**最全正文**，并保留 `merged_sources` 供人工核对。

**3）日报必须永远产得出来**
LLM 失败不是异常路径而是常态：无 Key / 超时 / 限流 / 非 JSON / 字段缺失，全部落到本地模板日报，
`run_log.summary_ok=false`，看板标「本地降级版」。实测降级路径 29ms 完成，不抛错不中断。

**4）摘要不允许编造**
Prompt 强约束「只依据给定条目」+ `response_format=json_object` + `temperature=0.3`；
返回后逐条校验 `id` 必须存在于输入，缺失条目用本地摘要补齐；截断不切数字（票价/时间不被拦腰截断）。

**5）单端口交付**
Express 同时供 API 与 `dist/` 产物，演示只有一个 URL，避免双进程、跨域、端口冲突。
开发期 Vite 用 `/api` 代理。

**6）推送先能看见，再谈发出**
`WEBHOOK_TYPE=mock` 时生成**真实格式**的飞书卡片并落盘 `data/last_push.json`，看板按卡片结构原样渲染，
录屏/答辩不需要真群；换成 `feishu` + `WEBHOOK_URL` 即真发，代码零改动。

**7）数据来源分三档，真实与演示不混为一谈**
`DATA_MODE=demo | live | hybrid`（默认 hybrid）。真实信源目前接的是**微博热搜公开榜单**——
实测 Bing / 百度新闻 RSS 已下线，RSSHub 公共实例 503/超时，Google News 不可达，人民网娱乐 RSS 停更在 2025-06；
热搜榜是 PRD §2.2 明确允许的公开榜单，且是唯一稳定可用的真实源。
`RSS 适配器保留且可用`（`config/artists.json` 的 `rss_urls` 填任意 feed 即可），只是默认没有可靠的按艺人 feed。
真实条目 `is_demo=false`（卡片不标「演示」），种子条目 `is_demo=true`；看板 Hero 会写明「真实 X 条 / 演示 Y 条」。

**8）推送去重是跨天的，不是跨次的**
`pushed_ids.json` 记录已推事件 id，`PUSH_DEDUP_DAYS`（默认 7 天）内不再重复推送。
所以「同一场开票」连续三天出现，只会推一次；今天没有新事件时，卡片仍会发出但明确写「今日无新增条目」。
注意：`daily_report.json` 始终是**当天全量**，去重只作用于推送，不影响看板完整性。

**9）日报按天归档，条目也按天归档**
每次运行写 `data/reports/YYYY-MM-DD.json`（同日覆盖），看板「近七天」视图合并最近 7 份、按事件 id 去重，
所以同一事件跨天只显示一次，并标注它属于哪一天的日报。

同时把条目按**发布时间**归位写进 `data/days/YYYY-MM-DD.json`（同 id 以最新为准，可重复执行）：
日报是「某天 9 点生成的那份」（含 7 天回看窗口，跨天重叠），按天归档是「那一天真正发生了什么」（不重叠）。
看板日历的圆点、每天的条数都读 `data/days/`，所以「哪天有内容」是文件级事实，不依赖前端加载了多少份日报；
`npm run backfill:days` 可以从历史日报补齐（幂等）。

---

## 7. 实测指标

| 指标 | 实测值 | 采集方式 |
|---|---|---|
| 端到端耗时（手动触发 → 日报落盘） | **约 4.3 s**（HTTP `/api/run`，其中 DeepSeek 约 4.1s） | `run_log.durations` |
| 无 Key 降级耗时 | **29 ms** | 同上 |
| 去重效果 | 原始 18 → 合并 5 → 收录 13；3 组重复全部合并 | `stats` |
| 摘要质量 | 13/13 条有摘要，Top3 由 LLM 给定理由 | `report.top3` |
| 跨天推送去重 | 第 1 次推 13 条（new=13）→ 第 2 次 new=0 / skipped=13，卡片显示「今日无新增条目」 | `push_meta` |
| 按天归档 | 2 份日报回填出 3 个日期文件（11-07 2 条 / 11-08 6 条 / 11-09 5 条，合计 13 条 = 事件数，不重复计数）；`/api/days` 3 条，日历上只有这 3 天带圆点 | `days.js` |
| 真实信源 | 微博热搜榜单可抓（51 条实时）；今日两位艺人未上榜 → 真实 0 条，全部走演示数据 | `stats.by_source` |
| 推送成功率 | mock 通道 100%；真 webhook 失败会写入 `run_log.push_error` | `run_log` |
| 定时任务 | 每日 09:00 `Asia/Shanghai`（可改 `CRON_EXPR` 验证） | `scheduler.js` |

---

## 8. 常见追问

**数据哪来的？有版权/合规问题吗？**
见 §6.1。核心一句话：合规是产品设计的输入 —— 只取官方公开信源、不做对抗性爬虫、种子数据兜底、私有推送不二次分发。

**为什么用 DeepSeek 而不是 GPT/通义？**
成本低（每日高频调用）、OpenAI 兼容协议可一行换模型、中文摘要够用。`summarizer.js` 里模型是纯配置项，没有硬绑定。

**LLM 输出不稳定怎么办？**
`json_object` + 低温度 + schema 校验 + id 白名单 + 逐条补齐 + 本地模板兜底；日报永远能产出是底线。

**重要性分级准吗？**
承认关键词规则是冷启动方案。演进路径：积累用户的点击/忽略行为 → 轻量分类器或 LLM few-shot 打分；
规则表本身可配置，也便于解释（每条都有 `score_reason`）。

**10 万用户怎么扩展？**
单进程 node-cron → 消息队列（每用户一个定时 job）+ 数据库存 raw_items + 按用户隔离的日报生成；
采集层做成「信源 → 归一化事件」的共享管道，避免 N 个用户重复抓同一事件。

**为什么不做登录态抓取？**
不破解、不绕过，是这类产品最容易踩的法律风险；用官方 RSS/公告页 + 用户授权分享作为替代路径。

---

## 9. 目录

```
.
├── config/artists.json       # 艺人 + 别名 + 信源开关（含 rss_urls）
├── data/
│   ├── seed_sample.json      # 18 条演示种子数据（真实艺人名 + 虚构事件，3 组重复）
│   ├── reports/              # 按日归档的日报 YYYY-MM-DD.json（看板取最近 7 天，HISTORY_DAYS 可调）
│   ├── days/                 # 按发布时间归档的条目 YYYY-MM-DD.json（日历圆点 / 按天回看的数据源）
│   ├── pushed_ids.json       # 已推送事件 id（跨天去重）
│   └── *.json                # raw_items / daily_report / run_log / last_push
├── src/
│   ├── env.js  utils.js
│   ├── collector.js  cleaner.js  scorer.js  summarizer.js  report.js
│   ├── state.js  history.js  days.js            # 推送去重 / 日报归档 / 按天归档
│   ├── pusher.js  scheduler.js  server.js  pipeline.js  index.js
├── web/                      # Vite + React + Tailwind 看板（日报 / 近七天 / 日历回看 + 艺人筛选）
├── scripts/selfcheck.mjs     # 离线自检（强制 DATA_MODE=demo）
├── scripts/backfill_days.mjs # 从历史日报补齐按天归档（幂等）
├── demo/script.md            # 90 秒录屏脚本
└── start.cmd                 # Windows 一键启动
```

---

## 10. 免责声明

`data/seed_sample.json` 使用**真实艺人姓名**（周杰伦 / 林俊杰）以贴近真实使用场景，
但其中所有**演出场次、开票时间、票价、行程、专辑与奖项信息均为虚构**，仅用于功能演示，
与任何真实演出、官方公告无关，**请勿据此购票或传播**。

呈现方式上的三层标识：

1. 每条卡片右上角带「演示」角标（`is_demo=true`）；
2. Hero 与推送卡片底部标注「演示数据」；
3. 页面底部与本报文固定声明「AI 生成，可能出错，请以官方发布为准」。

链接策略：既然事件是虚构的，**不存在对应的真实帖子**，所以 `url` 指向平台的**真实搜索页**
（`search.damai.cn` / `s.weibo.com`），点开能到达相关真实内容，而不是伪造的深链或 404。
未登录微博时会跳转登录页，属于微博自身策略，不是坏链。

真实使用时请把 `config/artists.json` 的 `rss_urls` 换成你合法获取的信源，并以官方发布为准。


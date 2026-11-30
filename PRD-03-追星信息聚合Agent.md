# PRD-03：《追星/演出信息聚合 Agent》

## 1. 文档信息

| 项目 | 内容 |
|---|---|
| 文档版本 | v1.0 |
| 日期 | 2026-11-06 |
| 作者 | 许清楚（产品经理） |
| 文档状态 | 待评审 → 可开工 |
| 对应任务 | 作品03（预计 1 天开发量） |
| 关联 JD | JD3（AI工具搭建）、JD4（自驱动/多角色协作） |

---

## 2. 背景与定位

### 2.1 为什么做这个作品

| 维度 | 说明 |
|---|---|
| 证明的能力 | ① 用 LLM API + Agent 化思路搭建自动化信息工作流（JD3）；② 一个人从需求定义→数据源设计→开发→上线全流程自驱动（JD4） |
| 痛点背景 | 粉丝追星需同时盯：官方微博/微博超话/演唱会开票平台/粉丝群，信息分散、时效要求高（演唱会开票 5 分钟内售罄）、信噪比低（营销号/代拍广告混杂） |
| 目标用户画像 | 22-32 岁、关注 1~3 位艺人的活跃粉丝；有固定使用飞书/企微的习惯；愿用工具换"不错过关键信息"的安全感 |
| 一句话定位 | "配置好关注的艺人后，每天早上 9 点自动收到一份 AI 整理的艺人日报，行程/开票/官宣/热点一个不漏，重要的事标红置顶" |

### 2.2 设计原则（合规考量，面试讲述重点）

1. **只取公开、官方信源**：官方微博 RSS 化服务、艺人工作室公告页、公开票务页面（大麦/猫眼演出详情页）、豆瓣/微博热搜等公开榜单。
2. **不做对抗性爬虫**：不破解登录态、不绕过反爬、不高频轮询（采集频率 ≥ 30 分钟/次，遵守 robots.txt），遇到访问受限即降级到种子样本 JSON。
3. **数据兜底透明**：内置一份"种子样本 JSON"（构造的 15~20 条模拟数据），保证 Demo 在任何网络环境都可完整演示，并在看板上明确标注"演示数据"。
4. **不做二次传播**：日报仅推送到用户配置的私有 webhook，不建公开信息分发渠道，摘要注明"AI 生成，可能有误，以官方为准"。

---

## 3. 产品目标与成功指标

| 目标 | 演示结果（成功指标） |
|---|---|
| G1 跑通"采集→处理→生成→推送"完整链路 | 录屏演示：手动触发一次运行，30 秒内推送一条日报卡片到飞书群 |
| G2 日报质量可感知 | 每条日报含 ≤200 字的 AI 摘要 + 重要性 Top3 置顶；去重率（重复条目被合并）在样本数据上 ≥ 90% |
| G3 定时自动化生效 | node-cron 每日 09:00 自动执行，无需人工触发；运行日志可见 |
| G4 有可视化交付面 | 单页看板展示近 7 天卡片流，按重要性筛选，标注数据来源与"AI 生成"标识 |

---

## 4. 用户故事

1. As a 粉丝，I want 添加"周杰伦"为关注艺人 so that 后续所有日报自动覆盖他的信息。
2. As a 粉丝，I want 每天早上收到包含昨日行程/官宣/开票信息的日报 so that 不需要刷十几个 App。
3. As a 粉丝，I want 演唱会开票信息被标为"最高重要级"并置顶 so that 我能在开票前 10 分钟收到提醒。
4. As a 粉丝，I want 同一件事在多个信源出现时被合并成一条 so that 日报不被重复信息刷屏。
5. As a 粉丝，I want 每条信息标注来源和 AI 摘要 so that 我能自己核实真伪。
6. As a 用户，I want 在看板上按"全部/重要/开票/官宣/热点"筛选 so that 快速只看关心的内容。
7. As a 用户，I want 手动点击"立即生成"按钮 so that 不等到第二天也能演示和验证链路。
8. As a 用户，I want 通过 JSON 配置文件增删艺人 so that 不需要开发界面也能灵活配置。

---

## 5. 功能需求池

### P0（最小可演示版本）

| # | 功能 | 描述 | 验收标准 |
|---|---|---|---|
| P0-1 | 艺人配置 | `config/artists.json` 中配置艺人名与信源开关 | 修改 JSON 后重启即生效，无需改代码 |
| P0-2 | 数据采集 | 按 RSS/公开页面 + 种子样本 JSON 兜底拉取 | 种子样本模式下可拉取 ≥ 15 条原始记录；每条含 title/content/source/url/published_at/raw_type |
| P0-3 | 清洗去重 | 标题归一化 + 相似度去重（Jaccard/编辑距离，阈值 0.7） | 重复条目合并为一条，保留最早来源与最全内容 |
| P0-4 | 重要性打分 | 关键词规则打分：开票/售票=100，官宣/新歌/发布会=80，行程/机场=60，超话热点=40 | 每条记录输出 importance 数值与级别（high/mid/low） |
| P0-5 | DeepSeek 摘要日报 | 调 DeepSeek（OpenAI 兼容 `/chat/completions`），输入去重打分后的条目列表，输出日报 JSON | 日报含 overall_summary（≤200字）、top3、按类别分组条目；DEEPSEEK_API_KEY 从 .env 读取，代码中只有占位符 |
| P0-6 | 定时推送 | node-cron 每日 09:00（Asia/Shanghai）推送飞书 webhook 卡片消息；支持手动触发脚本 | 手动执行 `npm run push` 30 秒内收到飞书卡片；定时任务有日志 |
| P0-7 | 单页看板 | 静态单页（React），展示近 7 天卡片流 | 卡片含时间/类别标签/重要性色条/来源链接/AI摘要；演示数据有"演示"角标 |

### P1（重要增强）

| # | 功能 | 描述 | 验收标准 |
|---|---|---|---|
| P1-1 | 多艺人支持 | 日报按艺人分节 | 配置 2 位艺人时日报分两节输出 |
| P1-2 | 看板筛选 | 顶部 Tab 按类别/重要性筛选 | 点击筛选后 300ms 内刷新列表 |
| P1-3 | 运行日志页 | 看板底部展示最近 5 次运行状态 | 含运行时间、拉取条数、去重条数、摘要成功/失败 |
| P1-4 | 推送渠道切换 | 飞书/企微 webhook 二选一配置 | .env 中 `WEBHOOK_TYPE` 切换即生效 |

### P2（锦上添花）

| # | 功能 | 描述 |
|---|---|---|
| P2-1 | 开票倒计时 | 解析开票时间，推送卡片显示倒计时 |
| P2-2 | 周报聚合 | 每周日额外生成一周大事记 |
| P2-3 | 看板暗色模式 | CSS 变量一键切换 |

---

## 6. 页面/界面说明

### 6.1 单页看板（作品唯一 UI）

```
┌────────────────────────────────────────────────────┐
│ 顶栏：📰 追星日报看板   [立即生成] [刷新]            │  ← 深色顶栏，右侧"立即生成"为演示按钮
├────────────────────────────────────────────────────┤
│ 今日日报摘要区（Hero 卡片）                          │  ← AI 总摘要 ≤200字 + "AI生成·以官方为准"水印
│ ┌──────────────────────────────────────────────┐   │
│ │ 今日 top3：①开票 ②官宣 ③行程（红/橙/蓝标签） │   │
│ └──────────────────────────────────────────────┘   │
├────────────────────────────────────────────────────┤
│ 筛选 Tab：全部 | 开票 | 官宣 | 行程 | 热点          │
├────────────────────────────────────────────────────┤
│ 卡片流（垂直列表，近7天倒序）                        │
│ ┌──────────────────────────────────────────────┐   │
│ │ ▍左侧 4px 重要性色条（红/橙/灰）               │   │
│ │ 标题（16px 加粗）        [类别Tag][艺人Tag]   │   │
│ │ AI 摘要 2 行（14px 灰色）                     │   │
│ │ 来源：官方微博 · 09-05 14:20 · 查看原文 ↗     │   │
│ └──────────────────────────────────────────────┘   │
├────────────────────────────────────────────────────┤
│ 运行日志条（P1）：最近运行 09:00 ✓ 拉取18条 去重5条 │
└────────────────────────────────────────────────────┘
```

- 桌面优先（1200px 单列，max-width 720px 居中），移动端卡片自适应换行。
- "立即生成"按钮调用后端 `POST /api/run`，Loading 态旋转图标，完成后列表刷新。

---

## 7. 技术方案与数据结构

### 7.1 技术栈

| 层 | 选型 |
|---|---|
| 运行时 | Node.js 18+，ESM |
| LLM 摘要 | DeepSeek API（OpenAI 兼容协议），`DEEPSEEK_API_KEY` 从 .env 读取（占位符） |
| 定时任务 | node-cron（每日 09:00 Asia/Shanghai） |
| 看板前端 | Vite + React + Tailwind CSS（纯前端读取静态 `daily_report.json`） |
| 推送 | 飞书自定义机器人 webhook（`WEBHOOK_URL`）、企微 webhook（P1） |
| 存储 | 本地 JSON 文件（raw_items.json / daily_report.json / run_log.json），无需数据库 |

### 7.2 目录结构建议

```
idol-agent/
├── .env.example          # DEEPSEEK_API_KEY=your_key_here / WEBHOOK_URL=your_webhook_here
├── config/
│   └── artists.json
├── data/
│   ├── seed_sample.json  # 种子样本（15~20条）
│   ├── raw_items.json
│   ├── daily_report.json
│   └── run_log.json
├── src/
│   ├── collector.js      # 采集：RSS/页面 + 种子兜底
│   ├── cleaner.js        # 清洗去重
│   ├── scorer.js         # 重要性打分
│   ├── summarizer.js     # DeepSeek 调用
│   ├── pusher.js         # 飞书/企微 webhook
│   ├── scheduler.js      # node-cron 入口
│   └── server.js         # Express：POST /api/run、GET /api/report
├── web/                  # Vite + React 看板
└── demo/                 # 90秒录屏脚本、录屏素材
```

### 7.3 核心数据结构

**raw_items.json（采集原始条目）**

```json
{
  "id": "hash(uid)",
  "artist": "周杰伦",
  "title": "周杰伦嘉年华巡回演唱会上海站官宣",
  "content": "正文前500字...",
  "source_type": "official_rss | ticket_page | seed_sample",
  "source_name": "官方微博",
  "url": "https://...",
  "published_at": "2026-11-05T14:20:00+08:00",
  "collected_at": "2026-11-05T15:00:00+08:00"
}
```

**daily_report.json（清洗打分后的最终产物）**

```json
{
  "date": "2026-11-06",
  "generated_at": "2026-11-06T09:00:12+08:00",
  "overall_summary": "AI 总摘要 ≤200 字",
  "top3": [{ "id": "...", "title": "...", "reason": "开票信息，时效性高" }],
  "items": [
    {
      "id": "...",
      "artist": "周杰伦",
      "title": "...",
      "category": "ticket | official | schedule | hot_topic",
      "importance": 100,
      "level": "high | mid | low",
      "ai_summary": "单条 AI 摘要 ≤60 字",
      "source_name": "官方微博",
      "url": "https://...",
      "published_at": "...",
      "merged_from": 2
    }
  ],
  "stats": { "raw_count": 18, "dedup_count": 5, "final_count": 13 }
}
```

### 7.4 API 接口定义

| 方法 | 路径 | 说明 | 返回 |
|---|---|---|---|
| POST | `/api/run` | 手动触发一次完整链路（采集→去重→打分→摘要→写 JSON，不推送） | `{ "ok": true, "stats": {...}, "report": {...} }` |
| GET | `/api/report` | 读取最新 daily_report.json | 报告 JSON；404 时返回 `{ "ok": false, "msg": "尚无报告" }` |
| GET | `/api/runlog` | 最近 5 次运行日志 | `{ "logs": [{ "run_at", "raw_count", "dedup_count", "summary_ok", "push_ok" }] }` |
| POST | `/api/push` | 将最新报告推送到 webhook | `{ "ok": true }` |

### 7.5 DeepSeek 调用与 Prompt 模板（完整可用版）

**请求配置**

```js
// src/summarizer.js
const url = "https://api.deepseek.com/chat/completions"; // OpenAI 兼容
const headers = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${process.env.DEEPSEEK_API_KEY}`, // 仅占位符，不提交真实 Key
};
const body = {
  model: "deepseek-chat",
  temperature: 0.3,
  response_format: { type: "json_object" },
  messages: [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: buildUserPrompt(items) }, // items：去重打分后的条目
  ],
};
// 超时 30s；失败降级：不调用 LLM，直接按打分排序生成本地模板日报，run_log 记 summary_ok=false
```

**SYSTEM_PROMPT（全文）**

```
你是一名娱乐资讯编辑，负责为粉丝生成"艺人每日日报"。你会收到若干条已去重的资讯条目，
每条含 title、content、category、importance。请遵守：
1. 只依据给定条目生成内容，不得编造、不得引入条目外的信息。
2. 输出严格的 JSON，结构如下，不要输出任何 JSON 以外的文字：
{
  "overall_summary": "字符串，不超过200字，概括今日最重要动态",
  "top3": [{"id": "条目id", "title": "条目标题", "reason": "入选理由，不超过30字"}],
  "items": [{"id": "条目id", "ai_summary": "不超过60字的单条摘要"}]
}
3. ai_summary 必须忠实转述原条目，涉及演出/开票信息必须保留时间、地点、票价等关键数字。
4. 语气客观，不使用夸张营销词汇。
```

**user prompt 拼装（全文）**

```
以下是 {artist} 在 {date} 的资讯条目（共 {n} 条）：
[{ "id": "i1", "title": "...", "content": "前300字...", "category": "ticket", "importance": 100 }, ...]
请按系统指令生成日报 JSON。
```

### 7.6 重要性打分规则表（scorer.js）

| 关键词组（大小写不敏感） | 分值 | 类别 |
|---|---|---|
| 开票、售票、购票、抢票、返场 | 100 | ticket |
| 官宣、官宣定档、新专辑、发布会、首唱 | 80 | official |
| 行程、机场、巡演、演出安排、彩排 | 60 | schedule |
| 超话、热搜、粉丝破亿、话题榜 | 40 | hot_topic |
| 未命中 | 30 | other |

level 映射：importance ≥ 80 → high；≥ 50 → mid；否则 low。同分时按 published_at 新者优先。

---

## 8. 实现步骤拆解（1 天开发 checklist）

### 上午（半天）

- [ ] 0.5h 项目初始化：`npm init` + ESM、.env.example、目录骨架。验收：`npm run dev` 无报错。
- [ ] 1h 编写 `seed_sample.json`（15~20 条覆盖 4 类别的构造数据）+ `artists.json`。验收：schema 与 raw_items 字段一致。
- [ ] 1.5h `collector.js`：优先读取种子样本；RSS 采集留接口（`source_type=official_rss`）。验收：输出 raw_items.json ≥ 15 条。
- [ ] 1h `cleaner.js`：标题归一化 + 相似度去重。验收：向样本中插入 3 条重复条目，去重后 merged_from ≥ 1。
- [ ] 1h `scorer.js` 打分 + `daily_report.json` 组装。验收：开票条目 importance=100、level=high。

### 下午（半天）

- [ ] 1.5h `summarizer.js`：DeepSeek 调用 + JSON 解析 + 30s 超时降级（本地模板日报）。验收：真实 Key 调用返回合法 JSON；无 Key 时走降级且不崩溃。
- [ ] 1h `pusher.js` 飞书卡片消息 + `scheduler.js`（node-cron 09:00）。验收：`npm run push` 飞书群收到卡片；改 cron 到 1 分钟后可观察自动执行。
- [ ] 1.5h `server.js` 三接口 + `web/` 看板页面（顶栏/Hero/筛选/卡片流）。验收：浏览器打开看板，"立即生成"点击后列表刷新。
- [ ] 0.5h 录屏与 README：按 §10 脚本录制 90 秒 Demo。验收：录屏完整覆盖"配置→手动生成→推送→看板"。

---

## 9. 数据与指标方案

本作品无真实用户，指标以"可演示的工程指标"为主：

| 指标 | 采集方式 | 面试讲述价值 |
|---|---|---|
| 推送成功率 | pusher.js 写 run_log（success/fail + 错误信息） | 工程稳定性意识、失败重试设计 |
| 端到端耗时 | run_log 记录各阶段耗时（采集/去重/摘要/推送） | 证明有性能意识，DeepSeek 调用是耗时大头 |
| 去重率 | stats.raw_count vs final_count | 量化"信息降噪"效果 |
| 摘要降级次数 | run_log.summary_ok 统计 | 引出降级方案设计（见 §11） |

看板运行日志条展示最近 5 次运行指标，录屏中作为"数据驱动"证据。

---

## 10. 面试讲述要点（追问 Q&A）

| 面试官可能追问 | 建议回答思路 |
|---|---|
| 数据从哪来？会不会有版权/合规问题？ | 主动讲 §2.2 四条设计原则：只取官方公开信源 + 不做对抗性爬虫 + 种子数据兜底 + 私有推送不二次分发；强调"合规是产品设计的输入而非事后补丁" |
| 为什么用 DeepSeek 而不是 GPT/通义？ | 成本（deepseek-chat 价格低、适合每日高频调用）、OpenAI 兼容协议可一行切换模型、中文摘要质量满足需求；展示 summarizer 的模型无关设计 |
| LLM 输出不稳定怎么办？ | response_format=json_object + temperature=0.3 + 严格 schema 校验 + 失败降级为本地模板日报；日报永远能产出是底线 |
| 怎么保证重要性分级是准的？ | 承认关键词规则是冷启动方案；说明演进路径：积累用户点击/忽略行为 → 训练轻量分类器或用 LLM few-shot 打分 |
| 如果有 10 万粉丝用户，架构怎么扩展？ | 单进程 node-cron → 消息队列（每个用户一个定时 job）+ 数据库存 raw_items + 按用户隔离的日报生成；体现把 Demo 当 MVP 的演进视角 |

---

## 11. 风险与降级方案

| 风险 | 影响 | 降级方案 |
|---|---|---|
| DeepSeek API 超时/限流/Key 失效 | 日报无法生成 | 30s 超时 + 1 次重试；仍失败则用本地模板（按打分排序拼接）生成日报，run_log 记 summary_ok=false，看板标注"本地降级版" |
| RSS/公开页面结构变更或访问受限 | 采集为空 | 采集失败自动切换种子样本 JSON，看板条目带"演示数据"角标 |
| webhook 配置错误 | 推送失败 | pusher 校验 URL 格式，失败打印可读错误并写 run_log；看板提供"查看最新报告"兜底路径 |
| LLM 幻觉（摘要编造信息） | 内容失真 | Prompt 强约束"只依据给定条目"+ 摘要保留原文链接；README 注明"AI 生成，以官方为准" |
| node-cron 在机器休眠时不触发 | 漏推送 | 支持 `npm run push` 手动补推；README 说明部署到常驻环境（如服务器/云函数）为生产建议 |

---

## 12. 待确认问题

| # | 问题 | 建议默认值 |
|---|---|---|
| 1 | 推送渠道首选飞书还是企微？ | 飞书（个人版免费创建机器人更方便） |
| 2 | 首个关注艺人选谁？（影响种子样本与演示效果） | 选一位近期有演唱会/新专辑动态的艺人，Demo 更有说服力 |
| 3 | 看板是否需要部署上线（Vercel/自有服务器）还是仅本地演示？ | 本地演示 + 录屏即可，上线列为 P2 |
| 4 | 种子样本数据用真实官方信息改编还是纯虚构？ | 建议纯虚构（避免标注不实官方信息） |
| 5 | 是否需要支持多语言艺人（日/韩）？ | P2，不进本期范围 |

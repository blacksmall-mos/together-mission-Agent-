"""生成 A4 单页作品说明卡（DOCX，随后导出 PDF）。"""
import os
from docx import Document
from docx.shared import Pt, Mm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

OUT_DIR = os.path.dirname(os.path.abspath(__file__))
FONT = "微软雅黑"

INK = RGBColor(0x0F, 0x17, 0x2A)
BODY = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
ACCENT = RGBColor(0x4F, 0x46, 0xE5)
RED = RGBColor(0xDC, 0x26, 0x26)
AMBER = RGBColor(0xD9, 0x77, 0x06)
BLUE = RGBColor(0x02, 0x84, 0xC7)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)


def set_font(run, size, color=BODY, bold=False, italic=False):
    run.font.size = Pt(size)
    run.font.color.rgb = color
    run.font.bold = bold
    run.font.italic = italic
    run.font.name = FONT
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT)
    return run


def shade(cell, fill):
    cell._tc.get_or_add_tcPr().append(
        parse_xml(r'<w:shd {} w:val="clear" w:color="auto" w:fill="{}"/>'.format(nsdecls("w"), fill))
    )


def cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tcPr = cell._tc.get_or_add_tcPr()
    tcPr.append(parse_xml(
        r'<w:tcMar {}>'
        r'<w:top w:w="{}" w:type="dxa"/><w:left w:w="{}" w:type="dxa"/>'
        r'<w:bottom w:w="{}" w:type="dxa"/><w:right w:w="{}" w:type="dxa"/>'
        r'</w:tcMar>'.format(nsdecls("w"), top, left, bottom, right)
    ))


def clear_borders(table):
    tbl = table._tbl
    tbl.tblPr.append(parse_xml(
        r'<w:tblBorders {}>'
        r'<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'</w:tblBorders>'.format(nsdecls("w"))
    ))


def bottom_rule(table, color="E2E8F0", sz=6):
    tbl = table._tbl
    tbl.tblPr.append(parse_xml(
        r'<w:tblBorders {}>'
        r'<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:bottom w:val="single" w:sz="{}" w:space="0" w:color="{}"/>'
        r'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{}"/>'
        r'<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        r'</w:tblBorders>'.format(nsdecls("w"), sz, color, color)
    ))


def para(cell_or_doc, text="", size=8, color=BODY, bold=False, italic=False,
         align=None, space_before=0, space_after=0, line=1.35, first=None):
    # 表格单元格自带一个空段落，复用它，避免每格顶部多出一行空白
    if hasattr(cell_or_doc, "paragraphs"):
        if len(cell_or_doc.paragraphs) == 1 and not cell_or_doc.paragraphs[0].text:
            p = cell_or_doc.paragraphs[0]
        else:
            p = cell_or_doc.add_paragraph()
    else:
        p = cell_or_doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line
    if align is not None:
        p.alignment = align
    if text:
        set_font(p.add_run(text), size, color, bold, italic)
    if first is not None:
        p.paragraph_format.first_line_indent = first
    return p


def kv_runs(p, parts):
    """parts: [(text, size, color, bold)]"""
    for text, size, color, bold in parts:
        set_font(p.add_run(text), size, color, bold)
    return p


doc = Document()

# 页面：A4，窄边距
sec = doc.sections[0]
sec.page_width = Mm(210)
sec.page_height = Mm(297)
sec.top_margin = Mm(12)
sec.bottom_margin = Mm(10)
sec.left_margin = Mm(14)
sec.right_margin = Mm(14)

style = doc.styles["Normal"]
style.font.name = FONT
style.font.size = Pt(8)
style.element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
style.paragraph_format.space_after = Pt(0)
style.paragraph_format.line_spacing = 1.35

CONTENT_W = Mm(182)

# ============ 顶部黑条 ============
head = doc.add_table(rows=1, cols=2)
head.alignment = WD_TABLE_ALIGNMENT.CENTER
head.autofit = False
clear_borders(head)
head.columns[0].width = Mm(132)
head.columns[1].width = Mm(50)
for c in head.rows[0].cells:
    shade(c, "0F172A")
    cell_margins(c, top=120, bottom=120, left=140, right=120)

left = head.rows[0].cells[0]
p = para(left, size=18, color=WHITE, bold=True, space_after=2, line=1.1)
kv_runs(p, [("追星信息聚合 Agent", 18, WHITE, True)])
p = para(left, size=8.5, color=RGBColor(0xC7, 0xD2, 0xFE), line=1.2)
kv_runs(p, [("LLM 驱动的艺人每日情报自动化：采集 → 去重 → 打分 → 摘要 → 推送 → 看板", 8.5, RGBColor(0xC7, 0xD2, 0xFE), False)])

right = head.rows[0].cells[1]
p = para(right, size=8, color=RGBColor(0xA5, 0xB4, 0xFC), align=WD_ALIGN_PARAGRAPH.RIGHT, line=1.3)
kv_runs(p, [("作品 03", 9, RGBColor(0xE0, 0xE7, 0xFF), True)])
p = para(right, size=7.5, color=RGBColor(0x94, 0xA3, 0xB8), align=WD_ALIGN_PARAGRAPH.RIGHT, line=1.3)
kv_runs(p, [("AI 工具搭建 / 自驱动\n1 人 · 1 天 · 可运行", 7.5, RGBColor(0x94, 0xA3, 0xB8), False)])

# ============ 一句话定位 ============
p = para(doc, size=9.2, color=INK, bold=False, space_before=7, space_after=5, line=1.38)
kv_runs(p, [
    ("粉丝要同时盯 ", 9.2, BODY, False),
    ("官方微博 / 超话 / 票务平台 / 粉丝群", 9.2, INK, True),
    ("，而开票 5 分钟售罄。本项目把这条链路自动化：配置艺人后，每天 9 点自动收一份 AI 整理的日报，", 9.2, BODY, False),
    ("开票信息标红置顶，重复事件自动合并，LLM 挂了也不会空手而归。", 9.2, BODY, False),
])

# ============ KPI ============
kpi = doc.add_table(rows=1, cols=4)
kpi.alignment = WD_TABLE_ALIGNMENT.CENTER
kpi.autofit = False
clear_borders(kpi)
for i, w in enumerate([45.5, 45.5, 45.5, 45.5]):
    kpi.columns[i].width = Mm(w)

KPI = [
    ("4.3 s", "端到端出日报", "含 DeepSeek 调用"),
    ("18 → 13", "去重合并 5 条", "3 组重复全合并"),
    ("29 ms", "LLM 降级兜底", "日报永远产得出"),
    ("new=0", "跨天不重复推送", "skipped=13"),
]
for idx, (big, label, sub) in enumerate(KPI):
    c = kpi.rows[0].cells[idx]
    shade(c, "F1F5F9")
    cell_margins(c, top=80, bottom=80, left=100, right=80)
    p = para(c, size=14, color=ACCENT, bold=True, line=1.05, space_before=0)
    kv_runs(p, [(big, 14, ACCENT, True)])
    p = para(c, size=7.5, color=INK, line=1.2, space_before=1)
    kv_runs(p, [(label, 7.5, INK, True)])
    p = para(c, size=7, color=MUTED, line=1.2)
    kv_runs(p, [(sub, 7, MUTED, False)])

# ============ 流程条 ============
p = para(doc, size=7.5, color=MUTED, bold=True, space_before=6, space_after=2)
kv_runs(p, [("链路", 7.5, MUTED, True)])

flow = doc.add_table(rows=1, cols=7)
flow.alignment = WD_TABLE_ALIGNMENT.CENTER
flow.autofit = False
clear_borders(flow)
steps = [
    ("配置", "artists.json"),
    ("采集", "RSS / 热搜 / 种子"),
    ("去重", "bigram 相似度"),
    ("打分", "100·80·60·40"),
    ("AI 摘要", "DeepSeek"),
    ("推送", "飞书卡片"),
    ("看板", "今日 / 近三天"),
]
for i, (name, sub) in enumerate(steps):
    flow.columns[i].width = Mm(26)
    c = flow.rows[0].cells[i]
    shade(c, "EEF2FF" if i % 2 == 0 else "E0E7FF")
    cell_margins(c, top=70, bottom=70, left=20, right=20)
    p = para(c, size=7.5, color=INK, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, line=1.15)
    kv_runs(p, [(name, 7.5, INK, True)])
    p = para(c, size=6, color=MUTED, align=WD_ALIGN_PARAGRAPH.CENTER, line=1.15)
    kv_runs(p, [(sub, 6, MUTED, False)])

# ============ 三个决策 ============
p = para(doc, size=7.5, color=MUTED, bold=True, space_before=6, space_after=2)
kv_runs(p, [("三个关键决策", 7.5, MUTED, True)])

dec = doc.add_table(rows=1, cols=3)
dec.alignment = WD_TABLE_ALIGNMENT.CENTER
dec.autofit = False
clear_borders(dec)

DEC = [
    (RED, "01  去重不是「标题相等」",
     "归一化后取字符 bigram，用 max(Jaccard, 包含度) 作相似度，"
     "阈值 0.7 并查集聚类。营销号标题会在事件前后加料，纯 Jaccard 会漏、纯包含度会误伤，两者取大是实测最优。"
     "合并保留最早来源与最全正文，附 merged_sources 可核对。"),
    (AMBER, "02  LLM 挂了，日报照样出",
     "无 Key / 超时 / 限流 / 非 JSON / 字段缺失，全部落本地模板日报，run_log 记 summary_ok=false，看板标「本地降级版」。"
     "上游再加 json_object + 温度 0.3 + id 白名单校验 + 逐条补齐。降级路径实测 29ms，不抛错不中断。"),
    (BLUE, "03  合规是设计输入，不是补丁",
     "只读公开信源；不碰登录态、不绕反爬；票务页只做开关不抓取；采集 ≤ 1 次/30 分钟；"
     "访问受限即回退种子样本并打「演示」角标；日报只推私有 webhook，不做二次分发。"),
]
for i, (color, title, body) in enumerate(DEC):
    dec.columns[i].width = Mm(60.6)
    c = dec.rows[0].cells[i]
    cell_margins(c, top=80, bottom=80, left=110, right=110)
    p = para(c, size=8.5, color=color, bold=True, line=1.25, space_after=2)
    kv_runs(p, [(title, 8.5, color, True)])
    p = para(c, size=6.8, color=BODY, line=1.35)
    kv_runs(p, [(body, 6.8, BODY, False)])

# ============ 实测数据表 ============
p = para(doc, size=7.5, color=MUTED, bold=True, space_before=6, space_after=2)
kv_runs(p, [("实测与验证", 7.5, MUTED, True)])

metrics = doc.add_table(rows=3, cols=4)
metrics.alignment = WD_TABLE_ALIGNMENT.CENTER
metrics.autofit = False
bottom_rule(metrics)
for i in range(4):
    metrics.columns[i].width = Mm(45.5)

ROWS = [
    ("端到端耗时", "4.3 s", "无 Key 降级", "29 ms"),
    ("去重效果", "18 → 合并 5 → 收录 13", "跨天推送去重", "第 2 次 new=0 / skipped=13"),
    ("摘要覆盖", "13/13 条，Top3 由 LLM 给理由", "定时任务", "每日 09:00 Asia/Shanghai"),
]
for r, row in enumerate(metrics.rows):
    for cidx, c in enumerate(row.cells):
        cell_margins(c, top=30, bottom=30, left=70, right=60)
        p = para(c, size=7, color=(MUTED if cidx % 2 == 0 else INK), bold=(cidx % 2 == 0), line=1.25)
        kv_runs(p, [(ROWS[r][cidx], 7, MUTED if cidx % 2 == 0 else INK, cidx % 2 == 0)])

# ============ 看板 + 推送卡片（实拍） ============
p = para(doc, size=7.5, color=MUTED, bold=True, space_before=6, space_after=3)
kv_runs(p, [("看板与推送卡片", 7.5, MUTED, True)])

shots = doc.add_table(rows=1, cols=2)
shots.alignment = WD_TABLE_ALIGNMENT.CENTER
shots.autofit = False
clear_borders(shots)
shots.columns[0].width = Mm(91)
shots.columns[1].width = Mm(91)

SHOTS = [
    ("dashboard-top.png", 40, "看板：Hero 总览 / Top3 / 筛选 / 卡片流 / 演示角标"),
    ("push-card.png", 40, "飞书卡片：按艺人分节 + 固定免责声明"),
]
for i, (fname, width_mm, caption) in enumerate(SHOTS):
    c = shots.rows[0].cells[i]
    cell_margins(c, top=40, bottom=40, left=60, right=60)
    p = c.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(os.path.join(os.path.dirname(OUT_DIR), "docs", fname), height=Mm(40))
    cap = c.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_before = Pt(0)
    cap.paragraph_format.space_after = Pt(0)
    set_font(cap.add_run(caption), 6, MUTED)

# ============ 已知限制 ============
p = para(doc, size=7.5, color=MUTED, bold=True, space_before=6, space_after=2)
kv_runs(p, [("已知限制", 7.5, MUTED, True)])

LIMITS = [
    "真实信源只剩微博热搜：Bing / 百度新闻 RSS 已下线，RSSHub 公共实例 503/超时，Google News 不可达，人民网娱乐 RSS 停更在 2025-06；故默认 hybrid —— 命中就用真实，没命中回退种子并标「演示」。",
    "无真实用户，指标是工程指标，不是业务指标；重 demo 价值，非增长验证。",
    "单进程 node-cron，机器休眠会漏跑；生产形态应为常驻服务 + 消息队列 + 数据库，本期只做到 MVP。",
]
for text in LIMITS:
    p = doc.add_paragraph(style="List Bullet")
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(1)
    pf.line_spacing = 1.3
    pf.left_indent = Mm(4)
    pf.first_line_indent = Mm(-3)
    set_font(p.add_run(text), 6.8, BODY)

# ============ 页脚 ============
p = para(doc, size=6.5, color=MUTED, space_before=5, line=1.3)
kv_runs(p, [
    ("如何验证：", 6.5, MUTED, True),
    ("npm run dev 起看板；node scripts/selfcheck.mjs 10 秒跑完采集/去重/打分；node src/index.js pipeline --push 走完整链路。", 6.5, MUTED, False),
])

p = para(doc, size=6.5, color=MUTED, space_before=2, line=1.35)
kv_runs(p, [
    ("数据声明：", 6.5, RGBColor(0xB4, 0x53, 0x09), True),
    ("艺人姓名为真实姓名，但所有演出、开票时间、票价、行程、专辑档期均为虚构演示数据，与任何真实演出无关，不可据此购票或传播。代码内无任何真实 API Key。", 6.5, RGBColor(0xB4, 0x53, 0x09), False),
])

p = para(doc, size=6.5, color=RGBColor(0x94, 0xA3, 0xB8), space_before=2, line=1.2)
kv_runs(p, [("在线看板：___________    代码仓库：___________    90 秒录屏：___________", 6.5, RGBColor(0x94, 0xA3, 0xB8), False)])

out_docx = os.path.join(OUT_DIR, "作品说明卡-A4.docx")
doc.save(out_docx)
print("saved:", out_docx)

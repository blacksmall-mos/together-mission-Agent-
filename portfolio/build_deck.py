"""生成 10 页面试演示 PPT。"""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DOCS = os.path.join(ROOT, "docs")

INK = RGBColor(0x0F, 0x17, 0x2A)
INK2 = RGBColor(0x1E, 0x29, 0x3B)
ACCENT = RGBColor(0x4F, 0x46, 0xE5)
ACCENT_L = RGBColor(0xEE, 0xF2, 0xFF)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BODY = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
LINE = RGBColor(0xE2, 0xE8, 0xF0)
BG = RGBColor(0xF7, 0xF8, 0xFA)
RED = RGBColor(0xDC, 0x26, 0x26)
AMBER = RGBColor(0xD9, 0x77, 0x06)
BLUE = RGBColor(0x02, 0x84, 0xC7)
GREEN = RGBColor(0x05, 0x96, 0x69)

FONT = "微软雅黑"
W = Inches(13.333)
H = Inches(7.5)

prs = Presentation()
prs.slide_width = W
prs.slide_height = H


def txt(slide, x, y, w, h, text, size=14, color=BODY, bold=False,
        align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, line=1.25, space_after=0):
    box = slide.shapes.add_textbox(x, y, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    lines = text.split("\n")
    for i, line_text in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = line
        p.space_after = Pt(space_after)
        r = p.add_run()
        r.text = line_text
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = color
        r.font.name = FONT
    return box


def rect(slide, x, y, w, h, fill=None, line_color=None, line_w=1.0, shape=MSO_SHAPE.RECTANGLE,
         radius=None, shadow=False):
    shp = slide.shapes.add_shape(shape, x, y, w, h)
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    if line_color is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line_color
        shp.line.width = Pt(line_w)
    shp.shadow.inherit = shadow
    # 去掉形状的主题样式，否则 LibreOffice 会渲染出默认投影
    style = shp._element.find(qn("p:style"))
    if style is not None:
        shp._element.remove(style)
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        shp.adjustments[0] = radius
    shp.text_frame.word_wrap = True
    return shp


def shape_text(shp, text, size=13, color=INK, bold=False, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE):
    tf = shp.text_frame
    tf.vertical_anchor = anchor
    tf.margin_left = Pt(4)
    tf.margin_right = Pt(4)
    tf.margin_top = Pt(2)
    tf.margin_bottom = Pt(2)
    lines = text.split("\n")
    for i, line_text in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = 1.1
        r = p.add_run()
        r.text = line_text
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = color
        r.font.name = FONT


def new_slide(bg=WHITE):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    rect(s, 0, 0, W, H, fill=bg)
    return s


def header(slide, kicker, title, sub=None):
    txt(slide, Inches(0.75), Inches(0.5), Inches(10), Inches(0.3),
        kicker, size=11, color=ACCENT, bold=True)
    txt(slide, Inches(0.75), Inches(0.82), Inches(11.8), Inches(0.7),
        title, size=30, color=INK, bold=True, line=1.05)
    if sub:
        txt(slide, Inches(0.75), Inches(1.52), Inches(11.8), Inches(0.4),
            sub, size=13, color=MUTED, line=1.2)
    rect(slide, Inches(0.75), Inches(2.02), Inches(0.55), Pt(3), fill=ACCENT)


def footer(slide, idx, total=10):
    txt(slide, Inches(0.75), Inches(6.95), Inches(6), Inches(0.25),
        "追星信息聚合 Agent  ·  作品 03", size=9, color=MUTED)
    txt(slide, Inches(11.6), Inches(6.95), Inches(1), Inches(0.25),
        f"{idx} / {total}", size=9, color=MUTED, align=PP_ALIGN.RIGHT)


def pic(slide, path, x, y, width=None, height=None):
    if height:
        return slide.shapes.add_picture(path, x, y, height=height)
    return slide.shapes.add_picture(path, x, y, width=width)


# =====================================================================
# 1 封面
# =====================================================================
s = new_slide(INK)
rect(s, 0, 0, W, Inches(0.12), fill=ACCENT)
txt(s, Inches(0.9), Inches(1.35), Inches(8), Inches(0.35),
    "作品 03  ·  AI 工具搭建 / 自驱动", size=13, color=RGBColor(0xA5, 0xB4, 0xFC), bold=True)
txt(s, Inches(0.9), Inches(1.85), Inches(11.5), Inches(1.2),
    "追星信息聚合 Agent", size=54, color=WHITE, bold=True, line=1.0)
txt(s, Inches(0.9), Inches(3.05), Inches(11.2), Inches(0.9),
    "配置好关注的艺人，每天早上 9 点自动收到一份 AI 整理的日报\n开票、官宣、行程、热点一个不漏，重要的事标红置顶",
    size=17, color=RGBColor(0xCB, 0xD5, 0xE1), line=1.5)

chips = [("4.3 s", "端到端出日报"), ("18 → 13", "去重合并 5 条"), ("29 ms", "LLM 降级兜底"), ("new=0", "跨天不重复推送")]
x0 = Inches(0.9)
for i, (big, small) in enumerate(chips):
    cx = x0 + Inches(2.95) * i
    card = rect(s, cx, Inches(4.45), Inches(2.65), Inches(1.05), fill=INK2, radius=0.12,
                shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    txt(s, cx + Inches(0.22), Inches(4.6), Inches(2.3), Inches(0.45), big, size=22, color=WHITE, bold=True)
    txt(s, cx + Inches(0.22), Inches(5.05), Inches(2.3), Inches(0.3), small, size=11, color=RGBColor(0x94, 0xA3, 0xB8))

txt(s, Inches(0.9), Inches(6.3), Inches(11.5), Inches(0.4),
    "1 人 · 1 天 · 从 PRD 到可运行 Demo ｜ Node.js + DeepSeek + 飞书卡片 + React 看板",
    size=12, color=RGBColor(0x94, 0xA3, 0xB8))

# =====================================================================
# 2 问题
# =====================================================================
s = new_slide()
header(s, "01  /  问题", "粉丝的信息困境：4 个信源，5 分钟窗口", "不是「看不到信息」，是「来不及在正确的时间看到正确的信息」")

items = [
    ("信源分散", "官方微博 / 超话 / 票务平台 / 粉丝群\n同一个事件要在 4 个地方各刷一遍"),
    ("时效极短", "热门场次 3～5 分钟售罄\n错过开票提醒 = 直接错过一场演出"),
    ("信噪比低", "营销号、代拍、广告混在一起\n真实有效信息占比很低"),
]
for i, (t, d) in enumerate(items):
    cx = Inches(0.75) + Inches(4.05) * i
    card = rect(s, cx, Inches(2.42), Inches(3.75), Inches(1.55), fill=BG, radius=0.06,
                shape=MSO_SHAPE.ROUNDED_RECTANGLE, line_color=LINE)
    rect(s, cx, Inches(2.42), Inches(3.75), Pt(3), fill=[RED, AMBER, BLUE][i])
    txt(s, cx + Inches(0.28), Inches(2.66), Inches(3.2), Inches(0.35), t, size=17, color=INK, bold=True)
    txt(s, cx + Inches(0.28), Inches(3.05), Inches(3.2), Inches(0.85), d, size=11, color=BODY, line=1.4)

txt(s, Inches(0.75), Inches(4.42), Inches(11.8), Inches(0.35),
    "现有做法的三个断点", size=13, color=INK, bold=True)
fails = [
    ("手动", "每天刷 4 个 App，靠人肉记忆上次看到哪"),
    ("关键词订阅", "只按字面匹配，同一个事件四个来源推你四遍"),
    ("直接转发", "没有摘要、没有分级、没有可信度标注"),
]
for i, (t, d) in enumerate(fails):
    cx = Inches(0.75) + Inches(4.05) * i
    txt(s, cx, Inches(4.87), Inches(3.7), Inches(0.3), "✕  " + t, size=13, color=RGBColor(0xB9, 0x1C, 0x1C), bold=True)
    txt(s, cx + Inches(0.28), Inches(5.22), Inches(3.5), Inches(0.85), d, size=11, color=MUTED, line=1.45)

rect(s, Inches(0.75), Inches(6.3), Inches(11.83), Pt(1), fill=LINE)
txt(s, Inches(0.75), Inches(6.45), Inches(11.8), Inches(0.3),
    "→  要做的事：把「人肉刷 4 个 App」变成「每天一份结构化日报，重复的合并、重要的置顶」",
    size=13, color=ACCENT, bold=True)
footer(s, 2)

# =====================================================================
# 3 方案
# =====================================================================
s = new_slide()
header(s, "02  /  方案", "一条链路：从 4 个信源到一个卡片", "每次运行 = 采集 → 去重 → 打分 → 摘要 → 推送，全部可复现")

steps = [
    ("配置", "artists.json", "艺人 + 别名\n+ 信源开关"),
    ("采集", "collector.js", "热搜 / RSS\n/ 种子兜底"),
    ("去重", "cleaner.js", "bigram 相似度\n并查集聚类"),
    ("打分", "scorer.js", "100 / 80 / 60 / 40\n标题优先命中"),
    ("摘要", "summarizer.js", "DeepSeek\njson_object"),
    ("推送", "pusher.js", "飞书卡片\n/ 企微 / mock"),
    ("看板", "web/", "今日 / 近三天\n筛选 + 日志"),
]
bw = Inches(1.45)
gap = Inches(0.26)
for i, (name, file_, desc) in enumerate(steps):
    cx = Inches(0.75) + (bw + gap) * i
    fill = ACCENT_L if i % 2 == 0 else RGBColor(0xE0, 0xE7, 0xFF)
    box = rect(s, cx, Inches(2.5), bw, Inches(1.55), fill=fill, radius=0.08,
               shape=MSO_SHAPE.ROUNDED_RECTANGLE, line_color=RGBColor(0xC7, 0xD2, 0xFE))
    txt(s, cx, Inches(2.66), bw, Inches(0.3), name, size=14, color=INK, bold=True, align=PP_ALIGN.CENTER)
    txt(s, cx, Inches(3.0), bw, Inches(0.25), file_, size=8.5, color=ACCENT, align=PP_ALIGN.CENTER)
    txt(s, cx, Inches(3.3), bw, Inches(0.6), desc, size=8.5, color=MUTED, align=PP_ALIGN.CENTER, line=1.25)
    if i < len(steps) - 1:
        txt(s, cx + bw + Inches(0.03), Inches(3.02), Inches(0.2), Inches(0.3), "→",
            size=13, color=RGBColor(0x94, 0xA3, 0xB8), bold=True, align=PP_ALIGN.CENTER)

arts = [
    ("raw_items.json", "采集原始条目（含 is_demo 标记）"),
    ("daily_report.json", "Top3 + 分组 + 分节 + stats"),
    ("data/reports/", "按日归档，看板取最近 3 天"),
    ("pushed_ids.json", "已推事件 id，跨天不重复推"),
]
txt(s, Inches(0.75), Inches(4.35), Inches(6), Inches(0.3), "落盘产物", size=13, color=INK, bold=True)
for i, (f, d) in enumerate(arts):
    cx = Inches(0.75)
    cy = Inches(4.75) + Inches(0.5) * i
    txt(s, cx, cy, Inches(2.6), Inches(0.3), f, size=11, color=ACCENT, bold=True)
    txt(s, cx + Inches(2.55), cy, Inches(4.2), Inches(0.3), d, size=10.5, color=MUTED)

txt(s, Inches(7.5), Inches(4.35), Inches(5), Inches(0.3), "三个关键设计", size=13, color=INK, bold=True)
keys = [
    ("永远有产出", "LLM / 信源 / 网络任一失败，都有降级路径"),
    ("去重可解释", "每条保留合并来源，能点开核对原文"),
    ("合规进流程", "不碰登录态，采集频率受限，只推私有 webhook"),
]
for i, (t, d) in enumerate(keys):
    cy = Inches(4.75) + Inches(0.62) * i
    rect(s, Inches(7.5), cy + Inches(0.07), Pt(3), Inches(0.28), fill=ACCENT)
    txt(s, Inches(7.68), cy, Inches(4.6), Inches(0.25), t, size=11.5, color=INK, bold=True)
    txt(s, Inches(7.68), cy + Inches(0.26), Inches(4.6), Inches(0.3), d, size=9.5, color=MUTED)
footer(s, 3)

# =====================================================================
# 4 看板实拍
# =====================================================================
s = new_slide()
header(s, "03  /  看板", "点一下「立即生成」，4 秒后列表刷新", "浅色单栏 + 左侧重要性色条，桌面优先、移动端自适应")

frame = rect(s, Inches(0.75), Inches(2.35), Inches(6.95), Inches(4.3), fill=WHITE, line_color=LINE)
pic(s, os.path.join(DOCS, "dashboard-top.png"), Inches(0.85), Inches(2.45), height=Inches(4.1))

notes = [
    ("Hero 总览", "AI 总摘要 ≤200 字 + Top3 置顶 + 采集/合并/收录三个数字"),
    ("筛选", "全部 / 重要 / 开票 / 官宣 / 行程 / 热点，点击即时生效"),
    ("卡片", "4px 重要性色条 + 类别标签 + 艺人标签 + 合并 N 源可展开"),
    ("角标", "每条演示数据都带「演示」，AI 生成带「以官方为准」"),
]
for i, (t, d) in enumerate(notes):
    cy = Inches(2.45) + Inches(1.05) * i
    txt(s, Inches(8.15), cy, Inches(4.45), Inches(0.3), t, size=13, color=INK, bold=True)
    txt(s, Inches(8.15), cy + Inches(0.3), Inches(4.45), Inches(0.6), d, size=10, color=MUTED, line=1.35)
footer(s, 4)

# =====================================================================
# 5 推送卡片
# =====================================================================
s = new_slide()
header(s, "04  /  出口", "同一个日报，三种出口", "飞书交互卡片 / 企微 markdown / mock 本地预览，渲染器可插拔")

rect(s, Inches(0.75), Inches(2.35), Inches(6.0), Inches(4.15), fill=WHITE, line_color=LINE)
pic(s, os.path.join(DOCS, "push-card.png"), Inches(0.85), Inches(2.45), width=Inches(5.8))

txt(s, Inches(7.1), Inches(2.4), Inches(5.4), Inches(0.3), "卡片里刻意做对的四件事", size=13, color=INK, bold=True)
points = [
    ("按艺人分节", "两位艺人 → 两个区块，粉丝只看自己关心的那一段"),
    ("Top3 置顶", "红色 ①②③ 徽标，开票类永远在最上面"),
    ("合并标注", "「合并 4 源」直接写在卡片上，不隐藏聚合动作"),
    ("固定免责", "每张卡片都带「AI 生成，以官方为准」+ 演示标注"),
]
for i, (t, d) in enumerate(points):
    cy = Inches(2.85) + Inches(0.85) * i
    rect(s, Inches(7.1), cy + Inches(0.08), Pt(3), Inches(0.32), fill=ACCENT)
    txt(s, Inches(7.28), cy, Inches(5.2), Inches(0.28), t, size=12, color=INK, bold=True)
    txt(s, Inches(7.28), cy + Inches(0.3), Inches(5.2), Inches(0.45), d, size=10, color=MUTED, line=1.35)

txt(s, Inches(0.75), Inches(6.42), Inches(11.8), Inches(0.3),
    "mock 通道：把真实格式的卡片落到本地并在看板原样渲染 —— 录屏不用拉真群，换 webhook 即真发，代码零改动。",
    size=10.5, color=ACCENT)
footer(s, 5)

# =====================================================================
# 6 决策一 去重
# =====================================================================
s = new_slide()
header(s, "05  /  决策 01", "去重：标题相等是假命题", "同一场开票，四个信源四个标题，怎么判断是同一件事")

txt(s, Inches(0.75), Inches(2.35), Inches(6.2), Inches(0.3), "算法（四步）", size=13, color=INK, bold=True)
algo = [
    ("① 归一化", "NFKC 全半角 → 小写 → 去标点/emoji/空白 → 去艺人名"),
    ("② 取特征", "字符二元组（bigram）集合，中文短标题比词粒度更稳"),
    ("③ 算相似", "max(Jaccard, 包含度)；营销号会加料，纯 Jaccard 会漏"),
    ("④ 聚类", "并查集，阈值 0.7 + 最少重叠 5 个 bigram 才合并"),
]
for i, (t, d) in enumerate(algo):
    cy = Inches(2.8) + Inches(0.78) * i
    txt(s, Inches(0.75), cy, Inches(2.0), Inches(0.3), t, size=11.5, color=ACCENT, bold=True)
    txt(s, Inches(2.7), cy, Inches(4.3), Inches(0.6), d, size=10.5, color=BODY, line=1.35)

txt(s, Inches(0.75), Inches(6.0), Inches(6.2), Inches(0.8),
    "合并规则：保留最早来源的标题与链接 + 最全正文，其余折叠成 merged_sources 可核对。\n结果：18 条原始 → 合并 5 条 → 13 条，3 组重复 100% 命中。",
    size=10.5, color=MUTED, line=1.5)

# 右侧 before/after 图
txt(s, Inches(7.4), Inches(2.35), Inches(5.2), Inches(0.3), "同一事件的 4 个信源", size=11, color=MUTED, bold=True)
srcs = ["官方微博 · 10:00", "大麦演出页 · 10:06", "粉丝后援会 · 10:32", "娱乐营销号 · 11:15"]
for i, name in enumerate(srcs):
    cy = Inches(2.72) + Inches(0.52) * i
    rect(s, Inches(7.4), cy, Inches(2.35), Inches(0.42), fill=BG, line_color=LINE, radius=0.15,
         shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    txt(s, Inches(7.52), cy + Inches(0.1), Inches(2.15), Inches(0.25), name, size=9, color=BODY)

arr = rect(s, Inches(9.85), Inches(3.35), Inches(0.6), Inches(0.42), fill=ACCENT,
           shape=MSO_SHAPE.RIGHT_ARROW)

merged = rect(s, Inches(10.6), Inches(2.9), Inches(2.1), Inches(1.35), fill=ACCENT_L,
              line_color=RGBColor(0xC7, 0xD2, 0xFE), radius=0.1, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
shape_text(merged, "1 条事件\n合并 4 源\n重要度 100", size=11, color=INK, bold=True)
txt(s, Inches(10.6), Inches(4.35), Inches(2.1), Inches(0.3), "卡片显示「合并 4 源」", size=9, color=MUTED, align=PP_ALIGN.CENTER)
footer(s, 6)

# =====================================================================
# 7 决策二 降级
# =====================================================================
s = new_slide()
header(s, "06  /  决策 02", "LLM 一定会挂，日报不能跟着挂", "把「失败」当常态来设计：正常 4.3 秒，降级 29 毫秒，都不空手而归")

# 左侧：失败清单
txt(s, Inches(0.75), Inches(2.35), Inches(5.6), Inches(0.3), "会遇到的 5 种失败", size=13, color=INK, bold=True)
fails2 = ["没配 Key / Key 失效", "请求超时（30s）", "限流 429", "返回不是合法 JSON", "字段缺失 / id 对不上"]
for i, f in enumerate(fails2):
    cy = Inches(2.8) + Inches(0.52) * i
    txt(s, Inches(0.75), cy, Inches(0.3), Inches(0.3), "·", size=16, color=RED, bold=True)
    txt(s, Inches(1.0), cy + Inches(0.02), Inches(5.0), Inches(0.3), f, size=11.5, color=BODY)

txt(s, Inches(0.75), Inches(5.65), Inches(5.6), Inches(0.3), "对应处理", size=12, color=INK, bold=True)
txt(s, Inches(0.75), Inches(5.98), Inches(5.6), Inches(0.9),
    "30s 超时 + 1 次重试 → json_object + 温度 0.3 → id 白名单校验 →\n缺失条目本地补齐 → 整体失败落本地模板（summary_ok=false）",
    size=9.5, color=MUTED, line=1.45)

# 右侧：耗时对比条
txt(s, Inches(6.9), Inches(2.35), Inches(5.7), Inches(0.3), "实测耗时（条形为非等比例示意）", size=13, color=INK, bold=True)

bar_y = Inches(2.95)
rect(s, Inches(6.9), bar_y, Inches(1.5), Inches(0.42), fill=ACCENT)
txt(s, Inches(6.9), bar_y + Inches(0.06), Inches(1.5), Inches(0.3), "4.3 s", size=12, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
txt(s, Inches(8.55), bar_y + Inches(0.06), Inches(4.0), Inches(0.3), "正常：DeepSeek 摘要（约 4.1s 是 LLM 在等）", size=10.5, color=BODY)

bar_y2 = Inches(3.7)
rect(s, Inches(6.9), bar_y2, Inches(0.28), Inches(0.42), fill=GREEN)
txt(s, Inches(7.28), bar_y2 + Inches(0.06), Inches(4.6), Inches(0.3), "29 ms · 本地模板降级（快 148 倍）", size=11, color=INK, bold=True)

txt(s, Inches(6.9), Inches(4.45), Inches(5.7), Inches(1.4),
    "关键不是「快」，是「有」：\n降级时看板标「本地降级版」、run_log 记 summary_ok=false，\n链路其余部分（采集/去重/打分/推送）完全不受影响。",
    size=11, color=BODY, line=1.55)

box = rect(s, Inches(6.9), Inches(5.85), Inches(5.7), Inches(0.75), fill=BG, line_color=LINE, radius=0.08,
           shape=MSO_SHAPE.ROUNDED_RECTANGLE)
shape_text(box, "「日报永远产得出来」是需求，不是容错分支。", size=12, color=ACCENT, bold=True)
footer(s, 7)

# =====================================================================
# 8 决策三 合规 + 信源现实
# =====================================================================
s = new_slide()
header(s, "07  /  决策 03", "合规是设计输入，不是事后补丁", "同时我必须承认：能稳定拿到的公开信源，比 PRD 里设想的少得多")

rules = [
    ("只读公开信源", "官方微博 / 公告页 / 公开榜单"),
    ("不碰登录态", "不破解、不绕过反爬、不带 cookie"),
    ("票务页不抓", "只保留开关与提示，避免踩条款"),
    ("频率受限", "采集 ≤ 1 次 / 30 分钟"),
    ("失败即降级", "回退种子样本并打「演示」角标"),
    ("只推私有", "私有 webhook，不做二次分发"),
]
for i, (t, d) in enumerate(rules):
    col = i % 2
    row = i // 2
    cx = Inches(0.75) + Inches(3.05) * col
    cy = Inches(2.4) + Inches(1.05) * row
    rect(s, cx, cy, Inches(0.12), Inches(0.75), fill=GREEN)
    txt(s, cx + Inches(0.28), cy, Inches(2.6), Inches(0.3), t, size=11.5, color=INK, bold=True)
    txt(s, cx + Inches(0.28), cy + Inches(0.3), Inches(2.6), Inches(0.45), d, size=9.5, color=MUTED, line=1.3)

# 右侧实测表
txt(s, Inches(7.15), Inches(2.35), Inches(5.4), Inches(0.3), "真实信源实测（2026-11）", size=13, color=INK, bold=True)
rows = [
    ("Bing 新闻 RSS", "已下线，返回 HTML", RED),
    ("百度新闻 RSS", "错误页，不可用", RED),
    ("RSSHub 公共实例", "503 / 超时 / DNS 失败", RED),
    ("Google News RSS", "不可达", RED),
    ("人民网娱乐 RSS", "停更于 2025-06", AMBER),
    ("微博热搜公开接口", "可用，51 条实时榜单", GREEN),
]
for i, (name, result, color) in enumerate(rows):
    cy = Inches(2.8) + Inches(0.55) * i
    rect(s, Inches(7.15), cy, Inches(5.4), Inches(0.46), fill=BG if i % 2 == 0 else WHITE, line_color=LINE)
    txt(s, Inches(7.3), cy + Inches(0.1), Inches(2.6), Inches(0.28), name, size=10.5, color=INK)
    txt(s, Inches(9.95), cy + Inches(0.1), Inches(2.5), Inches(0.28), result, size=9.5, color=color, bold=True)

txt(s, Inches(7.15), Inches(6.2), Inches(5.4), Inches(0.6),
    "结论：DATA_MODE 分 demo / live / hybrid，真实优先、种子兜底，且两者在卡片上可区分。",
    size=10, color=ACCENT, line=1.4)
footer(s, 8)

# =====================================================================
# 9 指标与验证
# =====================================================================
s = new_slide()
header(s, "08  /  指标", "所有数字都是跑出来的", "没有真实用户，所以只报工程指标 —— 不编造业务指标")

tbl_rows = [
    ("端到端耗时", "4.3 s", "HTTP /api/run，含 DeepSeek 4.1s"),
    ("无 Key 降级", "29 ms", "本地模板日报，不抛错不中断"),
    ("去重效果", "18 → 5 → 13", "3 组重复 100% 合并，可展开核对"),
    ("跨天推送去重", "new=0 / skipped=13", "第 2 次推送不重复打扰"),
    ("摘要覆盖", "13 / 13", "Top3 由 LLM 给入选理由"),
    ("定时任务", "每日 09:00", "Asia/Shanghai，日志可查"),
]
y0 = Inches(2.28)
rect(s, Inches(0.75), y0, Inches(11.83), Inches(0.42), fill=INK)
heads = ["指标", "实测", "说明"]
head_x = [0.95, 3.35, 5.85]
for i, h in enumerate(heads):
    txt(s, Inches(head_x[i]), y0 + Inches(0.09), Inches(2.3), Inches(0.28),
        h, size=10, color=WHITE, bold=True)

# 表格用形状绘制（避免 pptx 表格样式不可控）
for i, (a, b, c) in enumerate(tbl_rows):
    cy = y0 + Inches(0.42) + Inches(0.56) * i
    rect(s, Inches(0.75), cy, Inches(11.83), Inches(0.56), fill=BG if i % 2 == 0 else WHITE, line_color=LINE)
    txt(s, Inches(0.95), cy + Inches(0.14), Inches(2.3), Inches(0.3), a, size=11, color=BODY)
    txt(s, Inches(3.35), cy + Inches(0.14), Inches(2.4), Inches(0.3), b, size=11, color=ACCENT, bold=True)
    txt(s, Inches(5.85), cy + Inches(0.14), Inches(6.5), Inches(0.3), c, size=10, color=MUTED)

code = rect(s, Inches(0.75), Inches(6.15), Inches(11.83), Inches(0.6), fill=INK2, radius=0.08,
            shape=MSO_SHAPE.ROUNDED_RECTANGLE)
shape_text(code, "如何复现：node scripts/selfcheck.mjs（10 秒，不联网不调 LLM）   ·   node src/index.js pipeline --push（完整链路）",
           size=10, color=RGBColor(0xE2, 0xE8, 0xF0), align=PP_ALIGN.LEFT)
footer(s, 9)

# =====================================================================
# 10 限制与演进
# =====================================================================
s = new_slide()
header(s, "09  /  边界", "已知限制，以及下一步会怎么走", "先把边界说清楚，比被问出来好")

limits = [
    ("信源", "稳定可用的公开源只剩微博热搜；按艺人的 RSS 需要自建 RSSHub（依赖微博 cookie）或付费源"),
    ("规模", "单进程 node-cron + 本地 JSON；机器休眠会漏跑，无重试队列"),
    ("指标", "只有工程指标，没有真实用户行为数据；分级规则是关键词冷启动方案"),
]
for i, (t, d) in enumerate(limits):
    cy = Inches(2.35) + Inches(1.0) * i
    txt(s, Inches(0.75), cy, Inches(1.2), Inches(0.3), t, size=12, color=RED, bold=True)
    txt(s, Inches(2.0), cy, Inches(4.6), Inches(0.8), d, size=10, color=BODY, line=1.4)

txt(s, Inches(7.1), Inches(2.2), Inches(5.4), Inches(0.3), "如果继续做（按性价比排序）", size=13, color=INK, bold=True)
roadmap = [
    ("① 数据", "自建 RSSHub + 微博/票务授权源，替换种子"),
    ("② 质量", "用点击/忽略行为训轻量分类器，替代关键词打分"),
    ("③ 规模", "消息队列 + 数据库 + 多用户日报隔离"),
]
for i, (t, d) in enumerate(roadmap):
    cy = Inches(2.65) + Inches(0.95) * i
    chip = rect(s, Inches(7.1), cy, Inches(0.85), Inches(0.42), fill=ACCENT, radius=0.2,
                shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    shape_text(chip, t, size=9.5, color=WHITE, bold=True)
    txt(s, Inches(8.1), cy + Inches(0.02), Inches(4.4), Inches(0.5), d, size=10, color=BODY, line=1.3)

rect(s, Inches(0.75), Inches(5.55), Inches(11.83), Pt(1), fill=LINE)
txt(s, Inches(0.75), Inches(5.75), Inches(11.8), Inches(0.9),
    "这个 Demo 证明的不是「上线了一个产品」，而是：拿到一个模糊需求后，能在一天里把它拆成\n可运行链路、把失败路径想全、把不确定的数据源如实标注出来。",
    size=14, color=INK, bold=True, line=1.6)
txt(s, Inches(0.75), Inches(6.55), Inches(11), Inches(0.3),
    "演示数据为虚构；艺人姓名仅用于贴近真实场景。", size=9, color=AMBER)
footer(s, 10)

out = os.path.join(HERE, "面试演示.pptx")
prs.save(out)
print("saved:", out, "slides:", len(prs.slides))

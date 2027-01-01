#!/usr/bin/env python3
"""生成官网社交分享图 og-image.png（1200x630）。

【为什么重做】旧图是 2026-11-06 生成的，版本号还写着 v291 / 4.74.10，
线上早就是 v340 —— 别人把官网分享到微信/QQ 时，卡片上是个半年前的版本号，
一眼就觉得项目没人维护。文案里还写着「完全开源免费」，而项目从未开源，
属于不实宣传，必须去掉。

【设计】沿用官网深色主题（#05070d + 青色 #22d3ee），左边文案、右边真实
App 截图（verify-v262-1-home.png），图标用真实 APP 图标。

【坑】在 RGBA 图上用 ImageDraw 画半透明色是「像素替换」而不是「混合」，
画出来会是一块实心白。所以所有半透明元素都先算好与底色混合后的 RGB
再画（见 blend()）。

【输出】1200x630 PNG，量化到 256 色，目标 < 60KB。
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SITE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(SITE, "og-image.png")
APP_ICON = os.path.join(SITE, "icon.png")

W, H = 1200, 630
BG = (5, 7, 13)
ACCENT = (34, 211, 238)
ACCENT2 = (56, 189, 248)
INK = (238, 244, 255)
INK2 = (170, 187, 212)
MUTED = (123, 139, 166)

FONT_REG = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"


def font(path, size):
    return ImageFont.truetype(path, size, index=0)


def blend(fg, alpha, bg):
    """把带 alpha 的前景色与不透明底色混合，返回纯 RGB。

    RGBA 图上 ImageDraw 直接画 (r,g,b,a) 是像素替换（a 会被丢掉），
    深色底上会画出实心块。所有半透明元素必须先混成 RGB。
    """
    return tuple(int(fg[i] * alpha + bg[i] * (1 - alpha)) for i in range(3))


def vgrad(size, c1, c2):
    w, h = size
    g = Image.new("RGB", (1, h))
    d = ImageDraw.Draw(g)
    for y in range(h):
        t = y / max(1, h - 1)
        d.point((0, y), fill=(
            int(c1[0] + (c2[0] - c1[0]) * t),
            int(c1[1] + (c2[1] - c1[1]) * t),
            int(c1[2] + (c2[2] - c1[2]) * t),
        ))
    return g.resize((w, h), Image.BILINEAR)


def radial_glow(size, center, radius, color, strength=0.30):
    """径向柔光斑，叠在底图上做氛围。返回 RGBA。"""
    w, h = size
    layer = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 48
    for i in range(steps, 0, -1):
        r = radius * i / steps
        a = (1 - i / steps) ** 2 * strength
        c = tuple(int(v * a) for v in color)
        d.ellipse([center[0] - r, center[1] - r, center[0] + r, center[1] + r], fill=c)
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.08))
    return layer.convert("RGBA")


def rounded_mask(size, radius):
    m = Image.new("L", (size[0] * 4, size[1] * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle(
        [0, 0, size[0] * 4 - 1, size[1] * 4 - 1], radius=radius * 4, fill=255)
    return m.resize(size, Image.LANCZOS)


def draw_icon(d, kind, cx, cy, color):
    """在 (cx, cy) 处画一个 14x14 的小图标。

    每个功能用不同形状 —— 六个一模一样的圆点既不好看也认不出是什么功能。
    """
    w = 2.0
    if kind == "lock":       # 车锁
        d.rounded_rectangle([cx - 6, cy - 2, cx + 6, cy + 7], radius=2,
                            outline=color, width=int(w))
        d.arc([cx - 4, cy - 8, cx + 4, cy + 2], 180, 360, fill=color, width=int(w))
    elif kind == "ac":       # 雪花 / 空调
        for ang in (0, 60, 120):
            import math
            rad = math.radians(ang)
            dx, dy = math.cos(rad) * 7, math.sin(rad) * 7
            d.line([cx - dx, cy - dy, cx + dx, cy + dy], fill=color, width=int(w))
    elif kind == "bolt":     # 充电闪电
        d.line([(cx + 2, cy - 8), (cx - 4, cy + 1), (cx + 1, cy + 1),
                (cx - 2, cy + 8), (cx + 5, cy - 2), (cx, cy - 2)],
               fill=color, width=int(w), joint="curve")
    elif kind == "pin":      # 定位
        d.ellipse([cx - 6, cy - 8, cx + 6, cy + 4], outline=color, width=int(w))
        d.line([cx, cy + 4, cx, cy + 8], fill=color, width=int(w))
        d.ellipse([cx - 2, cy - 4, cx + 2, cy], fill=color)
    elif kind == "chart":    # 柱状图
        d.line([cx - 7, cy - 7, cx - 7, cy + 7], fill=color, width=int(w))
        d.line([cx - 7, cy + 7, cx + 7, cy + 7], fill=color, width=int(w))
        for i, h in enumerate((5, 9, 6)):
            bx = cx - 3 + i * 5
            d.line([bx, cy + 7, bx, cy + 7 - h], fill=color, width=int(w))
    elif kind == "bluetooth":  # 蓝牙
        d.line([cx, cy - 8, cx + 5, cy - 3], fill=color, width=int(w))
        d.line([cx + 5, cy - 3, cx, cy + 2], fill=color, width=int(w))
        d.line([cx, cy + 2, cx + 5, cy + 7], fill=color, width=int(w))
        d.line([cx, cy - 8, cx, cy + 8], fill=color, width=int(w))
        d.line([cx - 4, cy - 4, cx + 5, cy + 3], fill=color, width=int(w))
        d.line([cx - 4, cy + 4, cx + 5, cy - 3], fill=color, width=int(w))


def main():
    base = vgrad((W, H), (5, 7, 13), (10, 15, 26)).convert("RGBA")

    # 氛围光：左上青色、右下蓝
    base = Image.alpha_composite(base, radial_glow((W, H), (180, 90), 520, (34, 211, 238), 0.22))
    base = Image.alpha_composite(base, radial_glow((W, H), (1080, 560), 460, (56, 189, 248), 0.16))

    # 细网格纹理，避免大块纯色显得廉价
    grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 40):
        gd.line([(x, 0), (x, H)], fill=(255, 255, 255, 8), width=1)
    for y in range(0, H, 40):
        gd.line([(0, y), (W, y)], fill=(255, 255, 255, 8), width=1)
    base = Image.alpha_composite(base, grid)

    d = ImageDraw.Draw(base)

    # ---------- 右侧：功能卡片（不使用实机截图） ----------
    # 此前这里放的是实机截图（平板横屏），放进 1200x630 的分享图里
    # 信息糊成一片、观感也一般。改成「功能宫格」：直接讲这个 App 能干什么，
    # 分享出去一眼就知道是什么东西。
    cx0, cy0, cw, ch = 700, 92, 428, 452
    card_bg = base.crop((cx0, cy0, cx0 + cw, cy0 + ch)).convert("RGB")
    panel_fill = blend((255, 255, 255), 0.035, card_bg.getpixel((cw // 2, 2)))
    panel_line = blend((255, 255, 255), 0.14, card_bg.getpixel((2, 2)))
    d.rounded_rectangle([cx0, cy0, cx0 + cw, cy0 + ch], radius=22,
                        fill=panel_fill, outline=panel_line, width=1)

    d.text((cx0 + 26, cy0 + 28), "能做什么", font=font(FONT_BOLD, 21), fill=INK)
    d.text((cx0 + 26, cy0 + 58), "六件每天都会用到的事",
           font=font(FONT_REG, 14), fill=MUTED)

    ICONS = {
        "锁车 / 解锁": "lock", "空调": "ac", "充电管理": "bolt",
        "位置找车": "pin", "能耗统计": "chart", "蓝牙钥匙": "bluetooth",
    }
    items = [
        ("锁车 / 解锁", "远程控车"),
        ("空调", "远程开关"),
        ("充电管理", "预约错峰"),
        ("位置找车", "一键导航"),
        ("能耗统计", "日 / 月 / 年"),
        ("蓝牙钥匙", "免开关连接"),
    ]
    gx, gy = cx0 + 26, cy0 + 96
    cw2, ch2 = (cw - 52 - 14) // 2, 92
    for i, (name, desc) in enumerate(items):
        x = gx + (i % 2) * (cw2 + 14)
        y = gy + (i // 2) * (ch2 + 12)
        cell_bg = base.crop((x, y, x + cw2, y + ch2)).convert("RGB")
        cf = blend((255, 255, 255), 0.045, cell_bg.getpixel((cw2 // 2, 2)))
        cl = blend((255, 255, 255), 0.10, cell_bg.getpixel((2, 2)))
        d.rounded_rectangle([x, y, x + cw2, y + ch2], radius=14, fill=cf, outline=cl, width=1)
        # 左侧小图标块 + 各自的图标形状
        d.rounded_rectangle([x + 14, y + 14, x + 50, y + 50], radius=11,
                            fill=blend(ACCENT, 0.16, cell_bg.getpixel((20, 20))))
        draw_icon(d, ICONS[name], x + 32, y + 32, ACCENT)
        d.text((x + 64, y + 22), name, font=font(FONT_BOLD, 17), fill=INK)
        d.text((x + 64, y + 47), desc, font=font(FONT_REG, 13), fill=MUTED)

    # 版本徽标：青色实底 + 深色字，压在卡片右上角
    badge = Image.new("RGBA", (108, 36), (0, 0, 0, 0))
    bd = ImageDraw.Draw(badge)
    bd.rounded_rectangle([0, 0, 107, 35], radius=18, fill=ACCENT + (240,))
    badge = badge.filter(ImageFilter.GaussianBlur(0.4))
    bd = ImageDraw.Draw(badge)
    # 动态取线上正式版号；取不到则显示平台标签，避免写死旧版本号
    ver_label = "Android·iOS"
    try:
        import urllib.request as _ur
        _req = _ur.Request("https://wulingchekong.ccwu.cc/update.json", headers={"User-Agent": "Mozilla/5.0"})
        import json as _json
        _vc = _json.loads(_ur.urlopen(_req, timeout=8).read().decode()).get("versionCode")
        if _vc:
            ver_label = "v" + str(_vc)
    except Exception:
        pass
    _fsz = 16 if len(ver_label) <= 6 else 14
    bd.text((54, 18), ver_label, font=font(FONT_BOLD, _fsz), fill=(4, 20, 28), anchor="mm")
    base.alpha_composite(badge, (cx0 + cw - 108 - 22, cy0 + 18))

    # ---------- 左侧：文案 ----------
    lx = 72

    # APP 图标
    icon = Image.open(APP_ICON).convert("RGBA").resize((84, 84), Image.LANCZOS)
    mask = Image.new("L", (84 * 4, 84 * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, 84 * 4 - 1, 84 * 4 - 1], radius=int(84 * 4 * 0.22), fill=255)
    icon.putalpha(mask.resize((84, 84), Image.LANCZOS))
    base.alpha_composite(icon, (lx, 74))
    d = ImageDraw.Draw(base)
    d.text((lx + 104, 92), "五菱车控", font=font(FONT_BOLD, 30), fill=INK)
    d.text((lx + 104, 130), "车辆远程助手", font=font(FONT_REG, 17), fill=INK2)

    # 主标题
    d.text((lx, 208), "把整台车装进手机里", font=font(FONT_BOLD, 52), fill=INK)
    d.text((lx, 278), "五菱 / 宝骏 远程控车客户端", font=font(FONT_REG, 26), fill=ACCENT)

    # 三个卖点胶囊（描边 + 极淡底色，均与底色混合后绘制）
    chips = ["免费无广告", "凭据仅存本机", "安装包可校验"]
    cx = lx
    chip_font = font(FONT_REG, 19)
    for c in chips:
        w = int(d.textlength(c, font=chip_font)) + 40
        chip_bg = base.crop((cx, 336, cx + w, 380)).convert("RGB")
        fill_c = blend((255, 255, 255), 0.05, chip_bg.getpixel((w // 2, 22)))
        line_c = blend((255, 255, 255), 0.22, chip_bg.getpixel((2, 22)))
        d.rounded_rectangle([cx, 336, cx + w, 380], radius=22, fill=fill_c, outline=line_c, width=1)
        d.text((cx + 20, 358), c, font=chip_font, fill=INK2, anchor="lm")
        cx += w + 14

    # 网址
    d.text((lx, 424), "wulingchekong.ccwu.cc", font=font(FONT_BOLD, 22), fill=ACCENT2)

    # 底部说明：如实标注，不写「开源」（项目从未公开源码）
    d.text((lx, 566), "第三方客户端 · 与上汽通用五菱无关联",
           font=font(FONT_REG, 16), fill=(100, 115, 140))

    # ---------- 输出与压缩 ----------
    out = base.convert("RGB")
    out.save(OUT, "PNG", optimize=True)
    raw = os.path.getsize(OUT)
    q = out.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    q.save(OUT, "PNG", optimize=True)
    print(f"og-image.png  {raw/1024:.1f}KB -> {os.path.getsize(OUT)/1024:.1f}KB  {q.size}")


if __name__ == "__main__":
    main()

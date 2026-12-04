"""把无头浏览器直出的截图，做成 README 级别的展示图。

做四件事：
  1. 圆角（跟界面里的 rounded-xl 对齐）
  2. 柔和投影（大模糊 + 正下方偏移，模拟浮起来）
  3. 深色对角渐变背景 + 中心微光
  4. 四周留白，2x 采集后降采样，保证 Retina 清晰

用法：
  python scripts/polish-shots.py
输入：.shots-raw/*@2x.png
输出：docs/images/*.png
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / ".shots-raw"
DST = ROOT / "docs" / "images"

# 背景渐变的两端（跟应用的 ink-950 / ink-700 同一色系）
BG_TOP = (38, 50, 70)
BG_BOTTOM = (12, 16, 23)
GLOW = (79, 156, 249)  # accent


def vertical_gradient(w: int, h: int, top, bottom) -> Image.Image:
    grad = Image.new("RGB", (1, h))
    px = grad.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px[0, y] = (
            round(top[0] + (bottom[0] - top[0]) * t),
            round(top[1] + (bottom[1] - top[1]) * t),
            round(top[2] + (bottom[2] - top[2]) * t),
        )
    return grad.resize((w, h), Image.BILINEAR)


def rounded_mask(size, radius: int) -> Image.Image:
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    return mask


def polish(src_path: Path, out_path: Path, *, pad: int, radius: int, scale_down: int = 2,
           glow: bool = True) -> None:
    shot = Image.open(src_path).convert("RGBA")
    w, h = shot.size

    # 1) 圆角
    mask = rounded_mask((w, h), radius * scale_down)
    shot.putalpha(mask)

    # 2) 画布 = 图 + 上下左右留白
    canvas_w = w + pad * 2
    canvas_h = h + pad * 2
    canvas = vertical_gradient(canvas_w, canvas_h, BG_TOP, BG_BOTTOM).convert("RGBA")

    # 3) 中心微光（很淡的一团，避免纯色背景发死）
    if glow:
        halo = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        gd = ImageDraw.Draw(halo)
        r = int(min(canvas_w, canvas_h) * 0.55)
        cx, cy = canvas_w // 2, int(canvas_h * 0.42)
        gd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GLOW + (60,))
        canvas = Image.alpha_composite(canvas, halo.filter(ImageFilter.GaussianBlur(r // 3)))

    # 4) 投影：先画一块深色圆角矩形再模糊
    shadow = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    offset = 10 * scale_down
    sd.rounded_rectangle(
        [pad, pad + offset, pad + w, pad + h + offset],
        radius=radius * scale_down,
        fill=(0, 0, 0, 210),
    )
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(18 * scale_down)))

    # 5) 贴主体 + 一圈极淡描边，避免深色背景上边缘糊掉
    canvas.alpha_composite(shot, (pad, pad))
    edge = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    ImageDraw.Draw(edge).rounded_rectangle(
        [pad, pad, pad + w - 1, pad + h - 1],
        radius=radius * scale_down,
        outline=(148, 178, 214, 60),
        width=2,
    )
    canvas = Image.alpha_composite(canvas, edge)

    # 6) 降采样到 1x，兼顾清晰与体积
    if scale_down > 1:
        canvas = canvas.resize((canvas_w // scale_down, canvas_h // scale_down), Image.LANCZOS)

    canvas.convert("RGB").save(out_path, "PNG", optimize=True)
    kb = out_path.stat().st_size / 1024
    print(f"  {out_path.name:20s} {canvas.size[0]}x{canvas.size[1]}  {kb:.0f} KB")


def main() -> None:
    DST.mkdir(parents=True, exist_ok=True)
    jobs = [
        # 源文件            输出名            留白  圆角
        ("today@2x.png", "today.png", 90, 12, True),
        ("drawer@2x.png", "drawer.png", 90, 12, True),
        ("mobile@2x.png", "drawer-mobile.png", 64, 12, True),
        ("lock@2x.png", "lock.png", 64, 12, True),
    ]
    print("精修截图：")
    for src, out, pad, radius, glow in jobs:
        sp = SRC / src
        if not sp.exists():
            print(f"  跳过（缺文件）：{src}")
            continue
        polish(sp, DST / out, pad=pad, radius=radius, glow=glow)

    # 手机端另外复制一份移动版（README 里两处引用不同名字）
    m = DST / "drawer-mobile.png"
    if m.exists():
        m.replace(DST / "drawer-mobile.png")  # 原地，无需重命名


if __name__ == "__main__":
    main()
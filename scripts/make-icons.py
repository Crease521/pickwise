"""生成 PickWise 的应用图标。

设计沿用网页 favicon：墨绿底 + 白色对勾（对勾 = "挑明白了"）。
用法：python scripts/make-icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
BRANDING = ROOT / "assets/branding"

TEAL = (14, 124, 102, 255)
WHITE = (255, 255, 255, 255)

DENSITIES = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}


def draw_check(draw: ImageDraw.ImageDraw, size: int, scale: float = 1.0) -> None:
    """在 size×size 画布中央画一个白色对勾，scale 控制占画布的比例。"""
    def pt(x: float, y: float) -> tuple[float, float]:
        # 以中心为原点按 scale 缩放
        return (size / 2 + (x - 0.5) * size * scale, size / 2 + (y - 0.5) * size * scale)

    width = max(2, int(size * 0.085 * scale))
    points = [pt(0.272, 0.512), pt(0.435, 0.672), pt(0.728, 0.352)]
    draw.line(points, fill=WHITE, width=width, joint="curve")
    # line 的拐角是直角，手动补圆头，否则看起来是断的
    r = width / 2
    for x, y in (points[0], points[-1]):
        draw.ellipse((x - r, y - r, x + r, y + r), fill=WHITE)


def square_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(
        (0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * 0.22), fill=TEAL
    )
    draw_check(d, size * 4)
    return img.resize((size, size), Image.LANCZOS)


def round_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=TEAL)
    draw_check(d, size * 4, scale=0.86)
    return img.resize((size, size), Image.LANCZOS)


def foreground(size: int) -> Image.Image:
    """自适应图标前景：透明画布，对勾只占中间约 34%（自适应图标安全区是 66%）。"""
    img = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    draw_check(d, size * 4, scale=0.42)
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    BRANDING.mkdir(parents=True, exist_ok=True)
    for density, factor in DENSITIES.items():
        out = RES / f"mipmap-{density}"
        out.mkdir(parents=True, exist_ok=True)
        base = int(48 * factor)
        square_icon(base).save(out / "ic_launcher.png")
        round_icon(base).save(out / "ic_launcher_round.png")
        foreground(int(108 * factor)).save(out / "ic_launcher_foreground.png")
        print(f"  {density}: {base}px")

    square_icon(512).save(BRANDING / "store-icon-512.png")
    square_icon(1024).save(BRANDING / "icon-1024.png")
    print("商店图标: assets/branding/store-icon-512.png")


if __name__ == "__main__":
    main()

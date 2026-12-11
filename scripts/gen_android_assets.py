"""Generate Android launcher icons and splash screens for TRAFFICMIND AI.

Draws the brand mark (orange + off-white arcs with an amber dot) from the
favicon geometry, at every density Android needs. Run from the project root:

    python scripts/gen_android_assets.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "app" / "src" / "main" / "res"

BG = (20, 21, 25, 255)  # #141519
SPLASH_BG = (16, 17, 20, 255)  # #101114
ORANGE = (255, 107, 44, 255)  # #FF6B2C
CREAM = (247, 245, 242, 255)  # #F7F5F2
AMBER = (255, 178, 77, 255)  # #FFB24D

SS = 4  # supersampling factor


def draw_mark(size: int, scale: float = 1.0) -> Image.Image:
    """Transparent square image with the logo mark centred at `scale` of size."""
    px = size * SS
    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    unit = px / 64.0 * scale
    off = (px - 64 * unit) / 2

    def p(x, y):
        return (off + x * unit, off + y * unit)

    stroke = max(1, round(7 * unit))
    # Outer orange arc: circle centre (44,46) r=26, from 180deg to 270deg.
    d.arc([*p(18, 20), *p(70, 72)], start=180, end=270, fill=ORANGE, width=stroke)
    # Inner cream arc: circle centre (46,46) r=16.
    d.arc([*p(30, 30), *p(62, 62)], start=180, end=270, fill=CREAM, width=stroke)
    # Amber dot at (46,20) r=5.
    d.ellipse([*p(41, 15), *p(51, 25)], fill=AMBER)

    return img.resize((size, size), Image.LANCZOS)


def rounded_icon(size: int) -> Image.Image:
    px = size * SS
    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, px - 1, px - 1], radius=round(px * 0.22), fill=BG)
    img = img.resize((size, size), Image.LANCZOS)
    img.alpha_composite(draw_mark(size, 0.72))
    return img


def circle_icon(size: int) -> Image.Image:
    px = size * SS
    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([0, 0, px - 1, px - 1], fill=BG)
    img = img.resize((size, size), Image.LANCZOS)
    img.alpha_composite(draw_mark(size, 0.68))
    return img


def splash(width: int, height: int) -> Image.Image:
    img = Image.new("RGB", (width, height), SPLASH_BG)
    mark_size = int(min(width, height) * 0.26)
    mark = draw_mark(mark_size, 1.0)
    img.paste(mark, ((width - mark_size) // 2, (height - mark_size) // 2), mark)
    return img


DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}

SPLASH_SIZES = {
    "mdpi": (320, 480),
    "hdpi": (480, 800),
    "xhdpi": (720, 1280),
    "xxhdpi": (960, 1600),
    "xxxhdpi": (1280, 1920),
}


def main() -> None:
    for density, factor in DENSITIES.items():
        folder = RES / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        legacy = round(48 * factor)
        rounded_icon(legacy).save(folder / "ic_launcher.png")
        circle_icon(legacy).save(folder / "ic_launcher_round.png")
        # Adaptive foreground: 108dp canvas, mark inside the 66dp safe zone.
        fg = round(108 * factor)
        draw_mark(fg, 0.60).save(folder / "ic_launcher_foreground.png")

    for density, (w, h) in SPLASH_SIZES.items():
        for orientation, size in (("port", (w, h)), ("land", (h, w))):
            folder = RES / f"drawable-{orientation}-{density}"
            folder.mkdir(parents=True, exist_ok=True)
            splash(*size).save(folder / "splash.png")

    splash(480, 320).save(RES / "drawable" / "splash.png")
    print("Android icons and splash screens generated.")


if __name__ == "__main__":
    main()

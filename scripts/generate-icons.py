#!/usr/bin/env python3
"""Regenerates the favicon and app icons from public/logo.png (the transparent Zilzal Off Road logo).

    python3 scripts/generate-icons.py        # needs Pillow:  pip install pillow

Writes:  src/app/favicon.ico, src/app/icon.png, src/app/apple-icon.png,
         public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png,
         public/logo-body.png   (transparent logo for the sidebar, login and print sheet)
         public/og-image.jpg    (1200x630 preview shown when the link is shared in chat apps)
The wide logo is cropped to its body (mountain + lettering), its ragged left/right edges are faded out,
and it is centred on the app's dark brand colour so it reads well at small sizes.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
LOGO = Image.open(ROOT / "public" / "logo.png").convert("RGBA")
BG = (12, 10, 9, 255)            # #0c0a09, the app's dark colour
CROP = (165, 62, 800, 436)       # the part of the logo worth keeping (drops most of the tire tracks)
FADE = 36                        # pixels over which the cut edges fade out


def body() -> Image.Image:
    logo = LOGO.crop(CROP)
    alpha = logo.getchannel("A")
    w, h = logo.size
    ramp = Image.new("L", (w, h), 255)
    px = ramp.load()
    for x in range(w):
        f = min(1.0, x / FADE, (w - 1 - x) / FADE)
        for y in range(h):
            px[x, y] = int(255 * f)
    out = logo.copy()
    out.putalpha(Image.composite(Image.new("L", (w, h), 0), alpha, Image.eval(ramp, lambda v: 255 - v)))
    return out


def icon(size: int, pad: float) -> Image.Image:
    logo = body()
    canvas = Image.new("RGBA", (size, size), BG)
    box = int(size * (1 - 2 * pad))
    scale = min(box / logo.width, box / logo.height)
    resized = logo.resize((max(1, round(logo.width * scale)), max(1, round(logo.height * scale))), Image.LANCZOS)
    canvas.alpha_composite(resized, ((size - resized.width) // 2, (size - resized.height) // 2))
    return canvas.convert("RGB")


def og_image() -> Image.Image:
    w, h = 1200, 630
    canvas = Image.new("RGBA", (w, h), BG)
    logo = body()
    scale = min(w * 0.78 / logo.width, h * 0.78 / logo.height)
    resized = logo.resize((round(logo.width * scale), round(logo.height * scale)), Image.LANCZOS)
    canvas.alpha_composite(resized, ((w - resized.width) // 2, (h - resized.height) // 2))
    return canvas.convert("RGB")


def main() -> None:
    icon(512, 0.05).save(ROOT / "src/app/icon.png", optimize=True)
    icon(180, 0.05).save(ROOT / "src/app/apple-icon.png", optimize=True)
    icon(192, 0.05).save(ROOT / "public/icon-192.png", optimize=True)
    icon(512, 0.05).save(ROOT / "public/icon-512.png", optimize=True)
    icon(512, 0.17).save(ROOT / "public/icon-maskable-512.png", optimize=True)   # extra margin: Android may crop to a circle
    icon(256, 0.04).save(ROOT / "src/app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    body().save(ROOT / "public/logo-body.png", optimize=True)
    og_image().save(ROOT / "public/og-image.jpg", quality=88, optimize=True, progressive=True)
    print("icons written")


if __name__ == "__main__":
    main()

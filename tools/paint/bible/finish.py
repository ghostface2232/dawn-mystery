"""Finish native PNGs and verify spot inks. Run from the project root."""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps


ASSETS = Path("public/assets/bible")
PROMPTS = json.loads(Path("tools/paint/bible/prompts.json").read_text(encoding="utf8"))
SPOTS = {"amber": (255, 180, 0), "cyan": (0, 212, 255), "crimson": (255, 0, 55)}
ALLOWED = {
    "landing": "amber", "workers": "amber", "stern": "amber",
    "lounge": "cyan", "phone": "cyan", "cabin": "crimson",
}


def finish(path, name):
    with Image.open(path) as source:
        alpha = source.convert("RGBA").getchannel("A") if name in PROMPTS["transparent"] else None
        color = source.convert("RGB")
        rgb = np.asarray(color, dtype=np.int32)
        gray = np.asarray(color.convert("L"))
    result = np.repeat(gray[..., None], 3, axis=2)
    if name in ALLOWED:
        ink = np.array(SPOTS[ALLOWED[name]])
        low = rgb.min(axis=2)
        span = rgb.max(axis=2) - low
        projected = low[..., None] + (span[..., None] * ink + 127) // 255
        difference = np.abs(projected - rgb).max(axis=2)
        selected = (span >= 9) & (difference <= 0.48 * span)
        if name == "phone":
            selected &= span >= 25
        if name in {"stern", "workers", "landing"}:
            selected &= span > 30
        if name == "workers":
            bands = np.zeros_like(selected)
            bands[191:362, 967:1110] = True
            bands[258:279, 1534:1672] = True
            selected &= bands
        result[selected] = projected[selected]
    output = Image.fromarray(result)
    if alpha is not None:
        output.putalpha(alpha)
    if name in {"file", "file-turn"}:
        if output.size != (1692, 930):
            raise ValueError("Re-measure the file framing for this generation")
        output = output.crop((60, 25, 1620, 880))
    output.save(ASSETS / path.name)


def verify():
    for name in PROMPTS["subjects"]:
        with Image.open(ASSETS / f"{name}.png") as image:
            rgb = np.asarray(image.convert("RGB"), dtype=np.int32)
            if name in PROMPTS["transparent"]:
                low, high = image.getchannel("A").getextrema()
                if low != 0 or high < 250:
                    raise ValueError(f"{name}: missing cutout or solid body")
        minimum = rgb.min(axis=2)
        span = rgb.max(axis=2) - minimum
        inked = span > 0
        if name in ALLOWED:
            ink = np.array(SPOTS[ALLOWED[name]])
            expected = minimum[..., None] + (span[..., None] * ink + 127) // 255
            if not np.array_equal(rgb, expected) or not inked.any():
                raise ValueError(f"{name}: incorrect spot ink")
        elif inked.any():
            raise ValueError(f"{name}: unexpected chroma")
        print(f"{name:10} {rgb.shape[1]} x {rgb.shape[0]}, {inked.sum()} spot pixels")


def board():
    pairs = [(0, "cabin", "Cabin 301"), (1, "lounge", "Glass lounge"), (2, "office", "Purser's desk"),
             (3, "stern", "Stern walkway"), (4, "landing", "Life-jacket lockers"),
             (0, "dorm", "Passenger dorm"), (1, "cast", "Seo Yujin and Jung Mansu"),
             (3, "workers", "Kang Taeo and Lee Jun")]
    sheet = Image.new("RGB", (1976, 100 + 640 * len(pairs)), "#171717")
    draw = ImageDraw.Draw(sheet)
    title = ImageFont.truetype("arialbd.ttf", 38)
    label = ImageFont.truetype("arial.ttf", 27)
    draw.text((20, 20), "Original reference", font=title, fill="white")
    draw.text((998, 20), "Style lock", font=title, fill="white")
    for index, (ref_index, name, description) in enumerate(pairs):
        top = 92 + 640 * index
        for x, path in [(20, PROMPTS["references"][ref_index]), (998, ASSETS / f"{name}.png")]:
            with Image.open(path) as original:
                panel = ImageOps.contain(original, (958, 580), Image.Resampling.LANCZOS)
            sheet.paste(panel, (x + (958 - panel.width) // 2, top + (580 - panel.height) // 2))
        draw.text((20, top + 585), Path(PROMPTS["references"][ref_index]).stem, font=label, fill="#d9d9d9")
        draw.text((998, top + 585), description, font=label, fill="#d9d9d9")
    sheet.save(ASSETS / "comparison.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Directory containing unprocessed named generations")
    parser.add_argument("--board", action="store_true")
    parser.add_argument("--illustrations-only", action="store_true", help="Finish only locations and character sheets")
    args = parser.parse_args()
    if args.source:
        keys = ("cast", "workers", "cabin", "lounge", "landing", "dorm", "stern") if args.illustrations_only else PROMPTS["subjects"]
        for key in keys:
            finish(args.source / f"{key}.png", key)
    verify()
    if args.board:
        board()

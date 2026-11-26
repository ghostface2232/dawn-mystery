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
        if name == "stern":
            rows, columns = np.ogrid[:color.height, :color.width]
            selected &= (rows >= 318) & (rows < 413) & (columns >= 1203) & (columns < 1281)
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
    pairs = [("cabin", "Cabin 301"), ("lounge", "Glass lounge"), ("office", "Purser's desk"),
             ("stern", "Stern walkway"), ("landing", "Steelwork and reflective tabs")]
    sheet = Image.new("RGB", (1976, 3300), "#171717")
    draw = ImageDraw.Draw(sheet)
    title = ImageFont.truetype("arialbd.ttf", 38)
    label = ImageFont.truetype("arial.ttf", 27)
    draw.text((20, 20), "Original reference", font=title, fill="white")
    draw.text((998, 20), "Style lock", font=title, fill="white")
    for index, (name, description) in enumerate(pairs):
        top = 92 + 640 * index
        for x, path in [(20, PROMPTS["references"][index]), (998, ASSETS / f"{name}.png")]:
            with Image.open(path) as original:
                panel = ImageOps.contain(original, (958, 580), Image.Resampling.LANCZOS)
            sheet.paste(panel, (x + (958 - panel.width) // 2, top + (580 - panel.height) // 2))
        draw.text((20, top + 585), Path(PROMPTS["references"][index]).stem, font=label, fill="#d9d9d9")
        draw.text((998, top + 585), description, font=label, fill="#d9d9d9")
    sheet.save(ASSETS / "comparison.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Directory containing unprocessed named generations")
    parser.add_argument("--board", action="store_true")
    args = parser.parse_args()
    if args.source:
        for key in PROMPTS["subjects"]:
            finish(args.source / f"{key}.png", key)
    verify()
    if args.board:
        board()

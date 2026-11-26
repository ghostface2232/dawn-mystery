"""Prepare generated WebP masters from prompts.json for the painted overlay.

Run once on the raw generations. The first argument names the master directory.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageOps
from scipy.ndimage import binary_propagation

source = Path(sys.argv[1])
output = Path("public/assets/ui")
output.mkdir(parents=True, exist_ok=True)

for name in ("jung", "seo", "moon", "lee", "yoon", "kang"):
    sheet = Image.open(source / f"{name}.webp").convert("RGBA")
    width, height = sheet.size
    for row in range(2):
        for col in range(3):
            box = (col * width // 3, row * height // 2,
                   (col + 1) * width // 3, (row + 1) * height // 2)
            cell = np.array(sheet.crop(box))
            near_black = cell[:, :, :3].max(axis=2) < 22
            boundary = np.zeros_like(near_black)
            boundary[[0, -1], :] = True
            boundary[:, [0, -1]] = True
            outside = binary_propagation(boundary & near_black, mask=near_black)
            cell[outside, 3] = 0
            sheet.paste(Image.fromarray(cell), box[:2])
    sheet.save(output / f"{name}.webp", quality=93)

for atlas, names in (
    ("feeds", ("cam-1", "cam-2", "cam-3", "cam-4")),
    ("rooms", ("lounge", "corridor", "vehicle", "cabin")),
    ("endings", ("perfect", "insufficient", "misidentification", "timeout")),
):
    sheet = Image.open(source / f"{atlas}.webp")
    width, height = sheet.size
    for index, name in enumerate(names):
        x = (index % 2) * width // 2
        y = (index // 2) * height // 2
        cell = sheet.crop((x, y, x + width // 2, y + height // 2))
        ImageOps.grayscale(cell).save(output / f"{name}.webp", quality=94)


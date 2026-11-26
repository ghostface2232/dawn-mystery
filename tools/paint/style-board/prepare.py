"""Finish native RGB plates from a source folder, then typeset the comparison."""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


SUBJECTS = {
    "lounge": "유리 라운지",
    "landing": "2층 계단참",
    "desk": "사무장실",
    "cast": "서유진 · 정만수",
}

# RGB endpoints for the three spot inks. Preserve the generated chroma amount.
SPOTS = {
    "lounge": (0, 212, 255),
    "cast": (0, 212, 255),
    "landing": (255, 180, 0),
    "desk": (255, 0, 55),
}


def finish(source, subject):
    image = Image.open(source).convert("RGB")
    rgb = np.asarray(image, dtype=float)
    red, green, blue = rgb.transpose(2, 0, 1)
    if subject == "landing":
        mask = (red > blue + 18) & (green > blue + 14)
    elif subject == "desk":
        mask = (red > green + 16) & (red > blue + 16)
    else:
        mask = (green > red + 12) & (blue > red + 12)
    gray = np.asarray(image.convert("L"), dtype=float)[..., None]
    low = rgb.min(axis=2, keepdims=True)
    span = rgb.max(axis=2, keepdims=True) - low
    spot = low + span * np.array(SPOTS[subject]) / 255
    return Image.fromarray(np.where(mask[..., None], spot, gray).round().astype("uint8"))


def build(source, destination):
    destination.mkdir(parents=True, exist_ok=True)
    width, height = 1536, 1024
    margin, gap, heading, caption = 48, 24, 156, 128
    board = Image.new("RGB", (width * 2 + margin * 2 + gap,
                              heading + 4 * (height + caption) + margin), "#181818")
    draw = ImageDraw.Draw(board)
    columns = ImageFont.truetype("malgunbd.ttf", 86)
    labels = ImageFont.truetype("malgunbd.ttf", 76)
    for index, (look, title) in enumerate([("plane", "A   면과 윤곽"), ("ink", "B   펜과 빗금")]):
        x = margin + index * (width + gap)
        draw.text((x, heading // 2), title, font=columns, anchor="lm", fill="#eeeeee")
        for row, (subject, label) in enumerate(SUBJECTS.items()):
            name = f"{look}-{subject}.png"
            plate = finish(source / name, subject)
            if plate.size != (width, height):
                raise ValueError(f"Unexpected dimensions for {name}: {plate.size}")
            plate.save(destination / name)
            top = heading + row * (height + caption)
            if index == 0:
                draw.text((margin, top + caption // 2), label,
                          font=labels, anchor="lm", fill="#eeeeee")
            board.paste(plate, (x, top + caption))
    board.save(destination / "comparison.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    build(args.source, args.destination)

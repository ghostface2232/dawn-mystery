"""Assemble equal-sized comparison and motion panels from unscaled browser captures."""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument("frames", type=Path)
parser.add_argument("reference", type=Path)
parser.add_argument("ink", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)

def board(name, images, width):
    height = width * 5 // 8
    result = Image.new("RGB", (len(images) * width, height + 44), "#171717")
    pen = ImageDraw.Draw(result)
    font = ImageFont.truetype("malgun.ttf", 18)
    for index, (source, label) in enumerate(images):
        result.paste(Image.open(source).convert("RGB").resize((width, height), Image.Resampling.LANCZOS), (width * index, 0))
        pen.text((width * index + 14, height + 9), label, font=font, fill="#eeeeee")
    result.save(args.output / name)

board("comparison.png", [(args.reference,"레퍼런스 01"), (args.ink,"실시간 3D"), (args.frames/"hall.png","투영 삽화")], 960)
board("leans.png", [(args.frames/(name+".png"),label) for name,label in [
    ("left","← 0.40 m"),("half-left","← 0.20 m"),("hall","0.00 m"),("half-right","0.20 m →"),("right","0.40 m →")]], 600)
board("yujin.png", [(args.frames/(name+".png"),label) for name,label in [
    ("actor","복도"),("portrait","면담"),("guarded","경계")]], 720)

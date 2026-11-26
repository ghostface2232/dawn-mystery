"""Isolate the close painting by mesh so hidden faces cannot inherit a foreground prop."""
from pathlib import Path
import json
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt

root = Path(__file__).resolve().parents[2]
assets = root / "public/assets/painted"
guide = np.array(Image.open(root / "tools/paint/guides/detail-ids.png").convert("RGB"), dtype=np.int32)
ids = guide[:, :, 0] * 65536 + guide[:, :, 1] * 256 + guide[:, :, 2]
height, width = ids.shape
gray = np.asarray(Image.open(assets / "detail.png").convert("L").resize((width, height)))
keys, counts = np.unique(ids, return_counts=True)
inverse = pow(0x9e3779, -1, 2**24)
pieces = []
for key, count in zip(keys.tolist(), counts.tolist()):
    if count < 16 or not 0 < (key * inverse) % 2**24 < 1600:
        continue
    y, x = np.where(ids == key)
    x0, x1 = int(x.min()), int(x.max()+1)
    y0, y1 = int(y.min()), int(y.max()+1)
    mask = ids[y0:y1, x0:x1] == key
    # Remove mixed silhouette texels before bleeding the color behind occluders.
    core = binary_erosion(mask, iterations=2)
    if core.sum() < mask.sum() * .45:
        core = mask
    nearest = distance_transform_edt(~core, return_distances=False, return_indices=True)
    image = Image.fromarray(gray[y0:y1, x0:x1][tuple(nearest)])
    pieces.append((key, [x0, y0, x1, y1], image))

sheet_width = 4096
x = y = row_height = 0
tiles = []
for key, box, image in sorted(pieces, key=lambda item: -item[2].height):
    if x + image.width > sheet_width:
        x = 0
        y += row_height + 2
        row_height = 0
    tiles.append((key, box, image, x, y))
    row_height = max(row_height, image.height)
    x += image.width + 2
sheet = Image.new("L", (sheet_width, y + row_height))
metadata = {}
for key, box, image, x, y in tiles:
    sheet.paste(image, (x, y))
    x0, y0, x1, y1 = box
    metadata[key] = [x0/width, 1-y1/height, x1/width, 1-y0/height,
                     (x+.5)/sheet.width, 1-(y+image.height-.5)/sheet.height,
                     (image.width-1)/sheet.width, (image.height-1)/sheet.height]
sheet.save(assets / "surfaces.png")
(assets / "surfaces.json").write_text(json.dumps(metadata))

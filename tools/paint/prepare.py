"""Pack painted edge extensions by object for surfaces hidden in all projector views."""
from pathlib import Path
import json

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[2]
GUIDES = ROOT / "tools/paint/guides"
ASSETS = ROOT / "public/assets/painted"
TILE = 48
COLUMNS = 32
Image.open(GUIDES / "left-depth.png").convert("L").save(ASSETS / "left-depth.png")
patches = {}
for view in ("hall", "offset", "gap", "right"):
    ids = np.asarray(Image.open(GUIDES / f"{view}-ids.png").convert("RGB"), dtype=np.int32)
    ids = ids[:, :, 0] * 65536 + ids[:, :, 1] * 256 + ids[:, :, 2]
    image = Image.open(ASSETS / f"{view}.png").convert("L").resize((1600, 1000))
    Image.open(GUIDES / f"{view}-depth.png").convert("L").save(ASSETS / f"{view}-depth.png")
    for index in range(1600):
        key = (index + 1) * 0x9e3779 & 0xffffff
        if key in patches:
            continue
        y, x = np.where(ids == key)
        if len(x) < 6:
            continue
        box = (x.min(), y.min(), x.max() + 1, y.max() + 1)
        mask = ids[box[1]:box[3], box[0]:box[2]] == key
        nearest = distance_transform_edt(~mask, return_distances=False, return_indices=True)
        patch = np.asarray(image.crop(box))[tuple(nearest)]
        patches[key] = (Image.fromarray(patch).resize((TILE, TILE)), box, view)

rows = (len(patches) + COLUMNS - 1) // COLUMNS
atlas = Image.new("L", (TILE * COLUMNS, TILE * rows))
metadata = {}
for slot, (key, (patch, box, view)) in enumerate(patches.items()):
    x, y = slot % COLUMNS, slot // COLUMNS
    atlas.paste(patch, (x * TILE, y * TILE))
    metadata[key] = [*map(int, box), x, y, view]
atlas.save(ASSETS / "fill.png")
(ASSETS / "fill.json").write_text(json.dumps({"rows": rows, "patches": metadata}))



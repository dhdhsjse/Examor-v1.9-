"""The soft haze that drifts over a lesson's map (map.haze): white fractal noise in the alpha, wider than the stage so it can slide
across it, tiling left to right. Made once; every lesson can use it.

    python scripts/gen-lesson-haze.py public/lesson-files/maps/haze.webp

Needs numpy, scipy and Pillow.
"""

import sys

import numpy as np
from PIL import Image
from scipy import ndimage


def haze(out):
    w, h = 2400, 900
    rng = np.random.default_rng(7)
    acc = np.zeros((h, w), np.float32)
    for cells, weight in [(4, 1.0), (8, 0.5), (16, 0.25), (32, 0.12)]:
        grid = rng.random((cells + 1, cells * 2 + 1)).astype(np.float32)
        grid[:, -1] = grid[:, 0]
        acc += weight * ndimage.zoom(grid, (h / (cells + 1), w / (cells * 2 + 1)), order=3)[:h, :w]
    acc = (acc - acc.min()) / (acc.max() - acc.min())
    alpha = np.clip((acc - 0.45) / 0.55, 0, 1) ** 1.6 * 0.55
    rgba = np.dstack([np.full((h, w, 3), 235, np.uint8), (alpha * 255).astype(np.uint8)])
    Image.fromarray(rgba, "RGBA").save(out, quality=70)
    print(f"{out}: {w}x{h}")


if len(sys.argv) != 2:
    sys.exit(__doc__)
haze(sys.argv[1])

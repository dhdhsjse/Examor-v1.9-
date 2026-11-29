"""The painted world under a lesson's "atlas" map, as nested plates: Natural Earth's shaded relief graded to the history style
(app/_lessons/styles/history.md): a deep blue sea that glows lighter along the coasts, the land darker and richer with its relief
kept, a little grain. A coarse plate covers the world; finer plates cover regions, so the map stays sharp as the camera dives in.

    python scripts/gen-lesson-texture.py plate <relief.tif> <out> <west> <south> <east> <north> <pixels per degree> [feather degrees]
    python scripts/gen-lesson-texture.py --haze public/lesson-files/maps/haze.webp

The relief is Natural Earth's "Cross Blended Hypsometric Tints with Shaded Relief and Water" (public domain, naturalearthdata.com):
1:10m HYP_HR_SR_W (21600 × 10800, 60 px a degree) for sharp plates, 1:50m HYP_50M_SR_W for a quick world. A plate is plain
longitude/latitude, which is how the lesson map places it (map.plates: { src, box: [west, south, east, north] }). A plate with a
feather fades out over that many degrees at its edges (saved with an alpha channel: give it a .webp name) so it melts into the
plate under it. Needs numpy, scipy and Pillow.
"""

import sys

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None


def haze(out):
    # soft drifting haze over a map: white fractal noise in the alpha, wider than the stage so it can slide across it; it tiles
    # left to right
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


def plate(src, out, west, south, east, north, ppd, feather):
    full = Image.open(src)
    W, H = full.size  # the whole world, −180…180 × 90…−90
    box = (round((west + 180) / 360 * W), round((90 - north) / 180 * H), round((east + 180) / 360 * W), round((90 - south) / 180 * H))
    width, height = round((east - west) * ppd), round((north - south) * ppd)
    rgb = np.asarray(full.crop(box).convert("RGB").resize((width, height), Image.LANCZOS)).astype(np.float32) / 255
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

    # water: bluer than red and green (the raster's shallow seas are pale and dithered, so the test is loose and the mask is
    # cleaned); Antarctica's ice is blue-white, so south of 60°S only clearly blue is water
    water = ((b - r) >= 20 / 255) & ((b - g) >= 8 / 255)
    if south < -60:
        rows = slice(round((north + 60) / (north - south) * height), None)
        water[rows] = ((b - r) >= 45 / 255)[rows]
    size = max(3, round(ppd / 12) | 1)
    water = ndimage.median_filter(water.astype(np.uint8), size=size).astype(bool)
    # (the picture's edges count as sea, or the cleaning would draw a coast round the frame)
    it = max(1, round(ppd / 30))
    water = ndimage.binary_closing(water, iterations=2 * it, border_value=1)
    water = ndimage.binary_opening(water, iterations=it, border_value=1)
    land = ~water

    # ---- the sea: deep blue, its depth from the raster's own shading, lighter and greener along the coasts ----
    dist = ndimage.distance_transform_edt(water) / ppd  # degrees from the nearest coast
    depth = np.clip((0.85 - r) / 0.5, 0, 1)
    deep = np.array([0.06, 0.14, 0.24])
    mid = np.array([0.11, 0.23, 0.35])
    shallow = np.array([0.27, 0.52, 0.6])
    sea = deep + (mid - deep) * (1 - depth[..., None]) * 0.6
    glow = np.exp(-dist / 0.9)[..., None]
    sea = sea * (1 - glow * 0.85) + shallow * glow * 0.85
    sea *= 0.9 + 0.2 * ((r + g + b) / 3)[..., None]

    # ---- the land: its relief kept, darker, warmer and a little more saturated ----
    lum = (0.299 * r + 0.587 * g + 0.114 * b)[..., None]
    landc = lum + (rgb - lum) * 1.25
    landc = (landc - 0.5) * 1.15 + 0.5
    landc = landc * np.array([0.74, 0.72, 0.6])
    rim = (ndimage.distance_transform_edt(land) / ppd < 0.06)[..., None] & land[..., None]
    landc = np.where(rim, landc * 0.75 + 0.25 * np.array([0.85, 0.9, 0.85]), landc)

    img = np.where(land[..., None], landc, sea)
    rng = np.random.default_rng(1945)
    img += (rng.standard_normal((height, width, 1)) * 0.012).astype(np.float32)
    img8 = (np.clip(img, 0, 1) * 255).astype(np.uint8)

    if feather > 0:
        # fade out over `feather` degrees at every edge, so the plate melts into the one under it
        ys = np.minimum(np.arange(height), np.arange(height)[::-1]) / (feather * ppd)
        xs = np.minimum(np.arange(width), np.arange(width)[::-1]) / (feather * ppd)
        a = np.clip(np.minimum(ys[:, None], xs[None, :]), 0, 1)
        a = a * a * (3 - 2 * a)  # smoothstep
        Image.fromarray(np.dstack([img8, (a * 255).astype(np.uint8)]), "RGBA").save(out, quality=84, method=5)
    else:
        Image.fromarray(img8).save(out, quality=84, optimize=True, progressive=True)
    print(f"{out}: {width}x{height}, box {west} {south} {east} {north}")


if sys.argv[1] == "--haze":
    haze(sys.argv[2])
elif sys.argv[1] == "plate":
    a = sys.argv[2:]
    plate(a[0], a[1], *map(float, a[2:6]), float(a[6]), float(a[7]) if len(a) > 7 else 0)
else:
    sys.exit(__doc__)

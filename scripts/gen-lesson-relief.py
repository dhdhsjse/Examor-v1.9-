"""A relief: a region on its real land, for lessons' 3D map scenes (a `diorama` scene on "<name>-relief"; app/_lessons/maps.md,
section 6): real elevation and
real satellite imagery for one region, at two levels of detail (a wide one for the land around, a fine one for the place the camera
comes close to), with the light of a low sun and its shadows baked into the picture (no shadow map at render time: nothing shimmers
while the camera flies over hundreds of kilometres).

    python -I scripts/gen-lesson-relief.py <name> [--cache <dir>]

reads the region's spec, app/_lessons/core/reliefs/<name>.json, and writes public/lesson-files/maps/relief/<name>/. The spec's
fields used here: `exaggerate` (heights ×), `sun` (`az` degrees clockwise from north, `el` degrees above the horizon), and `levels`,
each `{ "name", "box": [W, S, E, N], "imagery": zoom, "terrain": zoom, "px": picture width, "grid": height-grid width }` (the
player reads the rest: core/reliefs.ts).

Sources, credit and the shared colour grade: lessonmaps.py (the world map uses the same). Downloads are cached.

Writes, per level, <name>.webp (the picture: imagery graded warm, the sea shaded by its depth, the sun and shadows baked in) and
<name>.bin (heights in metres, int16, row 0 north), and meta.json (the levels' sizes, the credit line). Pictures and grids are in plain longitude/latitude (one pixel is
the same share of a degree everywhere), so the player maps them straight onto its metres. Needs numpy, scipy and Pillow.
"""

import json
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lessonmaps import CREDIT, IMAGERY, TERRAIN, Fetch, finish, grade_land, heights, lambert, sample, sea_colour, sun_vector  # noqa: E402


def grid(box, w, h):
    """the longitudes and latitudes of a w × h picture of box (pixel centres)"""
    W, S, E, N = box
    lon = W + (np.arange(w) + 0.5) / w * (E - W)
    lat = N - (np.arange(h) + 0.5) / h * (N - S)
    return np.meshgrid(lon, lat)


def level(f, spec, lv, out):
    W, S, E, N = lv["box"]
    lat0 = (S + N) / 2
    wkm = (E - W) * 111.32 * math.cos(math.radians(lat0))
    hkm = (N - S) * 110.95
    PW = lv["px"]
    PH = round(PW * hkm / wkm)
    GW = lv["grid"]
    GH = round(GW * hkm / wkm)
    print(f"{lv['name']}: {wkm:.0f} × {hkm:.0f} km, picture {PW} × {PH}, grid {GW} × {GH}")

    t, to, _ = f.mosaic(TERRAIN, lv["terrain"], lv["box"])
    img, io_, _ = f.mosaic(IMAGERY, lv["imagery"], lv["box"])
    LON, LAT = grid(lv["box"], PW, PH)
    h = sample(heights(t), to, lv["terrain"], LON, LAT, order=3)
    a = sample(img, io_, lv["imagery"], LON, LAT) / 255

    # the sea: at or below 0 m and joined to the edge of the box (a salt lake below sea level, like the chotts, stays land)
    low = h <= 0.5
    lab, n = ndimage.label(low)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sea = np.isin(lab, list(edge)) if edge else np.zeros_like(low)
    sea = ndimage.binary_opening(sea, iterations=1)

    L = grade_land(a)
    shore = ndimage.distance_transform_edt(sea) * wkm / PW  # km from the coast
    water = sea_colour(-h, shore, a**2.2)

    # the sun: lit by the slope (the exaggerated heights), and the shadows cast toward it (a ray marched from each pixel, its soft edge
    # widening with the distance to what blocks it), baked in
    ex = spec["exaggerate"]
    mx = wkm * 1000 / PW
    mz = hkm * 1000 / PH
    y = np.where(sea, 0, h) * ex
    sun = sun_vector(spec["sun"]["az"], spec["sun"]["el"])
    el = math.radians(spec["sun"]["el"])
    lam = lambert(y, mx, mz, sun)
    shadow = bake(y, mx, mz, sun)
    amb = np.array([0.86, 0.93, 1.08]) * 0.5
    direct = np.array([1.0, 0.88, 0.72]) * 1.35
    light = amb + direct * (lam * shadow)[..., None]
    # the sea is not shaded by the land's light (flat; the shadows of the cliffs on it are kept)
    light = np.where(sea[..., None], amb + direct * (math.sin(el) * shadow)[..., None], light)
    soft = ndimage.gaussian_filter(sea.astype(np.float32), 1.0)[..., None]
    col = (L * (1 - soft) + water * soft) * light
    rgb = finish(col)
    Image.fromarray(rgb).save(os.path.join(out, f"{lv['name']}.webp"), quality=88, method=6)

    g = ndimage.zoom(np.where(sea, 0, h), (GH / PH, GW / PW), order=1)  # the sea flat at 0 (its depth is in the picture)
    np.clip(np.round(g), -32768, 32767).astype("<i2").tofile(os.path.join(out, f"{lv['name']}.bin"))
    return {"name": lv["name"], "box": lv["box"], "px": [PW, PH], "grid": [g.shape[1], g.shape[0]]}


def bake(y, mx, mz, sun, reach=60000.0):
    """1 lit, 0 in shadow, at half resolution then back up (heights in metres, already exaggerated)"""
    ys = ndimage.zoom(y, 0.5, order=1)
    kx, kz = mx * y.shape[1] / ys.shape[1], mz * y.shape[0] / ys.shape[0]
    hor = math.hypot(sun[0], sun[2])
    tan = sun[1] / hor
    dx, dz = sun[0] / hor, sun[2] / hor
    R, C = np.mgrid[0 : ys.shape[0], 0 : ys.shape[1]].astype(np.float32)
    occ = np.zeros_like(ys)
    step = min(kx, kz) * 0.75
    d = step
    while d < reach:
        hs = ndimage.map_coordinates(ys, [R + dz * d / kz, C + dx * d / kx], order=1, mode="nearest")
        occ = np.maximum(occ, (hs - (ys + d * tan)) / (20 + d * 0.04))
        d += step * (1 + d / 25000)
    lit = np.clip(1 - occ, 0, 1)
    lit = lit * lit * (3 - 2 * lit)
    return ndimage.zoom(lit, (y.shape[0] / lit.shape[0], y.shape[1] / lit.shape[1]), order=1)


def main():
    args = sys.argv[1:]
    cache = None
    if "--cache" in args:
        i = args.index("--cache")
        cache = args[i + 1]
        del args[i : i + 2]
    if len(args) != 1:
        sys.exit(__doc__)
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    spec = json.load(open(os.path.join(root, "app", "_lessons", "core", "reliefs", f"{args[0]}.json"), encoding="utf8"))
    out = os.path.join(root, "public", "lesson-files", "maps", "relief", args[0])
    os.makedirs(out, exist_ok=True)
    f = Fetch(cache)
    levels = [level(f, spec, lv, out) for lv in spec["levels"]]
    meta = {"levels": levels, "credit": CREDIT}
    json.dump(meta, open(os.path.join(out, "meta.json"), "w"), indent=1)
    print("wrote", out)


main()

"""The world under every lesson's 2D map (app/_lessons/maps.md, section 3), as tiles at three levels of detail: the real Earth from
Sentinel-2 cloudless imagery, its relief shaded from real elevation, the sea shaded by its real depth (navy far out, teal over the
shelves), today's borders as faint lines for orientation. The same sources and colour grade as the 3D reliefs (lessonmaps.py), so
a world map and a relief close up look like one place. Made once, reused by every lesson; the player loads only the tiles the
camera sees (map.tiles in a lesson file).

    node scripts/gen-lesson-map.mjs --countries <countries.json>
    python -I scripts/gen-lesson-earth.py <countries.json> [--cache <dir>]
    python -I scripts/gen-lesson-earth.py <countries.json> --preview <W> <S> <E> <N> <ppd> <out.jpg>   (one box, to try the look)

Writes public/lesson-files/maps/earth/: world.jpg (the whole world, coarse), 1/ and 2/ (tiles named <west>_<north>.webp; level 2
only where there is land) and index.json. Downloads (a few thousand small tiles, once) are cached. Needs numpy, scipy and Pillow.
"""

import io
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lessonmaps import CREDIT, IMAGERY, TERRAIN, Fetch, finish, grade_land, heights, lambert, sample, sea_colour, sun_vector  # noqa: E402

WORLD_PPD = 8
LEVELS = [(1, 20, 30), (2, 48, 15)]  # (level, pixels per degree, tile size in degrees)
MARGIN = 1.0  # degrees read round a tile, so the coast's distances and the slopes do not stop at its edge
SUN = sun_vector(315, 38)  # the map-maker's light, from the north-west: relief reads the right way up on a north-up map
BORDER = np.array([0.86, 0.80, 0.68])  # warm, light, faint


def zooms(ppd):
    """the tile zooms to read for a picture of `ppd` pixels a degree: imagery about as sharp, elevation one step coarser"""
    z = max(2, int(math.log2(ppd * 360 / 256) + 0.7))  # 8 → 4, 20 → 5, 48 → 6 (one finer would be four times the tiles)
    return z, z - 1


def countries_raster(countries, box, w, h):
    """which country each pixel is in (0: none)"""
    W, S, E, N = box
    im = Image.new("I", (w, h), 0)
    draw = ImageDraw.Draw(im)
    for i, rings in enumerate(countries.values(), 1):
        for ring in rings:
            pts = [((lon - W) / (E - W) * w, (N - lat) / (N - S) * h) for lon, lat in ring]
            if len(pts) >= 3:
                draw.polygon(pts, fill=i)
    return np.asarray(im)


def paint(f, countries, box, ppd):
    """the picture of a box (W, S, E, N), `ppd` pixels a degree, and its land mask"""
    W, S, E, N = box
    w, h = round((E - W) * ppd), round((N - S) * ppd)
    lon = W + (np.arange(w) + 0.5) / ppd
    lat = N - (np.arange(h) + 0.5) / ppd
    LON, LAT = np.meshgrid(lon, lat)
    zi, zt = zooms(ppd)
    fetch_box = (max(-180, W), max(-85.05, S), min(180, E), min(85.05, N))

    t, to, _ = f.mosaic(TERRAIN, zt, fetch_box, missing_ok=True)
    hgt = sample(heights(t), to, zt, np.clip(LON, -180, 180), LAT, order=3)
    land_by_height = hgt > 0
    if land_by_height.any():
        img, io_, have = f.mosaic(IMAGERY, zi, fetch_box, missing_ok=True)
        a = sample(img, io_, zi, np.clip(LON, -180, 180), LAT) / 255
        got = sample(have.astype(np.float32), io_, zi, np.clip(LON, -180, 180), LAT, order=0) > 0.5
    else:
        a = np.zeros((h, w, 3))
        got = np.zeros((h, w), bool)
    lum = (a * [0.299, 0.587, 0.114]).sum(-1)

    # the sea: below 0 m, except dry land below sea level (bright in the imagery: the Qattara, the Dead Sea's shores, Death Valley)
    water = (hgt <= 0) & ~(got & (lum > 0.3) & (hgt > -200))
    water = ndimage.binary_opening(water, iterations=1)
    land = ~water

    # land: the imagery graded; where there is none (Antarctica, the far north), ice
    L = grade_land(a)
    bare = ~got | (lum < 0.03)
    ice = grade_land(np.array([0.92, 0.91, 0.88]))  # the imagery's own snow, graded, so the two meet without a step
    L = np.where(bare[..., None], ice, L)

    # the relief: lit by the slopes of the heights, exaggerated more the coarser the picture (else it reads flat from high up)
    km = 111.32 / ppd
    mx = (km * 1000 * np.cos(np.radians(LAT[:, :1]))).clip(200)
    mz = km * 1000
    ex = 4 + 30 * (8 / ppd) ** 0.8
    lam = lambert(np.where(water, 0, hgt) * ex, mx, mz, SUN, blur=0.7)
    amb = np.array([0.86, 0.93, 1.08]) * 0.55
    direct = np.array([1.0, 0.9, 0.76]) * (0.45 / SUN[1])
    light = amb + direct * lam[..., None]

    shore = ndimage.distance_transform_edt(water) * km
    sea = sea_colour(-hgt, shore)
    soft = ndimage.gaussian_filter(water.astype(np.float32), 0.7)[..., None]
    # the land a little darker than a relief's: the map's labels are light, and must read over the desert
    col = (L * light * 0.86) * (1 - soft) + sea * soft

    # beyond the tiles' reach (85°): Antarctica's ice, flat, in the south; the deep sea in the north (else their last row streaks)
    # (blended in over the last degree and a half, so no line shows)
    flat = amb + direct * SUN[1]
    south = np.clip((-83.5 - LAT) / 1.4, 0, 1)[..., None]
    north = np.clip((LAT - 83.5) / 1.4, 0, 1)[..., None]
    col = col * (1 - south) + ice * flat * 1.02 * south  # as bright as the ice slopes facing the sun above it
    col = col * (1 - north) + sea_colour(np.full(LAT.shape, 4000.0), np.full(LAT.shape, 500.0)) * north

    # today's borders, faint: where two countries meet, on land
    who = countries_raster(countries, box, w, h)
    edge = np.zeros((h, w), bool)
    for d in ((0, 1), (1, 0)):
        a1, b1 = who[: h - d[0], : w - d[1]], who[d[0] :, d[1] :]
        m = (a1 != b1) & (a1 > 0) & (b1 > 0)
        edge[: h - d[0], : w - d[1]] |= m
    edge &= land
    col = np.where(edge[..., None], col * 0.6 + BORDER * 0.5 * 0.4, col)
    return finish(col), land


def prefetch(f):
    """every tile the levels will read, downloaded first, 8 at a time (drawing them box by box would wait on each): all the
    elevation, and the imagery only where the elevation has land"""
    for zi, zt in sorted({zooms(p) for p in [WORLD_PPD] + [ppd for _, ppd, _ in LEVELS]}):
        n = 2**zt
        got = f.tiles(TERRAIN, zt, [(x, y) for y in range(n) for x in range(n)], workers=16)  # AWS takes many at once
        land = [k for k, b in got.items() if b and (heights(np.asarray(Image.open(io.BytesIO(b)).convert("RGB"), np.float32)) > 0).any()]
        k = 2 ** (zi - zt)
        f.tiles(IMAGERY, zi, [(x * k + i, y * k + j) for x, y in land for i in range(k) for j in range(k)], missing_ok=True, workers=10)
        print(f"downloaded: elevation z{zt} ({n * n} tiles), imagery z{zi} ({len(land) * k * k} tiles over land)", flush=True)


def save(arr, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.fromarray(arr)
    if path.endswith(".jpg"):
        im.save(path, quality=86, optimize=True, progressive=True)
    else:
        im.save(path, quality=82, method=5)


def tile(f, countries, west, north, deg, ppd):
    box = (west - MARGIN, north - deg - MARGIN, west + deg + MARGIN, north + MARGIN)
    pic, land = paint(f, countries, box, ppd)
    m = round(MARGIN * ppd)
    return pic[m:-m, m:-m], land[m:-m, m:-m]


def main():
    args = sys.argv[1:]
    cache = None
    if "--cache" in args:
        i = args.index("--cache")
        cache = args[i + 1]
        del args[i : i + 2]
    if not args:
        sys.exit(__doc__)
    countries = {k: v for k, v in json.load(open(args[0], encoding="utf8")).items() if k != "010"}  # not Antarctica
    f = Fetch(cache)
    if len(args) > 1 and args[1] == "--preview":
        W, S, E, N, ppd = map(float, args[2:7])
        pic, _ = paint(f, countries, (W, S, E, N), ppd)
        save(pic, args[7])
        print(args[7], pic.shape)
        return

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "public", "lesson-files", "maps", "earth")
    index = {"world": {"src": "world.jpg", "ppd": WORLD_PPD}, "levels": [], "credit": CREDIT}
    prefetch(f)

    # the whole world, coarse: drawn in 30° pieces (a few hundred megabytes at most at a time)
    world = np.zeros((180 * WORLD_PPD, 360 * WORLD_PPD, 3), np.uint8)
    for north in range(90, -90, -30):
        for west in range(-180, 180, 30):
            pic, _ = tile(f, countries, west, north, 30, WORLD_PPD)
            r, c = (90 - north) * WORLD_PPD, (west + 180) * WORLD_PPD
            world[r : r + pic.shape[0], c : c + pic.shape[1]] = pic
    save(world, os.path.join(out, "world.jpg"))
    print("world.jpg", world.shape, flush=True)

    for level, ppd, deg in LEVELS:
        tiles = []
        for north in range(90, -90, -deg):
            for west in range(-180, 180, deg):
                pic, land = tile(f, countries, west, north, deg, ppd)
                if level == 2 and land.mean() < 0.01:
                    continue
                save(pic, os.path.join(out, str(level), f"{west}_{north}.webp"))
                tiles.append(f"{west}_{north}")
            print(f"level {level}: row {north} done, {len(tiles)} tiles", flush=True)
        index["levels"].append({"z": level, "ppd": ppd, "deg": deg, "tiles": tiles})

    json.dump(index, open(os.path.join(out, "index.json"), "w"), separators=(",", ":"))
    print("index.json:", {l["z"]: len(l["tiles"]) for l in index["levels"]})


main()

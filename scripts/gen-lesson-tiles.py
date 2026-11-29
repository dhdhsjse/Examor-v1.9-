"""The painted world under the history lessons' maps, as tiles at three levels of detail (app/_lessons/styles/history.md, "Maps"):
every country a muted colour of its own with the relief showing through it, a mid-blue sea with mottled depth and a wide soft glow
along the coasts, painterly blotches and grain everywhere. Made once, reused by every lesson; the player loads only the tiles the
camera sees (map.tiles in a lesson file).

    python scripts/gen-lesson-tiles.py <HYP_HR_SR_W.tif> <countries.json> public/lesson-files/maps/painted

<HYP_HR_SR_W.tif>: Natural Earth 1:10m "Cross Blended Hypsometric Tints with Shaded Relief and Water" (public domain,
https://naciscdn.org/naturalearth/10m/raster/HYP_HR_SR_W.zip). <countries>: Natural Earth 1:10m countries as GeoJSON (public domain, ne_10m_admin_0_countries.geojson from
https://github.com/nvkelso/natural-earth-vector), or the coarser outlines written by
`node scripts/gen-lesson-map.mjs --countries <file>` (Natural Earth, public domain). The patchwork follows today's borders: it is
decoration, the lesson's own regions carry the history. Writes world.jpg (the whole world, coarse), 1/ and 2/ (tiles named
<west>_<north>.webp) and index.json. Needs numpy, scipy and Pillow.
"""

import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None

SRC_PPD = 60  # the 1:10m relief: 21600 × 10800
WORLD_PPD = 8
LEVELS = [(1, 20, 30), (2, 48, 15)]  # (level, pixels per degree, tile size in degrees)
MARGIN = 3.0  # degrees read around a tile, so coast glows and cleaning do not stop at its edge

# muted, painterly colours for the countries (no two neighbours share one)
PALETTE = np.array(
    [
        (0.66, 0.27, 0.20),  # terracotta
        (0.48, 0.33, 0.52),  # mauve
        (0.72, 0.57, 0.24),  # mustard
        (0.45, 0.50, 0.25),  # olive
        (0.33, 0.50, 0.30),  # green
        (0.55, 0.40, 0.28),  # umber
        (0.38, 0.45, 0.58),  # slate
        (0.66, 0.53, 0.36),  # sand
        (0.52, 0.27, 0.33),  # wine
        (0.47, 0.55, 0.36),  # sage
    ],
    np.float32,
)
NEUTRAL = np.array((0.72, 0.68, 0.60), np.float32)  # land of no country (Antarctica)

src_path, countries_path, out_dir = sys.argv[1:4]
src = Image.open(src_path)
assert src.size == (360 * SRC_PPD, 180 * SRC_PPD), src.size
countries = json.load(open(countries_path, encoding="utf8"))
if countries.get("type") == "FeatureCollection":
    # Natural Earth's own 1:10m countries (GeoJSON): each country's outer rings
    feats = countries["features"]
    countries = {}
    for f in feats:
        geom = f["geometry"]
        polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
        key = f["properties"].get("ADM0_A3") or f["properties"].get("NAME")
        if key == "ATA":
            continue
        countries.setdefault(key, []).extend(poly[0] for poly in polys)
ids = sorted(countries)
index_of = {cid: i + 1 for i, cid in enumerate(ids)}  # 0 = no country

# ---- noise that is the same wherever a tile is cut (value noise on a lattice fixed to the globe) ----
rng = np.random.default_rng(1618)
LATTICES = {cell: rng.random((int(180 / cell) + 3, int(360 / cell) + 3)).astype(np.float32) for cell in (8.0, 1.6, 0.35, 0.08)}


def noise(lons, lats, cell):
    g = LATTICES[cell]
    rows = (90 - lats) / cell
    cols = ((lons + 180) % 360) / cell
    return ndimage.map_coordinates(g, [rows, cols], order=1, mode="wrap")


# ---- the source relief, a band at a time ----
band_cache = {}


def source(west, south, east, north, ppd):
    """the relief over a box (longitude may run past ±180: it wraps), resampled to `ppd`"""
    top, bottom = max(-90.0, south), min(90.0, north)
    key = (top, bottom)
    if key not in band_cache:
        band_cache.clear()
        y0, y1 = round((90 - bottom) * SRC_PPD), round((90 - top) * SRC_PPD)
        band_cache[key] = np.asarray(src.crop((0, y0, 360 * SRC_PPD, y1)).convert("RGB"))
    band = band_cache[key]
    x0, x1 = round((west + 180) * SRC_PPD), round((east + 180) * SRC_PPD)
    part = np.take(band, np.arange(x0, x1), axis=1, mode="wrap")
    w, h = round((east - west) * ppd), round((bottom - top) * ppd)
    img = Image.fromarray(part).resize((w, h), Image.LANCZOS)
    # pad the rows beyond the poles with the edge (only the world's first and last rows of tiles need it)
    arr = np.asarray(img).astype(np.float32) / 255
    pad_top, pad_bottom = round((north - bottom) * ppd), round((top - south) * ppd)
    return np.pad(arr, ((pad_top, pad_bottom), (0, 0), (0, 0)), mode="edge")


def country_map(west, south, east, north, ppd, shape):
    """which country each pixel is in (0: none)"""
    h, w = shape
    im = Image.new("I", (w, h), 0)
    draw = ImageDraw.Draw(im)
    for cid, rings in countries.items():
        for ring in rings:
            xs = [((lon - west) * ppd) for lon, _ in ring]
            # a box running past ±180 sees countries from the other side too
            for shift in (0, -360, 360):
                if shift and not (west < -180 or east > 180):
                    continue
                pts = [(x + shift * ppd, (north - lat) * ppd) for x, (_, lat) in zip(xs, ring)]
                if len(pts) >= 3:
                    draw.polygon(pts, fill=index_of[cid])
    return np.asarray(im)


# ---- neighbours share no colour: a greedy colouring from a coarse map of the whole world ----
coarse = country_map(-180, -90, 180, 90, 4, (720, 1440))
pairs = set()
for a, b in ((coarse[:, :-1], coarse[:, 1:]), (coarse[:-1, :], coarse[1:, :])):
    m = (a != b) & (a > 0) & (b > 0)
    pairs |= set(zip(a[m].tolist(), b[m].tolist()))
neighbours = {}
for a, b in pairs:
    neighbours.setdefault(a, set()).add(b)
    neighbours.setdefault(b, set()).add(a)
colour = {}
for i in sorted(neighbours, key=lambda k: -len(neighbours[k])) + [index_of[c] for c in ids]:
    if i in colour:
        continue
    taken = {colour.get(n) for n in neighbours.get(i, ())}
    choices = [c for c in range(len(PALETTE)) if c not in taken] or list(range(len(PALETTE)))
    colour[i] = choices[(i * 7) % len(choices)]
lut = np.zeros((len(ids) + 1, 3), np.float32)
lut[0] = NEUTRAL
for i, c in colour.items():
    lut[i] = PALETTE[c]


def paint(west, south, east, north, ppd):
    """the painted picture of a box (with its margin already included)"""
    rgb = source(west, south, east, north, ppd)
    h, w = rgb.shape[:2]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lons = west + (np.arange(w) + 0.5) / ppd
    lats = north - (np.arange(h) + 0.5) / ppd
    LON, LAT = np.meshgrid(lons, lats)

    water = ((b - r) >= 20 / 255) & ((b - g) >= 8 / 255)
    south_rows = LAT < -60
    water[south_rows] = ((b - r) >= 45 / 255)[south_rows]
    size = max(3, round(ppd / 12) | 1)
    water = ndimage.median_filter(water.astype(np.uint8), size=size).astype(bool)
    it = max(1, round(ppd / 30))
    water = ndimage.binary_closing(water, iterations=2 * it, border_value=1)
    water = ndimage.binary_opening(water, iterations=it, border_value=1)
    land = ~water

    blotch = noise(LON, LAT, 8.0) * 0.6 + noise(LON, LAT, 1.6) * 0.4  # large painterly blotches
    mottle = noise(LON, LAT, 0.35) * 0.6 + noise(LON, LAT, 0.08) * 0.4  # finer
    grain = np.random.default_rng(int(abs(west * 1000 + north))).standard_normal((h, w)).astype(np.float32)

    # ---- the sea: mid blue, mottled, deeper away from land, a wide soft glow along the coasts ----
    d_sea = ndimage.distance_transform_edt(water) / ppd
    deep = np.array((0.09, 0.16, 0.29), np.float32)
    mid = np.array((0.16, 0.28, 0.45), np.float32)
    shallow = np.array((0.40, 0.60, 0.72), np.float32)
    far = np.clip(d_sea / 2.8, 0, 1)[..., None]  # (within the margin read round a tile, so neighbouring tiles agree)
    sea = mid * (1 - far) + deep * far
    sea = sea * (0.78 + 0.44 * blotch[..., None])
    glow = (np.exp(-d_sea / 1.4) * 0.7 + np.exp(-d_sea / 0.22) * 0.3)[..., None]
    sea = sea * (1 - glow * 0.75) + shallow * glow * 0.75
    sea += grain[..., None] * 0.012

    # ---- the land: the relief's light and shade, painted in the country's colour, with the real ground showing a little ----
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    shade = np.clip((lum - 0.42) / 0.38, -1, 1)  # the hillshade inside the hypsometric tint
    who = country_map(west, south, east, north, ppd, (h, w))
    patch = lut[who]
    ground = (lum[..., None] + (rgb - lum[..., None]) * 0.5)  # the real colours, half desaturated
    landc = patch * 0.8 + ground * 0.2
    landc = landc * (0.74 + 0.5 * shade[..., None])  # relief
    landc = landc * (0.76 + 0.3 * blotch[..., None] + 0.3 * (mottle[..., None] - 0.5))
    landc += grain[..., None] * 0.018
    # a light rim on the coast and a soft shadow just inside it, as on a painted map
    d_land = ndimage.distance_transform_edt(land) / ppd
    rim = np.exp(-d_land / 0.035)[..., None]
    inner = np.exp(-d_land / 0.25)[..., None]
    landc = landc * (1 - 0.12 * inner) + (0.95 - landc) * 0.22 * rim
    # a fine dark line along the borders between countries, painted in (the lessons draw crisp borders on top)
    edge = ndimage.morphological_gradient(who, size=3) > 0
    landc = np.where((edge & land)[..., None], landc * 0.78, landc)

    img = np.where(land[..., None], landc, sea)
    return (np.clip(img, 0, 1) * 255).astype(np.uint8), land


def save(arr, path, alpha=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.fromarray(arr)
    if path.endswith(".jpg"):
        im.save(path, quality=86, optimize=True, progressive=True)
    else:
        im.save(path, quality=82, method=5)


if len(sys.argv) > 4 and sys.argv[4] == "--preview":
    # one box only, to judge the look: ... --preview <west> <south> <east> <north> <ppd> <out.jpg>
    w_, s_, e_, n_, p_ = map(float, sys.argv[5:10])
    pic, _ = paint(w_, s_, e_, n_, p_)
    save(pic, sys.argv[10])
    print(sys.argv[10], pic.shape)
    sys.exit(0)

index = {"world": {"src": "world.jpg", "ppd": WORLD_PPD}, "levels": []}

# the whole world, coarse (shown under everything)
world, _ = paint(-180 - MARGIN, -90, 180 + MARGIN, 90, WORLD_PPD)
m = round(MARGIN * WORLD_PPD)
save(world[:, m:-m], os.path.join(out_dir, "world.jpg"))
print("world.jpg", world[:, m:-m].shape)

for level, ppd, deg in LEVELS:
    tiles = []
    for north in range(90, -90, -deg):
        for west in range(-180, 180, deg):
            pic, land = paint(west - MARGIN, north - deg - MARGIN, west + deg + MARGIN, north + MARGIN, ppd)
            m = round(MARGIN * ppd)
            pic, land = pic[m:-m, m:-m], land[m:-m, m:-m]
            # the sharpest level only where there is land: open sea looks the same from the level under it
            if level == 2 and land.mean() < 0.01:
                continue
            save(pic, os.path.join(out_dir, str(level), f"{west}_{north}.webp"))
            tiles.append(f"{west}_{north}")
        print(f"level {level}: row {north} done, {len(tiles)} tiles", flush=True)
    index["levels"].append({"z": level, "ppd": ppd, "deg": deg, "tiles": tiles})

json.dump(index, open(os.path.join(out_dir, "index.json"), "w"), separators=(",", ":"))
print("index.json:", {l["z"]: len(l["tiles"]) for l in index["levels"]})

"""What the lessons' map scripts share (gen-lesson-relief.py for a region in 3D, gen-lesson-earth.py for the whole world in 2D): the
tile sources, the download cache, and one colour grade for land and sea, so a world map and a relief close up look like the same
place.

Sources (each URL logged in <cache>/manifest.jsonl):
- elevation and sea depth: AWS Terrain Tiles ("terrarium" PNG; SRTM, GMTED, ETOPO1 and others; free to use, with credit),
- imagery: Sentinel-2 cloudless 2016 by EOX (layer s2cloudless_3857: the 2016 release is CC BY 4.0; later releases are
  non-commercial, never use them).
"""

import io
import json
import math
import os
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
UA = {"User-Agent": "lesson-relief-maps/1.0"}
TERRAIN = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
IMAGERY = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
CREDIT = "Sentinel-2 cloudless 2016 by EOX (CC BY 4.0) · AWS Terrain Tiles"
MAX_LAT = 85.0511


def merc(lon, lat, z):
    """Web Mercator pixel coordinates at zoom z"""
    n = 2**z * 256
    lat = np.clip(lat, -MAX_LAT, MAX_LAT)
    return (np.asarray(lon, np.float64) + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n


class Fetch:
    def __init__(self, cache=None):
        self.cache = cache or os.path.join(tempfile.gettempdir(), "lesson-relief-cache")
        os.makedirs(self.cache, exist_ok=True)
        self.log = open(os.path.join(self.cache, "manifest.jsonl"), "a")

    def get(self, url, missing_ok=False):
        name = os.path.join(self.cache, url.split("://", 1)[1].replace("/", "_"))
        if os.path.exists(name):
            return open(name, "rb").read() or None
        for k in range(5):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                    b = r.read()
                open(name, "wb").write(b)
                self.log.write(json.dumps({"url": url, "bytes": len(b), "date": date.today().isoformat()}) + "\n")
                return b
            except urllib.error.HTTPError as e:
                if missing_ok and e.code in (400, 404):
                    open(name, "wb").close()  # remembered as missing
                    return None
                if k == 4:
                    raise
            except Exception:
                if k == 4:
                    if missing_ok:
                        return None  # the server did not answer five times: drawn as missing (not remembered, tried again next run)
                    raise
            time.sleep(2 + 3 * k)

    def tiles(self, tmpl, z, keys, missing_ok=False, workers=4):
        """download these tiles (x, y), `workers` at a time; {key: bytes or None}"""
        with ThreadPoolExecutor(workers) as ex:
            return dict(zip(keys, ex.map(lambda k: self.get(tmpl.format(z=z, x=k[0], y=k[1]), missing_ok), keys)))

    def mosaic(self, tmpl, z, box, missing_ok=False):
        """the tiles covering box (W, S, E, N; longitudes within −180…180) at zoom z, as one array (None for a missing tile: zeros),
        the Mercator pixel of its top-left corner, and a mask of where there was a tile"""
        W, S, E, N = box
        x0, y0 = merc(W, N, z)
        x1, y1 = merc(E, S, z)
        n = 2**z
        tx0, ty0 = int(x0 // 256), int(y0 // 256)
        tx1, ty1 = min(n - 1, int(x1 // 256)), min(n - 1, int(y1 // 256))
        keys = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
        got = self.tiles(tmpl, z, keys, missing_ok)
        im = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), np.float32)
        have = np.zeros(im.shape[:2], bool)
        for (x, y), b in got.items():
            if b:
                r, c = (y - ty0) * 256, (x - tx0) * 256
                im[r : r + 256, c : c + 256] = np.asarray(Image.open(io.BytesIO(b)).convert("RGB"), np.float32)
                have[r : r + 256, c : c + 256] = True
        return im, (tx0 * 256, ty0 * 256), have


def sample(src, origin, z, lon, lat, order=1):
    """the Mercator mosaic at these longitudes and latitudes (2D arrays)"""
    mx, my = merc(lon, lat, z)
    coords = [my - origin[1] - 0.5, mx - origin[0] - 0.5]
    if src.ndim == 2:
        return ndimage.map_coordinates(src, coords, order=order, mode="nearest")
    return np.stack([ndimage.map_coordinates(src[..., c], coords, order=order, mode="nearest") for c in range(src.shape[2])], -1)


def heights(rgb):
    """terrarium PNG colours → metres"""
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def grade_land(a):
    """satellite colours (0–1, sRGB) → the land's linear colour: a little warm and much less saturated (the players' grades add
    saturation back; the desert's ochre at full strength turned the whole picture one yellow), a little more contrast"""
    lin = np.clip(a, 0, 1) ** 2.2
    lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    L = lum + (lin - lum) * 0.6
    return np.clip(L * np.array([1.03, 1.0, 0.95]) * 0.82, 0, 1) ** 1.1 * 1.05


def sea_colour(depth, shore_km, lin=None):
    """the sea's linear colour from its depth (metres) and distance to the coast (km): navy far out, teal in the shallows (keeping a
    little of the imagery there, when given)"""
    depth = np.clip(depth, 0, 6000)
    sh = np.maximum(np.exp(-depth / 40.0), np.exp(-shore_km / 2.5) * 0.6)[..., None]
    dd = np.clip(depth / 1500, 0, 1)[..., None]
    deep = np.array([0.008, 0.030, 0.066])
    mid = np.array([0.016, 0.060, 0.100])
    teal = np.array([0.03, 0.17, 0.19])
    shallow = teal if lin is None else 0.55 * teal + 0.45 * lin * np.array([0.55, 0.95, 1.0])
    return (mid * (1 - dd) + deep * dd) * (1 - sh * 0.85) + shallow * sh * 0.85


def finish(col):
    """linear colour → 8-bit sRGB, the brightest (lit desert slopes) rolled off rather than burnt to cream"""
    col = col / (1 + 0.45 * col) * 1.3
    return (np.clip(col, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)


def sun_vector(az, el):
    """towards the sun: x east, y up, z south"""
    az, el = math.radians(az), math.radians(el)
    return np.array([math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el)])


def lambert(y, mx, mz, sun, blur=0.8):
    """how much each pixel faces the sun (heights `y` in metres, `mx`/`mz` metres a pixel east and south, numbers or a column of
    one per row; rows go south)"""
    gz, gx = np.gradient(ndimage.gaussian_filter(y, blur))
    gx, gz = gx / mx, gz / mz
    nrm = np.stack([-gx, np.ones_like(y), -gz], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    return np.clip((nrm * sun).sum(-1), 0, 1)

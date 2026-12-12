"""Build dist/basemaps.js: bundled, openly licensed map data for the three example sites at real places.

    python tools/basemaps.py            (needs network; Python 3.10+ with numpy, pillow, pyproj, shapely, rasterio)

Each site keeps a local metre frame: x east and y north along the projected grid of its coordinate
system, with the frame origin at `origin` in that system. Everything is cut to `bounds` (local metres),
which is wider than the site extent so the coast and quays around it show.

Sources
  bcn       PNOA orthophoto, Instituto Geográfico Nacional (CC BY 4.0), WMS GetMap in EPSG:25831
            OpenStreetMap coastline and buildings (ODbL), via the Overpass API
  luderitz  Copernicus Sentinel-2 L2A true colour, 10 m (free and open), COG read from the AWS open data
            archive (earth-search STAC); OpenStreetMap coastline and buildings (ODbL)
  moon      LRO LOLA LDEM_875S_5M, 5 m/px polar stereographic DEM (NASA PDS, public domain), hillshade and
            10 m contours computed here
The site zones and tracks in studio.js are drawn in the same frames; their sources are tagged there.
"""
import base64, io, json, math, re, subprocess, sys, time
from pathlib import Path
import numpy as np, pyproj, rasterio
from PIL import Image, ImageFilter
from rasterio.windows import from_bounds
from shapely.geometry import LineString, Polygon, box, mapping
from shapely.ops import polygonize, unary_union

OUT = Path(__file__).resolve().parent.parent / 'dist' / 'basemaps.js'
UA = 'ete-spatial-audit-map-build'

def curl(*args):
    for attempt in range(4):
        r = subprocess.run(['curl', '-sf', '--max-time', '180', '-A', UA, *args], capture_output=True)
        if r.returncode == 0: return r.stdout
        time.sleep(10)
    raise SystemExit('download failed: ' + ' '.join(args)[:200])

def jpeg(img, q=82):
    b = io.BytesIO(); img.convert('RGB').save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

def overpass(bbox, parts):
    els, seen = [], set()
    for p in parts:
        q = f'[out:json][timeout:120];({p.replace("BB", bbox)});out geom;'
        for e in json.loads(curl('--data-urlencode', 'data=' + q, 'https://overpass-api.de/api/interpreter'))['elements']:
            if (e['type'], e['id']) not in seen: seen.add((e['type'], e['id'])); els.append(e)
        time.sleep(3)
    return els

def rnd(coords, k=1): return [[round(x, k), round(y, k)] for x, y in coords]

def osm_layers(crs, origin, bounds):
    """land polygons (from the coastline) and building footprints with heights, in local metres"""
    fwd = pyproj.Transformer.from_crs(4326, crs, always_xy=True); inv = pyproj.Transformer.from_crs(crs, 4326, always_xy=True)
    E0, N0 = origin; x0, y0, x1, y1 = bounds
    lo0, la0 = inv.transform(E0 + x0, N0 + y0); lo1, la1 = inv.transform(E0 + x1, N0 + y1)
    bb = f'{min(la0, la1)},{min(lo0, lo1)},{max(la0, la1)},{max(lo0, lo1)}'
    els = overpass(bb, ['way["natural"="coastline"](BB);', 'way["building"](BB);', 'way["man_made"~"pier|breakwater"](BB);'])
    loc = lambda g: [(fwd.transform(p['lon'], p['lat'])[0] - E0, fwd.transform(p['lon'], p['lat'])[1] - N0) for p in g]
    frame = box(x0, y0, x1, y1)
    coast = [LineString(loc(e['geometry'])) for e in els if e.get('tags', {}).get('natural') == 'coastline']
    land = []
    if coast:
        # OSM coastlines keep land on the left: a face is land when the coast runs counter-clockwise around it
        for f in polygonize(unary_union(coast + [frame.exterior])):
            f = f.intersection(frame)
            if f.is_empty or f.area < 50: continue
            near = min(coast, key=lambda c: c.distance(f.representative_point()))
            a, b = near.interpolate(near.project(f.representative_point()) - 1), near.interpolate(near.project(f.representative_point()) + 1)
            p = f.representative_point()
            if (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0: land.append(f)
    land = unary_union(land) if land else None
    def h_of(t):
        try:
            if 'height' in t: return float(re.match(r'[\d.]+', t['height']).group())
            if 'building:levels' in t: return 3.2 * float(t['building:levels']) + 1.5
        except Exception: pass
        return 9.0
    blds = []
    for e in els:
        t = e.get('tags', {})
        if 'building' not in t or e['type'] != 'way' or len(e.get('geometry', [])) < 4: continue
        p = Polygon(loc(e['geometry'])).buffer(0)
        if p.is_empty or not p.intersects(frame) or p.area < 12 or p.geom_type != 'Polygon': continue
        blds.append({'p': rnd(p.simplify(0.4).exterior.coords[:-1]), 'h': round(min(h_of(t), 120), 1), 'roof': t['building'] == 'roof'})
    piers = [rnd(LineString(loc(e['geometry'])).coords) for e in els if e.get('tags', {}).get('man_made') in ('pier', 'breakwater') and e['geometry'][0] != e['geometry'][-1]]
    polys = lambda g: [] if g is None else [rnd(q.exterior.coords[:-1]) for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > 100]
    return {'land': polys(land), 'buildings': blds, 'piers': piers}

def lonlat(crs, E, N):
    lo, la = pyproj.Transformer.from_crs(crs, 4326, always_xy=True).transform(E, N); return [round(la, 6), round(lo, 6)]

def convergence(crs, E, N):
    """angle from grid north to true north, degrees (positive: true north is clockwise of grid north)"""
    inv = pyproj.Transformer.from_crs(crs, 4326, always_xy=True); fwd = pyproj.Transformer.from_crs(4326, crs, always_xy=True)
    lo, la = inv.transform(E, N); E2, N2 = fwd.transform(lo, la + 0.001)
    return round(math.degrees(math.atan2(E2 - E, N2 - N)), 3)

def barcelona():
    crs, origin, bounds = 25831, [431240, 4580300], [-170, -210, 830, 680]
    E0, N0 = origin; x0, y0, x1, y1 = bounds
    url = ('https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES='
           f'&CRS=EPSG:25831&BBOX={E0 + x0},{N0 + y0},{E0 + x1},{N0 + y1}&WIDTH={x1 - x0}&HEIGHT={y1 - y0}&FORMAT=image/jpeg')
    img = Image.open(io.BytesIO(curl(url)))
    return {'crs': 'EPSG:25831', 'crsName': 'ETRS89 / UTM zone 31N', 'origin': origin, 'originLatLon': lonlat(crs, *origin),
            'convergence': convergence(crs, *origin), 'bounds': bounds, 'img': jpeg(img), 'res': 1,
            'attr': ['PNOA orthophoto © Instituto Geográfico Nacional, CC BY 4.0 · © OpenStreetMap contributors, ODbL',
                     '正射影像 PNOA © 西班牙国家地理研究所，CC BY 4.0 · © OpenStreetMap 贡献者，ODbL'],
            **osm_layers(crs, origin, bounds)}

def luderitz():
    crs, origin, bounds = 32733, [513827, 7053028], [-1240, -1210, 2000, 1850]
    E0, N0 = origin; x0, y0, x1, y1 = bounds
    q = {'collections': ['sentinel-2-l2a'], 'intersects': {'type': 'Point', 'coordinates': lonlat(crs, *origin)[::-1]},
         'datetime': '2025-01-01T00:00:00Z/2026-12-01T00:00:00Z', 'query': {'eo:cloud_cover': {'lt': 2}}, 'limit': 1,
         'sortby': [{'field': 'properties.eo:cloud_cover', 'direction': 'asc'}]}
    item = json.loads(curl('-X', 'POST', '-H', 'Content-Type: application/json', '-d', json.dumps(q), 'https://earth-search.aws.element84.com/v1/search'))['features'][0]
    with rasterio.open('/vsicurl/' + item['assets']['visual']['href']) as r:
        a = r.read(window=from_bounds(E0 + x0, N0 + y0, E0 + x1, N0 + y1, r.transform), out_shape=(3, (y1 - y0) // 10, (x1 - x0) // 10))
    img = Image.fromarray(np.moveaxis(a, 0, -1)).resize(((x1 - x0) // 4, (y1 - y0) // 4), Image.BICUBIC)
    day = item['properties']['datetime'][:10]
    return {'crs': 'EPSG:32733', 'crsName': 'WGS 84 / UTM zone 33S', 'origin': origin, 'originLatLon': lonlat(crs, *origin),
            'convergence': convergence(crs, *origin), 'bounds': bounds, 'img': jpeg(img, 85), 'res': 10, 'scene': item['id'],
            'attr': [f'Contains modified Copernicus Sentinel data {day[:4]} ({item["id"]}, {day}, 10 m) · © OpenStreetMap contributors, ODbL',
                     f'含经修改的哥白尼哨兵数据 {day[:4]}（{item["id"]}，{day}，10 米）· © OpenStreetMap 贡献者，ODbL'],
            **osm_layers(crs, origin, bounds)}

def moon():
    """LOLA LDEM_875S_5M: int16 heights × 0.5 m above a 1737.4 km sphere, south polar stereographic, 5 m/px"""
    URL, RB, OFF, S = 'https://imbrium.mit.edu/DATA/LOLA_GDR/POLAR/IMG/LDEM_875S_5M.IMG', 60672, 15167.5, 5.0
    origin, bounds = [8092.5, -17702.5], [-400, -400, 2000, 1600]     # on the outer rim of Shackleton, 10.8 km from its centre
    x0, y0, x1, y1 = bounds
    c0 = int(round(OFF + (origin[0] + x0) / S)); c1 = c0 + int((x1 - x0) / S)
    r_top = int(round(OFF - (origin[1] + y1) / S)); r_bot = r_top + int((y1 - y0) / S)
    rows = list(range(r_top, r_bot)); dem = {}
    for k in range(0, len(rows), 80):
        batch = rows[k:k + 80]
        raw = subprocess.run(['curl', '-s', '--max-time', '180', '-A', UA, '-D', '-', '-r', ','.join(f'{r * RB + c0 * 2}-{r * RB + c1 * 2 - 1}' for r in batch), URL], capture_output=True, check=True).stdout
        head, _, body = raw.partition(b'\r\n\r\n'); bnd = b'--' + re.search(rb'boundary=([^\r\n;]+)', head).group(1).strip(b'"')
        for part in body.split(bnd)[1:]:
            if part.startswith(b'--'): break
            h, _, data = part.partition(b'\r\n\r\n'); data = data[:-2] if data.endswith(b'\r\n') else data
            dem[int(re.search(rb'bytes (\d+)-', h).group(1)) // RB] = np.frombuffer(data, dtype='<i2') * 0.5
    z = np.array([dem[r] for r in rows])                               # row 0 is north (top)
    gy, gx = np.gradient(z, S); az, alt = math.radians(315), math.radians(35)
    slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
    shade = np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
    t = (z - z.min()) / (z.max() - z.min())
    rgb = np.stack([60 + 150 * shade + 18 * t, 60 + 150 * shade + 14 * t, 64 + 150 * shade + 8 * t], -1).clip(0, 255).astype('uint8')
    up = 3                                                             # 5 m DEM drawn at 5/3 m per pixel
    img = Image.fromarray(rgb).resize((rgb.shape[1] * up, rgb.shape[0] * up), Image.BICUBIC).filter(ImageFilter.SMOOTH)
    # 10 m contours (50 m index contours heavier), traced with marching squares and drawn into the image
    from PIL import ImageDraw
    dr = ImageDraw.Draw(img, 'RGBA')
    for lv in np.arange(math.ceil(z.min() / 10) * 10, z.max(), 10):
        major = int(lv) % 50 == 0; col = (255, 255, 255, 150 if major else 70)
        for i in range(z.shape[0] - 1):
            for j in range(z.shape[1] - 1):
                q = [z[i, j], z[i, j + 1], z[i + 1, j + 1], z[i + 1, j]]; pts = [(j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1)]; cut = []
                for k2 in range(4):
                    a, b = q[k2], q[(k2 + 1) % 4]
                    if (a < lv) != (b < lv):
                        f = (lv - a) / (b - a); pa, pb = pts[k2], pts[(k2 + 1) % 4]
                        cut.append(((pa[0] + f * (pb[0] - pa[0]) + .5) * up, (pa[1] + f * (pb[1] - pa[1]) + .5) * up))
                if len(cut) >= 2: dr.line(cut[:2], fill=col, width=2 if major else 1)
    # elevation every 40 m for the cursor read-out: row 0 is the south edge (y0), heights in metres
    step = 8; zg = z[::-1][::step, ::step]
    dem = {'step': step * S, 'w': zg.shape[1], 'h': zg.shape[0], 'z': [int(round(v)) for v in zg.ravel()]}
    R = 1737400.0; E, N = origin; rho = math.hypot(E, N); lat = -90 + math.degrees(2 * math.atan(rho / (2 * R))); lon = math.degrees(math.atan2(E, N))
    return {'crs': '+proj=stere +lat_0=-90 +lon_0=0 +k=1 +x_0=0 +y_0=0 +R=1737400 +units=m', 'crsName': 'Moon south polar stereographic (sphere 1737.4 km, LOLA PDS grid)',
            'origin': origin, 'originLatLon': [round(lat, 4), round(lon, 3)], 'convergence': None, 'bounds': bounds, 'img': jpeg(img, 84), 'res': 5,
            'zmin': float(z.min()), 'zmax': float(z.max()), 'dem': dem,
            'attr': ['LRO LOLA LDEM_875S_5M, NASA PDS Geosciences Node (public domain): hillshade and 10 m contours. Grid north is the 0° meridian.',
                     'LRO LOLA LDEM_875S_5M，NASA PDS 地球科学节点（公有领域）：晕渲与 10 米等高线。格网北指向 0° 经线。'],
            'land': [], 'buildings': [], 'piers': []}

if __name__ == '__main__':
    only = sys.argv[1:] or ['bcn', 'luderitz', 'moon']
    old = {}
    if OUT.exists():
        m = re.search(r'const BASEMAPS = (\{.*\});\s*$', OUT.read_text(), re.S)
        if m: old = json.loads(m.group(1))
    for k in only: old[k] = {'bcn': barcelona, 'luderitz': luderitz, 'moon': moon}[k](); print(k, 'ok', flush=True)
    OUT.write_text('/* Built by tools/basemaps.py: openly licensed map data per site (see each attr). Local metres: x east, y north on the grid of crs, from origin. */\n'
                   'const BASEMAPS = ' + json.dumps(old, separators=(',', ':'), ensure_ascii=False) + ';\n')
    print(OUT, round(OUT.stat().st_size / 1024), 'KB')

"""Relief around a real site, for the 3-D view: land heights and sea depths on the site's local metre grid.

Barcelona: EMODnet Digital Terrain Model (mean depth, with the atlas land heights), CC BY 4.0,
fetched once with OGC WCS 2.0.1, resampled bilinearly onto local metres of ETRS89 / UTM 31N
from the same origin as basemaps.js. Writes dist/relief.js.

    python tools/relief.py
"""
import io, json, subprocess, pathlib
import numpy as np
from PIL import Image
from pyproj import Transformer

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'relief.js'
WCS = 'https://ows.emodnet-bathymetry.eu/wcs?service=WCS&version=2.0.1&request=GetCoverage&coverageId=emodnet__mean&format=image/tiff'

def emodnet(lat0, lat1, lon0, lon1):
    url = f'{WCS}&subset=Lat({lat0},{lat1})&subset=Long({lon0},{lon1})'
    raw = subprocess.run(['curl', '-sf', '--max-time', '180', url], check=True, capture_output=True).stdout
    a = np.array(Image.open(io.BytesIO(raw)), dtype=float)     # row 0 = north edge, cell-centred grid
    return a

def barcelona(origin=(431240, 4580300), x=(-2000, 2400), y=(-1800, 2200), step=50):
    to_ll = Transformer.from_crs('EPSG:25831', 'EPSG:4326', always_xy=True)
    xs = np.arange(x[0], x[1] + 1, step); ys = np.arange(y[0], y[1] + 1, step)
    X, Y = np.meshgrid(xs, ys)
    lon, lat = to_ll.transform(origin[0] + X, origin[1] + Y)
    lat0, lat1, lon0, lon1 = lat.min() - .003, lat.max() + .003, lon.min() - .003, lon.max() + .003
    a = emodnet(round(lat0, 4), round(lat1, 4), round(lon0, 4), round(lon1, 4))
    h, w = a.shape
    # fractional pixel coordinates of each local grid point (cell centres)
    fi = (lon - round(lon0, 4)) / ((round(lon1, 4) - round(lon0, 4)) / w) - .5
    fj = (round(lat1, 4) - lat) / ((round(lat1, 4) - round(lat0, 4)) / h) - .5
    i0 = np.clip(np.floor(fi).astype(int), 0, w - 2); j0 = np.clip(np.floor(fj).astype(int), 0, h - 2)
    tx = np.clip(fi - i0, 0, 1); ty = np.clip(fj - j0, 0, 1)
    z = (a[j0, i0] * (1 - tx) + a[j0, i0 + 1] * tx) * (1 - ty) + (a[j0 + 1, i0] * (1 - tx) + a[j0 + 1, i0 + 1] * tx) * ty
    return {'x0': int(x[0]), 'y0': int(y[0]), 'step': step, 'w': len(xs), 'h': len(ys),
            'z': [int(round(v * 10)) for v in z.ravel()],      # decimetres, row 0 = south edge
            'src': 'EMODnet Digital Terrain Model (mean), CC BY 4.0, via OGC WCS; about 115 m cells, resampled to 50 m',
            'cell_m': 115}

if __name__ == '__main__':
    R = {'bcn': barcelona()}
    OUT.write_text('/* Built by tools/relief.py: land heights (+) and sea depths (-) on each site\'s local metre grid, decimetres, row 0 = south. */\n'
                   'const RELIEF = ' + json.dumps(R, separators=(',', ':')) + ';\n'
                   "if (typeof window !== 'undefined') window.RELIEF = RELIEF\n")
    z = np.array(R['bcn']['z']) / 10
    print('bcn', R['bcn']['w'], 'x', R['bcn']['h'], 'min', z.min(), 'max', z.max(), 'bytes', OUT.stat().st_size)

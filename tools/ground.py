"""Prepare the shared terrain for Blender and the game from elevation.json."""
from json import dumps, loads
from math import ceil, exp, hypot
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAP = ROOT / 'assets/map'


def sample(grid, x, z):
    """Bilinear local surface height, with the same edge clamp as the game."""
    w, d, data = grid['width'], grid['depth'], grid['values']
    u = min(w - 1, max(0, (x - grid['x0']) / grid['step']))
    v = min(d - 1, max(0, (z - grid['z0']) / grid['step']))
    a, b = min(int(u), w - 2), min(int(v), d - 2)
    i = a + w * b
    fx, fz = u - a, v - b
    north = data[i] + fx * (data[i + 1] - data[i])
    south = data[i + w] + fx * (data[i + w + 1] - data[i + w])
    return north + fz * (south - north)


def smooth(grid, sigma=45):
    # Separable Gaussian, with each truncated edge kernel renormalised.
    w, d = grid['width'], grid['depth']
    cells = sigma / grid['step']
    radius = ceil(3 * cells)
    kernel = [(i, exp(-.5 * (i / cells)**2)) for i in range(-radius, radius + 1)]

    def blur(data, stride, length):
        out = []
        for i in range(w * d):
            coordinate = (i // stride) % length
            total = weight = 0
            for delta, k in kernel:
                if 0 <= coordinate + delta < length:
                    total += k * data[i + stride * delta]
                    weight += k
            out.append(total / weight)
        return out

    values = blur(blur(grid['values'], 1, w), w, d)
    return dict(grid, values=values)


def ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def prepare():
    g = smooth(loads((MAP / 'elevation.json').read_text()))
    origin = sample(g, 0, 0)
    race = sample(g, 423, 225)
    north = sample(g, -80, -540)
    step = g['step']
    adjusted = []
    for i, h in enumerate(g['values']):
        x = g['x0'] + (i % g['width']) * step
        z = g['z0'] + (i // g['width']) * step
        # Flatten every grid cell touched by the 150-m circuit area.
        # Account for the bilinear interpolation footprint so the track
        # remains level even between the sample points. End the blend at 230.
        dx, dz = abs(x - 423), abs(z - 225)
        inner = hypot(max(0, dx - step), max(0, dz - step))
        outer = hypot(dx, dz)
        amount = ease((inner - 150) / (inner - 150 + 230 - outer))
        h = race + amount * (h - race)
        # The fictional hill starts just north of the flat transition.
        h = north + ease((z + 540) / 150) * (h - north)
        adjusted.append(round(h - origin, 3))
    result = dict(g, values=adjusted)
    (MAP / 'ground.json').write_text(dumps(result, separators=(',', ':')), encoding='ascii')
    print('Smoothed origin (m)', round(origin, 3), 'relative race', sample(result, 423, 225),
          'relative north', sample(result, 0, -550))
    return result


if __name__ == '__main__':
    prepare()

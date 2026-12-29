"""Seamless ground patterns for the regions of the valley.

R holds moss and needles, G clover with daisies, B gravel. dist/ground.js
turns the three greyscale patterns into colour. Needs NumPy and Pillow.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

N, SS = 1024, 2
M = N * SS
rng = np.random.default_rng(712)
out = Path(__file__).resolve().parents[1] / 'dist/assets/ground-patterns.webp'


def noise(power, low=2):
    """Periodic noise with a 1/f**power spectrum, scaled to 0..1."""
    f = np.fft.fftfreq(N) * N
    r = np.hypot(*np.meshgrid(f, f))
    amp = np.where(r < low, 0, 1 / np.maximum(r, 1) ** power)
    a = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * amp).real
    return np.clip(.5 + a / a.std() * .19, 0, 1)


def wrapped(draw_one, count, size, base):
    """Repeat every shape across the borders, so that the tile has no seam."""
    im = Image.fromarray(np.uint8(base * 255)).resize((M, M), Image.BICUBIC)
    d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y = rng.uniform(0, M, 2)
        shape = draw_one(d)
        for dx in (-M, 0, M):
            for dy in (-M, 0, M):
                if -size < x + dx < M + size and -size < y + dy < M + size:
                    shape(x + dx, y + dy)
    return np.asarray(im.resize((N, N), Image.LANCZOS)) / 255


def needle(d):
    a, n = rng.uniform(0, 2 * np.pi), rng.uniform(18, 52)
    tone, w = int(rng.uniform(70, 235)), int(rng.integers(2, 5))
    u, v = np.cos(a) * n, np.sin(a) * n
    return lambda x, y: d.line((x, y, x + u, y + v), fill=tone, width=w)


def clover(d):
    a, r, tone = rng.uniform(0, 7), rng.uniform(7, 17), int(rng.uniform(75, 190))

    def shape(x, y):
        for k in range(3):
            cx, cy = x + np.cos(a + k * 2.094) * r * .8, y + np.sin(a + k * 2.094) * r * .8
            d.ellipse((cx - r * .7, cy - r * .7, cx + r * .7, cy + r * .7), fill=tone + k * 6)
    return shape


def daisy(d):
    a, r = rng.uniform(0, 7), rng.uniform(9, 15)

    def shape(x, y):
        for k in range(6):
            cx, cy = x + np.cos(a + k * 1.047) * r * .7, y + np.sin(a + k * 1.047) * r * .7
            d.ellipse((cx - r * .4, cy - r * .4, cx + r * .4, cy + r * .4), fill=255)
        d.ellipse((x - r * .3, y - r * .3, x + r * .3, y + r * .3), fill=150)
    return shape


def gravel():
    pts = rng.uniform(0, N, (2600, 2))
    tone = rng.uniform(.42, .95, len(pts))
    near, far, ids = np.full((N, N), 1e9), np.full((N, N), 1e9), np.zeros((N, N), int)
    for i, (x, y) in enumerate(pts):
        xs, ys = np.arange(int(x) - 60, int(x) + 61), np.arange(int(y) - 60, int(y) + 61)
        ix = np.ix_(ys % N, xs % N)
        dist = np.hypot(*np.meshgrid(xs - x, ys - y))
        a, b = near[ix], far[ix]
        hit = dist < a
        far[ix] = np.where(hit, a, np.minimum(b, dist))
        near[ix] = np.where(hit, dist, a)
        ids[ix] = np.where(hit, i, ids[ix])
    edge = np.clip((far - near) / 7, 0, 1)
    dome = 1 - np.clip(near / 26, 0, 1) ** 2 * .35
    return np.clip(.10 + edge ** .7 * tone[ids] * dome * .9, 0, 1)


moss = wrapped(needle, 5200, 60, .12 + .62 * noise(1.1, 7))
meadow = wrapped(clover, 5200, 40, .10 + .42 * noise(.9, 7)) * .82
flowers = wrapped(daisy, 120, 40, np.zeros((N, N)))
meadow = np.maximum(np.minimum(meadow, .78), flowers)
stones = np.clip(gravel() + (noise(.6) - .5) * .22, 0, 1)
image = np.stack([moss, meadow, stones], -1)
Image.fromarray(np.uint8(image * 255 + .5)).save(out, quality=88, method=6)
print(out.name, out.stat().st_size, image.mean((0, 1)).round(3))

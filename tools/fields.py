"""Bake animated spell remnants at one sprite pixel per world pixel."""

import math
import random
from functools import lru_cache

from effects import OUT, Sprite, png, polar, rgba


CENTER = (64, 64)
SIZE = 128
FRAMES = 32


@lru_cache(None)
def plates(radius, seed):
    """Distance to the nearest seam in a broken surface, fixed across frames."""
    rng = random.Random(seed)
    points = [(x+rng.uniform(-8, 8), y+rng.uniform(-8, 8))
              for y in range(-60, 61, 20) for x in range(-60, 61, 20)]
    cells = []
    for y in range(-radius-9, radius+10):
        for x in range(-radius-9, radius+10):
            d = math.hypot(x, y)
            if d > radius+9:
                continue
            a = math.atan2(y, x)
            distances = sorted(math.hypot(x-u, y-v) for u, v in points)
            cells.append((64+x, 64+y, d, a, distances[1]-distances[0]))
    return cells


def growth(f):
    # A quick shock front, a sustained surface, then a half-second release.
    return 1-(1-min(1, (f+1)/5))**3, min(1, (32-f)/8)


def beacons(s, radius, f):
    # The four mint inlays mark the exact safe-to-stand-in spell boundary.
    for i in range(4):
        x, y = polar(i*math.pi/2, radius, CENTER)
        s.dot(x, y, 3, rgba('15132e', 210))
        for j in range(-3, 4):
            w = (3-abs(j))//2
            for k in range(-w, w+1):
                s.put(x+k, y+j, rgba('62ffdb'))
                s.put(x+j, y+k, rgba('62ffdb'))
        s.dot(x, y, int(f%8 < 2), rgba('fcffed'))


def tongue(s, x, y, height, width, t, lean):
    """Curved, windblown flame. The tip whips ahead of the hot core."""
    h = max(1, round(height))
    for j in range(h):
        v = j/h
        u = x + v*lean + width*v*(0.7*math.sin(t-6*v)+0.4*math.sin(2*t-9*v))
        r = width*(1-v)**0.8*(0.85+0.24*math.sin(7*v-t))
        for k in range(-round(r), round(r)+1):
            heat = abs(k)/(r+0.5)+v*1.04
            color = ('ffffc2' if heat < 0.34 else 'ffe641' if heat < 0.62 else
                     'ff9517' if heat < 0.83 else 'ff4c0b' if heat < 1.09 else 'd91d19')
            s.put(u+k, y-j, rgba(color, 244 if heat < 1.09 else 178))


def hellstorm(f):
    s = Sprite()
    front, heat = growth(f)
    radius = 49*front
    t = math.tau*f/16
    wave = f%8/8
    for x, y, d, a, seam in plates(49, 435):
        # Rough basalt plates, with liquid light flowing between them.
        edge = radius-d+1.3*math.sin(13*a+t)+math.sin(21*a-2*t)
        if edge < -8:
            continue
        pulse = max(0, 1-abs(d-wave*49)/10)
        flow = 0.5+0.5*math.sin(9*a-2*t+d*0.18)
        if edge > 0:
            s.put(x, y, rgba('491132', 128))
            s.put(x, y, rgba('ff3a05', round((34+48*flow+47*pulse)*heat)))
            if seam < 4.5 and d < radius-2:
                light = (1-seam/4.5)*heat
                s.put(x, y, rgba('ff3c0b', round(226*light)))
                if seam < 1.6:
                    s.put(x, y, rgba('ffcf3c' if flow+pulse > 0.89 else 'ff720a',
                                     round(heat*(100+106*flow))))
        # Travelling hot fronts encircle the lava.
        if abs(edge) < 8:
            s.put(x, y, rgba('ff4000', round(160*(1-abs(edge)/8)**2)))
        if abs(edge) < 1.7:
            s.put(x, y, rgba('ff7b0c', 222))
        if abs(edge) < 0.8 and math.cos(a*3-2*t) > -0.45:
            s.put(x, y, rgba('fff491', 235))
        if abs(edge-4+flow*2) < 0.6 and flow > 0.58:
            s.put(x, y, rgba('ffe957', 210))

    rng = random.Random(718)
    flames = []
    for i in range(24):
        a = (i+rng.uniform(-0.25, 0.25))*math.tau/24
        d = radius*rng.uniform(0.72, 0.94)
        if i%3 == 1:
            d *= rng.uniform(0.26, 0.76)
        x, y = polar(a, d, CENTER)
        phase = t+rng.random()*math.tau
        life = 0.66 + 0.29*math.sin(2*phase)+0.23*math.cos(3*phase)
        h = min(y-2, rng.uniform(12, 27)*life*heat*front)
        w = rng.uniform(2.8, 6)*math.sqrt(life*heat)*front
        flames.append((y, x, h, w, phase))
    for y, x, h, w, phase in sorted(flames):
        s.glow(x, y-h*0.33, w*3.6, rgba('ff4506', 195))
        lean = 3*math.cos(phase)+1
        tongue(s, x-w*0.8, y-1, h*0.62, w*0.55, phase+2, lean-2)
        tongue(s, x+w*0.9, y, h*0.48, w*0.6, phase+4, lean+2)
        tongue(s, x, y+1, h, w, phase, lean)
    # Detached cinders rise independently of the surface pulse.
    for i in range(42):
        a = rng.random()*math.tau
        x, y = polar(a, radius*rng.uniform(0.24, 0.92), CENTER)
        u = (rng.random()+f/16)%1
        x += 3*math.sin(a+t)-u*4
        y -= u*25
        if y < 2:
            continue
        alpha = round(255*math.sin(u*math.pi)**0.48)
        s.stroke((x, y), (x+1, y+2), 0, rgba('ff5a10', alpha))
        s.put(x, y, rgba('ffe678', alpha))
    if f >= 3:
        beacons(s, 49, f)
    return s


def field_sheet():
    sheet = Sprite()
    spells = (hellstorm,)
    for index, spell in enumerate(spells):
        for f in range(FRAMES):
            sheet.stamp(spell(f), f%8*SIZE, (index*4+f//8)*SIZE, SIZE)
    return png(8*SIZE, 4*SIZE*len(spells), sheet)


if __name__ == '__main__':
    (OUT / 'fields.png').write_bytes(field_sheet())

"""Bake animated spell remnants at one sprite pixel per world pixel."""

import math
import random
from functools import lru_cache

from effects import OUT, Sprite, png, polar, prism, rgba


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


def winter_crown(f):
    s = Sprite()
    front, frost = growth(f)
    radius = 43*front
    t = math.tau*f/16
    wave = f%8/8
    # Cracked lake ice. A blue wave travels through the seams on each tick.
    for x, y, d, a, seam in plates(43, 172):
        edge = radius-d+0.8*math.cos(12*a)
        pulse = max(0, 1-abs(d-wave*43)/8)
        if edge > 0:
            blue = 0.5+0.5*math.sin(a*6+0.07*d-t)
            s.put(x, y, rgba('132e87', 161))
            s.put(x, y, rgba('11deff', round((20+52*blue+67*pulse)*frost)))
            if seam < 2.6:
                s.put(x, y, rgba('97f9ff', round((1-seam/2.6)*(68+130*pulse))))
        if abs(edge) < 7:
            s.put(x, y, rgba('159bff', round(176*(1-abs(edge)/7)**2)))
        if abs(edge) < 1.35:
            s.put(x, y, rgba('52daff', 192))
        if abs(edge) < 0.7 and math.cos(4*a-t) > -0.42:
            s.put(x, y, rgba('efffff', 226))

    # Six crystal veins grow out from the impact, splitting into smaller arms.
    vein = rgba('54ceff', 189)
    for i in range(6):
        a = math.tau*i/6-math.pi/2
        end = radius*0.77
        s.stroke(CENTER, polar(a, end, CENTER), 1.6, rgba('28a3ff', 100), 0.6)
        s.stroke(CENTER, polar(a, end, CENTER), 0, rgba('c8ffff', 167))
        for j in (0.3, 0.58):
            start = polar(a, end*j, CENTER)
            for side in (-1, 1):
                tip = polar(a+side*0.86, end*0.27, start)
                s.stroke(start, tip, 1.2, vein)
                s.stroke(start, tip, 0, rgba('dbffff', 191))
        for side in (-1, 1):
            s.stroke(polar(a, end*0.19, CENTER), polar(a+side*math.pi/6, end*0.44, CENTER), 0, vein)
        s.dot(*polar(a, end, CENTER), 1, rgba('bdffff', 204))
        s.glow(*polar(a, wave*radius, CENTER), 9, rgba('87faff', 110))
    s.spark(*CENTER, 3, rgba('efffff'))

    # Stagger the crystal clusters and keep the center clear for combat.
    for i in range(8):
        a = (i+0.5)*math.tau/8
        x, y = polar(a, radius*0.83, CENTER)
        phase = t+2.4*i
        grow = min(1, max(0, (f-1-i%3)/4))
        length = (14, 8, 11, 15, 10, 21, 16, 12)[i]*grow*frost
        if length < 1:
            continue
        s.glow(x, y, 10, rgba('00baff', 207))
        for lean in (-1, 1, 0):
            root = (x+lean*3, y)
            angle = math.cos(a)*0.45+0.58*lean-math.pi/2
            tip = polar(angle, length*(0.53 if lean else 1), root)
            prism(s, root, tip, (2.7 if lean else 4.4)*frost, (phase/math.tau)%1)
            if not lean and math.sin(phase) > 0.72:
                s.spark(*tip, 3, rgba('dbffff'))
    rng = random.Random(252)
    for i in range(26):
        a = rng.uniform(0, math.tau)
        u = (rng.random()+f/16)%1
        x, y = polar(a, radius*rng.uniform(0.22, 1), CENTER)
        x += 4*math.sin(t+i)
        y -= u*18
        if 0.35 < u < 0.65 and i%2:
            s.spark(x, y, 2, rgba('dcffff'))
        else:
            s.put(x, y, rgba('a9faff', round(246*math.sin(u*math.pi))))
    if f >= 3:
        beacons(s, 43, f)
    return s


def field_sheet():
    sheet = Sprite()
    spells = (hellstorm, winter_crown)
    for index, spell in enumerate(spells):
        for f in range(FRAMES):
            sheet.stamp(spell(f), f%8*SIZE, (index*4+f//8)*SIZE, SIZE)
    return png(8*SIZE, 4*SIZE*len(spells), sheet)


if __name__ == '__main__':
    (OUT / 'fields.png').write_bytes(field_sheet())

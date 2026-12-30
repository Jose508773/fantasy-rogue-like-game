"""Original Duskspire weapon animations. Run with Python 3 to bake the atlas."""

from math import atan2, cos, hypot, pi, sin, tau
from random import Random

from effects import OUT, Sprite, png, polar, rgba


def point(angle, distance, center=(64, 64)):
    return polar(angle, distance, center)


def tint(rgb, alpha=1):
    return rgba(rgb, min(255, max(0, round(255*alpha))))


def slash(f, blood=False):
    s = Sprite()
    t = f/11
    fade = 1-max(0, (t-0.63)/0.41)**1.4
    # The regular cut follows the sword arm. The two edges of the cleaver
    # chase each other around the knight, folding inward at the end.
    head = -1.74 + (4.8 if blood else 3.44)*(1-(1-t)**2.2)
    span = min(3.34, 0.44+6*t)*(0.45+0.55*fade)
    for y in range(-62, 63):
        for x in range(-62, 63):
            r, a = hypot(x, y), atan2(y, x)
            u = (head-a) % (pi if blood else tau)
            if u > span:
                continue
            v = u/span
            blade = (1-v)**0.75 * min(1, u*6+0.1)
            edge = 54-8*v*v if blood else 53-4*v
            depth = edge-r
            if -6 < depth < blade*29:
                s.put(64+x, 64+y, tint('fb003f' if blood else '524aff', 0.34*fade*blade))
            if -1 < depth < 15*blade:
                steel = ('ffeeae','ff6464','ff1636','aa003d') if blood else (
                    'fff9d9','cafbff','7ab7ff','6044e2')
                k = depth/max(0.1, blade)
                color = steel[0 if k < 2 else 1 if k < 4 else 2 if k < 8 else 3]
                s.put(64+x, 64+y, tint(color, fade*(1-0.5*v)))
            if abs(depth-20*blade) < 0.9 and v < 0.8:
                s.put(64+x, 64+y, tint('ff5139' if blood else 'a887ff', fade))
            if blood and 0 < depth < (9+18*max(0, cos(u*16))**6)*blade:
                if depth > 9*blade:
                    s.put(64+x, 64+y, tint('ff0032', 0.8*fade))
    rng = Random(70)
    for turn in ([0, pi] if blood else [0]):
        tip = point(head+turn-0.08, 52)
        s.glow(*tip, 13, tint('ff3d24' if blood else '80caff', fade))
        if f < 10:
            s.spark(*tip, round(6*fade), tint('ffffc6'))
        for _ in range(28):
            age = t-rng.random()*0.63
            a = head+turn-rng.uniform(0.15, 3)
            r = rng.uniform(39, 54)
            if age < 0:
                continue
            if blood:
                # Drops spiral back from the cut to the wielder.
                r *= 1-age**1.7
                a += age*1.7
                s.stroke(point(a, r), point(a-0.14, r+3), 1.3, tint('ff1345', fade))
                s.put(*point(a, r), tint('ffcc9f', fade))
            else:
                r += age*11
                s.stroke(point(a, r), point(a-0.09, r-1), 0, tint('b9ecff', fade))
                if f < 9 and rng.random() < 0.14:
                    s.spark(*point(a, r), 2, tint('fffff4'))
    return s


CLIPS = (
    slash, lambda f: slash(f, True),
)


def bake():
    sheet = Sprite()
    for row, draw in enumerate(CLIPS):
        for f in range(12):
            sheet.stamp(draw(f), 128*f, 128*row, 128)
    return png(128*12, 128*len(CLIPS), sheet)


if __name__ == '__main__':
    (OUT / 'weapons.png').write_bytes(bake())

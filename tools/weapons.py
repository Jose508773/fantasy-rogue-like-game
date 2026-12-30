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


def scythe(f, ring=0):
    s = Sprite()
    t = tau*f/12
    deep, mid, rim = [('6732ce','aa60ff','ebcdff'),('9c126d','ff348c','fff3c3'),
                      ('4b20b6','9180ff','86ffff')][ring]
    # Curved wake follows the orbit behind the cutting edge.
    for j in range(60):
        u = j/60
        x = 68-u*u*(19 if ring == 2 else 25)
        for k in (-1, 0, 1):
            d = x+k*(7+sin(u*7+t)*3)+sin(u*12-t)*2
            s.dot(d, 64-j, 4*(1-u), tint(deep, 0.11))
            s.dot(d, 64-j, 1.6*(1-u), tint(mid if k else rim, 0.95-u))
    for j in range(11):
        v = (j*0.37+f/12)%1
        s.dot(62-20*v*v+10*sin(j*7+t), 64-58*v, 1.6*(1-v), tint(rim, 1-v))
    s.glow(69, 61, 29, tint(mid, 0.6))
    handle = ((45, 77), (78, 55))
    for w, color in ((4, '130e26'), (3, '8a4c46'), (1, 'ffd26a')):
        s.stroke(*handle, w, tint(color), w)
    for i in range(5):
        s.stroke((49+4*i, 71-2.6*i), (52+4*i, 76-2.6*i), 1, tint('322045'), 1)
    # Curved silver bevel with a moving reflection and a hooked tip.
    for side in ([1,-1] if ring else [1]):
        for i in range(43):
            u = i/42
            y = 46+42*u
            x = 72+side*(5+12*sin(u*pi*0.85)-5*u*u)
            w = max(0, round((6+1.6*sin(pi*u))*(1-u**2)))
            for k in range(-w-1,w+2):
                c = ('170c2c' if abs(k)>w else 'fffafd' if k>=w-1 or abs(u-f/12)<0.046
                     else rim if k>0 else mid if k>-3 else deep)
                s.put(x+k*side,y,tint(c))
        s.spark(72+side*14,55+6*sin(t),3,tint(rim))
    s.dot(70,55,8,tint('1f1236'))
    s.dot(70,55,6,tint('ffcc68' if ring else mid))
    s.dot(70,55,4,tint(deep))
    if ring:
        s.dot(70,55,4,tint('fff0de'))
        for x in (68,72):
            s.dot(x,55,1,tint('250837'))
            s.stroke((x,58),(x,61),0,tint('fff0de'))
    else:
        s.spark(70,55,round(3+sin(t)),tint(rim))
    return s


def soul_cut(f):
    s = Sprite()
    t = f/11
    s.glow(64, 64, 40, tint('ad25ff', 0.78*(1-t)))
    for side in (-1, 1):
        a = side*0.74
        s.stroke(point(a+pi, 29-11*t), point(a, 23+36*t), 5*(1-t), tint('ce50ff', 1-t))
        s.stroke(point(a+pi, 23-12*t), point(a, 18+36*t), 2*(1-t), tint('fffaff', 1-t))
    for i in range(12):
        a = i*tau/12+t
        s.dot(*point(a, 12+t*(31+10*sin(7*i))), 3*(1-t), tint('ff8fff', 1-t))
    return s


CLIPS = (
    slash, lambda f: slash(f, True),
    scythe, lambda f: scythe(f, 1), lambda f: scythe(f, 2), soul_cut,
)


def bake():
    sheet = Sprite()
    for row, draw in enumerate(CLIPS):
        for f in range(12):
            sheet.stamp(draw(f), 128*f, 128*row, 128)
    return png(128*12, 128*len(CLIPS), sheet)


if __name__ == '__main__':
    (OUT / 'weapons.png').write_bytes(bake())

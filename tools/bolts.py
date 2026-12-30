"""Twelve flight poses for each hostile projectile, aimed to the right."""
from math import cos, sin, tau

from effects import OUT, Sprite, png, polar
from weapons import tint


# Caster, energy, edge. Order matches the caster IDs in js/danger-art.js.
BOLTS = (
    ('mage', 'ff154d', 'ff96be'),
    ('watcher', 'd523ff', 'ff96ea'),
    ('lich', '1af6a3', 'daffb0'),
    ('wyrm', 'ff4a04', 'ffe553'),
    ('king', 'ff1030', 'ffbc37'),
    ('siren', 'c839ff', 'ffc2ff'),
    ('seraph', '37a7ff', 'c3ffff'),
    ('sniper', 'ff1644', 'ff8878'),
    ('hook', 'ff771d', 'ffe694'),
)


def bolt(name, color, rim, f):
    s = Sprite()
    t = tau*f/12
    ink, white = tint('170b24'), tint('ffffe7')
    s.glow(32, 32, 17+2*cos(t), tint(color, 0.7))
    for side in (-1, 1):
        # Thin wakes reveal direction but leave the center as the clear hit point.
        for j in range(31):
            u = j/31
            y = 32+side*(3+sin(t-9*u)*2.8)
            if name == 'sniper':
                y = 32+side*(1+u*2)
            if name == 'hook':
                y = 32+side*(6+u*4)
            r = (4.8 if name == 'wyrm' else 2.6)*(1-u)
            s.dot(32-j, y, r, tint(color, (1-u)*0.66))
            s.put(32-j, y, tint(rim, 1-u))
        for i in range(4):
            u = (f/12+i*0.25)%1
            s.put(30-27*u,32+side*(6+3*cos(8*u+i)),tint(rim,1-u))

    if name == 'sniper':
        for w, c in [(4,ink),(3,tint(color)),(1,white)]:
            s.stroke((9,32), (42,32), w, c)
        for sign in (-1,1):
            s.stroke((38,32),(27,32+5*sign),1,tint(rim))
        s.spark(36,32,round(4+2*sin(t)),white)
    elif name == 'hook':
        for side in (-1, 1):
            for w, c in [(3,ink),(2,tint(color)),(1,tint(rim))]:
                s.stroke((39,32), (25,32+side*7), w, c, w)
                s.stroke((25,32+side*7), (28,32+side*2), w, c)
        s.stroke((25,32), (40,32), 1, white, 1)
        s.spark(27+f,32,2,white)
    else:
        if name == 'siren':
            for i in range(2):
                v = (f/12+i/2)%1
                for j in range(-12,13):
                    s.put(*polar(j/13,7+v*6,(32,32)),tint(rim,1-v))
        if name == 'king':
            for j in range(5):
                a = j*tau/5+t
                s.stroke(polar(a,5,(32,32)),polar(a+0.32,12,(32,32)),2,tint(rim))
        if name == 'seraph':
            for sign in (-1,1):
                for j in range(3):
                    s.stroke((33,32+4*sign),(21+j*3,32+sign*(13-j*3+sin(t)*2)),
                             1.8,tint(rim if j else 'fffaff'))
        if name == 'mage':
            for i in range(3):
                a = tau*i/3+t
                for j in range(10):
                    s.put(*polar(a-j/9,9-j*0.23,(32,32)),tint(rim,1-j/11))
        # A dark silhouette and a shared red warning edge survive bright spells.
        for r, c in [(7,ink), (6,tint('ff2946')), (5,tint(color)), (3,tint(rim))]:
            s.dot(32,32,r,c)
        if name == 'lich':
            s.dot(33,31,4,tint('d5ffbb'))
            for x in (31,35):
                s.dot(x,31,1,ink)
                s.stroke((x,34),(x,36),0,white)
        elif name == 'watcher':
            s.dot(32,32,4,white)
            s.stroke((33,29),(33,35),1,ink,1)
            s.put(33,30,white)
        elif name == 'wyrm':
            for i in range(3):
                s.stroke((33,32),(14+3*cos(t+2*i),28+4*i+sin(t+i)*3),2,tint(rim,0.83))
            s.dot(33,32,3,white)
        else:
            s.spark(33,32,round(3+sin(t)),white)
    return s


def bake():
    sheet = Sprite()
    for row, spec in enumerate(BOLTS):
        for f in range(12):
            sheet.stamp(bolt(*spec, f), f*64, row*64, 64)
    return png(12*64, len(BOLTS)*64, sheet)


if __name__ == '__main__':
    (OUT / 'bolts.png').write_bytes(bake())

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


def discharge(s, path, power, gold):
    """Put a white filament inside two layers of ionized air."""
    deep, rim = ('ff4b06', 'ffb70f') if gold else ('4331ff', '27ddff')
    for width, color, alpha in [(5, deep, 0.12), (2, rim, 0.68), (1, 'fffff1', 1)]:
        for p, q in zip(path, path[1:]):
            w = width*power
            s.stroke(p, q, w, tint(color, alpha*power), w)


def storm(f, gold=False):
    s = Sprite()
    power = (0.45, 1, 0.95, 0.6, 0.36, 1, 0.87, 0.52, 0.31, 0.23, 0.11, 0.06)[f]
    t = f/11
    rng = Random(983+f//3)
    hit = (64, 102)
    color = 'ff9e16' if gold else '398aff'
    # The two return strokes take different paths to the same impact.
    path = [(64, 14)]
    for j in range(1, 6):
        x = rng.randrange(55, 73)
        y = 15*j+rng.randrange(8, 14)
        path.extend([(x, y), (x+rng.choice([-8, 6, 9]), y-rng.randrange(0,5))])
    path.append(hit)
    if gold:
        for sign in [-1, 1]:
            discharge(s, [(64+sign*16, 13), (64+sign*20, 27), (64+sign*15, 24),
                          (64+sign*18, 43), path[6]], power*0.62, gold)
    for j in [2, 4, 7]:
        x, y = path[j]
        d = -1 if x < 64 else 1
        discharge(s, [(x,y), (x+13*d,y+16), (x+10*d,y+7), (x+24*d,y+21)],
                  power*0.52, gold)
    discharge(s, path, power*0.91, gold)
    if gold:
        for i in range(90):
            a = tau*i/90
            s.put(64+19*cos(a), 13+5*sin(a), tint('ffe067', 1-t))
        s.spark(64, 13, round(10*power), tint('fff9e9'))
    else:
        for dx, dy, size in [(-12,14,6), (12,13,7), (4,10,9), (-6,11,7)]:
            x = 64+dx+sin(t*7+dx)
            s.dot(x, dy+1, size, tint('72d6ff', 0.7*power))
            s.dot(x, dy, size, tint('393470', 1-t))
            s.dot(x, dy-2, size-2, tint('7567b9', 0.77*(1-t)))
    s.glow(*hit, 36, tint(color, power))
    s.glow(64, 16, 19, tint(color, power*0.8))
    s.spark(*hit, round(13*power), tint('ffffc4' if gold else 'd5ffff', power))
    for i in range(32):
        a = tau*i/32
        d = (8+34*t)*(0.83+0.17*sin(i*11))
        x, y = 64+cos(a)*d, 102+sin(a)*d*0.35
        s.stroke((x,y), (x-8*t*cos(a), y-5*sin(i*6)**2), 1.3*(1-t), tint(color, 1-t))
        s.put(x, y, tint('ffed86' if gold else 'a6ffff', 1-t))
    return s


def chain_flash(f):
    s = Sprite()
    t = f/11
    s.glow(64, 64, 49, tint('ff7a00', 1-t))
    for j in range(8):
        a = tau*j/8+0.4*t
        d = 5+t*37
        discharge(s, [point(a,d*0.4), point(a+0.41,d), point(a-0.09,d*0.84),
                      point(a, d+14)], 1.3-t, True)
    s.spark(64, 64, round(14*(1-t)), tint('fff5bf'))
    return s


def miasma(f, flower=False):
    s = Sprite()
    t = f/11
    fade = 1-max(0,(t-0.50)/0.54)**1.4
    spread = 1-(1-min(1,(t+0.07)*2.1))**3
    radius = 53*spread
    # Vapor follows the pulse outwards in curling bands of different speeds.
    for y in range(-58, 59):
        for x in range(-58, 59):
            d = hypot(x,y)
            if d > radius+6:
                continue
            a = atan2(y,x)
            roll = 2.5*sin(8*a-9*t)+1.8*cos(13*a+5*t)
            edge = radius-d+roll
            if edge > 0:
                s.put(64+x,64+y,tint('4c0a59' if flower else '096445',0.38*fade))
            if -1 < edge < 10+roll:
                band = sin(9*a-6*t+edge/4)
                s.put(64+x,64+y,tint('98f62a' if flower else '24f780',fade*(0.38+0.22*band)))
            if abs(edge) < 0.8:
                s.put(64+x,64+y,tint('d9fd87',0.87*fade))
            if flower:
                # A dark blossom unfurls inside the ring of spores.
                u = d/radius
                vein = abs(sin(4*a+u*1.6-t*0.84))
                border = max(0,sin(pi*u))**0.72
                if 0.16 < u < 1 and vein < border:
                    color = ('ffc294' if vein < 0.065 else 'ff6aab' if border-vein < 0.11
                             else 'd01a86' if u > 0.57 else '68329a')
                    s.put(64+x,64+y,tint(color,fade*(0.35+0.57*u)))
                if 0.24 < u < 0.36 and sin(a*12) > 0.2:
                    s.put(64+x,64+y,tint('f8ce49',fade))
    rng = Random(452)
    for i in range(34):
        a = i*tau/34+0.32*t
        x,y = point(a, radius*rng.uniform(0.65,0.94))
        q = (rng.random()+t)%1
        y -= 12*q
        size = (3 if flower else 6)*sin(pi*q)
        if i%3 == 0 or flower:
            s.glow(x,y,7,tint('9cff21',0.44*fade))
            s.dot(x,y,size,tint('457529',0.83*fade))
            s.dot(x,y-1,size*0.72,tint('cbff56',0.96*fade))
            s.put(x-1,y-size+1,tint('ffffc6',fade))
        else:
            s.glow(x,y,11,tint('20ff90',0.45*fade))
            for j in range(23):
                p = point(j*0.22+2*a, size*(1-j/24),(x,y))
                s.put(*p,tint('9fffca',fade*0.64))
    return s


def leaf(s, x, y, a, length, fade):
    """Two tapered halves meet at a pale midrib."""
    for j in range(length):
        w = round(length*0.26*sin(pi*j/length))
        p = point(a, j, (x,y))
        for i in range(-w,w+1):
            color = '0a6747' if i < 0 else 'b3f663' if i else 'efffbd'
            s.put(*point(a+pi/2,i,p),tint(color,fade))


def briar(f, thorn=False):
    s = Sprite()
    t = tau*f/12
    s.glow(62,64,22,tint('09ff77',0.62 if thorn else 0.32))
    for side in (-1,1):
        for j in range(59):
            u = j/59
            y = 64+side*(sin(15*u-2*t)*6 if thorn else sin(5*u-t)*u*4)
            s.dot(60-j,y,1,tint('169833',1-u))
            s.put(60-j,y,tint('a4ff52',1-u))
            if thorn and (j+2*f)%12 == 0:
                s.stroke((60-j,y),(56-j,y+6*side),1,tint('ffe566',1-u))
        for j in range(3):
            leaf(s,34+j*4,64,pi+side*(0.57+0.12*cos(t)),12,1)
    for w, c in ((3,'130f22'), (2,'9c5425'), (1,'fbd983')):
        s.stroke((28,64),(66,64),w,tint(c),w)
    # Serrated barbs fold against the shaft on the regular arrow.
    for side in [-1,1]:
        for i in range(3 if thorn else 1):
            x = 75-i*7
            y = 64+side*(10-i*2)
            s.stroke((x,64),(x-18,y),3,tint('093837'))
            s.stroke((x,64),(x-18,y),2,tint('42ff89' if thorn else 'baff8b'))
    s.stroke((58,64),(77,64),3,tint('fffac8'))
    s.spark(57+f,63,3,tint('e1ff9c'))
    return s


def brambles(f, snare=False):
    s = Sprite()
    t = f/11
    fade = min(1, (1.06-t)*2.5)
    s.glow(64,64,43,tint('60ff46',1-t))
    if snare:
        for side in [-1,1]:
            for j in range(min(110,21+f*22)):
                a = pi/2+side*j*0.033
                r = 33+4*sin(a*6-5*t)
                p = point(a,r)
                s.dot(*p,3,tint('055b35',fade))
                s.dot(p[0],p[1]-1,1,tint('96ef32',fade))
                if j%13 == 0:
                    s.stroke(p,point(a+side*0.2,r+13),3,tint('ffdb49',fade))
    for j in range(10):
        a = tau*j/10
        x,y = point(a,12+t*(35+9*sin(j*17)))
        leaf(s,x,y+t*t*9,a+2.4*t,12,fade)
    if f < 7:
        s.spark(64,64,18-2*f,tint('edff9e'))
    return s


def falling(f, maul=False):
    s = Sprite()
    t = f/11
    aura, core = ('36cdff', 'cdffff') if maul else ('ff7f18', 'fff68c')
    s.glow(64,70,58,tint(aura,0.38+0.47*t))
    for i in range(13):
        x = 64+32*sin(i*17)
        y = 62+13*cos(i*7)-((19*i+f*6)%34)
        s.stroke((x,y),(x,y-11-20*t),2,tint(aura,0.6))
        s.stroke((x,y),(x,y-8),1,tint(core))
    for dx, r, col in [(0,7,'171327'), (0,5,'a95729'), (-2,2,'ffcf59')]:
        s.stroke((64+dx,18),(64+dx,94),r,tint(col),r)
    for y in range(18,58,8):
        s.stroke((59,y+3),(69,y-1),2,tint('39223a'),2)
    s.dot(64,14,8,tint('462033'))
    s.dot(64,14,5,tint(core))
    # Two polished crescent edges, or a solid block with brass corner straps.
    for x in range(-39,40):
        u = abs(x)
        if maul:
            h = 19+4*(26<u<37)-max(0, u-36)
            mid = 75
        else:
            h = 9+max(0,u-14)**1.25*0.52 if u<=32 else 24-0.36*(u-32)**2
            mid = 74
        for j in range(-int(h)-2,int(h)+3):
            d = min(h-abs(j),39-u)
            if maul:
                col = '142044' if j>7 else '255499' if j>-11 else '488ace'
                if 27<=u<=35:
                    col = 'b15219' if j>7 else 'eda22d' if j>-11 else 'ffe790'
            else:
                col = '263756' if u<24 else '8baece' if u<30 else 'e9ffff'
                if 23<=u<=25:
                    col = 'ffbb42'
            if d<0 or u==39:
                col = '140e22'
            elif d<=3:
                col = 'fff7bd' if j<0 else core
            elif abs(x+0.55*j+42-t*84)<4:
                col = 'ffffff'
            s.put(64+x,mid+j,tint(col))
    for r,col in [(18,'311632'),(15,'ffbb48'),(12,'101534')]:
        for dy in range(-r,r+1):
            w = r-abs(dy)//2
            s.stroke((64-w,75+dy),(64+w,75+dy),0,tint(col))
    s.glow(64,75,24,tint(aura,0.84))
    for side in (-1,1):
        s.stroke((64,65),(64+7*side,74),2,tint(core),2)
        s.stroke((64+7*side,74),(64,81),2,tint(core),2)
    s.stroke((64,75),(64,91),2,tint(core),1)
    s.spark(33+round(t*62),57,6,tint(core))
    return s


def fracture(f, maul=False, echo=False):
    s = Sprite()
    t = f/11
    fade = min(1,1.7*(1.02-t))
    hot, core = ('209dff','9fffff') if maul else ('ff6317','ffea79')
    spread = 1-(1-t)**4
    radius = 8+46*spread
    s.glow(64,64,50,tint(hot,fade*0.82))
    for i in range(10):
        a = i*tau/10+0.11+echo*0.28
        prev = (64,64)
        for j in range(1,6):
            b = a+0.16*sin(i*5+j*9)
            end = point(b, radius*j/5)
            if not echo:
                s.stroke(prev,end,7-j,tint('0e0d20',fade),5-j)
                s.stroke(prev,end,3-0.48*j,tint(hot,fade),2-0.4*j)
                s.stroke(prev,end,1,tint(core,fade*(1-t)))
            prev = end
        # Ballistic chips lift off, tumble and settle back onto the ground.
        r = 8+(29+18*cos(i*4))*spread
        x,y = point(a,r)
        y -= 100*t*(1-t)
        tip = point(a+7*t,9,(x,y))
        s.stroke((x,y),tip,4,tint('151431',fade))
        s.stroke((x-1,y-2),tip,2,tint('7688b5',fade))
        s.stroke((x-2,y-3),tip,1,tint(core,fade))
    for i in range(230):
        a = i*tau/230
        d = (7+47*(1-(1-t)**2)) if echo else radius
        x,y = point(a,d+1.7*sin(a*9))
        s.dot(x,y,2,tint(hot,(1-t)**2))
        if i%23<17:
            s.put(x,y,tint(core,fade))
        if echo and i%10==0:
            s.stroke((x,y),point(a,d-15),3,tint(core,fade))
    if f<5:
        s.glow(64,64,40-5*f,tint(core))
        s.spark(64,64,26-4*f,tint('fffce4'))
    return s


def moon(f, eclipse=False):
    s = Sprite()
    phase = tau*f/12
    rim, light = ('ff8938','fff18a') if eclipse else ('37c5ff','e5ffff')
    halo = 'a338ff' if eclipse else '2395ff'
    s.glow(64,64,51,tint(halo,0.88))
    for j in range(60):
        u = j/60
        for side in (-1,1):
            y = 64+side*(13+sin(7*u-phase)*6)*(1-u)
            s.dot(60-j,y,3,tint(halo,(1-u)*0.63))
            s.put(60-j,y,tint(light,1-u))
        if (j+5*f)%20==0:
            s.dot(62-j,64+sin(j*3+phase)*14,2,tint(light))
    if eclipse:
        # Spinning solar prominences behind a black sun.
        for i in range(9):
            a = phase+tau*i/9
            for j in range(15):
                u = j/15
                x,y = point(a+u*u*0.46,17+j*(0.94+0.25*sin(i*4+phase)))
                s.dot(x,y,5*(1-u),tint(rim))
                s.dot(x,y,3*(1-u),tint(light))
        for radius,color in [(20,'ff7432'),(18,light),(15,'170637'),(12,'090516')]:
            s.dot(64,64,radius,tint(color))
        for i in range(130):
            a = i*tau/130
            x,y = 31*cos(a),8*sin(a)
            if y>0 or abs(x)>19:
                s.dot(64+x,64+y-0.32*x,2,tint('e664ff'))
                s.put(64+x,64+y-0.32*x,tint('ffeaff'))
        s.spark(*point(-phase,19),7,tint(light))
    else:
        # A moon cut out of a rotating steel disc. The inner star stays upright.
        for y in range(-22,23):
            for x in range(-22,23):
                d = hypot(x,y)
                gap = hypot(x-11*cos(phase),y-11*sin(phase))
                if d<=22:
                    if d>20 or gap<=16:
                        color = '1a214f' if d<20 else rim
                    else:
                        color = light if d>16 else '8ed7ff' if gap>19 else '5681f9'
                    s.put(64+x,64+y,tint(color))
        s.spark(*point(phase,10),6,tint(light))
        for j in range(45):
            a = phase-0.8-0.056*j
            s.dot(*point(a,26),2*(1-j/45),tint(light))
    return s


def moon_catch(f, eclipse=False):
    s = Sprite()
    t = f/11
    fade = 1-t*t
    if eclipse:
        # The corona bursts out first, then curls back into the singularity.
        r = 54-49*t*t
        s.glow(64,64,62,tint('8b33ff',fade))
        s.dot(64,64,r*0.62,tint('0e0426',0.8*fade))
        for i in range(6):
            for j in range(72):
                u = j/72
                a = i*tau/6+4*t+u*(1.65-0.5*u)
                x,y = point(a,(1-0.74*u)*r)
                s.dot(x,y,4*sin(pi*u),tint('ac36ff',fade*0.18))
                s.dot(x,y,1.5*sin(pi*u),tint('ff8f55' if i%2 else 'ecbbff',fade))
            s.spark(*point(i*tau/6+4*t,r),5,tint('fff0b6',fade))
        if f>6:
            s.stroke((64,64),(116,64),3,tint('ffbb62',fade))
            s.stroke((64,64),(12,64),3,tint('ffbb62',fade))
    else:
        for i in range(5):
            a = tau*i/5+1.3*t
            s.spark(*point(a,14+34*t),round(8-6*t),tint('cfffff',fade))
        s.glow(64,64,52,tint('6d9aff',fade))
    for i in range(240):
        a = i*tau/240
        r = (9+45*(1-(1-t)**4)) if eclipse else 50-40*t
        s.dot(*point(a,r),1,tint('ffbb60' if eclipse else '99edff',fade))
    return s


def bell(f, wings=False):
    s = Sprite()
    t = f/11
    s.glow(64,64,56,tint('ffba28',0.78))
    if wings:
        for side in (-1,1):
            for i in range(5):
                x = 64+side*(60-i*6)
                y = 46+i*10-27*sin(pi*t)
                base = (64+side*14,62+i*3)
                s.stroke(base,(x,y+4),9,tint('52356e'))
                s.stroke(base,(x,y+2),8,tint('77ceff'))
                s.stroke(base,(x,y),7,tint('fffde0'))
        for i in range(110):
            a = i*tau/110
            s.dot(64+26*cos(a),24+6*sin(a)-5*t,1,tint('ffffb0'))
    # The clapper swings against the rotation of the bell.
    for d,col in [(10,'812f1b'), (6,'ffb122'), (3,'fffd83')]:
        s.dot(64-11*cos(3*pi*t),91,d,tint(col))
    for d,col in [(10,'7a3217'), (7,'ffd053'), (3,'a2481e')]:
        s.dot(64,37,d,tint(col))
    for y in range(-24,27):
        dy = max(0,-y-4)
        w = round((424-dy*dy)**0.5+0.019*max(y,0)**2)
        for x in range(-w-2,w+3):
            u = x/w
            col = 'f4a425' if u<0.2 else 'df7112' if u<0.65 else '933717'
            if -0.68<u<-0.27 or abs(u-t*2+1)<0.1:
                col = 'fff6a0'
            if y in (11,12,19,20) or y>=25 or abs(x)>=w:
                col = '602135'
            elif y< -19 or y in (8,9,17,18,21) or abs(x)>=w-2:
                col = 'ffeb78'
            s.put(64+x,64+y,tint(col))
    s.dot(64,62,9,tint('943a1b'))
    s.spark(64,62,9,tint('acfeff' if wings else 'fff5ab'))
    s.spark(35+5*f,85,8,tint('ffffda'))
    return s


def resonance(f, choir=False):
    s = Sprite()
    t = f/11
    fade = 1-t**2
    r = 10+44*(1-(1-t)**3)
    # Bright edges follow the sound wave. Inside, a rose window opens in stages.
    s.glow(64,64,59,tint('ffe65d',0.36*(1-t)))
    if choir:
        for i in range(12):
            a = tau*i/12+0.34*t
            for side in (-1,1):
                start = point(a,r*0.24)
                for j in range(1,33):
                    u = j/32
                    tip = point(a+side*0.22*sin(pi*u),r*(0.24+0.68*u))
                    hue = '62eeff' if i%2 else 'ff96c8'
                    s.stroke(point(a,r*(0.24+0.68*u)),tip,0,tint(hue,0.11*fade))
                    s.stroke(start,tip,0,tint('ffe799',0.56*fade))
                    start = tip
            s.stroke(point(a,r-6),point(a,r+6),2,tint('fff4b0',fade))
    for i in range(340):
        a = i*tau/340
        x,y = point(a,r)
        s.dot(x,y,2,tint('ff9224',0.25*fade))
        s.put(x,y,tint('fffeab',fade))
        if i%34<25:
            s.put(*point(a,r-5),tint('ffffdc',0.73*fade))
        if not choir:
            s.put(*point(a,9+41*t),tint('ffcf62',0.67*fade))
    for j in range(12 if choir else 8):
        a = tau*j/(12 if choir else 8)+0.34*t
        x,y = point(a,r)
        if f<10:
            s.spark(x,y,round(2+(4 if choir else 2)*fade),tint('fffbc7',fade))
        x,y = point(a+0.19,r*0.78)
        s.dot(x,y-15*t,1,tint('ffffff',fade))
    return s


CLIPS = (
    slash, lambda f: slash(f, True),
    scythe, lambda f: scythe(f, 1), lambda f: scythe(f, 2), soul_cut,
    storm, lambda f: storm(f, True), chain_flash,
    miasma, lambda f: miasma(f, True),
    briar, lambda f: briar(f, True), brambles, lambda f: brambles(f, True),
    falling, lambda f: falling(f, True),
    fracture, lambda f: fracture(f, True), lambda f: fracture(f, True, True),
    moon, lambda f: moon(f, True), moon_catch, lambda f: moon_catch(f, True),
    bell, lambda f: bell(f, True), resonance, lambda f: resonance(f, True),
)


def bake():
    sheet = Sprite()
    for row, draw in enumerate(CLIPS):
        for f in range(12):
            sheet.stamp(draw(f), 128*f, 128*row, 128)
    return png(128*12, 128*len(CLIPS), sheet)


if __name__ == '__main__':
    (OUT / 'weapons.png').write_bytes(bake())

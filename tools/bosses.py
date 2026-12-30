"""Build the large actor sheet with the pixel tools from actors.py.

Cells are 160 x 128, centered on the origin. Each row has six frames.
Idle, casting and rage rows come first, followed by the goblin, merchant
and shrine. Additional rows articulate the spells and sword swing.
"""

from math import sin, cos, tau
from pathlib import Path

from actors import COLORS, pixels, dot, line, polygon, part, swing, save_png, goblin, hollow_seraph


COLORS.update({
    '1': '231543', '2': '3c226b', '3': '603d9a', '4': '8663ce',
    '5': 'be9eff', '6': 'ffe2ff', '7': '057f7e', '8': '39edbb',
    '9': 'c5fff2', 'q': '340f20', 'Q': '771d2c', 'Z': 'ba2b2c',
    'D': '281b2c', 'k': '510724', 'y': 'ff718e', 'I': 'ecd68a',
    'V': '6b3888', 'p': 'a851cb', 'P': 'f690ff',
})


def gem(x, y, radius, colors, aspect=1):
    for j in range(-radius, radius+1):
        reach = round((radius-abs(j))*aspect)
        line(x-reach, y+j, x+reach, y+j, colors[0])
        if reach:
            line(x-reach+1, y+j, x, y+j, colors[1])
        if reach >= 2:
            line(x-reach+2, y+j, x+reach-2, y+j, colors[2])
    dot(x-1, y-1, 'W')


def spike(x, y, dx, dy, breadth, colors):
    """Faceted horn, widest on the side nearest its root."""
    size = max(abs(dx), abs(dy), 1)
    u, v = round(dy*breadth/size), round(-dx*breadth/size)
    tip = x+dx, y+dy
    polygon(colors[0], (x-u, y-v), (x+u, y+v), tip)
    polygon(colors[1], (x-u, y-v), (x, y), tip)
    line(x, y, *tip, colors[2])


def fire(x, y, height, width, f, colors='RoOfFY'):
    """Offset the core and the two outer tongues of flame."""
    for j in range(height):
        t = j/height
        dx = round(t*width*0.62*sin(t*7+f*tau/6))
        size = round(width*(1-t)**0.65)
        for k in range(-size, size+1):
            heat = 1-abs(k)/(size+1)-t*0.56
            idx = min(len(colors)-1, max(0, int(len(colors)*heat)))
            dot(x+dx+k, y-j, colors[idx])
        if t<0.67:
            for sign in (-1, 1):
                dot(x+dx+sign*(size+1), y-j-2, colors[1])
    for i in range(3):
        dot(x+swing(f, width, i*2), y-height-((f+2*i)%6), colors[i+1])


def lich(f, cast, rage):
    y = swing(f, 3, 0.18)
    light = 'N7e8E9' if not rage else 'vVpPM6'
    # The mantle shreds into two tiers of dissolving spirit trails.
    for j in range(13):
        x = (j-6)*5
        end = 36 + (j%3)*3 + swing(f, 3, j*1.2)
        u = round(x*1.42)+swing(f, 5, j*0.8)
        polygon('1', (x, -3+y), (x+5, -5+y), (u+6, end-10),
                (u, end), (u-3, end-6))
        polygon('2', (x, 1+y), (x+2, 3+y), (u+3, end-9), (u, end-2))
        line(x, 4+y, u, end-2, '3')
        line(u+2, end-6, u, end, '4')
        dot(u, end+1, '5')
        dot(u+2, end+4, light[3])
    for side in (1, -1):
        def p(x, h):
            return side*x, y+h
        # Enamel shoulder cape and tall cathedral collar
        polygon('1', p(0,-22), p(35,-32), p(31,-18), p(40,7), p(29,24), p(0,29))
        polygon('3', p(8,-18), p(34,-31), p(28,-17), p(32,-4), p(8,9))
        polygon('2', p(11,-17), p(31,-27), p(23,-14), p(18,0))
        line(*p(9,-18), *p(35,-32), '5')
        line(*p(29,-18), *p(35,-32), 'T')
        for i in range(4):
            a = p(31-i*5, -15+i)
            b = p(39-i*6, 18+i*3)
            polygon('2', a, (b[0]-side*6, b[1]), b)
            line(*a, *b, '3')
        for i in range(2):
            spike(*p(27+i*5, -10), side*(7+i*4), -12+i*3, 4, 'GtY')
        part(side*8, y-15, """
            ..................ttTtt
            ..............gtTTttggttTg
            ..........gtTTttggVV4VVgtTg
            .......gTTttgVVpp4Pp4pVVVgtT
            .....gtTtgvVpPppVVVpppPpVvgTt
            ...gtTtgVVpPpVvvvvvvvVVppPVgT
            ..gTtgVVppVVvv11111111vvVVvgT
            .gtgVVpVvv11111ggttttggg111gt
            gTgVvv1111ggttTTttggtgttTTtt
            tgVv1ggttTTttgg11gtTtg11ggg
            g11gtTttgg1111111gttg
            gtTttgg...........gg
        """, flip=side==-1)
        gem(*p(27,-10), 4, light[1:4])
    # Vestment, gilded seams and a vertical chain of gems
    polygon('1', (-21,y-9), (21,y-9), (10,y+12), (13,y+30),
            (0,y+42), (-13,y+30), (-10,y+12))
    for d in (-1, 1):
        for j in range(39):
            k = round(9+abs(j-17)*0.45)
            u = d*k
            v = y-9+j
            line(u-d*7, v, u, v, '2')
            dot(u-d*4, v, '3')
            dot(u, v, '4')
            dot(u-d, v, 'v')
            dot(u-d*6, v, 't')
            dot(u-d*7, v, 'T' if (j//4)%2 else 'G')
        line(d*11, y+27, 0, y+40, 'T')
        line(d*12, y+27, 0, y+41, 'G')
        for j in range(3):
            line(d*18, y-9+j*4, 0, y+j*4+2, 'gGt'[j])
    for j in range(4):
        gem(0, y+14+j*6, 3, 'v4P')
    gem(0, y+5, 11, 'gTG')
    gem(0, y+5, 8, light[1:4])
    gem(0, y+5, 5, light[3:])
    # Spiral staff with a suspended fire. The caster raises it over its head.
    x = 43+swing(f, 2, 0.65)
    s = y+swing(f, 2, 1.2)-round(9*cast)
    for j, color in enumerate('gTtGg'):
        line(x+j, s-15, x-7+j, s+41, color)
    for j in range(9):
        u = x-round(j*0.73)
        line(u, s-11+j*6, u+3, s-12+j*6, 'G')
    spike(x-5, s+39, 0, 6, 3, 'GtY')
    for d in (-1, 1):
        spike(x+2+d*10, s-22, 3*d, -14, 3, 'GtY')
        spike(x+2+d*6, s-17, 7*d, -5, 4, 'GtT')
        line(x+2+d*10, s-21, x+2, s-11, 'Y')
    gem(x+2, s-14, 5, 'gTY')
    fire(x+2, s-20, 16+round(5*cast), 6+cast, f, light)
    part(x-7, s+2, """
        ..BBBuuuuuUBb
        .buUUBBbbbbuUB
        .BBbBBUuuuuUBb
        bUUbuuBbBBbuuB
        bBBbBUUuuuUUB
        .bBbbbBBbbbbB
        ..bUUuuuUuUu
        ....bbbBBbb
    """)
    x = -36+swing(f, 2)
    s = y+4-round(17*cast)+swing(f, 3, 2)
    polygon('2', (x-6,s+8), (x+6,s+6), (-20,y+9), (-28,y+21), (x-8,s+18))
    line(x-7, s+9, x+6, s+9, 'T')
    line(x-7, s+11, x+6, s+11, 't')
    for j in range(4):
        u, v = x+j*5-7, s-3+j%2
        line(u, v, x+j*3-4, s+5, 'B')
        line(u+1, v, x+j*3-3, s+5, 'U')
        dot(u, v-1, 'U')
        dot(u+1, v+4, 'b')
    part(x-5, s+4, "BUBuuBUuUBu .bBBUUuUBb ..bbBuUBb")
    fire(x, s-6, 11+round(5*cast), 6+cast, f+2, light)
    # Heavy hood, split jaw, crown
    polygon('1', (-20,y-14), (-15,y-37), (13,y-37), (20,y-14), (0,y+2))
    for d in (-1, 1):
        polygon('3', (d*14,y-33), (d*20,y-19), (d*15,y-9), (d*12,y-17))
        line(d*16, y-31, d*20, y-19, '5')
        line(d*20, y-19, d*10, y-3, '4')
        for i in range(3):
            spike(d*(3+i*6), y-31, d*(1+i*3), -12+i*2, 4, 'GtY')
    spike(0, y-33, 0, -14, 4, 'GtY')
    part(-14, y-36, """
        ttttGggg.............gggGtttt
        gTTttttttttgggggggttttttttTTg
        .ggTTTTTttttttttttttTTTTTgg
        .gttgggggggttTttgggggggttg
        ..ggttTttttgggggttttTttgg
        ...BUUuBuuuUUUUUUUuBUUUB
        ..bUUUuBuuuUUUUUUUBuUUUUB
        ..bUUUUuBuuUUUUUUUUUUUUUB
        ..BUUuUUUuUUUUUUUUUBuuuUB
        ..BUuBBuuUuUUUUUuUUuBBBBb
        ..bBuuuuuuuuuUuuuuuuuuUBb
        ...BbbbBuuuUUUUUuuubbbBB
        ...bKKKKKBBuUUuuBKKKKKKb
        ...KKnnnnKKBuUuBKnnnnnKK
        ...KKne8EnKKBuBKneE8enKK
        ...bKne99EnKBuBKne99EnKb
        ...bKKeeenKKBuBKnnennKKb
        ...bBKKKKKKBuuUBKKKKKKBb
        ...bBuuuUUBBKKKBUUuuUUBb
        ....bBbBUuBKKBKKBuuBBbb
        .....bbBUuuuuuuuUuuBbb
        ......bUBuBUuBUuBuUBb
        ......bUBuBUuBUuBuUBb
        ......bKKKKKKKKKKKKKb
    """, change='nvep8PEM96' if rage else '')
    part(-8, y-13+cast*2, "bBuBUuBuBuBuBUuBb bBUUuUuUUuUUuUuBb .bBBBUUuuuUUuBBb ..bbbBBBBBBBbb")
    gem(0, y-34, 6, 'gtY')
    gem(0, y-34, 4, light[2:5])


def wing(side, f, y):
    """Jointed arm and finger bones with a stretched, scalloped membrane."""
    bend = swing(f, 12, -1.02)
    flex = swing(f, 10, -2)

    def p(x, h):
        return x*side, y+h
    arm = p(10, 3)
    elbow = p(24, -15+bend//2)
    wrist = p(48, -32+bend)
    tip = p(74, -39+flex)
    ends = [p(19,22), p(36,25+bend//2), p(56,14+bend), p(73,5+flex), tip]
    for i in range(4):
        a, b = ends[i:i+2]
        mid = (a[0]+b[0])//2-side*(i+1), (a[1]+b[1])//2-11+i*2
        polygon('q', wrist, a, mid, b)
        q = (wrist[0]+mid[0]*3)//4, (wrist[1]+mid[1]*3)//4
        polygon('Q', wrist, a, q, b)
        q = (wrist[0]+mid[0])//2, (wrist[1]+mid[1])//2
        polygon('Z', wrist, a, q, b)
        line(*mid, *b, 'Z')
        line(*a, *mid, 'o')
        for j in range(2, 7):
            x = (wrist[0]*j+mid[0]*(8-j))//8
            h = (wrist[1]*j+mid[1]*(8-j))//8
            dot(x, h, 'O')
    for end in ends:
        polygon('q', (wrist[0]-2, wrist[1]), (wrist[0]+2, wrist[1]), end)
        line(wrist[0]-1, wrist[1], end[0]-1, end[1], 'O')
        line(*wrist, *end, 'D')
    for a, b in ((arm,elbow), (elbow,wrist), (wrist,tip)):
        for z, color in enumerate('fOZQqD'):
            line(a[0], a[1]+z-2, b[0], b[1]+z-2, color)
    spike(*wrist, side*3, -9, 4, 'XtY')
    spike(*elbow, -side*3, -7, 3, 'XtY')
    for j in range(3):
        x = wrist[0]+side*(4+j*6)
        v = wrist[1]+(tip[1]-wrist[1])*(4+j*6)//26
        spike(x, v-1, side*3, -5, 2, 'XtY')


def wyrm(f, cast, rage):
    y = swing(f, 3)
    for side in (-1, 1):
        wing(side, f, y)
    # Flexible plated tail. Taper the scales from the loin to a burning barb.
    for i in range(31, -1, -1):
        x = -2*i
        v = 19+y+round(16*sin(0.4+i*0.13))+round(i/31*swing(f, 5, i/8))
        size = 11-i//4
        if not i%3:
            spike(x, v-size+2, -4, -6, 2, 'XtY')
        for k in range(-size, size+1):
            length = round((size*size-k*k)**0.5)
            color = 'OfZQq'[min(4, (k+size)*5//(2*size+1))]
            if i%3==1 and k<0:
                color = 'Z'
            line(x-length, v+k, x+length, v+k, color)
        if i==31:
            fire(x, v, 14, 5, f, 'RoOfFY')
    for d in (-1, 1):
        # Haunches and tucked rear feet
        a = 19*d
        b = y+13+swing(f, 2, d)
        polygon('q', (0,y-2), (a,b-9), (a+d*7,b-2), (a+d*2,b+11),
                (a-d*6,b+21), (0,b+12))
        polygon('Q', (a,b-9), (a+d*6,b-3), (a,b+6), (a-d*6,b+9), (0,b))
        for j in range(3):
            spike(a+d*(5-j), b+j*3, d*5, -2, 2, 'XtY')
        part(a-d*11, b+15, """
            ...rQZZZZZQ
            .rQZZooOOoZQ
            QQZoOZoOOoZZQ
            QZzXXZzXXZZXx
            QzuuXzzuXzxux
            .uUB..uUB.uUB
            .UB...UB..UB
            .U....U...U
        """, flip=d<0)
    polygon('q', (-19,y-11), (0,y-24), (20,y-9), (14,y+18),
            (2,y+31), (-12,y+22), (-20,y+6))
    # Belly scales catch the light of the fire in the dragon's throat.
    for j in range(9, -1, -1):
        x = 2+round(cos(j*0.57)*4)
        h = y-17+j*4
        width = 9+round(5*sin(j*0.4))
        polygon('G', (x-width,h), (x+width,h), (x+width-3,h+6),
                (x,h+10), (x-width+3,h+6))
        polygon('t', (x-width+1,h), (x+width-1,h), (x+width-4,h+5),
                (x,h+8), (x-width+4,h+5))
        line(x, h+7, x+width-3, h+4, 'T')
        dot(x, h+6, 'F')
    for side in (-1, 1):
        x = side*18
        h = y-6+swing(f, 2, side)-round(cast*4)
        polygon('q', (side*9,h-6), (x,h-8), (x+side*9,h+1),
                (x+side*9,h+17), (x+side*3,h+12), (x-side*4,h+3))
        for j in range(3):
            a = x+side*j*3
            b = h+j*5
            spike(a, b-3, side*8, -8, 3, 'GtY')
            part(a-side*7, b-7, """
                ....fOOo
                ..OOoZZZZZ
                .OoZZZQZZZq
                oZZQQQQQZQq
                ZQQqqrQqqqq
                QQqqqq
            """, flip=side<0)
        part(x+side*1, h+7, """
            ....qQQZQq
            ..QZoooOZZq
            .QoZQZZQooZq
            qZZQZZoZZQQQq
            QzzQzXXQzzXQQ
            quBqzuBqzuBq
            uUB.UUB.uUB
            UB..UB..UB
            U...U...U
        """, flip=side<0)
    # Curved backward horns, armored snout, open articulated lower jaw
    x = 9+round(cast*4)+swing(f, 2, 0.3)
    h = y-26-round(cast*3)+swing(f, 1, 2)
    for j in range(5):
        u, v = x-12+j, h+j*5
        spike(u,v,-17+j*2,-9+j*2,5,'QZO')
        spike(u+1,v+1,-12+j*2,-5+j,3,'qQZ')
    for i in (0, 1):
        u = x-6+i*13
        polygon('G', (u+3,h), (u-5,h-3), (u-11,h-16), (u-3,h-10), (u+3,h-8))
        polygon('t', (u+1,h), (u-3,h-3), (u-11,h-16), (u-4,h-10), (u+2,h-7))
        line(u-11,h-16,u-5,h-9,'Y')
        for j in range(3):
            line(u-3+j, h-5+j*2, u+1+j, h-7+j*2, 'G')
    jaw = h+9+round(cast*6)
    polygon('q', (x-4,h+3), (x+21,h+7), (x+21,jaw+3), (x+2,jaw+5))
    if cast>=0.5:
        for i in range(4):
            fire(x+6+i*4, jaw+2, 9, 4, f+i)
        fire(x+23, jaw, 11, 7, f)
    part(x-4, jaw, """
        ...Ub...U...U...U..U...U
        .ZQUu..uU..uU..uU.uU..uU
        oZZQZZZZZZoOoOfOOOOOZOOOo
        ZoOOZZZZZZZooooooOOooooZ
        QQoOOooZZZZZZZZZoZZZQQQ
        .QQZoOOooZZZZZZZQQQQq
        ...qQQQQQQQQQQqqq
    """)
    part(x-14,h-8, """
        ....OfO........fO
        ..OfOOZOOO...ffOOZ
        .OOOZZZZZOOfffOOZZZ
        .OZZZQQQZZOOOOOOZZZZ
        oZZQQZZZZZZffOOOoZZZO
        ZQQZOOoZZZZZOOfOOOfOZZ
        QZOOOooooZZQQZZZZZOoOfZ
        OooZQQQQZoOoZQQQQQQZZZOf
        oZQQQqKKKQQZOoZZQZZZZZZOz
        ZQQqKKOfoKKQQZOOOOZQQQoOfOOOOfOOOZ
        QQQKKOFYFFfOKKQoOffOOOoffffOOZZZOoZ
        QQqqKKFFFKKKKQQQQOooOoZOOOoZQQKoOoZ
        qQQZoZqqqQQQZoOoZZZZZZZZZZQqKKqZOZ
        .QQZZZoOOOoooZZQQQQQQQQQZZZZZZZZQ
        .qQQZQQQQQQQQQqKBUUBUBuuuuUUUUBq
        ..qqQZQQqqqKKKKKBuU..U..U..uUB
        ...qqQQq.........uU.........UB
        ....qqq..........U..........U
    """)
    if rage:
        for j in range(5):
            fire(x-10-j*2, h+j*4, 10, 3, f+j)


def king(f, cast, rage):
    release = cast<0
    cast = 0 if release else cast
    y = (0, -2, -1, 0, -2, -1)[f] - round(2*cast)
    # Battle standard, broad boots and segmented mail
    for d in (-1, 1):
        tip = d*(47+swing(f, 3, d))
        end = 39+swing(f, 4, d*2)
        polygon('q', (0,y-17), (30*d,y-9), (tip,end), (26*d,end-9),
                (30*d,end+3), (11*d,36), (0,43))
        for j in range(6):
            a = d*(4+j*5)
            b = round(tip*(j+1)/6)
            polygon('R', (a,y-11), (b,end-j%2*9-1), (b-4*d,end-8))
            line(a,y-11,b,end-5, 'o' if not j%2 else 'Q')
        x = d*(13+swing(f, 5, 0.36))
        lift = max(0, d*swing(f, 4, 1.9))
        part(x-11, 23-lift, """
            ...iddddddiiiiidd
            .idsSSsddddssssdii
            .sSsssddidssSssddi
            Sssdiiddidsssdddidi
            sddiiidsssdiiidosdi
            ddiQiiidssdiiiQoddd
            ddiorKKidsiKrRodiid
            dsiQooRiiiRoOoddsdd
            isddQQoRiRoQidssdii
            .iisddioRoddssddi
            ..giddsddsdsddig
            ..ggTtgggtggtTgg
            ..digggtTTtgggii
            ..dsdidggggiidii
            .dssddiiddddssdi
            .dssdddsSssdddddi
            .ddiddsdssdiiddssdi
            .isidssdiddssssssddi
            .iisdidddddsdddddddii
            .iiidsddiiiiiiggggggi
            .ggiiiiiiggggGtttttttg
            .ggggGtTTTttGggggggggg
            .iiiggggggggiiddddddii
            ..iiiiiiiiiiiiiiiiiiii
        """, change='Sssddi' if d==1 else '')
        for j in range(4):
            u = d*(25-j*3)
            h = y+26-j*5
            polygon('i', (0,h-3), (u-7*d,h-3), (u,h+5), (d*9,h+4))
            line(u-6*d,h-2,u,h+5,'S')
            line(u,h+5,8*d,h+3,'s')
        if rage:
            fire(d*32,y+5,20,8,f+d)
        # Layered breastplate with inset channels for the glowing cracks
        polygon('D', (0,y-16), (d*24,y-22),(d*34,y-2),(d*15,y+21),(0,y+20))
        for j in range(4):
            h = y+6-6*j
            u = d*(16+3*j)
            polygon('d', (0,h+3), (u,h-6), (u-4*d,h+4), (0,h+10))
            polygon('i', (0,h+5), (u-4*d,h+1), (u-5*d,h+5), (0,h+10))
            line(0,h+9,u-4*d,h+4,'s')
        for j in range(2):
            line(d*22,y-6+j*4,d*5,y+4+j*4,'R')
            line(d*18,y-3+j*4,d*10,y+2+j*4,'O')
        # Golden trim, spiked gorget and winged shoulder guards
        lift = y+round(-6*cast if d==1 else cast)+swing(f, 2, d)
        x = d*(31+swing(f, 2, d))
        for j in range(4):
            spike(x+d*(j*4-8), lift-12+j, d*(4+j*4), -19+j*3, 5, 'DsA')
            spike(x+d*(j*4-8), lift-12+j, d*(4+j*4), -14+j*3, 3, 'QZO')
        part(x-d*14, lift-19, """
            ..........ssSSSssss
            .......ssSaaasssssdsdd
            .....sSaaasSssssddddsddi
            ...sSaaaSSssdddddidddsddi
            ..sSSSSsssdididddddddiidsdi
            .sSSssssdiiddssssdiiiiddsdii
            .SssdddiidsSSSSsssdididdddii
            .ssddiidsssssdddddssdiiddiiii
            sddiidsssdiiiiiiiiddsdddiiidd
            sdiidsddiiKgggttgggiidddiiddii
            sdissdiiigTttgGGtttTggiiiiddii
            ddidiiiigtTiidsssddigTtgiiiiii
            iidiidgtTgisSSsssssdigTTtgiiiii
            idiigTTgiissssssssdddiigtTTtggi
            iigtTgiiisssdddddddddiiiigggTttg
            gTTtiiiiiiddsddddiiiiiiigttTTgg
            ttgiiiiiiiidiiiiiiiiigtTTgggiii
            giiiiiiiiiiiggggggtTTgggiiissii
            iggggggttTTTTttggggiiisssddi
            gtttTtttggggiiiiisssdsddiii
            iiiiggiiiiiissddssdddiii
            ...iidsssssssdddddiii
            .......iiiiiiiiiii
        """, flip=d<0)
        gem(x+d, lift-5, 6, 'gtY')
        gem(x+d, lift-5, 4, 'RoO')
        # Gauntlet, with three articulated overlapping plates
        for j in range(3):
            a = x+d*j
            b = lift+j*4+2
            polygon('i', (a-7,b), (a+9,b), (a+8,b+7), (a-10,b+7))
            line(a-7,b+2,a+7,b,'s')
            line(a-8,b+4,a+7,b+2,'d')
            spike(a+6*d,b+3,7*d,-4,2,'dsA')
        if d==1:
            if release:
                x -= (0,1,3,4,2,0)[f]
            angle = (-0.19,0.08,0.39,0.46,0.28,0.09)[f] if release else -0.21*cast
            sword(f, x+4, lift+18, rage, angle)
        part(x-8, lift+11, """
            ....gtTttTTttgg
            ..gtTggggggggTtgg
            .gtgsssSSssssdggti
            .igSssssddddiidigi
            issdsssdisssddiddi
            sssisssddissssiddi
            dddissddiiddddiidi
            sdsisssdsidssdidii
            dididdsdiidddiidi
            iiiidiiddiiiiiid
            .iidiiiddiiiddi
            ...iiiiiiiiii
        """)
    # The central sash, belt and beating heart
    for d in (-1, 1):
        polygon('R', (d*9,y+18), (d*14,y+37), (d*3,y+31), (0,y+41), (0,y+19))
        line(d*8,y+21,d*12,y+34,'T')
        line(0,y+37,d*7,y+29,'t')
        line(d*16,y+15,0,y+18,'T')
        line(d*16,y+18,0,y+21,'G')
        line(d*14,y+16,0,y+19,'g')
    gem(0,y+19,7,'gtT',1.3)
    gem(0,y+19,4,'QOf',1.2)
    gem(0,y+4,11,'qgR')
    gem(0,y+4,8,'RoO')
    gem(0,y+4,4+int(f%3==0),'OfF')
    # Crescent horns. Their tips flare like embers as rage takes hold.
    for d in (-1,1):
        def p(x,h):
            return d*x, y+h
        polygon('g',p(10,-26),p(20,-24),p(29,-34),p(30,-50),p(23,-40),p(10,-36))
        polygon('Q',p(14,-27),p(21,-28),p(28,-37),p(30,-50),p(22,-38),p(12,-34))
        polygon('Z',p(17,-30),p(23,-32),p(29,-44),p(23,-38),p(15,-35))
        line(*p(30,-50),*p(22,-38),'F')
        line(*p(22,-38),*p(11,-35),'O')
        for j in range(4):
            line(*p(15+j*3,-34-j),*p(17+j*3,-26-j*2),'D')
            line(*p(16+j*3,-34-j),*p(18+j*3,-26-j*2),'o')
        if rage:
            fire(d*26, y-37, 14, 4, f)
        for i in range(2):
            spike(*p(7+i*6,-33), d*(2+i*3), -16+i*4, 4, 'GtY')
    spike(0,y-35,0,-17,5,'GtY')
    part(-17,y-38, """
        gttTtttgggggggggggggggggggggtttTttg
        .gttttTTTTTTttGGGGGttTTTTTTttttttg
        .dgtttgGggttTTTTTTTTTttgggGtTttgd
        .dsgggttttgggggtTtgggggttttgggsd
        .dsssdgggtTTTtttTtttTTTtgggdsSsd
        .iddsssssggggggtTtggggggsssSssdi
        .iiddssdssSSSsgtTtgsSSSssdsdddii
        .isdidsddsssSsgtTtgsssSsssddidsi
        .isdddiidsdsssgtTtgssssddiiiddsi
        .isdsssdiiidssgtTtgssdiiiidssssd
        .isdddssssdiidgtTtgdiiidsssssdsd
        .idddiddssssddgtTtgddsssssdidddi
        .iidiiiiiidsssgtTtgsssdiiiiiidii
        .isdKKKKKiiidsgtTtgsdiiiKKKKKdsi
        .isdKKroooKKKKgtTtgKKKKooorKKdsi
        .isdKKKOOFfooKgGTGgKooofFOOKKdsi
        .isdiKKKoFFFFfKgTgKfFFFFoKKKidSi
        .dSdiKddKroFFFKGtGKFFFoKKddKidSi
        .dSdiidssKKKroKGTGKooKKKssdiidSi
        .dSdiisdsdidiidgtgdiiididsdiiDSi
        .dSdsisdiisdssigtgisdsdiidsisdSi
        .dsddisdiisddiigtgiiddsiidsiddsi
        ..dsdisdiKsdKidgggdiKdsKidsidds
        ..isdiddKKsdKidgggdiKdsKKddidsi
        ...isidsKKsdKidgggdiKdsKKsdidi
        ....idiidKsdKidgtgdiKdsKdiidi
        .....ididKsdKidgtgdiKdsKdidi
        ......didKsdKidgtgdiKdsKdid
        .......idKsdKidgtgdiKdsKdi
        ........ididKidgtgdiKdidi
        .........idiKidgtgdiKidi
        ...........iiidgtgdiii
        .............idgtgdi
        ...............gtg
    """)
    gem(0, y-35, 8, 'gtT')
    gem(0, y-35, 6, 'RoO')
    gem(0, y-35, 3, 'OfF')


def sword(f, x, y, rage, angle):
    # Sweep the whole blade about the hand, leaving the fist in front of the grip.
    previous = pixels.copy()
    pixels.clear()
    for j, color in enumerate('gtYgg'):
        line(x+j, y-10, x+j, y+13, color)
    gem(x+2, y+14, 4, 'gtT')
    for side in (-1, 1):
        spike(x+2+side*6,y-9,side*11,-6,4,'GtY')
        line(x+2+side*14,y-12,x+2,y-7,'T')
    u = x+15
    polygon('d', (x-4,y-11), (u,y-56), (u+3,y-42), (x+10,y-11))
    polygon('S', (x-4,y-11), (u,y-56), (x+2,y-11))
    line(x-4,y-11,u,y-56,'A')
    line(x+10,y-11,u+3,y-42,'o')
    spike(x+3,y-10,10,-37,4,'QRo')
    for i in range(6):
        gem(x+4+i*2, y-14-i*6, 2, 'RoF')
    for i in range(5 if rage else 3):
        fire(x+12+i*2, y-17-i*6, 9+i*2, 3, f+i)
    gem(x+3, y-10, 7, 'gtT')
    gem(x+3, y-10, 5, 'RoF')
    blade = pixels.copy()
    pixels.clear()
    pixels.update(previous)
    # Inverse sampling keeps the edge solid at intermediate angles.
    ca,sa = cos(angle),sin(angle)
    for a in range(-28,60):
        for b in range(-68,22):
            color = blade.get((x+round(a*ca+b*sa),y+round(b*ca-a*sa)))
            if color:
                dot(x+a,y+b,color)


def merchant(f, cast, rage):
    for d in (-1,1):
        for j, color in enumerate('wxzxw'):
            line(d*19+j-2,-12,d*19+j-2,19,color)
        spike(d*19,-13,0,-6,2,'gtT')
    # Striped cloth awning and lanterns
    for j in range(-3,4):
        x = j*6
        u = j*7
        y = -7+swing(f,1,j)
        polygon('t' if j%2 else 'R', (x-3,-18), (x+3,-18),
                (u+3,y+1), (u,y+3), (u-3,y+1))
        line(x-3,-18,u-3,y+1,'Y' if j%2 else 'O')
        line(u-2,y+1,u+2,y+1,'T')
    for d in (-1,1):
        gem(d*18,-1,4,'tfY' if (f+d)%3==0 else 'tOf')
    gem(0,-13,7,'gtY')
    gem(0,-13,4,'rRo')
    part(-8,-6+swing(f,1), """
        .....jJCjjC
        ...jCCjjjCCc
        ..jCccGTtCccc
        .CccggTFTggcc
        .ccKiKgggKiiic
        .ccKYYKKKKYYKc
        .cciKKKKKKKKic
        .cCcciijjicccC
        .cCCjjjJjjjCCc
        cccCCggTYTgCCcc
        CcCCggTgggTgCCCc
        CjCtggTccctgCCjC
        .JctttCcccCtttcJ
    """)
    for i in range(12):
        color = 'zXxwwxXXxxww'[i]
        line(-22,8+i,22,8+i,color)
    for d in (-1,1):
        line(d*17,10,d*17,19,'w')
        part(d*17-3,4,".tTt ..t .AAA aaaaA aAAaA .aaa", change='aRAo' if d==1 else 'aCAj')
    gem(0,14,6,'gTt')
    gem(0,14,3,'gtY')


def shrine(f, cast, rage):
    for d in (-1,1):
        for j in range(3):
            spike((14+j*4)*d, 13, d*(j+1), -19+j*6, 3, 'dsS')
        fire(16*d,9,10,3,f+d,'rRomMP')
    for j in range(10):
        w = 16+j//3*2
        line(-w,10+j,w,10+j,'Ssdi'[j%4])
    polygon('i',(-10,10),(-7,-11),(0,-21),(7,-11),(10,10))
    for d in (1,-1):
        line(d*10,10,d*7,-11,'s')
        line(d*7,-11,0,-21,'a')
        line(d*6,10,d*4,-11,'v')
    gem(0,-5+swing(f,1),10,'vVp',0.7)
    gem(0,-5+swing(f,1),7,'rRm',0.7)
    gem(0,-5+swing(f,1),4,'mMP',0.7)
    for j in range(8):
        dot((j%2*2-1)*(8+j), -((j+f)%6)*3, 'mM'[j%2])


def seraph(f, cast, rage):
    spread = (0.83,0.34,-0.25,-0.42,-0.15,0)[f] if cast<0 else cast
    hollow_seraph(f,spread+0.16*sin(f*tau/6))
    pose = list(pixels.items())
    pixels.clear()
    for (x,y),color in pose:
        dot(x,y+27,color)


def sheet():
    rows = [(model, cast, rage) for model in (lich, wyrm, king)
            for rage in (False, True) for cast in (False, True)]
    rows += [(model,False,False) for model in (lambda f, *_: goblin(f), merchant, shrine)]
    # Each pair adds six steps from relaxed to fully raised, normal then enraged.
    for actor in (lich,wyrm,king):
        rows.extend((actor,None,rage) for rage in (False,True))
    rows.extend((king,-1,rage) for rage in (False,True))
    rows.extend((seraph,cast,False) for cast in (0,None,1,-1))
    atlas = [['.'] * 960 for _ in range(128*len(rows))]
    for row, (model, cast, rage) in enumerate(rows):
        for f in range(6):
            pixels.clear()
            model(f, (f+1)/6 if cast is None else cast, rage)
            if rage and model in (wyrm, king):
                change = dict(zip('qQZoOfids', 'QZoOfFqQg'))
                for point, color in pixels.items():
                    pixels[point] = change.get(color, color)
            for x, y in list(pixels):
                for u, v in ((-1,0), (0,-1), (1,0), (0,1)):
                    pixels.setdefault((x+u, y+v), 'K')
            for (x, y), color in pixels.items():
                assert -80 <= x < 80 and -64 <= y < 64, (row, f, x, y)
                atlas[row*128+y+64][f*160+x+80] = color
    return atlas


if __name__ == '__main__':
    save_png(Path(__file__).resolve().parents[1] / 'assets' / 'bosses.png', sheet())

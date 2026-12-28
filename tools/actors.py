"""Draw Duskspire's articulated characters. Run with Python 3, no dependencies.

Each row has six 64 x 64 poses, anchored at (32, 60). Coordinates below are
relative to the feet. Art faces right, mirror the finished pose to face left.
"""

from math import cos, sin, radians, tau
from pathlib import Path
from struct import pack
from zlib import compress, crc32


COLORS = {
    # Ink, mail and polished steel
    'K': '0c0917', 'i': '201b31', 'd': '363046', 's': '4d506a',
    'S': '747e98', 'a': 'a2b6cd', 'A': 'd7edf4', 'W': 'fffff4',
    # Crimson cloth and fire
    'r': '5e112e', 'R': 'a91635', 'o': 'e52a3b', 'O': 'ff5941',
    'f': 'ff9139', 'F': 'ffe979',
    # Bronze, polished gold and ivory
    'g': '502634', 'G': '90463b', 't': 'c67a44', 'T': 'ffbf5e',
    'Y': 'fff2ab', 'b': '6e4a4a', 'B': 'b6856e', 'u': 'e6c297',
    'U': 'fff0c4',
    # Witchlight and wraiths
    'v': '422055', 'V': '68367e', 'p': '9754b8', 'P': 'd694f6',
    'm': 'eb36a1', 'M': 'ffaad6', 'c': '164054', 'C': '267387',
    'j': '39c9c9', 'J': '95ffdf',
    # Venom, grave fire, moss and petrified wood
    'n': '12353c', 'N': '126854', 'e': '33bf72', 'E': '83fca4',
    'L': 'dfef65', 'l': '98b744', 'h': '547034', 'H': '314438',
    'w': '42313b', 'x': '68403b', 'X': 'ac6542', 'z': 'da965a',
}


def dot(x, y, color):
    pixels[round(x), round(y)] = color


def line(x, y, u, v, color):
    length = max(abs(round(u-x)), abs(round(v-y)), 1)
    for j in range(length + 1):
        dot(x + (u-x)*j/length, y + (v-y)*j/length, color)


def polygon(color, *vertices):
    """Even-odd fill plus a one-pixel boundary to preserve sharp points."""
    edges = list(zip(vertices[-1:] + vertices[:-1], vertices))
    for (x, y), (u, v) in edges:
        line(x, y, u, v, color)
    ys = [round(y) for _, y in vertices]
    for row in range(min(ys), max(ys) + 1):
        spans = sorted(x + (row-y)*(u-x)/(v-y)
                       for (x, y), (u, v) in edges
                       if min(y, v) <= row < max(y, v))
        for k in range(0, len(spans), 2):
            line(spans[k], row, spans[k+1], row, color)


def part(x, y, grid, flip=False, change=''):
    """Stamp an articulated part. Dots are holes, K is solid ink."""
    rows = grid.strip().split()
    remap = dict(zip(change[::2], change[1::2]))
    for j, row in enumerate(rows):
        for k, color in enumerate(row):
            if color != '.':
                dot(x + (-k if flip else k), y + j, remap.get(color, color))


def swing(frame, amount, offset=0):
    return round(amount*sin(tau*frame/6 + offset))


def blade(x, y, angle, length, worn=False):
    """Rotate the two bevels, fuller, quillons, grip and pommel together."""
    dx, dy = cos(radians(angle)), sin(radians(angle))

    def at(far, side=0):
        return x + dx*far - dy*side, y + dy*far + dx*side

    guard = 3 if worn else 4
    line(*at(-4), *at(3), 'g')
    dot(*at(-4), 'T')
    for sign, color in [(-1, 'a' if worn else 'W'), (1, 's' if worn else 'a')]:
        polygon(color, at(3), at(4, sign*1.5), at(length-3, sign),
                at(length), at(6))
        line(*at(2), *at(2, guard*sign), 'G' if worn else 't')
        dot(*at(3, guard*sign), 'u' if worn else 'Y')
    line(*at(3), *at(length-3), 's' if worn else 'S')
    dot(*at(2), 'B' if worn else 'Y')
    dot(*at(3), 'b' if worn else 'R')
    dot(*at(length), 'a' if worn else 'W')


def cape(x, y, frame, running):
    # Pin the collar and wave the hem and two trailing strips independently.
    wind = swing(frame, 2)
    end = -24 + swing(frame, 2, 1) - 2*running
    low = y + (8 if running else 12) + wind
    polygon('r', (x, y), (x-7, y-2), (x-15, y+2+wind), (end, low-6),
            (end+6, low-5), (end-1, low), (end+11, low-2),
            (end+6, low+2), (x-9, y+13), (x-2, y+14))
    polygon('R', (x-3, y), (x-9, y-2), (x-15, y+1+wind),
            (end-1, low-7), (end+6, low-5), (end+2, low-1),
            (end+12, low-4), (x-10, y+8), (x-4, y+6))
    polygon('o', (x-4, y-1), (x-10, y-2), (x-16, y+1+wind),
            (end, low-7), (x-17, y+3+wind), (x-10, y+1))
    line(x-10, y-2, x-15, y+wind, 'O')
    line(end+5, low-2, x-10, y+2, 'o')
    line(x-13, y+8, x-9, y+5, 'r')


HELM = """
....a................a
....si..............ds
....sdi....SSa.....ds
.....SdiisSaAAas..dS
.....aSdsSaAAWAasdsS
......sSdaAAaaaaSSs
......isSatSSaSSaSs
.......dttSaAAaaata
......isSdaSSaaaAAs
......isdsiKKKKKKid
......isdKRRooKOoRK
......idSsKOOFKFiKa
.......dsasdiKSSsSa
.......iSsasSsasasa
........iSsasSasas
.........idssaasS
"""


def knight(f, mode):
    running = mode == 1
    slash = mode == 2
    up = ((0, -1, 0, 0, -1, 0) if running else
          (0, -1, -1, 0, 0, 0) if slash else
          (0, 0, 0, -1, -1, -1))[f]
    lean = (1 if running else 0) + ((-1, -1, 0, 2, 1, 0)[f] if slash else 0)
    cape(lean, -18+up, f, running)
    for i in (1, -1):
        stride = i*swing(f, 5, 0.52) if running else i*3
        lift = max(0, i*swing(f, 3, 2.1)) if running else 0
        line(i*2, -10+up, stride, -5-lift, 'd')
        part(stride-2, -8-lift, """
            .sdi
            dsasi
            iSsaK
            .Sdsi
            .dSsi
            .issSi
            .idssSi
        """, change='asSdsidK' if i == 1 else '')
    part(-6+lean, -18+up, """
        ....sssddsss
        ...SaaSaaaSSSi
        ..sSAasaAAaSas
        ..isaSdSaasSSs
        ...dSsdiSSsssi
        .K..dsSsadssi
        .sdiiissSssi
        .dssgggTtggg
        .isaSsiriRSs
        .saSddKRoRdsS
        iSsdsiKRoRisd
        .di..K.rrR..i
        .......r
    """)
    if slash:
        angle = (-138, -99, -47, 0, 39, -8)[f]
        hx = lean+(1, 6, 9, 10, 9, 8)[f]
        hy = (-19, -20, -16, -12, -9, -11)[f]
        for radius, color in ((19, 'c'), (20, 'j'), (21, 'A')):
            if 2 <= f <= 4:
                arc = range(angle-58 + (radius-19)*8, angle+3)
                for a in arc:
                    dot(lean+4+radius*cos(radians(a)),
                        -14+radius*sin(radians(a)), color)
    else:
        hx, hy = lean+8, -11+up
        angle = -40 if running else -53
    line(lean+5, -15+up, hx, hy, 's')
    line(lean+5, -14+up, hx, hy+1, 'd')
    blade(hx, hy, angle, 17)
    part(hx-2, hy-1, "sSKs daAS idsd .ii")
    part(lean-11, -34+up, HELM)
    part(lean-9, -20+up, """
        ....rri
        ..ROOoooRRRRRRRr
        ..oRRoOOOooooOR
        ...RrRRRooRRRr
        ......rrrrrr
    """)
    arm = lean + (swing(f, 2, 0.52) if running else 0)
    part(arm-10, -18+up, """
        ..ssSSs
        .SaAAWas
        saAaaSSSi
        aaasSsddi
        sSsdtTGgK
        .iggiisdi
        ..sSSssi
        ..idssdi
        ...saasi
        ...dSSsi
        ...iddi
    """)


def skeleton(f):
    lift = (0, -1, 0, 0, -1, 0)[f]
    tilt = swing(f, 1)
    # Knobbly leg bones, one set shaded by the rib cage
    for side in (1, -1):
        dx = round(side * (1+swing(f, 3, 0.52)))
        dy = -max(0, side*swing(f, 2, 2.1))
        line(side*2, -9+lift, dx+1, -5+dy, 'B')
        line(side*2-1, -9+lift, dx, -5+dy, 'b')
        part(dx-1, -6+dy, """
            bBu
            .uB
            .B
            .u
            bBuB
        """, change='uBBb' if side == 1 else '')
    # A rusty short sword is held away from the body.
    hand = 8 - tilt
    blade(hand, -10+lift, -70+tilt*8, 11, worn=True)
    line(4, -14+lift, 5, -10+lift, 'b')
    line(6, -10+lift, hand+1, -11+lift, 'u')
    part(hand-1, -11+lift, "bBu UbB .b")
    part(-4, -16+lift, """
        ...BKB
        .BuuuuBuu
        BUKBuBKKb
        ..uUUuuu
        ...KBBK
        ..uuuuB
        .iKBUBKd
        dSGGTtggG
        .dKKrRrr
        ...rR.r
        ...r
    """)
    elbow = -6 + tilt
    line(-4, -14+lift, elbow, -9+lift, 'B')
    line(-3, -14+lift, elbow+1, -9+lift, 'u')
    line(elbow, -9+lift, elbow+3, -6, 'B')
    part(elbow-1, -10+lift, "buu .BK ..ubB ...uuB ...b.b")
    part(-5+tilt, -25+lift, """
        ...uuUUuu
        ..uUUUUUUu
        .BUUUBuUUUU
        .uUUuBUUUUu
        .BuUUuUUUBB
        .BuBKKKBuKK
        .bBKKKoKUKoK
        ..BbKOfKBBf
        ...BuUuUKUu
        .....bUKuK
        .....bBuuu
    """)


def bat(f):
    # Each wing has two flexing joints and three scallops.
    y = -12+swing(f, 2, -1.57)
    wrist = (-6, -4, 1, 4, 1, -4)[f]
    tip = (-9, -8, -4, 2, 4, -3)[f]
    for direction in (-1, 1):
        def p(x, height):
            return direction*x, y+height
        polygon('V', p(3, -1), p(8, wrist), p(15, tip), p(12, tip+5),
                p(13, tip+8), p(9, wrist+5), p(7, wrist+8), p(5, 4), p(3, 4))
        polygon('v', p(4, 0), p(8, wrist), p(7, wrist+7))
        polygon('v', p(9, wrist), p(12, tip+3), p(13, tip+7))
        line(*p(4, 1), *p(8, wrist), 'd')
        line(*p(5, 0), *p(8, wrist-1), 'P')
        line(*p(8, wrist-1), *p(15, tip), 'p')
        line(*p(8, wrist), *p(7, wrist+8), 'i')
        line(*p(8, wrist), *p(11, tip+4), 'i')
        dot(*p(8, wrist-2), 'P')
    part(-5, y-6, """
        .p........P
        .Vp......pV
        .Vmp....pmV
        .vmpVVppvmv
        ..VppPPpVv
        ..vVvVpvVv
        ..vKooKKoR
        ..vKFFKKFF
        ...viRRoRi
        ...vVUrUrv
        ....vVvvi
        ...iVvivVi
        ....p...p
    """)


def shade(f):
    y = -27+swing(f, 1)
    # Drapery tapers into five separately animated trails of witchlight.
    for i in range(5):
        x = -7 + i*3
        end = x - 3 + swing(f, 2, i*1.2)
        h = -3 - (i % 2)*3+swing(f, 2, i*2)
        polygon('c', (x, y+14), (x+4, y+13), (x+2, h-4), (end, h))
        line(x, y+16, end, h-1, 'C')
        dot(end-1, h+1, 'j')
    part(-8, y+9, """
        .....cCjCCCCCC
        ...ccciiKcccCjj
        .cCCcccKijjCcccC
        .CCcicKKijCccijj
        .cCiKKKKKJCccicC
        .ciKcKKKijccici
        .ciKcKKKicccicC
        Cciicciiicciicj
        CcicCciiKiccicC
        ccicCiiKKKcciiC
        .iCcicK..icCiic
        .Cc..i....cc..i
        .c.........C
    """)
    part(-7, y, """
        ......jJJj
        ....jjCCjjJj
        ...jCCcCCjJjj
        ..jCcccijCjjJj
        ..CccicCKiiCjj
        .jCciCjKKKKicj
        .CccCjKKKKKKKj
        .CcijKcccKcCcK
        cCicKKjJJKcJJi
        cciCKKcjcKKjc
        ccicCKKcKKKcK
        ciicjciKKKKci
        .ccicjjccicc
        ...ciCCjjjC
    """)
    for i in (-1, 1):
        u = 9*i + 1 + swing(f, 1, i)
        v = y+13+i*swing(f, 2)
        line(i*5, y+15, u, v+3, 'c')
        part(u-2, v, """
            ccCjJ
            CjJ..J
            cCJjJ
            icC..j
            .icjj
            .cC..j
        """)
    for i in range(3):
        dot(-10-i%2*3+swing(f, 1, i), y+2+(i*5-f*2)%15, 'CjJ'[(i+f)%3])


def brute(f):
    lean = swing(f, 1)
    y = (0, -1, 0, 0, -1, 0)[f]
    for side in (1, -1):
        x = side * (5 + swing(f, 3, 0.52))
        h = -max(0, side*swing(f, 3, 2.1))
        part(x-4, h-11, """
            .ggiiggg
            .dsdidgg
            .Sssiids
            sSSsiisd
            dssdtGGg
            .dggiddi
            .dtGggdi
            .ssddisd
            .dssddssd
            .iddggGttt
        """, change='SsGgts' if side == 1 else '')
    part(lean-10, -26+y, """
        ...dsgggiiiigggsdssd
        .ggGGTttggitTGtgGtttggg
        .gGTttGgtGtGTttGtgGTttgg
        .gGtgddgsdsGgSSstgGttgg
        .gGtgssdidsdssdggdtg
        .dsGttGgggggggggGttg
        .dsdggtttGdgGtttGgsi
        .idssdigGGGGGggisdd
        .Kidssdgiiiiigsdidi
        ..sidssgGtttGgssdi
        ..dsdiggdsssdggids
        .GgggiissdsdsiiiggG
        .gGGGGgGTttTGgGGGgg
        igggiigGtrrtGgigggGg
        ggssddigGttGgidssdiGg
        GsdiiirrROoRrridsdigt
        gsdiK.rRooRoRr.iisgGg
        g...KrroRrRoRrK...ig
        .....rRr..rRor
        .....r.....Rr
    """)
    # Rust-stained crescent axe, held diagonally behind the skull.
    ax = lean + 15 + swing(f, 1)
    ay = y - 26
    for i, color in enumerate('gGtg'):
        line(ax-10+i, ay+21, ax+1+i, ay-4, color)
    part(ax-6, ay-9, """
        ..........A
        ..........ssA
        .........isSSA
        ......T..dsSaaA
        .....gtggsdSSAaa
        ....sggtgsddSSasS
        ..ssdgGtgSiisSsda
        .SsdigGTgsiisSsaS
        assi..gggiddSSaso
        sdi......isdSasoO
        ..........ssaaro
        ..........saasRr
        .........saaSsr
        ........SSaSs.R
        ........SaS
        .......sa
    """)
    part(lean+7, y-17, """
        .GGGGgG
        Gtgttgtt
        ttgGtgttg
        GGgGGgGg
        .ggggggg
    """)
    part(lean-7, y-37, """
        .........Y
        ..u.....GT.....u
        ..uB....tt....Bu
        ..BubggGtTgggBuB
        ..bBuggGTTgGguB
        ...BGGtttTtttGgB
        ...ggtgGtttgGtgG
        ...gtGddgtgddGtt
        ...GgssdsGsddsgg
        ...gGtttgGgtttGG
        ...gGgKKdtGKKggg
        ...ggoOOKtKOOog
        ...gggFFKgKFFgg
        ...UgggKddsKggU
        ...uUiggggggiUu
        ....uUBuUuUBUu
        .....bBggggBb
        ......ggttgg
    """)
    arm = lean-14+swing(f, 2, 0.52)
    part(arm, y-31, """
        ......U
        ......uu
        ..U...BuB
        ..uu.gbubg
        ..BubtttGttg
        ..gGtTTtggGTg
        .gGttGgggggtg
        gGtgssSSssdggg
        ttgsSSsssdiggg
        gTtdsssddiggGg
        .gTtggggggGtg
        .igGTtttttgG
        ..dgggGGggi
        ..dssiiggdi
        .gsdssddggdi
        .ttggggGttGg
        .gGttttGgggi
        ..ggggggdsi
        ..gssdssdssi
        ..gisgissgdi
        ...iigiiigg
    """)


def mage(f):
    y = -29+swing(f, 1)
    hx = 11+swing(f, 1, -1.57)
    # Floating skirt, trailing the staff
    for i in range(4):
        x = -7 + i*4
        low = -4 - (i%2)*2 + swing(f, 1, i)
        end = x - 4 + swing(f, 2, i*1.2)
        polygon('v', (x, y+16), (x+3, y+15), (x+2, low-3), (end, low))
        line(x, y+17, end+1, low-1, 'V')
        line(end+1, low-1, x+2, low-3, 't')
    part(-8, y+10, """
        ...pPVvvVVVppp
        ..pVppVVvvvpVpp
        .pVVVvvvVVvvvVpV
        ppVipppviTpVvVVp
        VVviVptttYttpvVp
        vviVvtgiiYigtVvi
        viVVvtiggGgivvi
        .iVvgtigiTiitvi
        .VVvtgigGTtigVv
        VvvgtvggtTtggtV
        VvvtvigggtggigtV
        vgtviVViggggVigt
        ttvvVvviiggiVvig
        vvVVvii..giivVv
    """)
    part(-9, y-3, """
        .P
        .Vp.......P
        ..Pp.....VP
        ..VppppVVPp...t
        ...VVPppPPp..tT
        ...VpVpppPpPttt
        ..VpVvgtTtttppV
        .VpvvgtiiiigtpV
        .VVvgtiKKKKigtp
        .pvvtiKKKKKKigt
        .VVvtKmmKKKmmKt
        VvvgtiMMmKmMMit
        vvgtviKmKKKmKit
        .gtvViiKKKKKiit
        ttVvVvviKKKivtT
        ..vVvvVtTttttv
        ....VVvtMmtpv
        ......VvttV
    """)
    line(hx, y+10, hx-2, y+26, 'G')
    line(hx+1, y+10, hx-1, y+26, 't')
    dot(hx-1, y+26, 'T')
    part(hx-4, y+5, """
        T.......T
        gt.....tg
        ggt...tgg
        .gtT.Ttg
        ..gtYtg
        ....T
        ...gTg
    """)
    part(hx-3, y+14, "BuuUu BbBuu .bbB")
    part(hx-2, y+1+swing(f, 1), """
        ..M
        .mWM
        mWWMM
        mMMMm
        .mmm
        ..P
    """, change='PMmM' if f == 2 else '')
    for i in range(3):
        angle = tau*(i/3+f/6)
        dot(hx+5*cos(angle), y+3+4*sin(angle), 'mM'[(i+f)%2])
    part(-10, y+13+swing(f, 1), """
        ...pVVvv
        ..ppVvii
        .pVVvvi
        pVgtTtv
        Vgtgggt
        vtiuUbUt
        .gibiBb
        ..vivi
    """)


def wing(side, f, y):
    # A torn, backlit membrane strung across three finger bones
    bend = swing(f, 3)

    def p(x, height):
        return side*x, height + y
    polygon('r', p(5, -30), p(19, -43+bend), p(28, -47+bend),
            p(25, -39+bend), p(30, -24), p(22, -29), p(24, -17),
            p(16, -21), p(13, -9))
    polygon('R', p(12, -30), p(24, -42+bend), p(20, -30), p(17, -25))
    polygon('R', p(24, -39+bend), p(27, -31), p(23, -35), p(19, -29))
    polygon('i', p(5, -30), p(14, -41+bend), p(21, -45+bend),
            p(28, -47+bend), p(21, -41+bend), p(17, -38+bend))
    line(*p(12, -38+bend), *p(21, -45+bend), 'o')
    line(*p(21, -45+bend), *p(28, -47+bend), 'O')
    for j in (18, 24, 30):
        line(*p(23, -43+bend), *p(j, -24), 'i')
    line(*p(24, -44+bend), *p(30, -25), 'o')
    line(*p(13, -39+bend), *p(14, -45+bend), 't')
    dot(*p(14, -46+bend), 'T')


def boss(f):
    y = (0, -1, 0, 0, -1, 0)[f]
    for side in (-1, 1):
        wing(side, f, y)
        # A burning cloak trails behind both feet.
        x = side*(16+swing(f, 2))
        polygon('r', (side*13, -28), (x, -5), (side*12, -8),
                (side*5, -3), (0, -10), (0, -23))
        line(x, -5, side*13, -23, 'R')
        line(x-side, -6, side*12, -18, 'o')
        stomp = -max(0, side*swing(f, 3, 2.1))
        part(side*(6+swing(f, 3, 0.52))-6, -16+stomp, """
            .dssddddii
            .idiidssdi
            ..dsddiddi
            ..sddiiidg
            .sdiddoRdi
            Sdssdddoiig
            sddsiidRrid
            .sddigggdii
            .gttgigggg
            .idgggdddi
            ..dssdiidi
            .dssiddddi
            .sdddiddiis
            .iigggGtttgg
            .gttgggdddggg
        """, change='sddiiK' if side == 1 else '')
    # Segmented chest, waist and a chromatic, pulsing furnace
    part(-14, y-34, """
        ..dsSdiddssddddddssdddidSsd
        ..gtgdsssdiiiiiiiidssssdgtg
        .sGtgisSSsdggggggdssSSsigGt
        .sggtdiiddsssgggdssddiigtggs
        dssdGTgdiigggggggggiiigTGdssd
        dsidggTTtgggRoRrroggtTTggdisd
        .diidsdggttRRoOOoRRttggdsdiid
        .dsidsssddgRooOOoORgddsssdisd
        .disiidsdtgoOOOfOogtdsdiisid
        ..idiigGttgoOOfOOogttGgiidi
        ...dggGggggroRoOorggggGggd
        ....ggidsssgrRoOrgsssdigg
        ....ddiidsssggorgssssiidd
        .....gGGggddsgggsddggGGg
        .....iddgggdddddddgggddi
        .....gggggGtTtttTtGggggg
        ....GttTgtgTgOFOgTgtgTttG
        ...tGgggdsgtTtttTtgdsdgGGt
        ..ggsdiiidgggtttgggdiiidsgg
        .gdddiirRogidsgsdigoRriidddg
        .dsdiirRorrgiddigrrrorriidsd
        .sdiirRorriigidigirrrRoriids
        .iiirRorr.KKgggggKK..Rori.i
        ...rrr...KKKiiiiiKKK..rrr
        ...rr...KKKKiiddiKKKK...r
        ..r........KddidK
        .............ddK
    """)
    part(-3, y-29, """
        .oO...oO
        OFfo.OFFO
        OWYfOfYFO
        .OFWYFFO
        ..OFYFO
        ...OFO
        ....O
    """, change=('fTOF' if f in (0, 1, 5) else 'FYOf'))
    for side in (1, -1):
        arm = y+side*swing(f, 2, 0.52)
        # Huge pauldrons and curved obsidian claws
        part(side*9, arm-39, """
            ......A
            ......aa
            .....sSd......a
            .....sSd.....aa
            .....Ssd....aSS
            ....diddd..aSsd
            ...sgtTtttggid
            ..dGttgdddgtttg....a
            .dgtssSSssddigtggaa
            .gtssdssdddiidtgss
            .tSsdidssdddiigsi
            ggssdiKiiiiiKigg
            giddgGtgiiiiiigt
            ggGttggTtGGgggGT
            .ttddsddGtttttgg
            .gdsiiiddiigggi
            ..dsggooRRridii
            ..ggtiRffogggdi
            ...gtgggoggtgd
            ...dsdgggggdsi
            ...sSSsdiidssg
            ..dssddddgggttg
            .gttsdiigttgggg
            .iggggGttgidddi
            .disggggidssddi
            ssiididsssdiddi
            siiidisddisidd
            siKsidddisidsi
            S.Ksiddisidssi
            a..sidi.sidsdi
            .a.Ssi..Sisi.
            ...aS...a.s
            ....a.....a
        """, flip=side == -1)
    # Paired hooked horns and a cracked mask
    hx = 1+swing(f, 1)
    for side in (-1, 1):
        part(hx+side*4, y-55, """
            ..........F
            .........FO
            ........FOf
            .......FOor
            .......fOoR
            ......fOoRg
            ......OOorG
            .....ofooRG
            ...gttOOoGg
            .gTtgGttGg
            gTggggggg
            gggddggg
        """, flip=side == -1)
    part(hx-10, y-53, """
        ..........t
        .....T...gtg...T
        .....t..gGTGg..t
        ....gtgsggTggsgtg
        ....gTgssgtgssgTg
        ...gGTtssgtgsstTGg
        ...tgTgssgOgsdgtgt
        ..tgsgsdgoFOgdsgsgt
        .ggsddsggOYOggsddsgg
        .gdssddsggOggsddssdg
        .gsidssddgtgddssdigs
        .giKiiidsgTgsdiiiKig
        .idKooRRgGTGgRRooKdi
        ..iKrOFFFgtgFFFOoKi
        ..dKiRooOgtgOooRiKd
        ..sgsiiiiiGiiiiiigs
        ..tgsdsdsiKisdssdgt
        ...tsdidKiKiKdidst
        ...gtsKigKgKgiKstg
        ....gsKigKgKgiKsg
        .....gKi.KgK.iKg
        ......g..KgK..g
        ..........t
    """)
    for i in range(6):
        age = (f+i*2)%6
        x = (26+i%4)*(-1 if i%2 else 1)
        dot(x, -18-i*4-age*3, 'oOfToR'[age])


def wolf(f):
    # The back arches on the gather and flattens on the airborne stride.
    y = (0, -1, -2, -1, 0, 1)[f]
    tail = -15+swing(f, 3, 1.2)
    polygon('s', (-8, y-11), (-14, y-13), (-19, tail-1), (-23, tail-5),
            (-22, tail), (-24, tail), (-19, tail+4), (-14, y-8), (-10, y-9))
    polygon('S', (-10, y-12), (-19, tail-2), (-22, tail-4), (-19, tail+1))
    line(-22, tail-4, -19, tail-1, 'a')
    line(-17, tail, -12, y-12, 'a')
    line(-16, tail+3, -13, y-9, 'd')

    def leg(front, far):
        step = (f+far+(3 if front else 0))%6
        root = 6 if front else -8
        x = root + (0, 5, 8, 1, -5, -7)[step]
        h = (-4, -3, -2, -1, -1, -3)[step]
        knee = root+(x-root)//2+(-1 if front else 2)
        polygon('d' if far else 's', (root-2, y-10), (root+2, y-10),
                (knee+1, h-3), (knee-1, h-3))
        line(knee-1, h-3, x-1, h-1, 'i' if far else 'd')
        line(knee, h-3, x, h, 'd' if far else 'S')
        line(knee+1, h-3, x+1, h-1, 's' if far else 'a')
        part(x-1, h-1, "ds. .Saa", change='sdaSSd' if far else '')

    leg(False, True)
    leg(True, True)
    part(-12, y-15, """
        ...........a..aAaAaS
        ....saAAAaaSAaSaaSAs
        ..aASSaaSSSasssSaaSSS
        .aSSsSSsssssssdsaasss
        aSSsssssddsdddsSSSsssd
        SSssddsdddiidsssaSSssd
        sssddisddiiidsdaaaSSsd
        ssdiii...iddiiddSaSSs
        sdd.........diidsaSds
        di............idiSs
    """)
    leg(False, False)
    leg(True, False)
    part(1, y-22, """
        ...A......a
        ...aA....aS
        .A.sSa..aSs
        .aAaSssSaAs
        ..aSSdSaAAAa
        AaaSSsssaSsaS
        .aSSdsssddKssS
        .aSssdsSsRoFsaAaaK
        SSssdsSSaSdsaAAASi
        ..dsdsaAaAAuuUKKKi
        .dsdsaSSaAKKOUKKU
        ...iaaSsaSKRRRo
        ...daAaSSddaaAAa
        ....ssSaAs
        .....dsSa
        .......dS
    """)


def spider(f):
    y = (-1, 0, 0)[f%3]
    # Opposing groups of four legs alternate support. Each leg has a
    # raised knee, an almost black tapered foot and a toxic green band.
    def legs(side):
        for j in range(4):
            phase = (f+3*((j+(side==1))%2))%6
            x = j*4-6
            tip = x+(2*j-3)*4+swing(phase, 2, 0.44)
            lift = max(0, swing(phase, 3, 1.57))
            h = -11-(3-j)+(side<0)-lift//2
            knee = tip + (3 if j<2 else -3)
            end = -1-lift-(side<0)
            line(x, y-7, knee, h, 'd')
            line(x, y-8, knee, h-1, 'N' if side<0 else 'e')
            line(knee-1, h, tip-1, end-2, 'i')
            line(knee, h, tip, end, 'd' if side<0 else 'S')
            part(knee-1, h-1, "eE. .Ne .dn", change='eNEn' if side<0 else '')
            dot(tip, end-2, 'e')
    legs(-1)
    part(-11, y-17, """
        ....eEELLe
        ..NEEnnNELEe
        .eEEnNeeeeNNe
        eENNiNeLLeNnne
        eNiinNeLLeninne
        NnniiNeLenniine
        nnNnneLLLeNniin
        nnNeneELLeNniiN
        .nNenenenninni
        ..nninnnniiid
        ....iniiid
    """, change='LEEe' if f==5 else '')
    legs(1)
    part(1, y-12, """
        ...sSSSSs
        ..Sssddsss
        .ssddiiidds
        .diLeKKLLKiL
        .iKKKKKKKKK
        .iKNLEKKELK
        ..nKLLKKLLn
        ..iNeeNNee
        ...iieKKiE
        ....e...e
    """)
    dot(6, y-2+(f%3==1), 'L')
    dot(10, y-2+(f%3==2), 'L')


def eye(f):
    y = -16+swing(f, 2)
    # Four dangling tentacles with oscillating tips
    for i in range(4):
        x = 4*i-6
        for j in range(10):
            h = y+3+j-i%2*2
            u = x+swing(f, 2, i*1.4-j*0.45)
            dot(u-1, h, 'v')
            dot(u, h, 'V' if j<7 else 'p')
            if j>7:
                dot(u+1, h, 'm')
    for side in (-1, 1):
        part(side*4, y-11, """
            .......P
            ......Pp
            .....PpV
            ....PpVv
            ...PpVv
            ..PpVv....P
            ...pVvVppp
            ....VvVpV
            ....vvV
            ....Vv
            ....vV
        """, flip=side==-1)
    part(-10, y-9, """
        ......pPPPpPp
        .....PpVvVmVpPp
        ...ppVvvVmmmVVPp
        ..pPVvvvVvMvVvvVp
        .ppVvviiiiiivvvVpp
        .pVviiKrrrrrKiivVP
        pVviiKroooooorKiivp
        VvviiKroooOOoorKiiv
        VviiKroooOFFOorKiiv
        vVviKrooOFFFOorKiiv
        .vviKroooOFOoorKiiv
        .VviiKroooooorKiiv
        .vVviiKrrrrrrKiiiv
        ..vVvviiiKKKiiivv
        ...vVvmVvvivvVvV
        ....vVmmVvvVmVV
        .....vVmVvvVVv
        .......vvVvv
    """)
    iris = swing(f, 1)+1
    part(iris-2, y-3, """
        ..o
        .fKf
        OFKFf
        OFKFO
        fFKFf
        .fKf
        ..o
    """)
    dot(iris-1, y-1, 'W')
    dot(iris-2, y-2, 'Y')
    if f==4:
        part(-6, y-4, """
            .vVvmVvvVmVv
            .iVvmVVvVmVi
            .iiviVVvviiv
            .iiKiiiiKKii
            ..rrrrrrrri
            .iiKiiiiKKii
            .iiviVVvviiv
            ..vVvmVvmVv
        """)


def golem(f):
    # A trunk and a crown of briars. Limbs pivot at the knots of the bark.
    y = (0, -2, -1, 0, -2, -1)[f]
    lean = swing(f, 1)
    for side in (1, -1):
        x = side*(5+swing(f, 3, 0.52))
        lift = -max(0, side*swing(f, 3, 2.1))
        part(x-6, lift-13, """
            ...wwwwwxx
            ..wxwxXxxw
            ..wwxwxXxxx
            .XxwXxwXxXx
            .zXXxwxXXXx
            .Xxxwxxwxw
            .hHhxwwxwH
            .HhxXxwxxH
            .wxXxxwxwXx
            .XXxwxxxwXxX
            XxwXzXwxwwxXz
            xwwXxwwxw..ww
        """, change='zxXxHwhH' if side==1 else '')
    part(lean-12, y-28, """
        ..HllllllhhHhhhlllhHhhh
        .HHhhhhhHlhlLlhhHLhhHhH
        hhhHhHHHwHxhhHhhHxxwwxw
        HXxHxwXxxxHHHhwwwXxxwxXx
        xXzXxXxXxxxxwwxwxXxzxxXX
        xxXxwxzXXwxwwwwwxXXxxwzx
        wxwxwxxxzXxXLXxxzXXwwXXw
        .wxXwwwxxzXFLXzzXxxwXXw
        .wxXXxwwwzXFYFzXwxwXXxw
        ..wxxXzXwxzFYLzxwzXXww
        ...wxxxzzxzFFzXxXxxww
        ....wwxxxXXzzXwxxxww
        ....xwXwwxxxXxxwwxxx
        ....xxzXwwxXxwwwxXxx
        ...XXwxxzzxXxxwXXxwXx
        ..xxhwHxxxwwxXXxwHxXxx
        ..HhlhHHxwwwxwxwHlhhhH
        ..hhLHhhhHxxwHHhhhHhH
        ...hhH.Hhh...hhH..H
        ....h...H.....H
    """)
    for side in (-1, 1):
        lift = y+side*swing(f, 2, 0.52)
        x = lean+side*9
        part(x, lift-33, """
            .....U
            .....uz
            ....uzX....U
            ....zXx...uz
            ...Xzxx..uzX
            ..llLlhhhzX
            .lLLllhlhlhl
            lllhhhhlLlllh...u
            hhhHhhHhhhlhh.uz
            hHhHXxHHlhhHlzx
            HhHzXXxwHhHhhXx
            .XXxwXxxHhHHXx
            .zXwxxwXHhxXX
            .xwXxwXxxwXXx
            ..xwxxXxxwxx
            ..wXxxXxxXx
            ..hHHxXhHxX
            .hhllHhlhHH...u
            .Hhlhhlllhh.uz
            .zhHlhhHhhhzX
            zXxwHhhXwXxx
            XXxwwHxzxXXw
            xwXxwXxzxwXx
            .wXxwXxXXwXx
            .wXxxXxwwXwx
            ..xwwxww.wX
            ..w..ww...w
        """, flip=side == -1, change='Llzh' if side==1 else '')
    part(lean-8, y-40, """
        ..U..............u
        ..uz....U...U...uz
        ...zX...z..uz..uzX
        U..Xz...Xx.zx..zx
        uz.XXxhlLlhllhXX.xz
        .XxxhlLLLllLlllXXz
        ..xhlLllhlllLlhlX
        ...lllhHHhlhlHlllh
        ...hhHXzxhhhHxxxhH
        ...HHXxXxHxHwXxXh
        ....xxXXzxwxzXxxx
        ....XxwwxXXzxwxxX
        ...hXwoofwXwoooXx
        ...hxwOFFFxwFFOwx
        ...HxxwXXxXxxXxXx
        ....XzxwXxzxXxxw
        ....xXxwxxXxwwxw
        .....xxwXwXwxxw
        ......wwxwxxwx
        ........w..xw
    """, change='OF' if f in (2, 5) else '')
    for j in range(3):
        dot(-19+swing(f, 3, j), -34+((f+j*2)%6)*3, 'lhL'[j])


def lich(f):
    # Negative space between the cape streamers keeps the hovering silhouette.
    y = swing(f, 2)
    for i in range(9):
        x = i*4-17
        u = round(x*1.33)+swing(f, 3, i)
        end = -4-(i%3)*2+swing(f, 2, i*0.7)
        polygon('i', (x, y-30), (x+5, y-27),
                (u+4, end-5), (u, end), (u-2, end-4))
        polygon('v', (x, y-26), (x+2, y-21), (u, end-2), (u-1, end-5))
        line(x, y-21, u, end-1, 'V')
        line(u+1, end-6, u, end, 'p')
        dot(u, end+1, 'P' if i%2 else 'e')
    for side in (1, -1):
        part(side*3, y-35, """
            ............P
            ...........pV
            .........PpVV.....T
            ........pVVvp....Tt
            ......pPVVvgGg..Ttg
            .....pVVvvgtgtgTtg
            ...pPVVvvgTgggtTg
            ..VVvvvgTtgvvvgtG
            .vVvvgTtgvvVVVvgt
            VvvgTtgvVVpPVVvvgt
            ivgTgvvVVpVVvvvVvgt
            ggTgvVVVVVvvpVvVvvgt
            VgvvVvVPvviivVvPVvvV
            vVVVvVpvviivvVvVVPpv
            vPvVvPVviivvVVvVVvVP
            vVvVvVviivvVvviVVvvp
            VvVVvviiivVVviiVVvvv
            vVVvviiivVVviiivVvvi
            vVviiiivVVviiiivvvi
        """, flip=side==-1)
    part(-10, y-29, """
        .vVvgtTtgggggtTtgvVv
        .vVVvggtTTTTTtggvVv
        .vVvVvviigggiiivVvVv
        .vVvgtgviiKiiivgtgv
        .vvgTgvggeEeggvgTgv
        .vvggvgnEJWEEngvggv
        .vvgvgneJWWWJengvgv
        .vvvggneEJWJEnggvvv
        .vVvigtneEJEntgivVv
        .vVVvigtneeentgivVVv
        .vvVvgggttettgggvVvv
        ..vVvgGgttTttgGgvVv
        ..vVPvtgVvgvVgtvPVv
        ..pVPvtgVvivVgtvPVp
        .pVPVvtgVvivVgtvVPVp
        .PVVvgtVviiiVvtgvVVP
        pVVvgtgVviiivVgtgvVVp
        pVvgTgvVviiiivVgTgvVp
        VvgtgVvVviiiivVvgTgvV
        vgtgvVviiviiviivvgtgv
        gTgvVviivVvviivVvvgTg
        Tg.vviivvVVvviivvv.gT
        g..viivvVPPVvviivv..g
        ...iivvPVvvVPvvii
        ....ivvV....Vvvi
        .....vv......vv
    """, change='JeEe' if f==4 else '')
    # The far hand clutches a crooked staff with a suspended emerald flame.
    staff = 22+swing(f, 1, -0.3)
    height = y+swing(f, 1, 0.8)
    for j, color in enumerate('tGg'):
        line(staff+j, height-36, staff+j-4, height-4, color)
    part(staff-7, height-46, """
        .T............T
        .Tt..........tT
        .gtg........gtg
        .gtTG......GTtg
        ..gtT......Ttg
        ...gtg....gtg
        ...gTG....GTg
        ....gtTggTtg
        .....gtTTtg
        ......gtTg
        ......gTtg
        .......gtg
    """)
    part(staff-3, height-48+swing(f, 1), """
        ....E
        ...eE
        ..eEE.e
        .eEJENe
        .eEJJENe
        NeEWWJEe
        .eJWWEe
        ..eEJE
        ...eE
    """, change='eEEJ' if f==1 else '')
    part(staff-4, height-23, """
        .BBuuUu
        bUuuBBU
        .bbBuuU
        bUuubBU
        .BBUuUB
        ..bBuu
    """)
    # The open claw cradles a fireball. Particles rise in offset phases.
    hx = -19+swing(f, 1)
    hy = y-23+swing(f, 2, 1.1)
    part(hx-6, hy, """
        U....u...U..u
        uU...B..uB.uB
        .Bu..u..u..u
        .bUu.B.Bb.bB
        ..bBuUuB.uu
        ...bBUuuUB
        ....bBBub
        ....gtTtg
        ...vtgtgvv
        ...VVvvvVV
    """)
    part(hx-5, hy-9, """
        ....Ne
        ..N.Ee..e
        ..eEJJeeN
        .NeJJWEEN
        NeEJWWEJeN
        NeEWWWJJee
        NeEJWJJEEe
        .NeEJEEee
        ..Neeeen
        ....NN
    """, change='EeeN' if f==2 else '')
    for i in range(6):
        t = (i+f)%6
        dot(hx+swing(f, 5, i), hy-5-t*2, 'eEJEnN'[t])
    # Spikes, amethyst hood, gilded crown and bare skull
    part(-12, y-53, """
        ............Y
        .....T......T......T
        .....t.....tTt.....t
        T....Tt....tYt....tT....T
        tT...Ttg..gtTtg..gtT...Tt
        .tT..gtTggTtgtTggTtg..Tt
        .gtTgggtTTtgEgtTTtgggTtg
        ..gtTTtggggEJEggggtTTtg
        ..VgggtTTgeJWJegTTtgggV
        .pVvgtgggtgEJEgtgggtgvVp
        .pVvgTtttttgegtttttTgvVp
        pVviggggggtTTTtggggggivVp
        pVviKBuUUUUUUUUUUuUBKivVp
        pVviKBuUuUBuUUUuUUuBKivVp
        VvviKBuuuBBuUUuUUuuBKivvV
        VviigbBuuuuUUUuuuuBbgiiVv
        viiiKbKKKKBuUuBKKKKbKiiiv
        viiKKbKeEeKBuBKeEeKbKKiiv
        viiKKbEJJEKBUBKEJJEbKKiiv
        vviKKbKeeKKBuBKKeeKbKKivv
        vvViKKBbbUUKKKUUbbBKKiVvv
        ivVviKbbBUBuUuBUBbbKivVvi
        .ivVviKbKBKBKBKBKbKivVvi
        ..ivVviKBUuUuUuUBKivVvi
        ...ivVviiBBuUuBBiivVvi
        ....ivVvviiiiiiivvVvi
        ......vVVvvvvvvvVVv
    """, change='eEEJ' if f in (0, 1) else '')
    for side in (-1, 1):
        for i in range(3):
            t = (f+2*i)%6
            dot(side*(12+swing(t, 3, i)), y-36-t*3, 'NeeEJP'[t])


def save_png(path, rgb):
    def chunk(name, data):
        return pack('>I', len(data)) + name + data + pack('>I', crc32(name + data))

    palette = {key: bytes.fromhex(hex_color + 'ff') for key, hex_color in COLORS.items()}
    palette['.'] = bytes(4)
    data = b''.join(b'\0' + b''.join(palette[c] for c in row) for row in rgb)
    header = pack('>2I5B', len(rgb[0]), len(rgb), 8, 6, 0, 0, 0)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
                     chunk(b'IDAT', compress(data, 9)) + chunk(b'IEND', b''))


def sheet():
    rows = [lambda f: knight(f, 0), lambda f: knight(f, 1), lambda f: knight(f, 2),
            skeleton, bat, shade, brute, mage, boss, wolf, spider, eye, golem, lich]
    image = [['.'] * 384 for _ in range(64*len(rows))]
    for row, draw in enumerate(rows):
        for frame in range(6):
            pixels.clear()
            draw(frame)
            for x, y in tuple(pixels):
                for dx, dy in ((-1, 0), (1, 0), (0, 1), (0, -1)):
                    pixels.setdefault((x+dx, y+dy), 'K')
            for (x, y), color in pixels.items():
                assert -32 <= x < 32 and -60 <= y < 4, (row, frame, x, y)
                image[row*64+60+y][frame*64+32+x] = color
    return image


pixels = {}
if __name__ == '__main__':
    save_png(Path(__file__).resolve().parents[1] / 'assets' / 'actors.png', sheet())

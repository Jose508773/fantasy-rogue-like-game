"""Original Duskspire inventory sprites & combat animations. Run with Python 3."""

import math
import random
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets"


def png(width, height, pixels):
    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data)))

    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            rows.extend(pixels.get((x, y), (0, 0, 0, 0)))
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def rgba(hexcode, alpha=255):
    return (*bytes.fromhex(hexcode), alpha)


class Sprite(dict):
    def put(self, x, y, color):
        x, y = round(x), round(y)
        if color[3] < 255 and (x, y) in self:
            old = self[x, y]
            a = color[3] / 255
            b = old[3] / 255 * (1 - a)
            if a + b:
                color = (*[round((c * a + d * b) / (a + b))
                           for c, d in zip(color[:3], old[:3])], round(255 * (a + b)))
        if color[3]:
            self[x, y] = color

    def stamp(self, sprite, x, y, size):
        for (u, v), color in sprite.items():
            if 0 <= u < size and 0 <= v < size:
                self[x + u, y + v] = color

    def glow(self, x, y, r, color):
        for j in range(math.floor(y - r), math.ceil(y + r) + 1):
            for i in range(math.floor(x - r), math.ceil(x + r) + 1):
                d = math.hypot(x - i, y - j) / r
                if d < 1:
                    self.put(i, j, (*color[:3], round(color[3] * (1 - d * d) ** 3)))

    def spark(self, x, y, r, color):
        for j in range(-r, r + 1):
            w = max(0, (r - 1) // (1 + abs(j) * 3) - abs(j) // 3)
            for i in range(-w, w + 1):
                self.put(x + i, y + j, color)
        self.put(x, y, WHITE)

    def dot(self, x, y, r, color):
        x, y = round(x), round(y)
        for j in range(-int(r), int(r) + 1):
            w = int(math.sqrt(r * r - j * j))
            for i in range(-w, w + 1):
                self.put(x + i, y + j, color)

    def stroke(self, a, b, r, color, end_radius=0):
        """Tapered line between two pixel centers."""
        length = max(1, round(math.dist(a, b)))
        for i in range(length + 1):
            t = i / length
            x = a[0] + (b[0] - a[0]) * t
            y = a[1] + (b[1] - a[1]) * t
            self.dot(x, y, r + (end_radius - r) * t, color)


# Light comes from top left. Lowercase letters are the dark facets.
INK = rgba("100b19")
WHITE = rgba("ffffed")
PALETTE = {"#": INK, "*": WHITE}
for keys, colors in (
    ("sStT", "29283f 51516e 9399b2 d9e5ea"),  # Steel
    ("mMnNoO", "3d182e 79322a b25924 e79a32 ffdb6b fff1af"),  # Bronze
    ("rRuU", "620e36 b9183b f23741 ff8972"),  # Garnet
    ("bBcC", "1d2c79 2064cc 31bdff 9defff"),  # Frost
    ("pPqQ", "462276 8343d3 ca77ff ffc5ff"),  # Amethyst
    ("gGhH", "114054 018d83 18e3bb acffd9"),  # Malachite
):
    PALETTE.update(zip(keys, map(rgba, colors.split())))


def icon(pattern, aura=None, glints=(), palette=PALETTE):
    """Center the hand-drawn block and give solid edges a one-pixel ink contour."""
    art = Sprite()
    rows = pattern.strip("\n").splitlines()
    x0 = (24 - max(map(len, rows))) // 2
    y0 = (24 - len(rows)) // 2
    for y, row in enumerate(rows, y0):
        for x, key in enumerate(row, x0):
            if key != " ":
                art[x, y] = palette[key]
    result = Sprite()
    if aura:
        result.glow(11.5, 11.5, 13, rgba(aura, 140))
    for x, y in art:
        for i, j in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            result[x + i, y + j] = INK
    result.update(art)
    for x, y, r, color in glints:
        result.spark(x, y, r, palette[color])
    return result


def icons():
    yield icon("""
                  TT*
                 T*Tt
                T*TSs
               T*TtS
    o         T*TtS
    ON       T*TtS
    NoN     T*TtS
     NoM   T*TtS
     MN*o T*TtS
      NoOo*TtS
       MoNSsS
       O*URn
      nMoRroN
     ur#MNo*oN
    Ru#   MNNnN
   uR#      mMNo
  Our          O
 *oN
 oNM
""", "c73449", [(18, 4, 2, "T"), (13, 4, 1, "U")])

    yield icon("""
                   *
                 CC*
              cC**Cc
       C   ccC***CcB
       C cCC***CCcB
      cCc*CC*CCccBB
      BC**CCccBcBb
   cCB*CCcCcBBbB
     cC*CccBBb
    c**cBCCBc
    C*cccBCBc
   cCcBb  c
  BCCcb
  ccb
 Cc
 c
B
""", "1599ff", [(7, 4, 2, "C"), (18, 14, 1, "c"), (14, 17, 2, "C")])

    yield icon("""
                   u
                u uu
              uuu uR
       u    uUNR uu
       u  uuNoR uNu
      uu uNooUuoouR
     uNuUNoooNooNR
    uNoNooOooooNR u
   uNoooO*OooNNR uu
  uNoooO**OooNNuNu
 uNoooO***OOoooNuR
 uooOO****OOooNuR
uNoOO******OooNR
uNoO******OooNuu
uNoO*****OooNuR
RNoOO***OOoNuu
 RuNoOOOooNuR
 RuuNNNNNuuR
  rRRuuuRRr
    rrrrr
""", "ff4c10", [(6, 9, 1, "o"), (19, 17, 1, "N"), (4, 5, 1, "u")])

    yield icon("""
        qQ***Qqq    o
     qQ**QqqqPPqq  oN
    Q*QqqPPPppPqPo*o
   Q*qqPPpp  pPqpoQoN
  Q*qPPp      pPoqPNn
 Q*qp            Nn#M
 *qp           tqSs
 QP           tSs
 qP          tSs
 P           Ss
 q          tSs
           tSs
          tSs
         tSs
        tSs
       tSs
      oOn
     oqPN
    qpM
   Pp
""", "a344fc", [(7, 5, 2, "Q"), (8, 12, 1, "q"), (19, 15, 1, "P")])

    yield icon("""
          oOOOOOOO
         oO******o
        oO*****oN
       oO****OoN
       O****OoN
      o****OoN
     oO***OoN
    oO***OoN
   oO****OOOOOOo
  oO**********oN
 oO*********OoN
 NNNNNO****OoN
     oO***OoN
     O***OoN
    o**OoN
   oO*OoN
   O*oN
  oOoN
  Oon
 oN
 o
""", "ffb727", [(6, 5, 2, "O"), (18, 16, 2, "o"), (9, 18, 1, "O")])

    yield icon("""
             h
          G  hg
         Gh GhG    G
      h  hHhhHGh  h
      hg hHH*HHGG hG
   G hHGhH*****HhhHG
  Gh hHH***H*HHHHhG
 GhGhHH***HHHHhhHHhG
 hHhH*HHHHHHHhhhhhh
 hHHHHgggHHHggghhhGh
GhHHHgggggHggggghhGH
hHHHHgggggHggggghGhG
 GhHHhggghHhggghhGh
 gGhhHhhHHgHhhhGGg
  gGGGhHhggghhGghh
  hG gGHHHHhhGgGhGg
 Ghg  gHghghg GHhG
 gG    h h h   GG
               G
""", "16efad", [(4, 5, 1, "H"), (20, 19, 1, "h")])

    yield icon("""
        oOoN
       O#  #o
        N  N
  oOooN oOoN oOooN
 o*oNNNoOooONNNooON
 oNUUuuNNooNuuUUNoN
ONUU*UuuNMMuuUUuuNoN
oNU*UUuuuuuuUuuuuNoN
oNUUuuuuuuuuuuuRuNnN
oNuuuuuuuuuuuRRRRNnN
 NoRuuuuuuuRRRRrNoN
  NoRuuuuRRRRRrNoN
   NoRuRRRRRRrNoN
    NoRRRRRrrNoN
     NoRRrrrNoN
      NorrrNoN
       NoNNoN
        NooN
         NN
""", "ee2443", [(6, 8, 2, "O"), (18, 13, 1, "U")])

    yield icon("""
  T              T
  *T    SSSS    T*
  t*T  tssssS  T*T
T St*TTs####sTT*tS T
*T tT**tttttt**Tt T*
t*T*TttTT**TTttT*T*t
S*TTtSSTsUuRsTSStT*S
 tTTtSsTtRRtTsSStTt
  ttsST*TnntT*TSst
  SsT**TtNNtT**TSs
   sTTTttSSttTTTs
    tTTtsSSstTTt
    SttSSttSSttS
    sSSTTttTTSss
    TtSsSttSsStT
    sttTSssSTtsS
    nNNnoOonNNnn
    MmmNUuRNmmMM
   tTtSnnnnSStTtS
  tTSss STs  ssStS
""", "7785bf", [(6, 7, 2, "T"), (18, 3, 1, "T")])

    yield icon("""
                    T
          nNoooN  T*T
       oOooNNNNn T**t
       NNNnnnMmT***t
       rmmMMmT***Tt
       RuRmmT**TTt TT
       nmmMT**TttT*Tt
      oOoNt*TttT**Tt
      nNNntTtT**Tts
      rnMmtTTTTtTTTt
      uRnMstttT*Tts
     uRnnMMsstttts
   nnoOonMmm sss
  nNnoNoMmmm
 NnnMMNmmmmm
NnnMMmmmmmMn
NooNNnnooONn
nnnnnnnMMnnn
""", "d67b22", [(16, 7, 2, "T"), (6, 15, 1, "O")])

    yield icon("""
        oO  oO
     oOoNoNOooNoON
    OoNmoNmNoNmoNN
    oNNnNNnNnnnNnn
  oOmnNmnNmnNmnnMM
 OoONmMMmmMmmMMmnn
 oNNnoOOOOONnNNnnM
 NnNoONnnnnnnnMnnM
 nnNnNnMmoNnMMMnnM
 MnnnMmoOURoMnnnM
  MnNMmoURroMnnM
   MnNMmNooMnnM
    nNNnMMMnNn
    oOoooooNNn
    nNNNNNNnnM
   OnnnnnnnnnnN
  ONNoooooNNNNnN
 oOooOOOOOooNNNnn
 nnnnnnnnnnnnMMmm
""", "ffab26", [(8, 4, 2, "O"), (12, 12, 1, "U")])

    yield icon("""
 oOOOOOOOOOOOOooN
oOoooNooooNoooNNnN
 NnnnnnnnnnnnnnNM
  ON*TTTTTTTTttNo
  onT*CCCCCCCTtNn
  on T*oooooot Nn
  on T*NooooNt Nn
  on  T*NooNt  Nn
  on   T*oNt   Nn
  on    ToS    Nn
  on    ToS    Nn
  on   T*oSt   Nn
  on  T* o St  Nn
  on T*  N  St Nn
  on T* OoN St Nn
  ONT*OOoooNNStNo
  onnNNNNNNNNNnnn
 oOooooOOOoooooNN
oOooNNNoooNNNnnNNn
 nnnnnnnnnnnnnnnn
""", "fc9b37", [(6, 6, 1, "C"), (16, 17, 1, "o")])

    yield icon("""
       oo  oN
      Oon  NoN
      on oO nN
       NONNoN
     cCCNooNcc
    cC**CCCCccB
   cC*cccccccBBb
  cC*ccBBBBBccBBb
  C*ccBb   bBccBb
  CccBb     bBcBb
  CccBb     bBcBb
  CccBo  *  oBcBb
  oOoon Oo  oOoon
  T**Tt  Oo T**Tt
  TttSt oO  TttSt
  tSSss O   tSSss
""", "277cef", [(7, 8, 2, "C"), (17, 19, 2, "C"), (7, 20, 1, "c")])

    yield icon("""
     ONNNNn
     nnnnnM
     MnMnMM
    *TTTTTTt
    TttttttS
     TtSStS
     *tSStS
    *TtSSttS
  *TTtSSttttSS
 *TtUUuuuuuuttS
 *tUUUUuuuuuuRt
TtUU*UUuuuuRuRRs
T*U*UuuuuuuuRRrt
T*UUuuuuuuRRRRrt
tTuuuuuuRRRRrurt
 TuuuuRRRRRrrrS
 tTRRRRRRrrruRS
  tTRRrrrRuRRS
   tTtttSSSSs
     sssssS
""", "ff2354", [(7, 13, 2, "T"), (16, 9, 1, "U")])

    yield icon("""
   oOOOOOOOOOOOOOOo
  ooONoooooooooONNoN
 ONnoNnnnnnnnnnoNnnnN
 OoNnNMMMMMMMMMnNnnnN
 oNNoNnnnnnnnnnoNNnnN
 oNnoNMMMMMMMMMoNnnnN
oOoOooNoOOOOOOoNoooNNn
oNNnnnNOoUUuNoNnnNNNnn
 #mmm# NoUuRNo#mmmmm#
oOooooNNoRRrNoNNNooNNn
ONNoNNNnnNNnnnNNNoNNnn
 oNnNnMNoooNNnMnNoNnN
 oNoNMMNN##NnnMMNoNnN
 oNnNnnnn##nnnnnNoNnN
 oNoNMMMMMMMMMMMNoNnN
oOooOOOOOOOOOOOOooooNn
 nnnnnnnnnnnnnnnnnnMn
""", "ffbb33", [(5, 6, 2, "O"), (17, 12, 1, "O"), (20, 4, 1, "N")])

    for keys, glow in (("bBcC", "0c82ff"), ("gGhH", "18ff8e"), ("pPqQ", "bf36ff")):
        yield icon("""
       *
      *C*
     *CCcC
    *CCCBcC
   *CCcCBbcC
  *CCcCCBbbcC
 *CccC**CccBBc
*CCC*CCCCccccBc
CccCBCCcccccBBb
 ccCBcccccBBbb
 cBcBccccBBBbb
  cBBcccBBBbb
  cBBcccBBBbb
   cBBccBBbb
   cBBBcBBbb
    BBBcBbb
     BBcBb
      Bcb
       B
""".translate(str.maketrans("bBcC", keys)), glow, [(8, 8, 2, keys[-1]), (17, 14, 1, keys[2])])

    yield icon("""
      oOOOOoo
    oO**OOOoooo
   o**ooooooNNoN
  o*ONnnnnnnNNoNn
 o*ONnNNooNNnnNoNn
 oONnNNOooNNNnnNNn
 oOnNNOOoNNNNnnNNn
oOonNNNNONNNNNnnNNn
oOonNNNNONNNNNnnNNn
oOonNNNNONNNNNnnNNn
oOonNNOOOooNNNnnNNn
oOonNNNNNNNNNNnnNNn
 oOnnnnnnnnnnnnNNn
 oOonNNNNNNNNNNoNn
  ooooNNNNNNNooNn
   NooooooooooNn
    nNNNNNNNNnn
      nnnnnnm
""", "ffb32b", [(6, 6, 2, "O"), (17, 15, 1, "o")])

    yield icon("""
     TTTTTTTT
   TT*******TTt
  T****TTTtTtTtt
 TT**TTTTTttTTttt
 T**TTTTTTTttTTtS
T**TTTTTTTTTTTTttS
T*TTTTTTTTTTTTTttS
TTTssTTTTTTTTssStS
TTs####sTTs####stS
tTs#####ss#####stS
 tTs####Ts####stS
 TTTsssTssTsssTtS
 tTTTTT####TTTttS
   stT######Tts
    tTTttttTtS
    tTtTtTtTtS
    stsTsTsTsS
""", None)

    yield icon("""
        *
       *Uu
      *UuRu
     *UUuRRu
    *U*UuRRRu
   *U*UUUuRRRu
  *U*UuuuUuRRru
 *U*UuuuuuUuRRru
*U*UuuuuuuuUuRRru
UUUuUuuuuuuRrrRRR
 UuuUuuuuuRRrRrr
  UuRUuuuRRrrRr
   uuUuuRRrrRr
    uuURRrrRr
     uuRrrRr
      uUrRr
       uRr
        R
""", "fb2651", [(8, 8, 2, "U"), (18, 15, 1, "u")])


def icon_sheet():
    sheet = Sprite()
    for index, image in enumerate(icons()):
        sheet.stamp(image, index * 24, 0, 24)
    return png(480, 24, sheet)


# The 96-pixel effects share a center at (48, 48). The bolt strikes at (48, 76).
def polar(angle, distance, center=(48, 48)):
    return (center[0] + math.cos(angle) * distance, center[1] + math.sin(angle) * distance)


def particles(sprite, frame, seed, count, color, span=37, center=(48, 48), squash=1):
    rng = random.Random(seed)
    for _ in range(count):
        angle = rng.uniform(0, math.tau)
        speed = rng.uniform(0.52, 1)
        start = rng.uniform(-1, 2)
        size = rng.uniform(1.5, 3)
        t = (frame - start) / 7
        if 0 < t < 1:
            d = speed * span * math.sqrt(t)
            x, y = polar(angle, d, center)
            y = center[1] + (y - center[1]) * squash
            sprite.dot(x, y, (1 - t) * size, color)
            if size > 2.8 and t < 0.75:
                sprite.spark(x, y, 2, color)


def slash(f):
    sprite = Sprite()
    start = math.radians((-105, -103, -102, -94, -61, -17, 38, 78)[f])
    stop = math.radians((-50, 11, 75, 102, 105, 107, 109, 111)[f])
    power = (0.55, 0.85, 1, 1, 0.92, 0.68, 0.45, 0.24)[f]
    # Wide crescent with a trailing transparent red edge and two secondary ribbons.
    for y in range(96):
        for x in range(96):
            a = math.atan2(y - 48, x - 48)
            t = (a - start) / (stop - start)
            if not 0 <= t <= 1:
                continue
            w = math.sin(t * math.pi) ** 0.72 * power
            edge = 43.5 - (1 - w) ** 2 * 10
            d = edge - math.hypot(x - 48, y - 48)
            if -3 < d < w * 28:
                sprite.put(x, y, rgba("fa132c", round(120 * w)))
            if -1 < d < w * 15:
                sprite.put(x, y, rgba("e21436", round(198 * power)))
            if 0 <= d <= w * 9:
                sprite.put(x, y, rgba("ff624d"))
            if 0.4 <= d < w * 6 or w * 13 < d < w * 15:
                sprite.put(x, y, rgba("fff1da" if f < 6 else "ff8a73"))
            if (w * 21 < d < w * 22) or (-4 < d < -3 and t > 0.4):
                sprite.put(x, y, rgba("ff4354", round(237 * power)))
    tip = polar(stop - 0.28, 38)
    sprite.glow(*tip, 8, rgba("ff702a", round(180 * power)))
    sprite.spark(*tip, round(4 * power), rgba("fffbd8"))
    rng = random.Random(18)
    for _ in range(23):
        angle = rng.uniform(-1.48, 1.48)
        distance = rng.uniform(18, 34) + f * 1.55
        if start - 0.42 < angle < stop and f < 7:
            color = rgba("ff4451" if distance < 33 else "ffdda3")
            sprite.stroke(polar(angle, distance), polar(angle - 0.15, distance - 1), 0, color)
    return sprite


def explosion(f):
    sprite = Sprite()
    radius = (8, 18, 30, 36, 40, 42, 44, 46)[f]
    sprite.glow(48, 48, radius, rgba("ff4006", (240, 233, 195, 144, 84, 49, 22, 8)[f]))
    if f < 5:
        rng = random.Random(44)
        for _ in range(19):
            a = rng.random() * math.tau
            d = rng.uniform(0.75, 1.13) * radius
            sprite.stroke(polar(a, radius * 0.39), polar(a, d), 5 - f, rgba("ff7426"))
    rng = random.Random(231)
    clouds = []
    for i in range(19):
        a = i * math.tau / 19 + rng.uniform(-0.13, 0.13)
        d = radius * rng.uniform(0.31, 0.72)
        x, y = polar(a, d)
        r = rng.uniform(0.55, 1.35) * (4, 7, 10, 11, 10, 8, 5, 2)[f]
        clouds.append((x, y - max(0, f - 2) * 1.75, r, rng.uniform(-2, 2)))
    colors = (("f33916", "ff901c", "ffdb4c", "ffffbd"),
              ("ad1622", "ff5916", "ff9f18", "fff884"),
              ("781a2a", "e73614", "ff7f18", "ffe04c"),
              ("481c33", "a62a2c", "ff5916", "ffbc27"),
              ("362035", "603046", "b93d27", "ff8322"),
              ("302036", "503047", "8c3535", "d75627"),
              ("291e37", "402740", "503048", "82323d"),
              ("39263e", "402740", "503048", "603444"))[f]
    for level, color in enumerate(colors):
        for x, y, r, dx in clouds:
            sprite.dot(x + dx * level * 0.5, y - level * 0.79, r * (1 - level * 0.22),
                       rgba(color, 130 if f == 7 else 255))
    if f < 4:
        sprite.dot(48, 48, (8, 14, 17, 12)[f], rgba(colors[3]))
        sprite.spark(48, 47, (10, 19, 20, 7)[f], rgba("ffffbd"))
    particles(sprite, f, 320, 46, rgba("ffb220"), 47)
    particles(sprite, f, 321, 29, rgba("f6511d"), 41, (48, 48 - f))
    return sprite


def arcane_hit(f):
    sprite = Sprite()
    r = (8, 17, 26, 24, 17, 11, 6, 3)[f]
    sprite.glow(48, 48, r * 1.5, rgba("ba29ff", 230 - f * 29))
    for i in range(8):
        a = i * math.pi / 4 + 0.41
        k = 0.74 if i % 2 else 1
        d = (0, 0, 0, 4, 12, 18, 23, 28)[f]
        sprite.stroke(polar(a, d * k), polar(a, (r + d) * k), r * 0.26, rgba("a538e8"))
        sprite.stroke(polar(a, d * k), polar(a, (r * 0.88 + d) * k), r * 0.16, rgba("fa8aff"))
        if f < 5:
            sprite.stroke(polar(a, d * k), polar(a, (r * 0.74 + d) * k), r * 0.08, WHITE)
    if f < 4:
        sprite.dot(48, 48, r // 3, WHITE)
    particles(sprite, f, 241, 18, rgba("ed98ff"))
    return sprite


def poison(f):
    sprite = Sprite()
    radius = (15, 22, 29, 34, 39, 41, 42, 43)[f]
    energy = (0.42, 0.71, 0.9, 1, 0.84, 0.59, 0.34, 0.17)[f]
    for y in range(96):
        for x in range(96):
            a = math.atan2(y - 48, x - 48)
            d = radius - math.hypot(x - 48, y - 48)
            w = 2.5 * math.sin(a * 7 + f * 0.8) + 2 * math.sin(a * 10 - f * 0.6)
            if d > 0:
                sprite.put(x, y, rgba("13eea3", round(42 * energy)))
            if abs(d) < 0.65:
                sprite.put(x, y, rgba("93ffdc", round(242 * energy)))
            if abs(d - 5 - w) < 3.5:
                sprite.put(x, y, rgba("09b693", round(88 * energy)))
            if abs(d - 5 - w) < 0.7:
                sprite.put(x, y, rgba("29fff0", round(182 * energy)))
    rng = random.Random(556)
    for _ in range(23):
        a = rng.uniform(0, math.tau)
        x, y = polar(a, radius * rng.uniform(0.53, 0.96))
        age = (rng.uniform(0, 1) + f * 0.16) % 1
        y -= age * 8
        size = round(math.sin(math.pi * age) * rng.uniform(2, 4))
        sprite.dot(x, y, size, rgba("008775", round(170 * energy)))
        sprite.dot(x, y - 1, max(0, size - 1), rgba("21ffad", round(168 * energy)))
        sprite.put(x - 1, y - size, rgba("cdffe6", round(230 * energy)))
    particles(sprite, f, 67, 20, rgba("71ffd5"), 46)
    return sprite


def lightning(f):
    sprite = Sprite()
    ground = (48, 76)
    power = (0.35, 1, 0.72, 1, 0.67, 0.43, 0.21, 0.08)[f]
    sprite.glow(*ground, 20, rgba("ffb70c", round(255 * power)))
    if f < 6:
        rng = random.Random(756 + f // 2)
        points = [(rng.randint(46, 55), 0)]
        for y in (8, 26, 43, 61):
            x = rng.randint(39, 51)
            points += [(x, y + 4), (x + rng.randint(7, 13), y)]
        points.append(ground)
        branches = []
        for j, (x, y) in enumerate(points[1:-1:2]):
            direction = (-1) ** j
            branches.append([(x, y), (x + 11 * direction, y + 6),
                             (x + 9 * direction, y + 10), (x + 21 * direction, y + 16)])
        for x, y in points:
            sprite.glow(x, y, 15, rgba("ff941c", round(166 * power)))
        for width, color in ((4, "ff9612"), (2, "ffdc36"), (1, "ffffd8")):
            for points_list in [*branches, points]:
                w = width * power * (1 if points_list is points else 0.5)
                for a, b in zip(points_list, points_list[1:]):
                    sprite.stroke(a, b, w, rgba(color), w)
    sprite.spark(*ground, round(15 * power), rgba("ffffb7"))
    particles(sprite, f, 11, 27, rgba("ffcd37"), 34, ground, 0.47)
    return sprite


def level_up(f):
    sprite = Sprite()
    power = (0.26, 0.62, 0.88, 1, 0.81, 0.54, 0.35, 0.14)[f]
    radius = (8, 18, 24, 29, 33, 36, 39, 42)[f]
    sprite.glow(48, 52 - 2 * f, 41, rgba("f6a517", round(120 * power)))
    for y in range(96):
        for x in range(96):
            dx = abs(x - 48)
            dy = y - 62
            d = radius - math.hypot(dx, dy * 2.75)
            if d > 0 and dy < 1:
                sprite.put(x, y, rgba("ffa82d", round(65 * power)))
            if abs(d) < 1.8 or abs(d - 6) < 0.73:
                sprite.put(x, y, rgba("ffe57e", round(255 * power)))
    rng = random.Random(21)
    for _ in range(15):
        dx = rng.choice((-1, 1)) * rng.randint(10, 33)
        y = 63 - f * 2 + rng.randint(-4, 7)
        length = round(rng.uniform(14, 40) * power)
        for j in range(length):
            sprite.put(48 + dx, y - j, rgba("ffc849", round(125 * (1 - j / length))))
        sprite.spark(48 + dx, y - length, round(power * rng.randint(1, 5)), rgba("fff9a3"))
    # Ascending star nested inside two thin diamond frames.
    for size in (10, 16):
        cy = 39 - f * 3
        for j in range(-size, size + 1):
            for side in (-1, 1):
                x = 48 + side * round((size - abs(j)) * 0.625)
                sprite.put(x, cy + j, rgba("ffcc55", round(219 * power)))
    sprite.spark(48, 39 - f * 3, round(11 * power), rgba("ffffc4"))
    return sprite


def death(f):
    sprite = Sprite()
    rng = random.Random(15)
    clouds = []
    for i in range(12):
        a = i * math.tau / 12
        d = rng.uniform(0.43, 1) * (4, 8, 12, 17, 20, 21, 23, 25)[f]
        x, y = polar(a, d)
        y -= f * rng.uniform(1.3, 2.8)
        r = rng.uniform(0.75, 1.2) * (5, 7, 8, 8, 6, 4, 2, 0)[f]
        clouds.append((x, y, r))
    for size, dy, color in [(1, 0, "1c1127"), (0.82, -1, "392445"),
                             (0.57, -2, "5c3f67"), (0.31, -3, "876485")]:
        for x, y, r in clouds:
            if r * size > 0.6:
                sprite.dot(x, y + dy, r * size, rgba(color, min(255, 480 - 62 * f)))
    particles(sprite, f, 53, 19, rgba("fcb9a4"), 28, (48, 48 - f * 2))
    return sprite


def blood(f):
    sprite = Sprite()
    rng = random.Random(74)
    for _ in range(26):
        a = rng.uniform(-math.pi, 0.65)
        d = rng.uniform(0.3, 1) * (6, 14, 20, 25, 28, 30, 31, 32)[f]
        x, y = polar(a, d)
        y += 0.49 * f * f
        r = rng.uniform(0.57, 1.42) * (2.2, 2.6, 2.2, 1.9, 1.62, 1.29, 0.8, 0.4)[f]
        tail = polar(a, d * min(1, f * 0.2))
        tail = (tail[0], tail[1] + 0.49 * max(0, f - 1) ** 2)
        sprite.stroke((x, y), tail, r, rgba("800e2b", min(255, 508 - f * 60)))
        if r > 0.95:
            sprite.dot(x, y - 1, r - 0.75, rgba("e82d42"))
            if r > 2:
                sprite.put(x - 1, y - 2, rgba("ff7854"))
    return sprite


def effect_sheet():
    sheet = Sprite()
    for row, effect in enumerate((slash, explosion, arcane_hit, poison,
                                  lightning, level_up, death, blood)):
        for frame in range(8):
            sheet.stamp(effect(frame), frame * 96, row * 96, 96)
    return png(768, 768, sheet)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    (OUT / "icons.png").write_bytes(icon_sheet())
    (OUT / "effects.png").write_bytes(effect_sheet())

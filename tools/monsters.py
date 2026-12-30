"""Bake Duskspire's foe poses with Python 3. Columns are stride, attack, death.

Each 80 px cell is centered on the hitbox. The armored versions use the
same moving joints as the unarmored actor, with metal fitted before effects.
"""
from math import cos, sin, pi, tau, hypot
import actors
from effects import OUT, Sprite, png, rgba

SIZE = 80
C = SIZE // 2
# Five anticipation poses, the strike and six follow-through poses.
SWING = (-0.18, -0.42, -0.7, -1, -0.48, 0.73, 1, 0.92, 0.68, 0.37, 0.16, 0.05)


def tint(color, opacity=1):
    return rgba(color, min(255,max(0,round(255*opacity))))


def model(draw, frame, height, tier, action, dx, dy):
    actors.pixels.clear()
    pose = actors.armored(draw,tier) if tier else draw
    pose(frame,action)
    body = actors.pixels.copy()
    for x,y in actors.pixels:
        for i,j in [(-1,0),(1,0),(0,1),(0,-1)]:
            body.setdefault((x+i,y+j),'K')
    return {(x+round(dx),y+round(dy+height/2+tier)):actors.COLORS[c]
            for (x,y),c in body.items()}


def stamp(s, body, opacity=1):
    for (x,y),color in body.items():
        s.put(C+x,C+y,tint(color,opacity))


def arc(s, x, y, radius, start, sweep, color, alpha=1, width=2):
    for j in range(36):
        u = j/35
        a = start+sweep*u
        d = width*sin(pi*u)
        s.dot(x+radius*cos(a),y+radius*sin(a),d,tint(color,alpha*0.38))
        s.put(x+(radius+d)*cos(a),y+(radius+d)*sin(a),tint(color,alpha))


def debris(s,t,x,y,n,color,spread=22,lift=15):
    for i in range(n):
        u = t**0.7
        dx = spread*cos(2.4*i)*u
        dy = 5*sin(2.4*i)*u-4*t*(1-t)*lift*(0.55+0.45*cos(i*5))
        s.stroke((x+dx,y+dy),(x+0.82*dx,y+dy+3-6*t),i%3,tint(color,1-t))


def heavy(s,k,f,j,body):
    # Sword cuts, axe hooks and two-fist slams all have different trajectories.
    stamp(s,body)
    if j<0:
        if k==0:
            s.spark(51,22+f,2 if f==2 else 1,tint('ffedbb'))
        elif k==3 and f%3==0:
            debris(s,0.42,38,57,5,'cf8867',14,7)
        elif k==9:
            s.glow(41,40,6+2*sin(tau*f/6),tint('ffb345',0.6))
        return
    t = max(0,(j-4)/7)
    if k==0:
        if j<5:
            s.spark(46+3*cos(j),25-3*sin(j),j+1,tint('fff0c2'))
        else:
            arc(s,48,41,16,-2+3.5*t,1.8,'fff1bd',1-t,2)
    elif k==3:
        if j<5:
            s.glow(57-4*j,19,10,tint('ff5329',0.18*j))
        else:
            arc(s,50,38,25,-2.3+3*t,2.2,'ff681b',1-t,4)
            arc(s,50,38,28,-2.1+3*t,2,'ffeab0',1-t,1)
            debris(s,t,62,56,9,'ffb742',16)
    else:
        if j<5:
            for u in (-15,15):
                s.glow(40+u,45-j*2,9,tint('ffb327',0.19*j))
        else:
            for side in (-1,1):
                x = 40+side*16
                debris(s,t,x,59,8,'c2875a',18,21)
                for a in range(5):
                    end = (x+14*cos(a*1.6)*t,59+8*sin(a*1.6)*t)
                    s.stroke((x,59),end,1,tint('ffde70',1-t))


def shatter(s,body,t,k,ground):
    # Keep the skull, axe or rock clusters together while they tumble.
    for (x,y),color in body.items():
        if k==0:
            head = y<-3 and x<8
            cx,cy = (0,-8) if head else (x//5*5+2,y//5*5+2)
            seed = cx*17+cy*13
            u = t if head else min(1,1.4*t)
            dx = (-18 if head else 12*sin(seed))*u
            lift = 16 if head else 5+4*sin(seed)
            angle = (4 if head else 4*sin(seed))*u
        elif k==3:
            weapon = x>13
            cx,cy = (17,-6) if weapon else (x//10*10+5,y//8*8+4)
            seed = cx*15+cy*7
            u = min(1,t*(1.4+0.25*cos(seed)))
            dx = 9*u if weapon else -u*(6+10*sin(seed))
            lift = 15 if weapon else 3
            angle = 4*u if weapon else -u*1.7
        else:
            cx,cy = x//7*7+3,y//7*7+3
            seed = cx*19+cy*13
            u = max(0,min(1,1.6*t-0.55*(ground-y)/40))
            dx = sin(seed)*12*u
            lift = 8+7*cos(seed)
            angle = sin(seed)*u*3
        tx = cx+dx
        ty = cy+(ground-cy+3*sin(seed))*u*u-4*lift*u*(1-u)
        a,b = cos(angle),sin(angle)
        s.put(C+tx+(x-cx)*a-(y-cy)*b,C+ty+(x-cx)*b+(y-cy)*a,tint(color,1-0.47*u))
    if k==0:
        debris(s,t,40,49,9,'ffe5ad',19,21)
    if k==3:
        debris(s,t,40,51,14,'ff8142',28,28)
    if k==9:
        s.glow(40,42,14,tint('ffad33',1-t))
        debris(s,t,40,54,18,'c5ed51',34,33)


# Draw function, sprite height, gait, live effects, defeat.
def stomp(k,f,j,v):
    a = tau*f/6
    if k==0:
        return 3*v, -abs(sin(a))
    if k==3:
        return 2*v+sin(a), 2*v+cos(2*a)
    return 2*sin(a), 4*v+cos(2*a)


MODELS = {
    0: (actors.skeleton,25,stomp,heavy,shatter),
    3: (actors.brute,37,stomp,heavy,shatter),
    9: (actors.golem,40,stomp,heavy,shatter),
}


def cell(k,tier,col):
    draw,h,gait,live,death = MODELS[k]
    s = Sprite()
    if col>=18:
        body = model(draw,2,h,tier,0,0,0)
        death(s,body,(col-18)/11,k,round(h/2)+tier)
        return s
    j = col-6
    f = col if j<0 else (0,0,1,1,1,3,3,4,4,5,5,0)[j]
    v = SWING[j] if j>=0 else 0
    dx,dy = gait(k,f,j,v)
    body = model(draw,f,h,tier,v,dx,dy)
    live(s,k,f,j,body)
    if tier and j<0 and f in (1,2):
        x,y = min((x,y) for (x,y),c in body.items()
                  if c==actors.COLORS['5' if tier==2 else 'A'])
        s.spark(C+x,C+y,3 if f==1 else 1,tint('fff799' if tier==2 else 'b8faff'))
    return s


def bake():
    sheet = Sprite()
    row = 0
    for k in MODELS:
        for tier in range(3 if k<10 else 1):
            for col in range(30):
                sheet.stamp(cell(k,tier,col),col*SIZE,row*SIZE,SIZE)
            row += 1
    return png(30*SIZE,row*SIZE,sheet)


if __name__ == '__main__':
    (OUT/'monsters.png').write_bytes(bake())

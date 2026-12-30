"""Bake Duskspire's foe poses with Python 3. Columns are stride, attack, death.

Each 80 px cell is centered on the hitbox. The armored versions use the
same moving joints as the unarmored actor, with metal fitted before effects.
"""
from math import atan2, cos, sin, pi, tau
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


def prowl(k,f,j,v):
    a = f*tau/6
    if k==1:
        return 4*v+2*sin(a), 4*v-3*cos(a)
    if k==6:
        return 5*v, -4*v-1.5*sin(a)
    return 4*v+cos(2*a), 2*v+sin(2*a)


def beast(s,k,f,j,body):
    if k==1:
        for side in (-1,1):
            x = 40+side*12
            s.glow(x,33+3*cos(f),8,tint('cf37ff',0.32))
        if 4<=j<=9:
            for side in (-1,1):
                arc(s,43,36,16,pi/2,side*1.8,'ec70fb',(10-j)/6)
    elif k==6:
        if 5<=j<10:
            for i in range(3):
                y = 29+5*i
                s.stroke((28,y),(4+2*i,y+2),1,tint('aeceff',(10-j)/6))
                arc(s,58,41,11+i*3,-1.4,1.7,'e0f5ff',(10-j)/5,1)
        else:
            debris(s,0.3+0.1*f,28,50,5,'b79180',20,9)
    else:
        for i in range(3):
            s.put(27-2*i,44+2*sin(f+i),tint('98f262',0.83-i*0.21))
        if j>=5:
            debris(s,(j-5)/7,57,42,9,'b3ff44',18,14)
    stamp(s,body)
    if k==1 and 5<=j<=8:
        for x in (45,49):
            s.stroke((x,44),(x,49),1,tint('fff2d1'))
    if k==7 and j>=4:
        for x in (50,54):
            s.stroke((x,45),(x+2,50),1,tint('dbff57'))


def scatter(s,body,t,k,ground):
    if k==1:
        # The wings close, then split into a flight of little violet bats.
        for i in range(6):
            x = 40+round(31*sin(i*5)*t)
            y = 38+round(7*cos(i*4)-t*(12+17*sin(i*7)**2))
            for side in (-1,1):
                h = round(4*sin(15*t+i))
                s.stroke((x,y),(x+side*5,y+h),2,tint('a341db',1-t*t))
                s.put(x+side,y-1,tint('ff81ef',1-t))
        for (x,y),c in body.items():
            s.put(40+x*(1-0.53*t),40+y*(1-0.58*t)+ground*t+abs(x)*0.28*t,
                  tint(c,1-0.63*t))
    elif k==6:
        # The white spirit continues its last leap above the fallen wolf.
        for (x,y),c in body.items():
            s.put(40+x-6*t,40+y*(1-0.7*t)+ground*t,tint(c,1-0.58*t))
        spirit = model(actors.wolf,2,22,0,0.7,11*t,-22*t)
        for (x,y),c in spirit.items():
            if c!='0c0917':
                light = c in ('a2b6cd','d7edf4','ff5941','ffe979')
                s.put(40+x,40+y,tint('d2faff' if light else '649ff9',0.8*sin(t*pi)))
        for i in range(3):
            s.stroke((28,42-i*3-20*t),(7,43-i*3-16*t),1,tint('a0eaff',sin(pi*t)))
    else:
        # Legs fold inward around the carapace as venom sprays out.
        for (x,y),c in body.items():
            leg = abs(x)>11 or y>4
            v = min(1,t*1.5)
            s.put(40+x*(1-0.57*v*leg),40+y*(1-v*0.55)+v*(ground-7*leg),
                  tint(c,1-0.6*t))
        debris(s,t,40,46,16,'8eff48',30,26)
        s.glow(40,49,18,tint('74fc16',0.66*sin(pi*t)))


def hover(k,f,j,v):
    a = tau*f/6
    if k==2:
        return 5*v+sin(a), 3*cos(a)-2*abs(v)
    if k==4:
        return 2*v, 2*sin(a)+3*v
    return 3*sin(a)-3*v, 2*cos(a)+v


def haunt(s,k,f,j,body):
    if k==2:
        for i in range(3):
            x,y = 34-4*i,42+7*sin(f+i)
            s.stroke((x,y),(x-10,y-5),2,tint('2dead2',0.54-0.14*i))
        stamp(s,body)
        if j>=4:
            for i in range(3):
                arc(s,49,34+4*i,17,-2.4+(j-4)*0.42,1.8,'8cfff3',(12-j)/8,1)
        return
    if k==4:
        stamp(s,body)
        if j<0:
            s.glow(51,29,11,tint('ff2186',0.55))
            return
        v = SWING[j]
        x = 51+round(7*v)+actors.swing(f,1,-1.57)
        y = 30+round(9*v)+actors.swing(f,1)*2
        power = min(1,(j+2)/6,(12-j)/7)
        s.glow(x,y,18,tint('ff157e',power))
        for i in range(4):
            a = tau*i/4+j*0.54
            r = 4+abs(5-j)*2
            s.stroke((x+r*cos(a),y+r*sin(a)),(x+r*cos(a+0.8),y+r*sin(a+0.8)),
                     1,tint('ff71b9',power))
        s.spark(x,y,round(7*power),tint('fff6d9'))
    else:
        s.glow(40,37,20,tint('a418fb',0.4))
        stamp(s,body)
        if j<0:
            return
        # Three purple pupils separate in the same directions as the fan.
        for i in (-1,0,1):
            u = min(1,(j+1)/6)
            x,y = 43+12*u,37+i*12*u
            s.glow(x,y,9,tint('ef29ff',0.65))
            s.dot(x,y,3,tint('780d9f'))
            s.stroke((x,y-2),(x,y+2),1,tint('ffe3ff'))
        if j>4:
            for i in (-1,0,1):
                s.stroke((56,37+i*12),(65,37+i*16),1,tint('ffb5ff',(12-j)/8))


def unravel(s,body,t,k,ground):
    if k==2:
        # Blue souls spiral up while the hem of the cloak settles.
        for (x,y),c in body.items():
            phase = x*7+y*11
            lift = (y<8 and c!='0c0917')
            u = 42+x*(1-t)+14*t*sin(8*t+phase*0.02)
            v = 40+y-t*(16+12*sin(phase)) if lift else 40+y+(ground-y)*t
            s.put(u,v,tint(c,1-t if lift else 1-0.67*t))
        for i in range(6):
            a = i*2.4+6*t
            x,y = 40+cos(a)*17,45-34*t+sin(a)*8
            s.stroke((x,y),(x-7*sin(a),y+9),2,tint('6affdb',1-t))
    elif k==4:
        # Glass shards fly away from the ruby as the staff tips over.
        for (x,y),c in body.items():
            if x>=10:
                a = t*1.48
                u,v = 10+(x-10)*cos(a)-(y-9)*sin(a),9+(y-9)*cos(a)+(x-10)*sin(a)
            else:
                u,v = x*(1+0.4*t),y+(ground-y)*t*0.83
            s.put(40+u,40+v,tint(c,1-t*0.51))
        debris(s,t,49,31,13,'ff56aa',28,22)
        s.glow(49,31,20,tint('ff49bf',1-t))
    else:
        # Eye closes to a slit and the iris breaks into a shrinking violet ring.
        for (x,y),c in body.items():
            s.put(40+x*(1-0.36*t),40+y*(1-0.86*t)+ground*t*t,tint(c,1-0.68*t))
        for i in range(12):
            a = tau*i/12+3*t
            d = 8+21*sin(pi*t)
            s.stroke((40+d*cos(a),37+d*sin(a)),(40+0.8*d*cos(a),37+0.8*d*sin(a)),2,
                     tint('e978ff',1-t))
        s.glow(41,37,22,tint('ef19de',1-t))


def march(k,f,j,v):
    a = tau*f/6
    if k==13:
        return -3*v, 1.5*abs(cos(a))+abs(v)*2
    if k==15:
        return 2*v+sin(a), -2*abs(sin(a))+v
    return round(3*v)+sin(a), cos(2*a)


def armed(s,k,f,j,body):
    stamp(s,body)
    if k==13:
        if j<0:
            s.stroke((26,31),(13,29+sin(f)*3),1,tint('e52c53',0.74))
        elif j<5:
            s.glow(58,39,6+2*j,tint('ff1419',0.7))
            s.spark(59,39,3+j,tint('ff9d66'))
        else:
            for i in range(-1,2):
                s.stroke((57,40),(73,40+7*i),2,tint('ff8252',(12-j)/7))
            if j<8:
                s.spark(56,40,11-j,tint('fff9b2'))
    elif k==15:
        if j>=0 and j<5:
            arc(s,57,31,13,1.7+j*0.9,3,'ffc56c',0.9)
        elif j>=5:
            debris(s,(j-5)/7,59,39,6,'f3b654',17,20)
        else:
            s.spark(64,28+actors.swing(f,2),2 if f==3 else 1,tint('d8faff'))
    else:
        if 4<=j<=10:
            arc(s,47,42,23,-1.2,2.4,'79eaff',(11-j)/7,3)
            s.glow(56,43,18,tint('59c4ff',(11-j)/8))
            if j<8:
                s.spark(61,41,12-j,tint('dfffff'))
        else:
            s.stroke((50,35+f*3),(56,31+f*3),1,tint('d3feff',0.72))


def rout(s,body,t,k,ground):
    for (x,y),c in body.items():
        if k==13:
            # The archer pitches backwards. The bow lands ahead of him.
            bow = x>10
            angle = (1.4 if bow else -1.5)*t
            cx = 14 if bow else 0
            dx = (5 if bow else -11)*t
            u = cx+dx+(x-cx)*cos(angle)-y*sin(angle)
            v = ground*t*t+(x-cx)*sin(angle)+y*cos(angle)-9*sin(pi*t)*bow
        elif k==15:
            # Heavy links tear off the cuirass and tumble across the floor.
            u = x-6*t
            v = y+(ground-y)*0.82*t*t
        else:
            shield = x>3 and y>-10
            u = x+(13 if shield else -9)*t
            v = y+(ground-y)*t*0.75-15*sin(pi*t)*shield
        s.put(C+u,C+v,tint(c,1-0.52*t))
    if k==13:
        for i in range(3):
            x = 36-4*i+5*t
            y = 31+26*t*t-13*sin(pi*t)
            s.stroke((x,y),(x+17*cos(i+4*t),y+17*sin(i+4*t)),1,tint('ebaf6f',1-t))
            s.dot(x,y,2,tint('ff4456',1-t))
    elif k==15:
        for i in range(-3,4):
            x,y = 40+i*(4+6*t),42+14*t*t-(i%4+2)*4*sin(pi*t)
            arc(s,x,y,3,3*t+i,tau,'a6c0e0',1-0.72*t,1)
        debris(s,t,40,47,12,'ffcf64',32,19)
    else:
        for i in range(3):
            arc(s,47,41,11+(8+i*7)*t,-1.6,3,'81edff',1-t,1)
        debris(s,t,42,49,14,'9ee7ff',30,32)


def haunt_step(k,f,j,v):
    a = f*tau/6
    if k==14:
        return 1.5*cos(a), -2+sin(a)
    if k==16:
        return 2*sin(a)+4*v, -3*max(0,v)+cos(a*2)
    return 2*cos(a), 3*sin(a)-2*v


def hexes(s,k,f,j,body):
    stamp(s,body)
    t = f if j<0 else j
    if k==14:
        power = 0.28 if j<0 else 1-abs(5-j)*0.12
        for i in range(4):
            a = tau*i/4+t*0.54
            x,y = 40+cos(a)*23,47+9*sin(a)-power*19
            s.stroke((x,y),(x+4*sin(a),y+7),2,tint('41f8ac',power))
            s.put(x,y,tint('d1ffe4'))
        if j>=0:
            for i in range(110):
                a = i*tau/110
                s.put(40+cos(a)*26,54+7*sin(a),tint('49ffb5',power))
            s.glow(53,21+7*SWING[j],16,tint('25ff9b',power))
    elif k==16:
        for i in range(4):
            x = 32+sin(i*9+t)*6
            y = 49-(t*3+8*i)%28
            s.dot(x,y,2,tint('a9e124',0.62))
            s.put(x,y-1,tint('faffe1'))
        if j>=5:
            debris(s,(j-5)/7,57,34,8,'ccfd37',17)
    else:
        for side in [-1,1]:
            x = 40+side*(16+6*(SWING[j] if j>=0 else 0))
            y = 40+4*sin(t)
            if j<0:
                s.spark(x,y,2,tint('f780ff'))
            else:
                for i in (-1,1):
                    s.stroke((x,y+i*14),(80-x,y-i*14),1,tint('e453ff',0.42))
                    s.stroke((x,y+i*14),(x+side*7,y),1,tint('ffc6fa'))
                s.spark(x,y,4,tint('fff5ff'))


def unbind(s,body,t,k,ground):
    for (x,y),c in body.items():
        if k==14:
            # The ritual draws its own caster down into the grave.
            u = x+2*sin(t*24+y)
            v = min(ground,y+35*t)
        elif k==16:
            a = 0.6*sin(13*x+y)
            u = x+17*t*sin(a*5)
            v = y+(ground-y)*t*t-25*a*sin(pi*t)
        else:
            # Pull taut, then snap into six strands.
            a = round(3*atan2(y,x)/pi)*pi/3
            u = x*(1-t)+cos(a+3*t)*26*t
            v = y*(1-t)+sin(a+3*t)*26*t
        s.put(C+u,C+v,tint(c,1-0.78*t))
    if k==14:
        for i in range(6):
            a = i*tau/6+5*t
            x,y = 40+24*(1-t)*cos(a),56-42*t+6*sin(a)
            s.stroke((x,y),(x+4,y+10),3,tint('29f8a2',1-t))
            s.dot(x,y,2,tint('cdffdf',1-t))
    elif k==16:
        debris(s,t,40,46,22,'beee25',35,31)
        for i in range(10):
            s.glow(40+27*t*cos(2.4*i),39+19*t*sin(2.4*i),9,tint('b8fa33',0.4*(1-t)))
    else:
        for i in range(6):
            a = tau*i/6+3*t
            x,y = 40+cos(a)*31,40+sin(a)*31
            s.stroke((x,y),(40,40),2,tint('ed46e8',1-t))
            s.spark(x,y,round(6*(1-t)),tint('fbc6ff',1-t))


def guardian(k,f,j,v):
    a = tau*f/6
    if k==19:
        return 2*v, 2*cos(2*a)-3*max(0,v)
    if k==20:
        return 1.5*sin(a), 4*v+cos(a*2)
    return 2*cos(a), 3*sin(a)-5*abs(v)


def menace(s,k,f,j,body):
    if k==19:
        debris(s,(f+1)/7,22,56,8,'c79a65',20,12)
        if 0<=j<5:
            s.stroke((54,43),(70,43),2,tint('ff6414'))
            s.glow(61,43,14,tint('ff290c',0.75))
        elif j>=5:
            for i in range(4):
                y = 25+i*7
                s.stroke((34,y),(3+(j*5+i*3)%12,y+2),2,tint('ffad3c',0.68))
        stamp(s,body)
        if j>=5:
            s.spark(69,44,4,tint('ffef8a'))
            arc(s,51,43,23,-0.8,1.85,'ffcc54',0.62)
    elif k==20:
        stamp(s,body)
        phase = j if j>=0 else f
        for i in range(10):
            x = 40+22*sin(i*9)
            y = 48-(i*11+phase*3)%36
            s.dot(x,y,1,tint('ff9435',y/50))
        if j>=0:
            for a in (0.25,pi-0.25,-pi/2):
                d = 8+abs(5-j)*4
                x,y = 40+d*cos(a),40+d*sin(a)
                s.stroke((x,y),(40,40),1,tint('ff411a'))
                s.glow(x,y,9,tint('ff5009',0.75))
                s.dot(x,y,3,tint('ff7219'))
                s.spark(x,y,3,tint('fff2a9'))
    else:
        for i in range(7):
            a = tau*i/7+f*0.4
            x,y = 40+cos(a)*25,48+12*sin(a)
            s.stroke((x,y),(x+2,y+7),1,tint('51eaff',0.7))
        stamp(s,body)
        if j>=0:
            for i in range(3):
                r = (5+4*j+10*i)%34
                arc(s,41,34,r,-1.18,2.36,'aeffff',1-r/50,1)
            s.glow(42,34,16,tint('0cdffa',0.9))
            s.spark(42,34,5,tint('ffffff'))


def vanquish(s,body,t,k,ground):
    if k==19:
        # Separate the tusks from the six heavy plates as the legs buckle.
        for (x,y),c in body.items():
            ivory = c in ('fff0c4','e6c297','b6856e')
            plate = x//8
            d = (14 if ivory else 11+5*sin(plate*4))*sin(t*pi)
            u = x-6*t+9*t*cos(plate)
            v = y+(ground-y)*0.83*t-d*(ivory or y<0)
            s.put(C+u,C+v,tint(c,1-0.56*t))
        debris(s,t,40,55,20,'ffe293',36,27)
    elif k==20:
        for (x,y),c in body.items():
            a = sin(y*13+x*19)
            v = min(1,t*(1.2+a*0.24))
            x = x*(1-v*0.85)
            y = y+(ground-y)*v*0.7
            s.put(C+x,C+y,tint(c,1-0.68*t))
        # The core cracks and sends a crown of rising embers through the web.
        for i in range(18):
            a = i*tau/18
            x,y = 40+32*t*cos(a),42+t*16*sin(a)-18*t*t
            s.stroke((x,y),(x-6*cos(a),y+7),2,tint('ff7335',1-t))
            s.dot(x,y,1,tint('fff589',1-t))
        s.glow(40,41,29,tint('ff6a0e',sin(pi*t)))
    else:
        # The singer evaporates from the bottom up in a final sound wave.
        for (x,y),c in body.items():
            u = x+sin(y*0.4+11*t)*6*t
            v = y-12*t
            gone = y>ground-55*t
            if gone:
                u += 14*t*sin(x*7+y)
                v = ground+3*cos(x*19+y)
            s.put(C+u,C+v,tint(c,(1-0.71*t)*(0.54 if gone else 1)))
        for i in range(3):
            arc(s,40,35,6+(30-i*8)*t,2*t,tau,'8bfff9',1-t,1)
        for i in range(12):
            x,y = 40+cos(7*i)*25*t,49-(17+24*abs(sin(i)))*t
            s.stroke((x,y),(x-3,y+10),2,tint('93faff',1-t))


def flee(k,f,j,v):
    return 4*v, -4*abs(sin(f*pi/3))-8*max(v,0)


def coin(s,x,y,u,alpha):
    r = 1+abs(cos(u))*2
    s.stroke((x,y-2),(x,y+2),r,tint('bc5c18',alpha),r)
    s.stroke((x,y-2),(x,y+1),r*0.7,tint('ffd637',alpha),r*0.7)
    s.put(x,y-2,tint('fffde4',alpha))


def purse(s,k,f,j,body):
    stamp(s,body)
    if j<0:
        s.spark(31,33-f,1+f%3,tint('ffdb54'))
    else:
        for i in range(3):
            t = max(0,(j-i)/10)
            coin(s,30-(13+5*i)*t,35+14*t-21*sin(pi*t),t*8+i,min(1,3*(1-t)))


def jackpot(s,body,t,k,ground):
    for (x,y),c in body.items():
        u = x+(6 if x>1 else -5)*t
        v = y+(ground-y)*t
        s.put(C+u,C+v,tint(c,1-0.85*t))
    for i in range(12):
        x = 40+32*cos(2.4*i)*t
        y = 37+14*t*t-(12+19*sin(i*9)**2)*sin(pi*t)
        coin(s,x,y,13*t+i,1-0.8*t*t)
        if i%3==0 and t<0.86:
            s.spark(x-3,y-3,3,tint('fff6ae'))


MODELS = {
    0: (actors.skeleton,25,stomp,heavy,shatter),
    3: (actors.brute,37,stomp,heavy,shatter),
    9: (actors.golem,40,stomp,heavy,shatter),
    1: (actors.bat,17,prowl,beast,scatter),
    6: (actors.wolf,22,prowl,beast,scatter),
    7: (actors.spider,17,prowl,beast,scatter),
    2: (actors.shade,29,hover,haunt,unravel),
    4: (actors.mage,31,hover,haunt,unravel),
    8: (actors.eye,26,hover,haunt,unravel),
    13: (actors.sniper,30,march,armed,rout),
    15: (actors.chain_warden,35,march,armed,rout),
    17: (actors.shield_knight,33,march,armed,rout),
    14: (actors.necromancer,36,haunt_step,hexes,unbind),
    16: (actors.rotting_corpse,25,haunt_step,hexes,unbind),
    18: (actors.soul_weaver,35,haunt_step,hexes,unbind),
    19: (actors.iron_tusk,37,guardian,menace,vanquish),
    20: (actors.cinder_widow,36,guardian,menace,vanquish),
    21: (actors.mourner,42,guardian,menace,vanquish),
    12: (actors.goblin,0,flee,purse,jackpot),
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

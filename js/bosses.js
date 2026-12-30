'use strict';

// The same locked geometry drives the warning marks and the eventual hit test.
const Bosses=(()=>{
  const tau=Math.PI*2;
  const list={
    22:{name:'Hollow Seraph',color:'#8eeaff',radius:27,
      item:'Eclipse shard',detail:'Gain 10% critical chance.'},
    10:{name:'Grave Lich',color:'#aaffbb',hp:[2250,4200],radius:24,
      item:'Veil of souls',detail:'Block a hit every 24 seconds.',icon:28},
    11:{name:'Ash Wyrm',color:'#ff984d',hp:[6400,13200],radius:30,
      item:'Wyrm fang',detail:'Gain 15% critical chance.',icon:26},
    5:{name:'Spire King',color:'#ff5164',hp:[11300,24800],radius:29,
      item:'Crown of dusk',detail:'Gain 25% damage and a revival.',icon:19}
  };
  function init(r) {
    r.boss=null;
    r.dying=null;
    r.legendary={};
    r.revives=0;
    r.ward=0;
    r.nextBoss=r.duration;
    r.schedule=r.quick?[[90,10],[210,11]]:[[240,10],[540,11]];
  }
  function award(r,kind) {
    r.legendary[kind]=(r.legendary[kind]||0)+1;
    if(kind===5) r.revives++;
    if(kind===10) r.ward=0;
  }
  function spawn(r,kind) {
    const spec=list[kind],p=r.player;
    const side=p.face>0?1:-1;
    let x=p.x+side*Math.min(144,r.view.w*0.29),y=p.y-45;
    if(r.ring) {
      // Enter on the opposite side of the light, even at the very edge.
      x=r.ring.x+(p.x>r.ring.x?-1:1)*92;
      y=r.ring.y+(p.y>r.ring.y?-1:1)*55;
    }
    const b=r.spawn(kind,x,y);
    b.max=b.hp=kind===22?Math.round(1800+10*r.level**1.95):
      spec.hp[r.quick?0:1]*(kind===5?1+r.crowns*0.67:1);
    b.r=spec.radius;
    b.major=true;
    b.face=x>p.x?-1:1; b.intro=1.6; b.next=0.52;
    b.phase=1; b.step=0; b.cast=0; b.marks=[]; b.guard=0;
    b.damage=kind===5?26:kind===11?20:16;
    r.boss=b;
    r.sound('boss');
    r.shots=r.shots.filter(s=>s.type!==2);
    r.pull=null;
    r.player.inv=Math.max(r.player.inv,1.6);
    r.nextRush=Math.max(r.nextRush,r.time+10);
    r.nextElite=Math.max(r.nextElite,r.time+15);
    return b;
  }
  function waves(r) {
    if(r.boss) return;
    if(r.time>=r.nextBoss) {
      r.schedule.length=0;
      spawn(r,5);
    } else if(r.schedule.length && r.time>=r.schedule[0][0]) {
      spawn(r,r.schedule.shift()[1]);
    }
  }
  function advancePhase(r,b) {
    const phase=b.hp<b.max*0.30?3:b.hp<=b.max*0.65?2:1;
    if(phase<=b.phase) return;
    b.phase=phase;
    b.cast=0; b.charge=0; b.marks=[]; b.next=0.2; b.step=0;
    b.trace=null; b.strike=0;
    b.guard=0.64;
    r.shake=4; r.sound('boss');
    r.sparks(b,list[b.kind].color,27,115);
    r.float(b,phase===3?'ENRAGED':'PHASE II','#ffcc65');
  }
  function telegraph(r,b) {
    const {x,y}=b,p=r.player,level=b.phase;
    const a=Math.atan2(p.y-y,p.x-x);
    const rage=level===3;
    const step=b.step++%3;
    const marks=b.marks=[];
    const circle=(cx,cy,radius)=>marks.push({x:cx,y:cy,radius});
    const lane=(angle,length,width)=>marks.push({x,y,angle,length,width});
    const fan=(count,arc,speed)=>{
      const start=arc===tau?b.step*0.37:a-arc/2;
      for(let i=0;i<count;i++) marks.push({x,y,angle:start+i*arc/(arc===tau?count:count-1),speed});
    };
    if(b.kind===22) {
      const pattern=(step+level-1)%3;
      if(pattern===0) {
        b.spell='Fallen stars';
        circle(p.x,p.y,29);
        for(let i=0;i<5;i++) {
          const theta=a+i*tau/5;
          circle(p.x+83*Math.cos(theta),p.y+83*Math.sin(theta),21+level*2);
        }
      } else if(pattern===1) {
        b.spell='Wing blades';
        for(let i=-1;i<=1;i++) {
          const angle=a+i*0.46;
          lane(angle,252,11);
        }
        if(level>1) fan(8+level*2,tau,78);
      } else {
        b.spell='Black halo';
        circle(x,y,76);
        fan(11+level*3,tau,98);
        if(rage) circle(p.x,p.y,32);
      }
    } else if(b.kind===10) {
      if(step===1) {
        b.spell='Soul volley';
        fan(7+level*3,tau,78+level*8);
      } else {
        b.spell=step===0?'Grave pact':'Death seals';
        circle(p.x,p.y,32+level*3);
        for(let i=0;i<level+1;i++) {
          const theta=a+i*tau/(level+1);
          circle(p.x+70*Math.cos(theta),p.y+70*Math.sin(theta),29);
        }
        if(rage) fan(5,1.4,108);
      }
    } else if(b.kind===11) {
      if(step===0) {
        b.spell='Dragon fire';
        for(let j=-level;j<=level;j++) lane(a+j*0.21,225,14);
      } else if(step===1) {
        b.spell='Ashfall';
        for(let j=-level;j<=level;j++)
          circle(p.x+Math.cos(p.dir)*j*52,p.y+Math.sin(p.dir)*j*52,32);
        if(level>=2) fan(9,tau,80);
      } else {
        b.spell='Wing storm';
        fan(10+level*3,tau,113);
        if(level>1) circle(x,y,78);
      }
    } else if(step===0) {
      b.spell='Royal charge';
      b.aim=a;
      lane(a,196,26);
      if(level>=2) fan(4+level*3,tau,88);
    } else if(step===1) {
      b.spell='Crimson cross';
      const base=b.step*0.38;
      for(let i=0;i<(rage?3:2);i++) {
        const angle=base+i*Math.PI/(rage?3:2);
        marks.push({x:p.x-148*Math.cos(angle),y:p.y-148*Math.sin(angle),angle,length:296,width:13});
      }
      if(level>1) circle(p.x,p.y,38);
    } else {
      b.spell='Throne of thorns';
      fan(12+level*3,tau,95+level*7);
      if(level>=2) circle(p.x,p.y,42);
      if(rage) circle(x,y,85);
    }
    b.cast=b.castTime=rage?0.72:level===2?0.9:1.07;
    r.sound('pulse');
  }
  function inside(m,p) {
    const dx=p.x-m.x,dy=p.y-m.y;
    if(m.radius) return dx*dx+dy*dy<=m.radius*m.radius;
    const c=Math.cos(m.angle),s=Math.sin(m.angle),along=dx*c+dy*s;
    return along>=0 && along<=m.length && Math.abs(dx*s-dy*c)<=m.width;
  }
  function release(r,b) {
    // Preserve the telegraph's original geometry through the release animation.
    b.trace=b.marks;
    b.strike=0.35;
    const enraged=b.phase===3;
    const damage=Math.round(b.damage*(enraged?1.28:1));
    const cause=list[b.kind].name+' / '+b.spell;
    for(const m of b.marks) {
      if(m.speed) {
        r.projectile(b,m.angle,m.speed,2,Math.round(damage*0.69)).cause=cause;
      } else if(b.spell==='Royal charge') {
        b.charge=0.49;
      } else {
        if(inside(m,r.player)) r.hurt(damage,null,cause);
        if(b.kind===10) continue;
        if(m.radius) r.effect(1,m,m.radius/42);
        else {
          for(let j=0;j<=m.length;j+=25)
            r.effect(b.kind===11?1:7,{x:m.x+j*Math.cos(m.angle),y:m.y+j*Math.sin(m.angle)},0.65);
        }
      }
    }
    if(b.spell==='Grave pact') {
      for(let i=0;i<b.phase+2;i++) {
        const a=i*tau/(b.phase+2);
        const guard=r.spawn(b.phase>1?2:0,b.x+52*Math.cos(a),b.y+52*Math.sin(a));
        r.sparks(guard,'#a2ffa9',9,62);
      }
    }
    b.marks=[]; b.cast=0;
    b.next=enraged?0.92:b.phase===2?1.55:2.05;
    r.shake=Math.max(2,r.shake); r.sound('boom');
  }
  function move(r,b,dt) {
    b.flash-=dt;
    if(b.strike>0) {
      b.strike=Math.max(0,b.strike-dt);
      if(!b.strike) b.trace=null;
    }
    const p=r.player,dx=p.x-b.x,dy=p.y-b.y;
    const distance=Math.hypot(dx,dy)||1;
    b.face=dx>0?1:-1;
    if(b.intro>0) { b.intro=Math.max(0,b.intro-dt); return; }
    if(b.guard>0) { b.guard=Math.max(0,b.guard-dt); return; }
    if(b.cast>0) {
      b.cast-=dt;
      if(b.cast<=0) release(r,b);
      return;
    }
    if(b.charge>0) {
      const step=Math.min(dt,b.charge)*400;
      b.x+=Math.cos(b.aim)*step; b.y+=Math.sin(b.aim)*step;
      b.face=Math.cos(b.aim)>0?1:-1;
      b.charge-=dt;
    } else {
      b.next-=dt;
      if(b.next<=0 && distance<199) { telegraph(r,b); return; }
      const speed=distance>175?r.speed*1.95:distance>110?r.speed*1.3:42+b.phase*10;
      const orbit=distance<(b.kind===5?35:65)?1.6:0;
      const a=Math.atan2(dy,dx)+orbit;
      b.x+=Math.cos(a)*speed*dt; b.y+=Math.sin(a)*speed*dt;
    }
    if((p.x-b.x)**2+(p.y-b.y)**2<(b.r+6)**2)
      r.hurt(Math.round(b.damage*(b.phase===3?1.28:1)),b);
  }
  return {list,init,waves,spawn,move,advancePhase,award,inside,deathDuration:1.45};
})();
if(typeof module!=='undefined') module.exports=Bosses;

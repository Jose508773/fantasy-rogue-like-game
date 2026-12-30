'use strict';

// Specialist enemies share the regular crowd, collision and loot systems.
const Threats=(()=>{
  const sniper=13, necromancer=14, warden=15, rot=16, knight=17, weaver=18;
  const foes=[
    // Sheet row, health, speed, radius, contact damage, crystal.
    [14,74,38,9,10,15], [15,116,30,11,11,15], [16,155,34,13,14,15],
    [17,51,45,10,10,14], [18,108,33,12,15,15], [19,107,38,11,11,15]
  ];
  const names=['Grave Sniper','Necromancer','Chain Warden','Rotting Corpse','Shield Knight','Soul Weaver'];
  const light=[rot,sniper], hard=[knight,necromancer,warden,weaver];
  const shieldArc=1.13;
  const dist2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);

  function prepare(r,e) {
    e.next=0.45+r.random()*0.55;
    if(e.kind===knight) e.heading=angle(e,r.player);
  }

  // Scale by route length so both modes reach full pressure in the last quarter.
  function pacing(r) {
    const progress=Math.min(1,r.time/(r.duration*0.75));
    return {
      gap:Math.min((r.quick?10:12)-4*progress,2.5+((r.quick?20:40)-2.5)*(1-progress)**3),
      limit:Math.max(2,1+Math.floor(9*progress)),
      hardChance:0.4+0.4*progress
    };
  }

  function pick(r,hardChance) {
    const pool=r.random()<hardChance?hard:light;
    // Show different abilities within each tier before repeating them.
    const fresh=pool.filter(kind=>!r.seenThreats.has(kind));
    const choices=fresh.length?fresh:pool;
    const kind=choices[Math.floor(r.random()*choices.length)];
    if(!r.seenThreats.has(kind)) {
      r.seenThreats.add(kind);
      r.notify(names[kind-sniper]);
    }
    return kind;
  }

  function opening(r,x,y) {
    r.seenThreats=new Set();
    r.flanks=0;
    const {gap,hardChance}=pacing(r);
    r.nextBand=gap;
    const e=r.spawn(pick(r,hardChance),x,y);
    // Let the player get moving before the first special attack winds up.
    e.next=4;
  }

  function group(r,kind,a,slots) {
    r.spawn(kind,...r.edge(a));
    if(slots<2) return;
    if(kind===rot) r.spawn(rot,...r.edge(a+0.58));
    if(kind===weaver || kind===necromancer) {
      for(const side of [-1,1]) r.spawn(kind===weaver?3:2,...r.edge(a+side*0.66));
    }
  }

  function party(r) {
    const a=r.random()*Math.PI*2;
    r.spawn(warden,...r.edge(a),true);
    r.spawn(sniper,...r.edge(a+Math.PI));
    for(const side of [-1,1]) {
      r.spawn(knight,...r.edge(a+0.32*side));
      r.spawn(6,...r.edge(a+1.55*side));
    }
    r.nextRush=Math.max(r.nextRush,r.time+15);
    r.nextBand=r.time+20;
    r.notify('Elite hunting party');
  }

  function waves(r) {
    if(r.boss || r.time<r.nextBand || r.event?.type==='hunt') return;
    const {gap,limit,hardChance}=pacing(r);
    const count=r.enemies.filter(e=>e.kind>=sniper && e.kind<=weaver && e.hp>0).length;
    if(count>=limit || r.enemies.length>225) { r.nextBand=r.time+2; return; }
    // The first reinforcement guarantees a tougher specialist if the opener was light.
    const veteran=!hard.some(kind=>r.seenThreats.has(kind));
    const kind=pick(r,veteran?1:hardChance),a=r.random()*Math.PI*2;
    const slots=limit-count;
    // Reserve a slot for a sniper across the field from the group leader.
    const flank=slots>1&&r.time>=r.duration/3&&++r.flanks%3===0&&kind!==sniper&&
      r.enemies.filter(e=>e.kind===sniper&&e.hp>0).length<2;
    group(r,kind,a,flank?slots-1:slots);
    if(flank) r.spawn(sniper,...r.edge(a+Math.PI));
    r.nextBand=r.time+gap;
  }

  // The point on a finite segment nearest to the knight. Also used for
  // swept projectile collisions so a fast round cannot skip the player.
  function lineDistance2(a,b,p) {
    const x=b.x-a.x,y=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
    return (a.x+t*x-p.x)**2+(a.y+t*y-p.y)**2;
  }

  function aim(r,e,d) {
    const hook=e.kind===warden, p=r.player;
    const duration=hook?0.76:0.88, velocity=hook?335:555;
    // Predict where a moving knight will be when the bolt arrives, including
    // windup and flight time. The hook leads less and covers a shorter lane.
    const speed=p.move?r.speed:0;
    let lead=speed*(duration+d/velocity);
    for(let i=0;i<3;i++) {
      const distance=Math.hypot(p.x-e.x+lead*Math.cos(p.dir),p.y-e.y+lead*Math.sin(p.dir));
      lead=speed*(duration+distance/velocity);
    }
    if(hook) lead*=0.45;
    const target={x:p.x+lead*Math.cos(p.dir),y:p.y+lead*Math.sin(p.dir)};
    e.lane={x:e.x,y:e.y,angle:angle(e,target),width:hook?10:9,length:hook?220:410,
      hook,velocity,duration,remaining:duration};
    r.sound('pulse');
  }

  function fire(r,e,m) {
    const shot=r.projectile(m,m.angle,m.velocity,2,e.damage+(m.hook?0:8));
    shot.caster=e.kind;
    shot.cause=names[e.kind-sniper];
    shot.lane=m;
    if(m.hook) shot.owner=e;
    e.lane=null;
    e.strike=0.35;
    e.next=m.hook?4.6:3.2;
    r.sound(m.hook?'slash':'zap');
  }

  function advanceShot(r,s) {
    const m=s.lane;
    if(s.hits<=0 || s.owner?.hp<=0) { s.hits=0; return; }
    const from={x:s.x,y:s.y};
    const elapsed=Math.min(s.age,m.length/m.velocity);
    s.x=m.x+s.vx*elapsed;
    s.y=m.y+s.vy*elapsed;
    // Piercing bolts pass through the horde and keep going after one hit.
    if(!s.struck && lineDistance2(from,s,r.player)<=m.width**2) {
      s.struck=true;
      const hit=r.hurt(s.damage,null,s.cause);
      if(m.hook) {
        s.hits=0;
        if(hit && r.state==='play') r.pull={owner:s.owner,remaining:0.34};
      }
    }
    if(elapsed>=m.length/m.velocity) s.hits=0;
  }

  function pull(r,dt) {
    const tether=r.pull, p=r.player;
    if(!tether) return;
    const e=tether.owner,d=Math.sqrt(dist2(e,p));
    if(e.hp<=0 || d<24 || d>255 || p.dash>0) { r.pull=null; return; }
    const f=Math.min(d-23,315*Math.min(dt,tether.remaining))/d;
    p.x+=(e.x-p.x)*f; p.y+=(e.y-p.y)*f;
    tether.remaining-=dt;
    if(tether.remaining<=0) r.pull=null;
  }

  function raise(r,e,dt) {
    if(!e.ritual) {
      const bodies=r.corpses.filter(c=>c.canRaise && c.age<2 && dist2(c,e)<164**2).slice(-3);
      if(!bodies.length) { e.next=0.4; return; }
      e.ritual={bodies,remaining:0.85};
      r.sound('pulse');
      return;
    }
    e.ritual.remaining-=dt;
    if(e.ritual.remaining>0) return;
    for(const body of e.ritual.bodies) {
      const i=r.corpses.indexOf(body);
      if(i<0 || r.enemies.length>=250) continue;
      r.corpses.splice(i,1);
      const minion=r.spawn(body.kind,body.x,body.y);
      minion.raised=true;
      minion.hp=minion.max=Math.ceil(minion.max*0.7);
      r.sparks(minion,'#67ffcd',10);
    }
    e.ritual=null;
    e.strike=0.35;
    e.next=3.8;
  }

  function weave(r,e) {
    const candidates=r.enemies.filter(b=>b!==e && !b.major && !b.goblin &&
      b.hp>0 && dist2(e,b)<180**2);
    let a=null,b=null,best=Infinity;
    for(const c of candidates) {
      const d=dist2(c,r.player);
      if(d<best) { a=c; best=d; }
    }
    best=Infinity;
    for(const c of candidates) {
      const d=dist2(a,c);
      if(d<44**2 || d>220**2) continue;
      const score=lineDistance2(a,c,r.player)-d*0.08;
      if(score<best) { b=c; best=score; }
    }
    if(b) {
      e.link={a,b,warmup:0.8,remaining:3.6};
      r.sound('pulse');
    }
    e.next=b?4.7:0.45;
  }

  // Resolve after all endpoints have moved, using the same positions as the art.
  function links(r,dt) {
    for(const e of r.enemies) {
      if(!e.link || e.hp<=0) continue;
      const m=e.link;
      m.remaining-=dt;
      if(m.warmup>0&&m.warmup<=dt) e.strike=0.35;
      m.warmup-=dt;
      if(m.remaining<=0 || m.a.hp<=0 || m.b.hp<=0 || dist2(m.a,m.b)>260**2 ||
         dist2(e,m.a)>240**2 || dist2(e,m.b)>240**2) {
        e.link=null;
      } else if(m.warmup<=0 && lineDistance2(m.a,m.b,r.player)<=7**2) {
        r.hurt(e.damage,null,'Soul Weaver / Beam');
        if(r.state!=='play') return;
      }
    }
  }

  function blocked(r,e,origin) {
    if(e.kind!==knight || Math.cos(angle(e,origin)-e.heading)<Math.cos(shieldArc)) return false;
    if(!(e.block>0)) {
      r.float(e,'BLOCK','#9beaff');
      r.sparks(e,'#9beaff',4);
      e.block=0.32;
    }
    return true;
  }

  function move(r,e,dt,a,d,speed) {
    if(e.kind===knight) {
      const delta=Math.atan2(Math.sin(a-e.heading),Math.cos(a-e.heading));
      e.heading+=Math.max(-dt,Math.min(dt,delta));
      e.face=Math.cos(e.heading)>0?1:-1;
      e.block=(e.block||0)-dt;
      return [e.heading,speed*(Math.abs(delta)>1.4?0.2:1)];
    }
    if(e.kind===rot) return [a,speed];
    if(e.lane) {
      const m=e.lane;
      e.face=Math.cos(m.angle)>0?1:-1;
      m.remaining-=dt;
      if(m.remaining<=0) fire(r,e,m);
      return [a,0];
    }
    if(e.kind===sniper || e.kind===warden) {
      if(e.next<=0 && d<(e.kind===sniper?230:181)) aim(r,e,d);
      if(e.lane || r.pull?.owner===e) return [a,0];
      if(e.kind===warden) return [a,speed];
    }
    if(e.kind===necromancer && (e.ritual || e.next<=0 && d<220)) {
      raise(r,e,dt);
      if(e.ritual) return [a,0];
    }
    if(e.kind===weaver && e.next<=0 && d<224) weave(r,e);
    const range=e.kind===sniper?178:122;
    return [a+(d<range?1.75:0),speed];
  }

  function reset(r,e) {
    e.lane=e.ritual=e.link=null;
    if(r.pull?.owner===e) r.pull=null;
    for(const s of r.shots) if(s.owner===e) s.hits=0;
    for(const b of r.enemies) if(b.link && (b.link.a===e || b.link.b===e)) b.link=null;
  }

  return {foes,names,sniper,necromancer,warden,rot,knight,weaver,shieldArc,
    prepare,opening,party,waves,move,links,blocked,advanceShot,pull,reset};
})();
if(typeof module!=='undefined') module.exports=Threats;

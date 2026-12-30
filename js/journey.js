'use strict';

// All timings use seconds of live play. Ground attacks are fixed in world
// space, and their warnings and damage both use the same circle.
const Journey=(()=>{
  function init(r) {
    r.zones=[];
    r.terrain='graveyard';
    r.nextHazard=300;
    r.ring=null;
  }

  function zone(r,kind,x,y,radius,delay,life,damage) {
    r.zones.push({kind,x,y,radius,delay,wait:delay,life,remaining:life,damage});
  }
  function poison(r,e) {
    zone(r,'poison',e.x,e.y,34,0.78,3.2,10);
  }

  function erupt(r,fire) {
    const p=r.player,a=p.dir;
    const dx=Math.cos(a),dy=Math.sin(a);
    if(fire) {
      // A broken wall of fire ahead, with a gap on one side.
      const gap=r.random()<0.5?-1:1;
      const ahead=p.move?r.speed*1.04:0;
      for(let i=-2;i<=2;i++) {
        if(i===gap) continue;
        zone(r,'fire',p.x+ahead*dx-50*i*dy,p.y+ahead*dy+50*i*dx,27,1.1,3,19);
      }
    } else {
      zone(r,'blight',p.x,p.y,38,1.25,4,14);
      const b=p.move?a:a+r.random()*Math.PI*2;
      const reach=r.speed*1.2;
      // Trap one escape route as well as the projected path. All positions
      // lock now, leaving time to turn or dash away.
      const flank=b+(r.random()<0.5?-0.48:0.48);
      for(const dir of [b,flank])
        zone(r,'blight',p.x+reach*Math.cos(dir),p.y+reach*Math.sin(dir),33,1.25,4,14);
    }
    r.sound('pulse');
    r.nextHazard=r.time+(fire?5.5:7)+r.random()*2;
  }

  function closeIn(r) {
    const p=r.player;
    if(!r.ring) r.ring={x:p.x,y:p.y,radius:330};
    const ring=r.ring;
    ring.radius=330-190*Math.min(1,(r.time-840)/60);
    // Stop at the boundary but allow tangential motion and inward dashes.
    function confine(at,limit) {
      const dx=at.x-ring.x,dy=at.y-ring.y,d=Math.hypot(dx,dy);
      if(d<=limit) return;
      at.x=ring.x+dx*limit/d;
      at.y=ring.y+dy*limit/d;
    }
    confine(p,ring.radius);
    // Keep unclaimed boss rewards reachable as the arena contracts.
    for(const d of r.drops) if(d.boss && !d.pull) confine(d,ring.radius-12);
  }

  function chapter(r) {
    const t=r.time;
    if(r.quick || r.crowns) { r.ring=null; r.terrain='graveyard'; return; }
    const name=t>=840?'darkness':t>=600?'fire':t>=300?'blight':'graveyard';
    if(r.terrain!==name) {
      r.terrain=name;
      r.notify({blight:'The graves awaken',fire:'The graveyard burns',darkness:'Darkness closes in'}[name]);
      r.sound('boss');
      r.nextHazard=t;
    }
    if(name==='darkness') closeIn(r);
    if(!r.boss && t>=r.nextHazard && (t>=300 && t<480 || t>=600 && t<720))
      erupt(r,name==='fire');
  }

  function tick(r,dt) {
    chapter(r);
    const p=r.player;
    for(let i=r.zones.length-1;i>=0;i--) {
      const z=r.zones[i];
      const erupting=z.wait>0;
      if(erupting) {
        z.wait-=dt;
        if(z.wait>0) continue;
        if(z.kind==='poison') {
          r.effect(3,z,z.radius/42);
          r.sparks(z,'#c5ff57',18,110);
        } else r.effect(z.kind==='fire'?1:6,z,z.radius/42);
        r.sound('boom');
      } else z.remaining-=dt;
      if(z.remaining<=0) { r.zones.splice(i,1); continue; }
      if((z.x-p.x)**2+(z.y-p.y)**2<=z.radius**2) {
        r.hurt(z.kind==='poison' && erupting?18:z.damage,null,
          {poison:'Rotting Corpse / Poison',blight:'Grave blight',fire:'Inferno'}[z.kind]);
        if(r.state!=='play') return;
      }
    }
  }
  return {init,poison,tick};
})();
if(typeof module!=='undefined') module.exports=Journey;

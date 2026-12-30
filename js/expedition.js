'use strict';

// All distances and countdowns use the same world and clock as combat.
const Expedition=(()=>{
  const sites={
    chapel:{name:'Abandoned chapel',color:'#96ffd1',action:'Stand guard',
      lines:['Hold the circle for 20 seconds.','Stay outside for 4 seconds and the vigil ends.','Blessing  /  Heal 30 HP and block 10% more damage.']},
    crypt:{name:'Cursed crypt',color:'#d59bff',action:'Break the seal',
      lines:['Challenge a guardian of the crypt.','Open its red chest for a rare relic.','Gravesilver  /  12% shorter attack cooldowns.']},
    forge:{name:'Ancient forge',color:'#ffaf59',action:'Temper weapon',
      lines:['Choose one weapon you carry.','Gain a rank or 15% mastery at rank five.']},
    altar:{name:'Blood altar',color:'#ff667b',action:'Sacrifice 20 max HP',
      lines:['Trade 20 maximum HP for 25% more damage.','Current health is capped at your new maximum.']},
    bell:{name:'Forgotten bell tower',color:'#ffe089',action:'Ring the bell',
      lines:['Summon 60 invaders in five waves.','Slay 35 marked foes within 30 seconds.','Reward  /  A boss chest and 10 souls.']},
    stone:{name:'Hidden monument',color:'#8cdfff',action:'Light the rune',
      lines:['Three stones bind the Hollow Seraph.','Lighting the last rune will summon it.','Victory  /  Eclipse shard and 50 souls.']}
  };
  const minibosses=[
    {name:'Iron Tusk',color:'#ffb865',spell:'Gore',tip:'Sidestep the orange charge.'},
    {name:'Cinder Widow',color:'#ff8063',spell:'Ember nests',tip:'Leave the three burning nests.'},
    {name:'Mourning Siren',color:'#86ecff',spell:'Dirge',tip:'Slip between the bolts of her fan.'}
  ];
  // Actor row, base health, speed, radius, contact damage, gem.
  const foes=[[20,92,36,16,13,16],[21,86,33,15,12,16],[22,81,38,14,11,16],
    [23,1,42,27,19,16]];
  const first=19, secret=22;
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  function init(r) {
    r.sites=[];
    r.trial=null;
    r.targetSite=null;
    r.stones=0;
    r.blessed=false;
    r.gravesilver=false;
    r.miniIndex=null;
  }
  function near(r) {
    return r.sites.find(s=>!s.used&&dist(r.player,s)<=84);
  }
  function blocked(r,s) {
    if(!s||s.used||!r.sites.includes(s)||dist(r.player,s)>84) return 'Move closer';
    if(s.type==='altar'&&r.player.max<=20) return 'Not enough max HP';
    const summon=s.type==='stone'&&r.stones===2;
    if(!summon&&!['bell','chapel','crypt'].includes(s.type)) return '';
    if(r.boss||r.trial||r.event) return 'Finish the current encounter first';
    const next=Math.min(r.schedule[0]?.[0]??Infinity,r.nextBoss,
      !r.quick&&!r.crowns&&r.time<780?780:Infinity,
      !r.quick&&!r.crowns?840:Infinity);
    const duration=summon?35:s.type==='chapel'?26:s.type==='bell'?32:18;
    return next-r.time<duration?'Wait for the next encounter to end':'';
  }
  function summonMini(r,x,y,crypt=false) {
    if(r.miniIndex===null) r.miniIndex=Math.floor(r.random()*minibosses.length);
    const index=r.miniIndex++%minibosses.length;
    const e=r.spawn(first+index,x,y,true);
    e.mini=minibosses[index];
    e.crypt=crypt;
    e.hp=e.max=Math.round((300+4*r.level**1.85)*(crypt?1.4:1));
    e.next=0.65;
    e.marks=[];
    e.cast=0;
    r.notify(e.mini.name);
    r.sound('boss');
    return e;
  }
  function use(r,s,id) {
    if(r.state!=='play'||blocked(r,s)) return false;
    let message='';
    if(s.type==='forge') {
      if(!r.weaponIds.includes(id)||!r.items[id]) return false;
      const max=r.items[id]===5;
      if(max) r.mastery[id]++;
      else r.rankUp(id);
      message=max?'Weapon mastery +15%':'Weapon rank +1';
    } else if(s.type==='altar') {
      r.player.max-=20;
      r.player.hp=Math.min(r.player.hp,r.player.max);
      r.eventBuffs.power+=0.25;
      message='Blood pact  /  +25% damage';
    } else if(s.type==='stone') {
      r.stones++;
      if(r.stones===3) r.summonSecret();
      else message='Runes lit  '+r.stones+' / 3';
    } else if(s.type==='crypt') {
      summonMini(r,r.player.x+(r.player.x>s.x?-112:112),r.player.y-25,true);
    } else {
      const bell=s.type==='bell';
      r.trial={site:s,remaining:bell?30:20,away:0,wave:0,next:0,kills:0};
      if(bell) r.sound('boss');
    }
    s.used=true;
    if(s===r.targetSite) r.targetSite=null;
    if(message) r.notify(message);
    r.player.inv=Math.max(r.player.inv,0.65);
    r.sparks(s,sites[s.type].color,28);
    r.sound('level');
    return true;
  }
  function finish(r,won) {
    const t=r.trial,bell=t.site.type==='bell';
    r.trial=null;
    if(!won) {
      if(bell) t.site.failed=true;
      if(!bell) t.site.used=false;
      r.notify(bell?'The bell falls silent':'Vigil broken  /  Try again');
    } else {
      r.report.bonus+=10;
      if(bell) {
        const chest=r.drop(r.player,13);
        chest.boss=chest.pull=true;
        r.notify('Horde slain  /  +10 souls');
      } else {
        r.blessed=true;
        r.heal(30);
        r.notify('Chapel blessing  /  -10% damage taken');
      }
      r.effect(5,r.player,1.5);
      r.sound('level');
    }
    r.nextEvent=Math.max(r.nextEvent,r.time+4);
  }
  function defeat(r,e) {
    const t=r.trial;
    if(t&&e.bell===t) {
      t.kills=Math.min(35,t.kills+1);
      if(t.kills===35&&t.wave===5) finish(r,true);
    }
  }
  function tick(r,dt) {
    for(const s of r.sites) if(!s.found&&dist(r.player,s)<235) {
      s.found=true;
      if(s.type==='stone') r.notify('Hidden monument discovered');
    }
    const t=r.trial;
    if(!t) return;
    const bell=t.site.type==='bell';
    if(!bell) {
      // A player can stretch a vigil by repeatedly stepping outside.
      if(r.time>=Math.min(r.schedule[0]?.[0]??Infinity,r.nextBoss)||
          !r.quick&&!r.crowns&&(r.time>=840||!r.huntOffered&&r.time>=780)) {
        return finish(r,false);
      }
      t.away=dist(t.site,r.player)>112?t.away+dt:0;
      if(t.away>=4) return finish(r,false);
      if(t.away>0) return;
    }
    t.remaining-=dt;
    if(t.remaining<=1e-8) return finish(r,!bell);
    t.next-=dt;
    if(t.next<=0&&t.wave<5) {
      const count=bell?12:5;
      for(let i=0;i<count;i++) {
        const a=i*2*Math.PI/count+t.wave*0.73;
        const e=r.spawn(i%4===0?6:i%3===0?2:0,...r.edge(a));
        if(bell) e.bell=t;
        else e.raised=true; // Repeated vigil attempts cannot farm drops.
      }
      t.wave++;
      t.next+=bell?2:4;
      if(bell&&t.wave===5&&t.kills>=35) finish(r,true);
    }
  }

  function move(r,e,dt,a,d,speed) {
    const k=e.kind-first;
    if(e.charge>0) {
      const step=340*Math.min(dt,e.charge);
      e.charge-=dt;
      e.face=Math.cos(e.aim)>0?1:-1;
      return [e.aim,step/dt];
    }
    if(e.cast>0) {
      e.cast-=dt;
      if(e.cast<=0) {
        if(k===0) {
          e.aim=e.marks[0].angle;
          e.charge=0.5;
        } else for(const m of e.marks) {
          if(k===1) {
            r.effect(1,m,0.85);
            if(dist(m,r.player)<=m.radius) r.hurt(e.damage,null,e.mini.name+' / Ember nests');
          } else r.projectile(e,m.angle,m.speed,2,e.damage);
        }
        e.next=2.4;
        e.marks=[];
        r.sound(k===1?'boom':'slash');
      }
      return [a,0];
    }
    if(e.next<=0&&d<(k===0?152:202)) {
      e.cast=e.castTime=k===1?1.18:0.94;
      if(k===0) e.marks=[{x:e.x,y:e.y,angle:a,width:e.r+7,length:170}];
      else if(k===1) {
        const p=r.player;
        e.marks=[-1,0,1].map(i=>({x:p.x+62*i*Math.cos(p.dir),y:p.y+62*i*Math.sin(p.dir),radius:34}));
      } else e.marks=Array.from({length:7},(_,i)=>({x:e.x,y:e.y,angle:a+(i-3)*0.32,speed:110}));
      r.sound('pulse');
      return [a,0];
    }
    return [a+(k&&d<96?1.65:0),speed];
  }
  return {init,sites,near,blocked,use,tick,defeat,foes,minibosses,first,secret,summonMini,move};
})();
if(typeof module!=='undefined') module.exports=Expedition;

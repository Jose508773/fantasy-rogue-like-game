'use strict';

// Events use live run time. A pause, level-up or chest reveal freezes every
// warning, including the one-second window before a meteor lands.
const NightEvents = (() => {
  const enemies=typeof module==='undefined'?Threats:require('./threats.js');
  const huntRelic=19;
  const huntReward={item:'Nightstep',detail:'Dash cooldown reduced by 40%.',color:'#92eaff'};
  const types = {
    blood:    ['Blood Moon',      'Stronger foes drop double XP.',       24, 15],
    goblin:   ['Treasure Goblin', 'Catch it for gold and a boss chest.', 22, 17],
    shrine:   ['Cursed Shrine',   'Trade health for a lasting blessing.', 0,  0],
    merchant: ['Merchant',        'Buy one item or save your gold.',      0,  0],
    siege:    ['Undead Siege',    'Slay the invaders for a gear chest.', 26, 17],
    meteor:   ['Meteor Storm',    'Dodge the marks. Lure foes inside.',  22, 15]
  };
  const tau = Math.PI * 2;

  function shuffle(r) {
    const queue=Object.keys(types);
    for(let i=queue.length-1;i>0;i--) {
      const j=Math.floor(r.random()*(i+1));
      [queue[i],queue[j]]=[queue[j],queue[i]];
    }
    return queue;
  }

  function init(r) {
    r.event=null;
    r.eventBuffs={power:0,armor:0};
    r.meteors=[];
    r.eventQueue=shuffle(r);
    r.huntOffered=false;
    // Give quick runs a chance to collect gold from a warden first.
    if(r.quick && r.eventQueue[0]==='merchant') r.eventQueue.push(r.eventQueue.shift());
    // Lead Standard with a live encounter and leave the last two minutes
    // free for the optional hunt and the shrinking arena.
    if(!r.quick) while(['merchant','shrine'].includes(r.eventQueue[0]))
      r.eventQueue.push(r.eventQueue.shift());
    const slots=r.quick ? [35,63,126,168,238,268] : [120,326,403,484,646,725];
    r.eventSlots=slots.map(t=>t===120?t:t+Math.round((r.random()-.5)*(r.quick?5:24)));
    r.nextEvent=r.eventSlots.shift();
  }

  function scheduleNext(r,type) {
    r.eventQueue.shift();
    if(!r.eventQueue.length) {
      r.eventQueue=shuffle(r);
      if(r.eventQueue[0]===type) r.eventQueue.push(r.eventQueue.shift());
    }
    r.nextEvent=r.eventSlots.shift() ??
      Math.max(r.duration+15,r.time+(r.quick?39:63)+r.random()*16);
  }

  function finish(r,message) {
    r.event=null;
    r.meteors.length=0;
    // A long fight can delay the next encounter. Never stack two on exit.
    r.nextEvent=Math.max(r.nextEvent,r.time+(r.quick?5:12));
    if(message) r.notify(message);
  }

  function offerHunt(r) {
    r.huntOffered=true;
    r.event={type:'hunt',title:'The Pale Hunt',description:'Slay all three in 45s. Healing is sealed.',
      duration:45,remaining:45,kills:0,goal:3,choices:[
        {title:'Accept the hunt'},{title:'Walk away'}
      ]};
    r.state='event';
    r.sound('boss');
  }

  function beginHunt(r) {
    const ev=r.event;
    ev.choices=[];
    const a=r.random()*tau;
    const hunters=[[enemies.sniper,4400],[enemies.warden,6200],[enemies.weaver,5000]];
    hunters.forEach(([kind,hp],i)=>{
      const e=r.spawn(kind,...r.edge(a+i*tau/3),true);
      e.hp=e.max=hp;
      e.hunter=true;
      e.damage+=6;
    });
    r.sound('boss');
  }

  function choices(r,merchant) {
    const p=r.player;
    const option=(title,description,cost,blocked=false)=>({
      title,description,cost,
      disabled:blocked || (merchant ? r.gold<cost : p.hp<=cost)
    });
    const leave=option('Leave','Continue your run.',0);
    if(merchant) return [
      option('Healing draught',p.hp===p.max?'Health is full.':'Restore up to 60 HP.',8,p.hp===p.max),
      option('Blacksteel edge','Gain 15% weapon damage.',18),
      option('Royal coffer','Receive a boss chest.',30),
      leave
    ];
    const capped=r.eventBuffs.armor>=0.24;
    return [
      option('Crimson oath','Gain 25% weapon damage.',30),
      option('Bone ward',capped?'Ward at maximum strength.':'Block 12% more damage.',20,capped),
      leave
    ];
  }

  function start(r,type) {
    if(r.event || r.boss || r.trial || r.state!=='play' || !Object.hasOwn(types,type)) return false;
    const [title,description,normal,quick]=types[type];
    const duration=r.quick?quick:normal;
    const ev=r.event={type,title,description,duration,remaining:duration,choices:[],next:0};
    if(type==='merchant' || type==='shrine') {
      ev.choices=choices(r,type==='merchant');
      r.state='event';
      r.sound(type==='merchant'?'chest':'level');
      return true;
    }
    if(type==='goblin') {
      const a=r.player.move?r.player.dir:r.random()*tau;
      const d=Math.min(142,Math.min(r.view.w,r.view.h)*0.38);
      const e=r.spawn(12,r.player.x+Math.cos(a)*d,r.player.y+Math.sin(a)*d);
      e.goblin=true;
      ev.goblin=e;
      r.sparks(e,'#ffd46e',15);
    }
    if(type==='siege') {
      ev.goal=r.quick?15:25;
      ev.kills=0;
      ev.angle=r.random()*tau;
      siege(r,ev);
    }
    if(type==='meteor') warn(r,ev);
    r.notify(title);
    r.sound(type==='goblin'?'chest':'boss');
    return true;
  }

  function choose(r,index) {
    if(r.state!=='event' || !Number.isInteger(index)) return false;
    const ev=r.event, item=ev?.choices[index];
    if(!item || item.disabled) return false;
    if(ev.type==='hunt') {
      if(index===0) beginHunt(r);
      else finish(r,'Hunt declined');
      r.state='play';
      r.player.inv=Math.max(r.player.inv,0.6);
      return true;
    }
    if(item.cost) {
      if(ev.type==='merchant') {
        if(r.gold<item.cost) return false;
        r.gold-=item.cost;
        if(index===0) r.heal(60);
        else if(index===1) r.eventBuffs.power+=0.15;
        else r.drop(r.player,13).boss=true;
      } else {
        if(r.player.hp<=item.cost) return false;
        r.player.hp-=item.cost;
        r.float(r.player,'-'+item.cost,'#ff7572');
        if(index===0) r.eventBuffs.power+=0.25;
        else r.eventBuffs.armor+=0.12;
      }
      r.effect(5,r.player,1.4);
    }
    r.sound('select');
    r.state='play';
    r.player.inv=Math.max(0.6,r.player.inv);
    finish(r,item.cost?item.title:'');
    return true;
  }

  function defeat(r,e) {
    const ev=r.event;
    if(!ev) return;
    if(ev.type==='hunt' && e.hunter) {
      ev.kills++;
      if(ev.kills===ev.goal) {
        const chest=r.drop(r.player,13);
        chest.boss=true;
        chest.pull=true;
        chest.legend=huntRelic;
        finish(r,'The Pale Hunt won');
      }
    } else if(ev.type==='goblin' && ev.goblin===e) {
      r.drop(e,13,12).boss=true;
      r.sparks(e,'#ffd375',24,115);
      finish(r,'Goblin treasure');
    } else if(ev.type==='siege' && e.siege===ev) {
      ev.kills++;
      if(ev.kills===ev.goal) {
        r.drop(r.player,13);
        r.notify('Siege reward');
      }
    }
  }

  function siege(r,ev) {
    // Rotate the attack front and send a smaller flanking group opposite it.
    ev.angle+=1.25+r.random()*0.8;
    const count=Math.min(r.quick?8:11,260-r.enemies.length);
    for(let i=0;i<count;i++) {
      const a=ev.angle+(i%3===2 ? Math.PI : 0)+i*0.13;
      const guard=r.spawn(i===0?3:0,...r.edge(a));
      guard.siege=ev;
      guard.speed*=1.32;
    }
    ev.next+=1.45;
  }

  function warn(r,ev) {
    const p=r.player;
    for(let i=0;i<(r.quick?2:3);i++) {
      const a=i===1 && p.move ? p.dir : r.random()*tau;
      const d=i===0 ? r.random()*13 : 58+r.random()*66;
      r.meteors.push({
        x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d,
        r:24+Math.floor(r.random()*10),duration:1,remaining:1
      });
    }
    ev.next+=1.2+r.random()*0.36;
  }

  function impact(r,m) {
    r.effect(1,m,m.r/42);
    r.sparks(m,'#ff9856',13,110);
    r.shake=Math.max(2,r.shake);
    for(const e of r.enemies) {
      if(e.hp>0 && (e.x-m.x)**2+(e.y-m.y)**2<=(e.r+m.r)**2) {
        r.hit(e,110,0,false);
        if(r.state!=='play') return;
      }
    }
    if((r.player.x-m.x)**2+(r.player.y-m.y)**2<=m.r**2) r.hurt(14,null,'Meteor Storm');
  }

  function tick(r,dt) {
    if(r.state!=='play'||r.trial) return;
    const ev=r.event;
    if(!ev) {
      if(!r.quick && !r.huntOffered && !r.boss && r.time>=780 && r.time<795) {
        offerHunt(r);
        return;
      }
      if(r.time<r.nextEvent || r.boss) return;
      if(!r.quick && r.nextBoss===r.duration && r.time>=750) return;
      const type=r.eventQueue[0];
      const length=types[type][r.quick?3:2];
      const nextBoss=Math.min(r.schedule?.[0]?.[0]??Infinity,r.nextBoss);
      if(nextBoss-r.time<length+4) return;
      if(start(r,type)) scheduleNext(r,type);
      return;
    }
    ev.remaining=Math.max(0,ev.remaining-dt);
    ev.next-=dt;
    if(ev.type==='meteor') {
      let struck=false;
      for(let i=r.meteors.length-1;i>=0;i--) {
        const m=r.meteors[i];
        m.remaining-=dt;
        if(m.remaining>0) continue;
        r.meteors.splice(i,1);
        if(!struck) r.sound('boom');
        struck=true;
        impact(r,m);
        if(r.state!=='play') return;
      }
      if(ev.next<=0 && ev.remaining>1.1) warn(r,ev);
    }
    if(ev.remaining<=0) {
      if(ev.type==='hunt') {
        for(const e of r.enemies) if(e.hunter) {
          e.hp=0;
          enemies.reset(r,e);
          r.sparks(e,'#92eaff',14);
        }
        r.enemies=r.enemies.filter(e=>!e.hunter);
        finish(r,'Hunt failed');
      } else if(ev.type==='goblin') {
        const index=r.enemies.indexOf(ev.goblin);
        if(index>=0) r.enemies.splice(index,1);
        r.sparks(ev.goblin,'#ffd375',12);
        finish(r,'The goblin escaped');
      } else finish(r,ev.title+' ended');
      return;
    }
    if(ev.type==='siege' && ev.next<=0) siege(r,ev);
  }

  return {init,tick,start,choose,defeat,huntRelic,huntReward};
})();

if(typeof module!=='undefined') module.exports=NightEvents;

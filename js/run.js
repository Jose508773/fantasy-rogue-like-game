'use strict';

// World coordinates refer to an actor's center. All clocks use seconds of live play.
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const bossRules=typeof module==='undefined'?Bosses:require('./bosses.js');
const eventRules=typeof module==='undefined'?NightEvents:require('./events.js');
const threatRules=typeof module==='undefined'?Threats:require('./threats.js');
const journeyRules=typeof module==='undefined'?Journey:require('./journey.js');
const expedition=typeof module==='undefined'?Expedition:require('./expedition.js');
const dashCooldown = 2.5;
const potionHeal = 18;
const elementalShots = rank => rank>=5 ? 3 : rank>=3 ? 2 : 1;
function elementalStats(rank,damage,detail) {
  const count=elementalShots(rank);
  return count===1 ? `1 shot, ${damage} dmg, ${detail}` : `${count} shots, ${damage} dmg each, ${detail}`;
}
const gear = [
  ['Duskblade', 'Sweeps through nearby foes.', n => `${18 + n*8} damage, ${53 + n*6} reach`],
  ['Frost lance', 'Pierces and slows enemies.', n => elementalStats(n,17+n*9,`${n+2} hits`)],
  ['Cinder orb', 'Fireballs explode on impact.', n => elementalStats(n,25+n*12,`${36+n*5} radius`)],
  ['Soul reaper', 'Scythes circle your knight.', n => `${n} blade${n===1?'':'s'}, ${11 + n*4} damage`],
  ['Storm call', 'Strikes scattered foes with lightning.', n => `${n+1} targets, ${26 + n*10} damage`],
  ['Blight mist', 'Poisons all foes in a pulse.', n => `${8 + n*5} damage, ${57 + n*9} radius`],
  ['Bloodstone', 'Heal 24 HP now, then slowly regenerate.', n => `+${n*24} max HP, +1 HP every ${7-n}s`],
  ['Thorn plate', 'Blocks damage and reflects hits.', n => `Block ${n*8}%, reflect ${n*20}`],
  ['Wind boots', 'Increases movement speed.', n => `+${n*10}% move speed`],
  ['Iron fist', 'Strengthens every weapon.', n => `+${n*14}% damage`],
  ['Sands of time', 'Quickens attacks and dashes.', n => `-${n*8}% cooldowns`],
  ['Lodestar', 'Draws in distant drops.', n => `+${n*32} pickup range`],
  ['Briar bow', 'Fires a fan of barbed arrows.', n => `${n+1} arrows, ${10+n*5} damage`],
  ['Rune axe', 'Drops an axe on a nearby foe.', n => `${32+n*14} damage, ${29+n*5} radius`],
  ['Moon disc', 'Slices foes on its way back.', n => `${15+n*6} damage per pass`],
  ['Sun bell', 'A holy shockwave pushes foes back.', n => `${13+n*7} damage, ${66+n*8} radius`]
];
// Stable inventory IDs are independent of the positions in the icon sheet.
const weapons=[0,1,2,3,4,5,12,13,14,15];
const evolutions={
  0: [6,24,'Blood cleaver','A full circle slash drains life.'],
  1: [10,25,'Winter crown','Three novas leave slowing ice for 3s.'],
  2: [9,26,'Hellstorm','Three meteors leave burning ground for 3s.'],
  3: [8,27,'Death halo','Two rings spin in opposite directions.'],
  4: [11,28,'Skybreaker','Lightning arcs to extra targets.'],
  5: [7,29,'Plague bloom','Pulses leave a toxic field behind.'],
  12:[7,30,'Thorn volley','Seven piercing arrows slow foes.'],
  13:[9,31,'Titan maul','Twin hammers strike with aftershocks.'],
  14:[11,32,'Eclipse','Twin discs return with a dark blast.'],
  15:[10,33,'Dawn choir','Three holy waves ring out in turn.']
};
function gearIcon(id,evolved=false) {
  if(evolved) return evolutions[id][1];
  return id>=12?id+8:id;
}
const foes = [
  // Sprite row, health, speed, collision radius, damage, crystal type
  [3, 21, 27, 8, 9, 14], [4, 12, 49, 7, 7, 14],
  [5, 38, 36, 9, 11, 14], [6, 91, 23, 13, 17, 15],
  [7, 49, 30, 10, 12, 15], [8, 7500, 44, 20, 24, 16],
  [9, 29, 44, 9, 10, 14], [10, 16, 48, 7, 8, 14],
  [11, 38, 34, 9, 8, 15], [12, 132, 17, 16, 19, 15],
  [13, 175, 38, 14, 10, 16],
  [0, 6400, 46, 30, 20, 16], [0, 85, 61, 9, 0, 15],
  ...threatRules.foes,...expedition.foes
];
const foeNames=['Skeleton','Bat','Shade','Brute','Grave mage','Spire King','Dire wolf',
  'Spider','Watcher','Golem','Grave Lich','Ash Wyrm','Treasure goblin',...threatRules.names,
  ...expedition.minibosses.map(m=>m.name),'Hollow Seraph'];
const armorKinds=[0,1,2,3,4,6,7,8,9];
const meleeKinds=new Set([0,1,2,3,6,7,9,16,17]);
function foeName(e) {
  const name=foeNames[e?.kind];
  return e?.armor?(e.armor===1?'Armored ':'Gilded ')+name.toLowerCase():name;
}
function equipArmor(e,tier) {
  const index=armorKinds.indexOf(e.kind);
  const old=e.armor||0;
  if(index<0||tier<=old||e.hp<=0) return;
  // Keep a wounded enemy wounded and never stack the previous tier twice.
  const fraction=e.hp/e.max;
  e.max=Math.round(e.max*(1+0.18*tier)/(1+0.18*old));
  e.hp=Math.ceil(fraction*e.max);
  e.damage+=2*(tier-old);
  if(tier===2) e.speed*=1.08;
  e.row=24+index+9*(tier-1);
  e.armor=tier;
}

class Run {
  constructor(sound = () => {}, random = Math.random, mode='standard') {
    this.random = random;
    this.sound = sound;
    this.time = 0;
    this.armorTier=0;
    this.kills = 0;
    this.weaponIds=weapons;
    this.report={damage:Array(gear.length).fill(0),taken:0,healed:0,critical:0,
      bosses:{},minis:{},death:'',bonus:0,banked:0,unlocks:[]};
    this.level = 1;
    this.quick=mode==='quick';
    this.duration=this.quick?300:900;
    this.gold=0;
    this.corpses=[];
    this.critChance=0.09;
    this.stop=0;
    this.lastImpact=-1;
    this.xp = 0;
    this.need = 5;
    this.items = Array(gear.length).fill(0);
    this.items[0] = 1;
    this.cool = Array(gear.length).fill(0);
    this.volleySide = {1:-1,2:1};
    this.evolved = Array(gear.length).fill(false);
    this.mastery = Array(gear.length).fill(0);
    this.pending = [];
    this.fields=[];
    this.reward = null;
    this.kingChest = null;
    this.lastDrain = -2;
    this.regen=0;
    this.nextPotion = 0;
    this.nextFreeze=0;
    this.freeze=0;
    this.frozenTime=0;
    this.rerolls = 3;
    this.state = 'play';
    this.player = {x:0, y:0, hp:100, max:100, face:1, move:false, dir:0,
      inv:0, swing:0, dash:0, recovery:0, red:0};
    this.enemies = [];
    this.drops = [];
    this.shots = [];
    this.fx = [];
    this.texts = [];
    this.dust = [];
    this.trails = [];
    this.serial = 0;
    this.spawnDelay = 0.3;
    this.nextElite = this.quick?35:180;
    this.pull = null;
    this.nextRush = 18;
    this.rush = 0;
    this.shake = 0;
    this.crowns = 0;
    bossRules.init(this);
    eventRules.init(this);
    journeyRules.init(this);
    expedition.init(this);
    this.view = {w:600,h:338};
    this.banner = '';
    this.bannerTime = 0;
    this.orbit = 0;
    // Rotate a loose ring. Split the two wolves and the tougher shades
    // across opposite flanks, leaving room to move before the first pounce.
    const opening=[null,0,1,0,6,0,1,2,0,3,0,1,4,6,0,1,2,0];
    const offset=this.random()*TAU;
    for(const [i,kind] of opening.entries()) {
      const a=offset+TAU*i/opening.length+this.random()*0.12;
      const r=kind===null?120:i===1?96:114+this.random()*72;
      const x=Math.cos(a)*r*1.25,y=Math.sin(a)*r*0.83;
      if(kind===null) threatRules.opening(this,x,y);
      else this.spawn(kind,x,y);
    }
  }
  get bloodMoon() { return this.event?.type==='blood'; }
  get haste() { return 1-this.items[10]*0.08; }
  get dashTime() { return dashCooldown*this.haste*(this.legendary[eventRules.huntRelic]?0.6:1); }
  get power() { return 1+this.items[9]*0.14+this.eventBuffs.power+(this.legendary[5]?0.25:0); }
  get speed() { return 96+this.items[8]*9.6; }
  get range() { return 44+this.items[11]*32; }
  get souls() { return Math.floor(this.kills/25)+this.report.bonus; }
  // Only bank the difference after a chest reveal or another Endless victory.
  settle(profile) {
    const log=this.report;
    profile.souls+=this.souls-log.banked;
    log.banked=this.souls;
    for(const [id,goal] of [[1,profile.souls>=50],[2,this.gravesilver],[3,log.bosses['Hollow Seraph']]]) {
      if(goal&&!profile.starters.includes(id)) {
        profile.starters.push(id);
        log.unlocks.push(gear[id][0]);
      }
    }
  }
  summonSecret() { bossRules.spawn(this,expedition.secret); }
  canEvolve(id) {
    return !!evolutions[id] && !this.evolved[id] && this.items[id]===5 &&
      this.items[evolutions[id][0]]>0;
  }
  weaponDamage(id,base) { return base*(1+this.mastery[id]*0.15); }

  notify(message) { this.banner = message; this.bannerTime = 2.1; }
  effect(row, at, scale=1, angle=0) {
    const fx={row,x:at.x,y:at.y,scale,angle,age:0,duration:8/Run.rates[row]};
    this.fx.push(fx);
    return fx;
  }
  // Take a snapshot at the hit. Movement and later upgrades cannot move it.
  impact(art,at,radius,duration,angle=0) {
    const fx={art,x:at.x,y:at.y,radius,duration,angle,age:0};
    this.fx.push(fx);
    return fx;
  }
  sparks(at, color, count, speed=75) {
    for(let i=0;i<count;i++) {
      const a=this.random()*TAU, v=speed*(0.4+this.random());
      this.dust.push({x:at.x,y:at.y,dx:Math.cos(a)*v,dy:Math.sin(a)*v,
        color,life:0.15+this.random()*0.23});
    }
  }
  float(at, text, color='#fff4d3',critical=false) {
    this.texts.push({x:at.x+this.random()*10-5,y:at.y-13,text,color,critical,life:critical?0.72:0.54});
  }
  heal(hp) {
    if(this.event?.type==='hunt') return;
    const p=this.player, amount=Math.min(p.max-p.hp,hp);
    p.hp+=amount;
    this.report.healed+=amount;
    if(amount>0) this.float(p,'+'+amount,'#74ff9c');
  }

  offer(chest=false) {
    if(this.items.every(rank=>rank===5)) {
      this.heal(potionHeal); this.effect(5,this.player,1.4); this.sound('level');
      return;
    }
    this.state = 'draft';
    this.chest = chest;
    this.roll();
    this.sound(chest?'chest':'level');
    this.effect(5,this.player,1.45);
  }
  roll() {
    const pool=[], owned=[];
    this.items.forEach((rank,id)=>{
      if(rank<5) pool.push(id);
      if(rank>0 && rank<5) owned.push(id);
    });
    const pick = list => list[Math.floor(this.random()*list.length)];
    this.options=[];
    if(owned.length) this.options.push(pick(owned));
    // Surface one missing partner when a player has invested in a weapon.
    const missing=weapons.filter(id=>this.items[id]===5&&!this.items[evolutions[id][0]]);
    if(missing.length) this.options.push(evolutions[pick(missing)][0]);
    while(this.options.length<Math.min(3,pool.length)) {
      const available=pool.filter(id=>!this.options.includes(id));
      this.options.push(pick(available));
    }
  }
  get canReroll() {
    return this.state==='draft' && this.rerolls>0 && this.items.filter(n=>n<5).length>3;
  }
  reroll() {
    if(!this.canReroll) return;
    const old=this.options;
    this.roll();
    if(this.options.every(id=>old.includes(id))) {
      // Preserve the guaranteed upgrade in slot one. Show at least one new choice.
      this.options[2]=this.items.findIndex((n,id)=>n<5&&!old.includes(id));
    }
    this.rerolls--;
    this.sound('select');
  }
  choose(index) {
    if(this.state!=='draft' || this.options[index]===undefined) return;
    this.rankUp(this.options[index]);
    this.sound('select');
    this.player.inv=Math.max(this.player.inv,0.55);
    this.state='play';
  }
  rankUp(id) {
    this.items[id]++;
    if(id===6) { this.player.max+=24; this.heal(24); }
    if(evolutions[id]) this.cool[id]=0;
  }
  // A boss chest grants one reward at opening. Its reveal cannot be rerolled.
  openBossChest(chest) {
    const index=this.drops.indexOf(chest);
    const victory=chest===this.kingChest;
    if(index<0 || !chest.boss || this.state!==(victory?'won':'play')) return;
    this.drops.splice(index,1);
    if(victory) this.kingChest=null;
    let kind='evolution',pool=weapons.filter(id=>this.canEvolve(id));
    if(!pool.length) {
      kind='rank';
      pool=this.items.flatMap((rank,id)=>rank>0&&rank<5?[id]:[]);
    }
    // Endless runs and a lone maxed starter still earn a weapon improvement.
    if(!pool.length) { kind='mastery'; pool=weapons.filter(id=>this.items[id]); }
    const id=pool[Math.floor(this.random()*pool.length)];
    if(kind==='evolution') { this.evolved[id]=true; this.cool[id]=0; }
    else if(kind==='rank') this.rankUp(id);
    else this.mastery[id]++;
    this.reward={id,kind,victory};
    if(chest.rare) this.gravesilver=this.reward.rare=true;
    if(chest.legend) {
      bossRules.award(this,chest.legend);
      this.reward.legend=chest.legend;
    }
    this.state='reward';
    this.sound('chest');
    this.effect(5,this.player,1.55);
  }
  acceptReward() {
    if(this.state!=='reward') return;
    this.state=this.reward.victory?'won':'play';
    this.reward=null;
    this.player.inv=Math.max(0.8,this.player.inv);
  }
  dash(x,y) {
    const p=this.player;
    if(this.state!=='play' || p.recovery>0) return;
    if(x||y) p.dir=Math.atan2(y,x);
    this.pull=null;
    p.dash=0.17; p.inv=Math.max(0.35,p.inv); p.recovery=this.dashTime;
    this.sound('dash');
    this.sparks(p,'#ff6649',12);
  }
  hurt(damage, source, cause) {
    const p=this.player;
    if(p.inv>0||this.state!=='play') return;
    if(this.legendary[10] && this.ward<=0) {
      this.ward=24; p.inv=0.76; this.effect(10,p,1); this.float(p,'BLOCK','#7dfdd2');
      this.sound('pulse'); return;
    }
    const n=Math.round(damage*(this.bloodMoon?1.25:1)*(1-this.items[7]*0.08-this.eventBuffs.armor-(this.blessed?0.1:0)));
    this.report.taken+=Math.min(p.hp,n);
    p.hp=Math.max(0,p.hp-n); p.inv=0.76; p.red=0.33;
    this.float(p,'-'+n,'#ff7572'); this.shake=4;
    this.sound('hurt'); this.sparks(p,'#ff2842',11);
    if(!p.hp && this.revives) {
      this.revives--; p.hp=Math.ceil(p.max/2); p.inv=3;
      this.report.healed+=p.hp;
      this.effect(5,p,2); this.sound('level'); this.notify('Crown revival');
    }
    else if(!p.hp) {
      this.report.death=cause||foeName(source)||'Enemy strike';
      this.state='dead'; this.sound('death');
    }
    else if(source && this.items[7]) this.hit(source,this.items[7]*20,120);
    return true;
  }
  hit(e,damage,force=0,canCrit=true,origin=this.player,weapon=null) {
    if(e.hp<=0||e.intro>0||e.guard>0||this.state!=='play') return;
    if(threatRules.blocked(this,e,origin)) return;
    const crit=canCrit && this.random()<this.critChance+(this.legendary[11]?0.15:0)+(this.legendary[expedition.secret]?0.1:0);
    const n=Math.round(damage*this.power*(crit?1.75:1));
    if(weapon!==null) this.report.damage[weapon]+=Math.min(e.hp,n);
    if(crit) this.report.critical=Math.max(this.report.critical,n);
    e.hp-=n;
    e.flash=0.115;
    if(e.goblin) e.strike=0.35;
    if(e.major && e.hp>0) bossRules.advancePhase(this,e);
    if(force && !e.major && !e.goblin && !e.mini) {
      const a=angleTo(this.player,e);
      const f=force*(e.elite||e.kind===3||e.kind===9?0.32:1);
      e.kx=Math.cos(a)*f; e.ky=Math.sin(a)*f;
    }
    this.float(e,crit?n+'!':n,crit?'#ffce36':e.slow>0?'#a0faff':'#fff3d6',crit);
    if((crit&&n>=70 || n>=180 || e.elite&&e.hp<=0) && this.time-this.lastImpact>0.85) {
      this.shake=Math.max(this.shake,2.1);
      this.stop=0.038; this.lastImpact=this.time;
    }
    if(e.hp>0) { this.sparks(e,'#ffb67c',3,42); return true; }
    this.kills++;
    if(e.major||e.mini||e.elite&&!e.hunter&&!e.captain) {
      const book=e.major?this.report.bosses:this.report.minis;
      const name=foeNames[e.kind];
      book[name]=(book[name]||0)+1;
      this.report.bonus+=e.kind===expedition.secret?50:e.major?25:5;
    }
    expedition.defeat(this,e);
    eventRules.defeat(this,e);
    if(!e.major) {
      const canRaise=!e.goblin&&!e.raised&&!e.elite&&e.kind<threatRules.sniper;
      this.corpses.push({x:e.x,y:e.y,kind:e.kind,row:e.row,age:0,face:e.face,
        armor:e.armor,elite:e.elite,canRaise});
      if(this.corpses.length>70) this.corpses.shift();
      if(e.kind===threatRules.rot) journeyRules.poison(this,e);
      if(this.pull?.owner===e) this.pull=null;
    }
    if(e.major) {
      this.boss=null;
      this.state='slain'; this.dying={enemy:e,age:0};
      this.stop=0; this.shake=5;
      this.sound('boom');
      if(e.kind===5) { this.crowns++; this.nextBoss=this.time+90; this.ring=null; }
      this.sparks(e,'#ffd375',60,170);
    }
    // Revived bodies cannot be farmed. The hunt pays out once as a group.
    if(e.raised || e.hunter) return true;
    const roll=this.random();
    this.drop(e, e.elite||roll<0.015 ? 16 : roll<0.085 ? 15 : foes[e.kind][5]);
    if(e.major || e.elite&&!e.captain) {
      const chest=this.drop(e,13,15);
      chest.boss=true;
      if(e.crypt) chest.rare=true;
      if(e.major) chest.legend=e.kind;
      if(e.kind===5) this.kingChest=chest;
    }
    else if(roll>0.976) {
      // A single run clock keeps healing from scaling with late horde size.
      if(this.time>=this.nextPotion && this.event?.type!=='hunt') {
        this.drop(e,12,-12);
        const interval=this.quick || this.time<300?12:this.time<600?20:30;
        this.nextPotion=this.time+interval;
      }
    } else if(roll>0.967) this.drop(e,11,12);
    else if(roll>0.959&&this.time>=this.nextFreeze) {
      this.drop(e,35,12);
      this.nextFreeze=this.time+25;
    }
    if(e.goblin||e.elite||e.major||this.random()<0.05)
      this.drop(e,17,-14).value=e.goblin?35:e.elite||e.major?10:1;
    return true;
  }
  drop(at,id,offset=0) {
    const drop={id,x:at.x+offset,y:at.y,age:0,pull:false};
    if(id>=14&&id<=16) drop.multiplier=this.bloodMoon?2:1;
    this.drops.push(drop);
    return drop;
  }
  collect(dt) {
    const p=this.player;
    for(let i=this.drops.length-1;i>=0;i--) {
      const d=this.drops[i], dist=Math.hypot(p.x-d.x,p.y-d.y);
      d.age+=dt;
      if(d.age<0.12) continue;
      if(dist<this.range) d.pull=true;
      if(!d.pull) {
        if(dist>1550 && d.id!==13) this.drops.splice(i,1);
        continue;
      }
      const step=dt*Math.max(300,dist*4);
      if(dist>step+9) {
        d.x+=(p.x-d.x)/dist*step; d.y+=(p.y-d.y)/dist*step;
        continue;
      }
      if(d.boss) { this.openBossChest(d); return; }
      this.drops.splice(i,1);
      if(d.id===13) { this.offer(true); return; }
      if(d.id===12) { this.heal(potionHeal); this.sound('gem'); }
      if(d.id===35) {
        this.freeze=4;
        this.pull=null;
        this.sound('ice');
        this.effect(10,p,2.3);
        this.notify('Frost seal');
      }
      if(d.id===11) {
        for(const gem of this.drops) if(gem.id>=14 && gem.id<=16) gem.pull=true;
        this.sound('chest'); this.notify('Soul harvest');
      }
      if(d.id===17) {
        this.gold+=d.value||1;
        this.float(p,'+'+(d.value||1)+' G','#ffda75');this.sound('gem');
      }
      if(d.id>=14 && d.id<=16) {
        this.xp+=[1,3,7][d.id-14]*d.multiplier;
        this.sound('gem'); this.sparks(p,'#53e9ff',3,52);
      }
    }
    if(this.xp>=this.need) {
      this.level++; this.xp-=this.need;
      this.need=Math.min(250, 3+this.level*2+5*Math.max(0,this.level-10));
      if(!this.quick) this.need+=Math.min(390,6*Math.max(0,this.level-12));
      this.offer();
    }
  }

  // Choose a point just outside the current camera, including on tall screens.
  edge(a=this.random()*TAU) {
    const dx=Math.cos(a), dy=Math.sin(a);
    const d=Math.min((this.view.w/2+26)/Math.abs(dx),(this.view.h/2+29)/Math.abs(dy));
    return [this.player.x+dx*d,this.player.y+dy*d];
  }
  spawn(kind,x,y,elite=false) {
    const [row,hp,speed,r,damage] = foes[kind], t=this.time;
    const scaled=this.quick?t:t*0.63;
    const max=Math.round(hp*(1+scaled/172)*(elite?6.5:1));
    const e={id:this.serial++,kind,row,x,y,r:r*(elite?1.27:1),hp:max,max,elite,
      speed:speed*(1+Math.min(1.48,scaled/340)+this.random()*0.18)*(elite?1.24:1),
      damage:damage+(elite?6:0)+Math.floor(scaled/80),kx:0,ky:0,flash:0,slow:0,
      next:1+this.random()*1.8,face:1,phase:this.random()*TAU,scythe:0,
      charge:0, aim:0, wind:0, melee:meleeKinds.has(kind),strike:0,range:Infinity};
    if(this.time>=300) equipArmor(e,this.time>=600?2:1);
    this.enemies.push(e);
    if(kind>=threatRules.sniper && kind<expedition.first) threatRules.prepare(this,e);
    return e;
  }
  waves(dt) {
    const t=this.time;
    const tier=t>=600?2:t>=300?1:0;
    if(tier>this.armorTier) {
      this.armorTier=tier;
      for(const e of this.enemies) equipArmor(e,tier);
      this.notify(tier===1?'Armored legions':'Gilded legions');
    }
    // Front-load faster spawns and mixed packs, then rejoin the normal curve.
    const pressure=(this.quick?t:t*0.54)+13*Math.max(0,1-t/(this.quick?45:90));
    const horde=!this.quick && t>=600;
    bossRules.waves(this);
    if(!this.boss && !this.trial && t>=this.nextElite && this.event?.type!=='hunt') {
      if(!this.quick && this.nextElite===180) {
        threatRules.party(this);
        this.sound('boss');
      } else expedition.summonMini(this,...this.edge());
      this.nextElite=t+(this.quick?41:74);
    }
    threatRules.waves(this);
    if(!this.boss && !this.trial && t>=this.nextRush) {
      const a=this.random()*TAU;
      const wave=this.rush++%3, kind=[1,6,7][wave];
      const size=Math.min(horde?54:36,Math.ceil((9+pressure/18)*(wave===1?0.55:1)*(horde?1.6:1)));
      for(let i=0;i<size;i++) {
        const side=wave===2 && i%2 ? Math.PI : 0;
        this.spawn(kind,...this.edge(a+side+i*0.081));
      }
      const eliteWave=horde && t<720;
      if(eliteWave) {
        const flank=[threatRules.sniper,threatRules.warden,threatRules.weaver][wave];
        this.spawn(wave===1?6:3,...this.edge(a),true).captain=true;
        this.spawn(flank,...this.edge(a+Math.PI),true).captain=true;
      }
      this.nextRush=t+(horde?19:32);
      this.notify(eliteWave?'Elite horde':['Night swarm','Dire wolf pack','Venom brood'][wave]);
    }
    this.spawnDelay-=dt;
    while(this.spawnDelay<=0) {
      this.spawnDelay+=Math.max(0.061,0.68/(1+pressure/39))*(this.boss?1.9:horde?0.77:1);
      if(this.enemies.length>225 || this.boss?.intro>0) continue;
      const v=this.random();
      // New threats gradually replace part of the baseline horde.
      let kind=v>=0.61 && v<0.83 ? 1 : 0;
      if(pressure>12 && v>=0.44 && v<0.56) kind=7;
      if(pressure>16 && v<0.44) kind=2;
      if(v>=0.73 && v<0.83) kind=6;
      if(v<(pressure>45?0.24:0.11)) kind=3;
      if(v<(pressure>63?0.095:0.025)) kind=4;
      if(t>=30 && v>=0.05 && v<(pressure>100?0.095:0.066)) kind=8;
      if(pressure>120 && v>=0.095 && v<0.145) kind=9;
      this.spawn(kind,...this.edge());
    }
  }
  projectile(at,a,speed,type,damage,hits=1,rank=0,evolved=false) {
    const shot={x:at.x,y:at.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,a,
      type,damage,hits,rank,age:0,evolved,touched:new Set()};
    if(type===2) {
      shot.caster=at.kind;
      shot.cause=foeName(at)||'Enemy bolt';
    }
    this.shots.push(shot);
    return shot;
  }
  advanceEnemies(dt) {
    const p=this.player;
    const buckets=new Map();
    const maxD=Math.hypot(this.view.w/2,this.view.h/2)+128;
    for(const e of this.enemies) {
      if(e.hp<=0) continue;
      e.scythe-=dt;
      if(this.freeze>0) {
        // Keep enemies vulnerable and let entry/phase invulnerability expire.
        e.flash-=dt;
        if(e.major) {
          e.intro=Math.max(0,e.intro-dt);
          e.guard=Math.max(0,e.guard-dt);
        }
        continue;
      }
      if(e.major) {
        bossRules.move(this,e,dt);
        if(this.state!=='play') return;
        continue;
      }
      const a=angleTo(e,p),d=Math.sqrt(distance2(e,p));
      // Keep animation timing in live play so frozen enemies hold their exact pose.
      e.range=d;
      e.strike=Math.max(0,e.strike-dt);
      if(e.goblin) {
        e.flash-=dt;e.slow-=dt;
        const dir=a+Math.PI+Math.sin(this.time*3)*0.57;
        const step=this.speed*(d>180?0.05:0.76)*(e.slow>0?0.5:1)*dt;
        e.x+=Math.cos(dir)*step; e.y+=Math.sin(dir)*step;
        e.face=Math.cos(dir)>0?1:-1;
        continue;
      }
      if(d>maxD) {
        threatRules.reset(this,e);
        [e.x,e.y]=this.edge();
        e.charge=0; e.wind=0;
        if(e.mini) { e.cast=0; e.marks=[]; e.next=0.6; }
        continue;
      }
      e.face=e.x<p.x?1:-1;
      e.flash-=dt; e.slow-=dt; e.next-=dt;
      let speed=e.speed*(e.slow>0?0.45:1)*(this.bloodMoon?1.2:1), dir=a;
      if(e.mini) [dir,speed]=expedition.move(this,e,dt,a,d,speed);
      else if(e.kind>=threatRules.sniper) [dir,speed]=threatRules.move(this,e,dt,a,d,speed);
      if(e.kind===1) dir+=0.44*Math.sin(this.time*6+e.phase);
      if(e.kind===2) dir+=0.5*Math.cos(this.time*3+e.phase);
      if(e.kind===4) {
        if(d<142) dir+=1.58;
        if(e.next<=0 && d<228) {
          this.projectile(e,a,89,2,e.damage);
          e.strike=0.35;
          e.next=3.3;
        }
      }
      if(e.kind===6) {
        // A wolf commits to its pounce direction while crouching.
        if(e.wind>0) {
          speed=0; e.wind-=dt;
          if(e.wind<=0) e.charge=0.4;
        } else if(e.charge>0) {
          e.charge-=dt; speed=260; dir=e.aim;
          e.face=Math.cos(dir)>0?1:-1;
        } else if(e.next<=0 && d<126 && d>62) {
          e.wind=0.38; e.aim=a; e.next=3.1;
        }
      }
      if(e.kind===7) {
        const skitter=Math.sin(this.time*9+e.phase);
        dir+=(e.id%2?1:-1)*Math.min(0.79,d/138)+0.3*skitter;
        speed*=1+0.45*skitter;
      }
      if(e.kind===8) {
        if(d<152) dir-=1.52;
        if(e.next<=0 && d<215) {
          for(let i=-1;i<=1;i++) this.projectile(e,a+i*0.32,79,2,e.damage);
          e.strike=0.35;
          e.next=4.4;
        }
      }
      e.x+=dt*(speed*Math.cos(dir)+e.kx);
      e.y+=dt*(speed*Math.sin(dir)+e.ky);
      e.kx*=Math.max(0,1-8*dt); e.ky*=Math.max(0,1-8*dt);
      // Small local buckets keep crowds apart without comparing every pair.
      const cell=Math.floor(e.x/28)+65536*Math.floor(e.y/28);
      for(let u=-1;u<=1;u++) for(let v=-1;v<=1;v++) {
        const group=buckets.get(cell+u+65536*v);
        if(!group) continue;
        for(const b of group) {
          const sep=(e.r+b.r)*0.86, dx=e.x-b.x, dy=e.y-b.y;
          if(dx*dx+dy*dy>=sep*sep) continue;
          const gap=Math.sqrt(dx*dx+dy*dy)||0.1;
          const push=(sep-gap)/gap*0.25;
          // A crowd cannot shove a charging miniboss out of its marked lane.
          if(!e.mini||!(e.cast>0||e.charge>0)) { e.x+=dx*push; e.y+=dy*push; }
          if(!b.mini||!(b.cast>0||b.charge>0)) { b.x-=dx*push; b.y-=dy*push; }
        }
      }
      if(!buckets.has(cell)) buckets.set(cell,[]);
      buckets.get(cell).push(e);
      if(distance2(e,p)<(e.r+7)**2) {
        if(!e.strike&&e.melee) e.strike=0.35;
        this.hurt(e.damage,e);
      }
      if(this.state!=='play') return;
    }
    if(this.freeze<=0) threatRules.links(this,dt);
  }

  blast(at,radius,damage,visual,force=0,weapon=null) {
    if(typeof visual==='string') this.impact(visual,at,radius,0.5);
    else this.effect(visual,at,radius/42);
    for(const e of this.enemies) {
      if(e.hp>0 && distance2(e,at)<(radius+e.r)**2) this.hit(e,damage,force,true,at,weapon);
    }
  }
  delayBlast(at,delay,radius,damage,visual,force=0,weapon=null) {
    this.pending.push({x:at.x,y:at.y,delay,wait:delay,radius,damage,visual,force,weapon});
  }
  advanceBlasts(dt) {
    for(const b of this.pending) {
      b.wait-=dt;
      if(b.wait>0) continue;
      this.blast(b,b.radius,b.damage,b.visual,b.force,b.weapon);
      if(b.weapon===13) this.sound('boom');
    }
    this.pending=this.pending.filter(b=>b.wait>0);
  }
  // Share the exact orbit geometry with the renderer, including the reverse ring.
  blades() {
    const points=[];
    const n=this.items[3];
    for(const radius of this.evolved[3]?[64,95]:[64]) {
      const sign=radius===64?1:-1;
      for(let j=0;j<n;j++) {
        const a=this.orbit*sign+j*TAU/n;
        points.push({x:this.player.x+radius*Math.cos(a),y:this.player.y+radius*Math.sin(a),radius,sign,a});
      }
    }
    return points;
  }
  elementalVolley(id,spread) {
    const count=this.evolved[id]?3:elementalShots(this.items[id]);
    if(count===3) return [-spread,0,spread];
    if(count===1) return [0];
    // Keep the aimed shot and alternate the flank independently for each spell.
    const side=this.volleySide[id];
    this.volleySide[id]=-side;
    return [0,side*spread];
  }
  attack(dt) {
    const p=this.player, items=this.items;
    const attackDelay=this.haste*(this.gravesilver?0.88:1);
    this.orbit+=dt*3.4/attackDelay;
    const blades=this.blades();
    let target=null, best=330**2;
    for(const e of this.enemies) {
      if(e.hp<=0) continue;
      if(items[3] && !(e.intro>0 || e.guard>0) && e.scythe<=0) {
        const blade=blades.find(point=>distance2(point,e)<(e.r+11)**2);
        if(blade) {
          if(this.hit(e,this.weaponDamage(3,11+items[3]*4),47,true,blade,3))
            this.impact('soulCut',e,this.evolved[3]?24:18,0.22,blade.a);
          e.scythe=0.21;
        }
      }
      const d=distance2(e,p);
      if(e.hp>0 && d<best) { target=e; best=d; }
    }
    for(const id of weapons) {
      this.cool[id]-=dt;
      const n=items[id];
      if(!n||id===3||this.cool[id]>0||!target) continue;
      if(target.hp<=0) {
        target=null; best=330**2;
        for(const e of this.enemies) {
          const d=distance2(e,p);
          if(e.hp>0 && d<best) { target=e; best=d; }
        }
        if(!target) continue;
      }
      const a=angleTo(p,target),evo=this.evolved[id];
      const damage=base=>this.weaponDamage(id,base);
      if(id===0) {
        const radius=evo?94:53+n*6;
        if(best>(radius+target.r-2)**2) continue;
        p.swing=0.31; p.face=target.x<p.x?-1:1;
        this.impact(evo?'cleaver':'duskblade',p,radius,0.31,a);
        const before=this.kills;
        for(const e of this.enemies) {
          const d=distance2(e,p);
          if(d<=(radius+e.r)**2 && (evo||d<22**2||Math.cos(angleTo(p,e)-a)>-0.09))
            this.hit(e,damage(evo?72:18+n*8),168,true,p,id);
        }
        if(evo && this.kills>before && this.time-this.lastDrain>=2) {
          this.lastDrain=this.time; this.heal(1);
        }
        this.cool[id]=0.68-n*0.054; this.sound('slash');
      } else if(id===1) {
        for(const da of this.elementalVolley(id,0.39)) {
          const s=this.projectile(p,a+da,312,0,damage(17+n*9),n+2,n,evo);
          if(evo) s.fuse=Math.max(96,Math.sqrt(best)+12)/312;
        }
        this.cool[id]=1-n*0.082; this.sound('ice');
      } else if(id===2) {
        for(const da of this.elementalVolley(id,0.56)) {
          const s=this.projectile(p,a+da,216,1,damage(25+n*12),1,n,evo);
          if(evo) s.fuse=Math.max(96,Math.sqrt(best)+12)/216;
        }
        this.cool[id]=1.79-n*0.13;
      } else if(id===4) {
        const list=this.enemies.filter(e=>e.hp>0&&distance2(p,e)<240**2)
          .sort((a,b)=>distance2(p,a)-distance2(p,b));
        if(!list.length) continue;
        const primary=list.slice(0,n+1),secondary=list.slice(n+1);
        for(const e of primary) {
          this.hit(e,damage(evo?100:26+n*10),80,true,p,id);
          this.impact(evo?'breaker':'storm',e,evo?63:55,0.38,0.16*Math.sin(e.id*11));
          if(!evo) continue;
          const j=secondary.findIndex(b=>distance2(b,e)<120**2);
          if(j===-1) continue;
          const [b]=secondary.splice(j,1);
          this.hit(b,damage(90),65,true,p,id);
          Object.assign(this.impact('chain',e,26,0.33),{toX:b.x,toY:b.y});
        }
        this.cool[id]=2.38-n*0.125; this.sound('zap');
      } else if(id===5) {
        const radius=57+n*9;
        if(best>(radius+target.r)**2) continue;
        this.blast(p,radius,damage(8+n*5),evo?'plague':'blight',0,id);
        if(evo) for(let j=1;j<=3;j++) this.delayBlast(p,0.4*j,83,damage(15),'plague',0,id);
        this.cool[id]=1.19-n*0.068; this.sound('pulse');
      } else if(id===12) {
        const count=evo?7:n+1;
        for(let j=0;j<count;j++) {
          const offset=j===0?0:Math.ceil(j/2)*(j%2?1:-1)*0.19;
          this.projectile(p,a+offset,370,3,damage(10+n*5),evo?4:1,n,evo);
        }
        this.cool[id]=1.15-n*0.071; this.sound('ice');
      } else if(id===13) {
        const marks=[target];
        if(evo) marks.push(this.enemies.find(e=>e.hp>0&&distance2(e,target)>70**2&&distance2(p,e)<260**2)||target);
        marks.forEach((mark,i)=>{
          const delay=0.26+i*0.18;
          this.delayBlast(mark,delay,29+n*5,damage(32+n*14),evo?'crater':'split',118,id);
          if(evo) this.delayBlast(mark,delay+0.25,68,damage(42),'aftershock',64,id);
        });
        this.cool[id]=2.2-n*0.145;
      } else if(id===14) {
        for(const da of evo?[0,Math.PI]:[0]) this.projectile(p,a+da,310,4,damage(15+n*6),100,n,evo);
        this.cool[id]=1.9-n*0.12; this.sound('slash');
      } else if(id===15) {
        const radius=66+n*8;
        if(best>(radius+target.r)**2) continue;
        this.blast(p,radius,damage(13+n*7),evo?'choir':'sunBell',200,id);
        if(evo) for(let i=1;i<=2;i++) this.delayBlast(p,0.37*i,radius+17*i,damage(41),'choir',92,id);
        this.cool[id]=2.85-n*0.15; this.sound('pulse');
      }
      this.cool[id]*=attackDelay;
    }
  }
  burst(s,at) {
    const ice=s.type===0,weapon=ice?1:2,radius=ice?43:36+s.rank*5;
    s.burst=true;
    this.blast(at,radius,s.damage*(ice?0.5:1),ice?10:1,ice?0:98,weapon);
    if(ice) {
      for(const e of this.enemies) if(distance2(at,e)<(radius+e.r)**2) e.slow=2.2;
    } else {
      s.hits=0;
      this.sound('boom');
    }
    if(s.evolved) this.fields.push({x:at.x,y:at.y,weapon,radius:ice?43:49,
      damage:s.damage*(ice?0.15:0.22),remaining:3,next:0.5});
  }
  advanceFields(dt) {
    // These areas only query enemies. Hostile terrain lives in Journey.zones.
    if(!this.fields.length) return;
    for(const f of this.fields) {
      f.remaining-=dt;
      f.next-=dt;
      if(f.next>1e-8) continue;
      f.next+=0.5;
      const key=f.weapon===1?'iceUntil':'fireUntil';
      for(const e of this.enemies) {
        if(e.hp<=0||e[key]>this.time+1e-8||distance2(e,f)>(e.r+f.radius)**2) continue;
        // Two overlapping circles of the same element share one tick.
        if(this.hit(e,f.damage,0,false,f,f.weapon)) {
          e[key]=this.time+0.5;
          if(f.weapon===1) e.slow=Math.max(e.slow,0.8);
        }
        if(this.state!=='play') return;
      }
    }
    this.fields=this.fields.filter(f=>f.remaining>1e-8);
  }
  advanceShots(dt) {
    for(const s of this.shots) {
      if(this.state!=='play') break;
      if(this.freeze>0&&s.type===2) continue;
      s.age+=dt;
      if(s.lane) {
        threatRules.advanceShot(this,s);
        continue;
      }
      if(s.type===4 && s.age>=0.56) {
        if(!s.returning) { s.touched.clear(); s.returning=true; }
        s.a=angleTo(s,this.player);
        s.vx=Math.cos(s.a)*420; s.vy=Math.sin(s.a)*420;
        if(distance2(s,this.player)<(10+dt*420)**2) {
          if(s.evolved) this.blast(s,60,s.damage,'eclipse',55,14);
          else this.impact('lunar',s,24,0.24);
          s.hits=0; continue;
        }
      }
      s.x+=s.vx*dt; s.y+=s.vy*dt;
      if(s.type===2) {
        if(distance2(s,this.player)<12**2) { this.hurt(s.damage,null,s.cause); s.hits=0; }
        continue;
      }
      for(const e of this.enemies) {
        if(e.hp<=0||s.touched.has(e.id)||distance2(e,s)>(e.r+6)**2) continue;
        s.hits--; s.touched.add(e.id);
        if(s.type===0) {
          const landed=this.hit(e,s.damage,56,true,s,1);
          if(landed) { e.slow=1.8; this.sparks(e,'#76faff',6); }
          if(landed && s.evolved && !s.burst) this.burst(s,e);
        } else if(s.type===1) {
          this.burst(s,s);
        } else if(s.type===3) {
          if(this.hit(e,s.damage,36,true,s,12)) {
            if(s.evolved) e.slow=1.5;
            this.impact(s.evolved?'snare':'leaves',e,22,s.evolved?0.38:0.24);
          }
          this.sparks(s,'#7ef896',4,48);
        } else if(s.type===4) {
          this.hit(e,s.damage,30,true,s,14); this.sparks(s,'#d2afff',4,52);
        }
        if(s.hits<=0) break;
      }
      // Side shots that miss still detonate at the aimed distance. A lance
      // continues piercing after its first nova without dropping more ice.
      if(s.evolved && s.type<=1 && !s.burst && (s.hits<=0||s.age>=(s.fuse??1.8)))
        this.burst(s,s);
    }
    this.shots=this.shots.filter(s=>s.hits>0 && s.age<(s.type===2?5:1.8));
  }
  decay(dt) {
    this.shake=Math.max(0,this.shake-dt*14);
    this.bannerTime-=dt;
    this.ward=Math.max(0,this.ward-dt);
    this.corpses=this.corpses.filter(body=>(body.age+=dt)<3);
    for(const d of this.dust) {
      d.x+=d.dx*dt; d.y+=d.dy*dt;
      d.dy+=106*dt; d.life-=dt;
    }
    this.dust=this.dust.filter(d=>d.life>0).slice(-420);
    this.texts=this.texts.filter(d=>{d.y-=29*dt; d.life-=dt; return d.life>0;}).slice(-65);
    this.trails=this.trails.filter(d=>(d.life-=dt)>0);
    this.fx=this.fx.filter(f=>(f.age+=dt)<f.duration);
  }
  update(dt,x=0,y=0) {
    if(this.state==='slain') {
      this.decay(dt);
      this.dying.age+=dt;
      if(this.dying.age>=bossRules.deathDuration) {
        const won=this.dying.enemy.kind===5;
        this.dying=null;
        this.state=won?'won':'play';
        this.sound(won?'victory':'level');
        this.player.inv=Math.max(1.25,this.player.inv);
        this.enemies=this.enemies.filter(e=>e.hp>0);
      }
      return;
    }
    if(this.state!=='play') return;
    if(this.stop>0) { this.stop-=dt; return; }
    // Correct tiny fixed-step drift before any system reads the clock. A trade
    // can pause this very frame, so armor, chapters and events must agree.
    const time=this.time+dt, second=Math.round(time);
    this.time=Math.abs(time-second)<1e-7?second:time;
    this.decay(dt);
    const p=this.player;
    if(this.items[6]&&p.hp<p.max&&this.event?.type!=='hunt') {
      const interval=7-this.items[6];
      this.regen+=dt;
      if(this.regen+1e-8>=interval) {
        const ticks=Math.floor((this.regen+1e-8)/interval);
        this.regen-=ticks*interval;
        this.heal(ticks);
      }
    } else this.regen=0;
    p.inv-=dt; p.swing-=dt; p.recovery-=dt; p.red-=dt;
    p.move=!!(x||y);
    if(p.dash>0) {
      this.trails.push({x:p.x,y:p.y,face:p.face,life:0.18});
      p.x+=Math.cos(p.dir)*dt*455; p.y+=Math.sin(p.dir)*dt*455;
      p.dash-=dt;
    } else if(p.move) {
      p.dir=Math.atan2(y,x);
      if(x && p.swing<=0) p.face=x>0?1:-1;
      p.x+=this.speed*dt*Math.cos(p.dir); p.y+=this.speed*dt*Math.sin(p.dir);
    }
    if(this.freeze<=0) threatRules.pull(this,dt);
    journeyRules.tick(this,dt);
    if(this.state!=='play') return;
    expedition.tick(this,dt);
    this.waves(dt);
    eventRules.tick(this,dt);
    if(this.state!=='play') return;
    this.advanceBlasts(dt);
    if(this.state!=='play') return;
    this.advanceFields(dt);
    if(this.state!=='play') return;
    this.attack(dt);
    if(this.state!=='play') return;
    this.advanceShots(dt);
    if(this.state!=='play') return;
    this.advanceEnemies(dt);
    if(this.freeze>0) {
      this.frozenTime+=Math.min(dt,this.freeze);
      this.freeze=this.freeze<=dt+1e-8?0:this.freeze-dt;
    }
    this.enemies=this.enemies.filter(e=>e.hp>0);
    if(this.state==='play') this.collect(dt);
  }
}
Run.rates=[32,22,30,16,30,16,22,30,18,26,21];
if(typeof module!=='undefined') module.exports={Run,gear,weapons,evolutions,gearIcon};

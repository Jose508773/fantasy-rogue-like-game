'use strict';

// World coordinates refer to an actor's center. All clocks use seconds of live play.
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const duration = 300;
const dashCooldown = 2.5;
const gear = [
  ['Duskblade', 'Sweeps through nearby foes.', n => `${18 + n*8} damage, ${53 + n*6} reach`],
  ['Frost lance', 'Pierces and slows a line of foes.', n => `${17 + n*9} damage, ${n + 2} hits`],
  ['Cinder orb', 'Hurls an exploding fireball.', n => `${25 + n*12} damage, ${36 + n*5} radius`],
  ['Soul reaper', 'Scythes circle your knight.', n => `${n} blade${n===1?'':'s'}, ${11 + n*4} damage`],
  ['Storm call', 'Strikes scattered foes with lightning.', n => `${n+1} targets, ${26 + n*10} damage`],
  ['Blight mist', 'Poisons all foes in a pulse.', n => `${8 + n*5} damage, ${57 + n*9} radius`],
  ['Bloodstone', 'Raises health and heals you.', n => `+${n*24} max HP, heal 32`],
  ['Thorn plate', 'Blocks damage and reflects hits.', n => `Block ${n*8}%, reflect ${n*20}`],
  ['Wind boots', 'Increases movement speed.', n => `+${n*10}% move speed`],
  ['Iron fist', 'Strengthens every weapon.', n => `+${n*14}% damage`],
  ['Sands of time', 'Quickens attacks and dashes.', n => `-${n*8}% cooldowns`],
  ['Lodestar', 'Draws in distant drops.', n => `+${n*32} pickup range`]
];
const foes = [
  // Sprite row, health, speed, collision radius, damage, crystal type
  [3, 21, 27, 8, 9, 14], [4, 12, 49, 7, 7, 14],
  [5, 38, 36, 9, 11, 14], [6, 91, 23, 13, 17, 15],
  [7, 49, 30, 10, 12, 15], [8, 7500, 44, 20, 24, 16]
];

class Run {
  constructor(sound = () => {}, random = Math.random) {
    this.random = random;
    this.sound = sound;
    this.time = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.need = 5;
    this.items = Array(12).fill(0);
    this.items[0] = 1;
    this.cool = Array(6).fill(0);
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
    this.nextElite = 35;
    this.nextRush = 26;
    this.shake = 0;
    this.boss = null;
    this.nextBoss = duration;
    this.crowns = 0;
    this.view = {w:600,h:338};
    this.banner = '';
    this.bannerTime = 0;
    this.orbit = 0;
    for(let i = 0; i < 13; i++) {
      const a = TAU*i/13 + this.random()*0.18;
      const r = i===0 ? 82 : 115+this.random()*87;
      this.spawn(i%4===2 ? 1 : 0, Math.cos(a)*r*1.25, Math.sin(a)*r*0.83);
    }
  }
  get haste() { return 1-this.items[10]*0.08; }
  get power() { return 1+this.items[9]*0.14; }
  get speed() { return 96+this.items[8]*9.6; }
  get range() { return 44+this.items[11]*32; }

  notify(message) { this.banner = message; this.bannerTime = 2.1; }
  effect(row, at, scale=1, angle=0) {
    this.fx.push({row, x:at.x, y:at.y, scale, angle, age:0});
  }
  sparks(at, color, count, speed=75) {
    for(let i=0;i<count;i++) {
      const a=this.random()*TAU, v=speed*(0.4+this.random());
      this.dust.push({x:at.x,y:at.y,dx:Math.cos(a)*v,dy:Math.sin(a)*v,
        color,life:0.15+this.random()*0.23});
    }
  }
  float(at, text, color='#fff4d3') {
    this.texts.push({x:at.x+this.random()*10-5,y:at.y-13,text,color,life:0.54});
  }
  heal(hp) {
    const p=this.player, amount=Math.min(p.max-p.hp,hp);
    p.hp+=amount;
    if(amount>0) this.float(p,'+'+amount,'#74ff9c');
  }

  offer(chest=false) {
    if(this.items.every(rank=>rank===5)) {
      this.heal(40); this.effect(5,this.player,1.4); this.sound('level');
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
    const id=this.options[index];
    this.items[id]++;
    if(id===6) { this.player.max+=24; this.heal(32); }
    if(id<6) this.cool[id]=0;
    this.sound('select');
    this.player.inv=Math.max(this.player.inv,0.55);
    this.state='play';
  }
  dash(x,y) {
    const p=this.player;
    if(this.state!=='play' || p.recovery>0) return;
    if(x||y) p.dir=Math.atan2(y,x);
    p.dash=0.17; p.inv=Math.max(0.35,p.inv); p.recovery=dashCooldown*this.haste;
    this.sound('dash');
    this.sparks(p,'#ff6649',12);
  }
  hurt(damage, source) {
    const p=this.player;
    if(p.inv>0) return;
    const n=Math.round(damage*(1-this.items[7]*0.08));
    p.hp=Math.max(0,p.hp-n); p.inv=0.76; p.red=0.33;
    this.float(p,'-'+n,'#ff7572'); this.shake=4;
    this.sound('hurt'); this.sparks(p,'#ff2842',11);
    if(!p.hp) { this.state='dead'; this.sound('death'); }
    else if(source && this.items[7]) this.hit(source,this.items[7]*20,120);
  }
  hit(e,damage,force=0) {
    if(e.hp<=0) return;
    const n=Math.round(damage*this.power);
    e.hp-=n;
    e.flash=0.115;
    if(force && e.kind!==5) {
      const a=angleTo(this.player,e);
      const f=force*(e.elite||e.kind===3?0.32:1);
      e.kx=Math.cos(a)*f; e.ky=Math.sin(a)*f;
    }
    this.float(e,n,e.slow>0?'#a0faff':'#fff3d6');
    if(e.hp>0) { this.sparks(e,'#ffb67c',3,42); return; }
    this.kills++;
    this.effect(e.kind===0||e.kind===3?7:6,e,e.elite?1.3:0.71);
    if(e.kind===5) {
      this.boss=null; this.crowns++;
      this.state='won'; this.sound('victory'); this.shake=0;
      this.nextBoss=this.time+90;
      this.sparks(e,'#ffd375',60,170);
    }
    const roll=this.random();
    this.drop(e, e.elite||roll<0.015 ? 16 : roll<0.085 ? 15 : foes[e.kind][5]);
    if(e.elite) this.drop(e,13,15);
    else if(roll>0.976) this.drop(e,12,-12);
    else if(roll>0.967) this.drop(e,11,12);
  }
  drop(at,id,offset=0) {
    this.drops.push({id,x:at.x+offset,y:at.y,age:0,pull:false});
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
      this.drops.splice(i,1);
      if(d.id===13) { this.offer(true); return; }
      if(d.id===12) { this.heal(25); this.sound('gem'); }
      if(d.id===11) {
        for(const gem of this.drops) if(gem.id>=14) gem.pull=true;
        this.sound('chest'); this.notify('Soul harvest');
      }
      if(d.id>=14) {
        this.xp+=[1,3,7][d.id-14];
        this.sound('gem'); this.sparks(p,'#53e9ff',3,52);
      }
    }
    if(this.xp>=this.need) {
      this.level++; this.xp-=this.need;
      this.need=Math.min(250, 3+this.level*2+5*Math.max(0,this.level-10));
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
    const max=kind===5 ? hp*(1+this.crowns*0.65) :
      Math.round(hp*(1+t/172)*(elite?6.5:1));
    const e={id:this.serial++,kind,row,x,y,r:r*(elite?1.27:1),hp:max,max,elite,
      speed:speed*(1+Math.min(1.48,t/340)+this.random()*0.18)*(elite?1.24:1),
      damage:damage+(elite?6:0)+Math.floor(t/80),kx:0,ky:0,flash:0,slow:0,
      next:1+this.random()*1.8,face:1,phase:this.random()*TAU,scythe:0,
      charge:0, aim:0, wind:0};
    this.enemies.push(e);
    return e;
  }
  waves(dt) {
    const t=this.time;
    if(!this.boss && t>=this.nextBoss) {
      this.boss=this.spawn(5,...this.edge(-Math.PI/2));
      this.notify('The Spire King'); this.sound('boss');
    }
    if(t>=this.nextElite) {
      this.spawn(3,...this.edge(),true);
      this.nextElite+=41;
      this.notify('A warden approaches'); this.sound('boss');
    }
    if(t>=this.nextRush) {
      const a=this.random()*TAU;
      for(let i=0;i<9+t/18;i++) this.spawn(1,...this.edge(a+i*0.081));
      this.nextRush+=32;
      this.notify('Night swarm');
    }
    this.spawnDelay-=dt;
    while(this.spawnDelay<=0) {
      this.spawnDelay+=Math.max(0.063,0.68/(1+t/39));
      if(this.enemies.length>225) continue;
      const v=this.random();
      const kind=t>63&&v<0.095?4:t>45&&v<0.24?3:t>16&&v<0.44?2:v<0.61?0:v<0.83?1:0;
      this.spawn(kind,...this.edge());
    }
  }
  projectile(at,a,speed,type,damage,hits=1,rank=0) {
    this.shots.push({x:at.x,y:at.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,a,
      type,damage,hits,rank,age:0,touched:new Set()});
  }
  advanceEnemies(dt) {
    const p=this.player;
    const buckets=new Map();
    const maxD=Math.hypot(this.view.w/2,this.view.h/2)+128;
    for(const e of this.enemies) {
      if(e.hp<=0) continue;
      const a=angleTo(e,p),d=Math.sqrt(distance2(e,p));
      if(d>maxD && e.kind!==5) { [e.x,e.y]=this.edge(); continue; }
      e.face=e.x<p.x?1:-1;
      e.flash-=dt; e.slow-=dt; e.next-=dt; e.scythe-=dt;
      let speed=e.speed*(e.slow>0?0.45:1), dir=a;
      if(e.kind===1) dir+=0.44*Math.sin(this.time*6+e.phase);
      if(e.kind===2) dir+=0.5*Math.cos(this.time*3+e.phase);
      if(e.kind===4) {
        if(d<142) dir+=1.58;
        if(e.next<=0 && d<228) {
          this.projectile(e,a,89,2,e.damage);
          e.next=3.3;
        }
      }
      if(e.kind===5) {
        if(e.wind>0) {
          speed=0; e.wind-=dt;
          if(e.wind<=0) {
            e.charge=0.55;
            for(let i=0;i<14;i++) this.projectile(e,e.aim+TAU*i/14,81,2,14);
          }
        } else if(e.charge>0) { e.charge-=dt; speed=350; dir=e.aim; }
        else if(e.next<=0 && d<248) {
          const lead=p.move?this.speed*0.57:0;
          e.wind=0.58; e.next=4.25;
          e.aim=Math.atan2(p.y-e.y+Math.sin(p.dir)*lead,p.x-e.x+Math.cos(p.dir)*lead);
        }
        else if(d>95) speed=Math.max(speed,this.speed*1.1)*(d>270?1.8:1.04);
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
          if(e.kind!==5) { e.x+=dx*push; e.y+=dy*push; }
          if(b.kind!==5) { b.x-=dx*push; b.y-=dy*push; }
        }
      }
      if(!buckets.has(cell)) buckets.set(cell,[]);
      buckets.get(cell).push(e);
      if(distance2(e,p)<(e.r+7)**2) this.hurt(e.damage,e);
      if(this.state!=='play') return;
    }
  }

  attack(dt) {
    const p=this.player, items=this.items;
    this.orbit+=dt*3.4/this.haste;
    let target=null, best=330**2;
    for(const e of this.enemies) {
      if(e.hp<=0) continue;
      if(items[3] && e.scythe<=0) {
        const radius=64;
        if(Math.abs(Math.sqrt(distance2(e,p))-radius)<e.r+11) {
          for(let j=0;j<items[3];j++) {
            const a=this.orbit+j*TAU/items[3];
            const point={x:p.x+radius*Math.cos(a),y:p.y+radius*Math.sin(a)};
            if(distance2(point,e)<(e.r+11)**2) {
              this.hit(e,11+items[3]*4,47); this.effect(2,e,0.5); e.scythe=0.21;
              break;
            }
          }
        }
      }
      const d=distance2(e,p);
      if(e.hp>0 && d<best) { target=e; best=d; }
    }
    for(let id=0;id<6;id++) {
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
      const a=angleTo(p,target);
      if(id===0) {
        const radius=53+n*6;
        if(best>(radius+target.r-2)**2) continue;
        p.swing=0.31; p.face=target.x<p.x?-1:1;
        this.effect(0,p,radius/44,a);
        for(const e of this.enemies) {
          const d=distance2(e,p);
          if(d<=(radius+e.r)**2 && (d<22**2||Math.cos(angleTo(p,e)-a)>-0.09))
            this.hit(e,18+n*8,168);
        }
        this.cool[id]=0.68-n*0.054; this.sound('slash');
      } else if(id===1) {
        this.projectile(p,a,312,0,17+n*9,n+2,n);
        this.cool[id]=1-n*0.082; this.sound('ice');
      } else if(id===2) {
        this.projectile(p,a,216,1,25+n*12,1,n);
        this.cool[id]=1.79-n*0.13;
      } else if(id===4) {
        const list=this.enemies.filter(e=>e.hp>0&&distance2(p,e)<240**2)
          .sort((a,b)=>distance2(p,a)-distance2(p,b)).slice(0,n+1);
        if(!list.length) continue;
        for(const e of list) { this.hit(e,26+n*10,80); this.effect(4,e,1.52); }
        this.cool[id]=2.38-n*0.125; this.sound('zap');
      } else if(id===5) {
        const radius=57+n*9;
        if(best>(radius+target.r)**2) continue;
        this.effect(3,p,radius/42);
        for(const e of this.enemies) if(distance2(p,e)<(radius+e.r)**2) this.hit(e,8+n*5);
        this.cool[id]=1.19-n*0.068; this.sound('pulse');
      }
      this.cool[id]*=this.haste;
    }
  }
  advanceShots(dt) {
    for(const s of this.shots) {
      if(this.state!=='play') break;
      s.x+=s.vx*dt; s.y+=s.vy*dt; s.age+=dt;
      if(s.type===2) {
        if(distance2(s,this.player)<12**2) { this.hurt(s.damage); s.hits=0; }
        continue;
      }
      for(const e of this.enemies) {
        if(e.hp<=0||s.touched.has(e.id)||distance2(e,s)>(e.r+6)**2) continue;
        s.hits--; s.touched.add(e.id);
        if(s.type===0) {
          e.slow=1.8; this.hit(e,s.damage,56); this.sparks(e,'#76faff',6);
        } else {
          const radius=36+s.rank*5;
          this.effect(1,s,radius/42); this.sound('boom');
          for(const b of this.enemies)
            if(distance2(b,s)<(radius+b.r)**2) this.hit(b,s.damage,98);
        }
        if(s.hits<=0) break;
      }
    }
    this.shots=this.shots.filter(s=>s.hits>0 && s.age<(s.type===2?5:1.8));
  }
  decay(dt) {
    this.shake=Math.max(0,this.shake-dt*14);
    this.bannerTime-=dt;
    for(const d of this.dust) {
      d.x+=d.dx*dt; d.y+=d.dy*dt;
      d.dy+=106*dt; d.life-=dt;
    }
    this.dust=this.dust.filter(d=>d.life>0).slice(-420);
    this.texts=this.texts.filter(d=>{d.y-=29*dt; d.life-=dt; return d.life>0;}).slice(-65);
    this.trails=this.trails.filter(d=>(d.life-=dt)>0);
    this.fx=this.fx.filter(f=>(f.age+=dt)*Run.rates[f.row]<8);
  }
  update(dt,x=0,y=0) {
    if(this.state!=='play') return;
    this.time+=dt;
    this.decay(dt);
    const p=this.player;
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
    this.waves(dt);
    this.attack(dt);
    if(this.state!=='play') return;
    this.advanceShots(dt);
    if(this.state!=='play') return;
    this.advanceEnemies(dt);
    this.enemies=this.enemies.filter(e=>e.hp>0);
    if(this.state==='play') this.collect(dt);
  }
}
Run.rates=[32,22,30,16,30,16,22,30];
if(typeof module!=='undefined') module.exports={Run,gear};

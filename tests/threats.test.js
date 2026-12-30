'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');
const threats=require('../js/threats.js');

function arena() {
  const r=new Run(undefined,()=>0.5);
  r.enemies=[];
  r.items.fill(0);
  r.spawnDelay=r.nextRush=r.nextElite=r.nextEvent=r.nextBand=Infinity;
  return r;
}
function ready(r,kind,x,y) {
  const e=r.spawn(kind,x,y);
  e.next=0;
  e.speed=0;
  return e;
}

test('late waves include much more frequent specialists and flanking snipers in both modes',()=>{
  for(const mode of ['standard','quick']) {
    const r=new Run(undefined,()=>0.2,mode);
    r.seenThreats=new Set(threats.names.map((_,i)=>i+13));
    r.enemies=[];
    r.time=r.nextBand=r.duration*0.8;
    for(let i=1;i<=6;i++) {
      threats.waves(r);
      assert.equal(r.nextBand-r.time,2.5);
      assert.equal(r.enemies.some(e=>e.kind===threats.sniper),i%3===0);
      r.time=r.nextBand;
      r.enemies=[];
    }
    for(let i=0;i<10;i++) r.spawn(threats.knight,i*20,30);
    threats.waves(r);
    assert.equal(r.enemies.length,10);
  }
});

test('the sniper leads a moving player, locks the warning, then pierces the crowd',()=>{
  for(const turn of [false,true]) {
    const r=arena();
    const sniper=ready(r,threats.sniper,-150,0);
    const guard=ready(r,0,-80,58);
    r.update(1/60,0,1);
    const lane=sniper.lane;
    assert.ok(lane.angle>0.5);
    const a=lane.angle;
    for(let i=0;i<50;i++) r.update(1/60,0,turn?-1:1);
    assert.equal(sniper.lane.angle,a);
    assert.equal(r.shots.length,0);
    for(let i=0;i<29;i++) r.update(1/60,0,turn?-1:1);
    assert.equal(guard.hp,guard.max);
    assert.equal(r.player.hp,turn?100:100-sniper.damage-8);
    assert.equal(r.shots.length,1);
    assert.equal(r.shots[0].caster,threats.sniper);
    assert.ok(r.shots[0].x>0);
    r.advanceShots(1);
    assert.equal(r.shots.length,0);
  }
});

test('a hook reels in a target, is blocked by immunity and breaks on dash or death',()=>{
  for(const action of ['dash','kill','dodge','veil']) {
    const r=arena(),p=r.player;
    const w=ready(r,threats.warden,135,0);
    r.advanceEnemies(0.01);
    assert.ok(w.lane.hook);
    r.advanceEnemies(0.77);
    assert.equal(r.shots[0].owner,w);
    assert.equal(r.shots[0].caster,threats.warden);
    if(action==='dodge') r.dash(0,1);
    if(action==='veil') r.legendary[10]=1;
    r.advanceShots(0.5);
    assert.equal(r.shots.length,0);
    if(action==='veil' || action==='dodge') {
      assert.equal(r.pull,null);
      assert.equal(p.hp,100);
      continue;
    }
    assert.equal(r.pull.owner,w);
    r.update(0.1,-1,0);
    assert.ok(p.x>15 && p.x<25);
    if(action==='dash') r.dash(-1,0);
    else r.hit(w,w.hp);
    assert.equal(r.pull,null);
    const prev=p.x;
    r.update(0.05,-1,0);
    assert.ok(p.x<prev);
  }
});

test('a necromancer can repeatedly raise nearby regular foes without duplicating loot',()=>{
  const r=arena();
  const n=ready(r,threats.necromancer,140,0);
  for(const e of [r.spawn(0,100,-40),r.spawn(3,80,90,true),r.spawn(1,-140,0)])
    r.hit(e,5000);
  r.advanceEnemies(0.01);
  assert.equal(n.ritual.bodies.length,1);
  r.advanceEnemies(0.86);
  const raised=r.enemies.filter(e=>e.raised);
  assert.equal(raised.length,1);
  assert.equal(raised[0].kind,0);
  const drops=r.drops.length;
  r.hit(raised[0],200);
  assert.equal(r.drops.length,drops);
  r.hit(r.spawn(2,110,0),500);
  r.advanceEnemies(3.9);
  assert.deepEqual(n.ritual.bodies.map(b=>b.kind),[2]);
  r.hit(n,999);
  r.advanceEnemies(1);
  assert.equal(r.enemies.filter(e=>e.raised && e.hp>0).length,0);
});

test('rotting corpses warn, explode once and leave a temporary damaging pool',()=>{
  const r=arena();
  r.hit(r.spawn(threats.rot,10,0),150);
  assert.equal(r.zones.length,1);
  r.update(0.75);
  assert.equal(r.player.hp,100);
  r.update(0.04);
  assert.equal(r.player.hp,82);
  r.update(0.8);
  assert.equal(r.player.hp,72);
  r.player.x=60;
  r.update(1);
  assert.equal(r.player.hp,72);
  r.update(1.5);
  assert.equal(r.zones.length,0);
});

test('a Shield Knight intercepts front hits and turns slowly enough to flank',()=>{
  const r=arena();
  const k=ready(r,threats.knight,50,0);
  r.hit(k,100,90);
  assert.equal(k.hp,k.max);
  assert.equal(k.kx,0);
  r.projectile(r.player,0,310,0,50,3,1);
  r.advanceShots(0.11);
  assert.equal(k.hp,k.max);
  assert.equal(k.slow,0);
  // A returning disc can strike the uncovered side while the player is in front.
  r.projectile({x:82,y:0},Math.PI,310,4,20);
  r.advanceShots(0.06);
  assert.equal(k.hp,k.max-20);
  r.player.x=100;
  r.advanceEnemies(0.25);
  r.hit(k,15);
  assert.equal(k.hp,k.max-35);
  r.advanceEnemies(Math.PI);
  r.hit(k,15);
  assert.equal(k.hp,k.max-35);
});

test('the Soul Weaver beam warms up, moves with its endpoints and breaks on a kill',()=>{
  for(const kill of ['end','weaver']) {
    const r=arena();
    const w=ready(r,threats.weaver,0,100);
    const a=ready(r,0,-62,0),b=ready(r,0,62,0);
    r.advanceEnemies(0.1);
    assert.ok(w.link);
    r.advanceEnemies(0.65);
    assert.equal(r.player.hp,100);
    r.advanceEnemies(0.06);
    assert.equal(r.player.hp,100-w.damage);
    r.player.inv=0;
    a.y=b.y=30;
    r.advanceEnemies(0.1);
    assert.equal(r.player.hp,100-w.damage);
    a.y=b.y=0;
    r.hit(kill==='end'?b:w,150);
    r.advanceEnemies(0.1);
    assert.equal(r.player.hp,100-w.damage);
    if(kill==='end') assert.equal(w.link,null);
  }
});

test('frozen combat and distant enemy recycling cannot advance or redirect warnings',()=>{
  const r=arena();
  const s=ready(r,threats.sniper,-120,0);
  r.advanceEnemies(0.01);
  const time=s.lane.remaining;
  r.state='draft';
  r.update(5);
  assert.equal(s.lane.remaining,time);
  r.state='play';
  r.player.x=800;
  r.update(0.01);
  assert.equal(s.lane,null);
  assert.equal(r.shots.length,0);
});

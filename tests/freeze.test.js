'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');
const Bosses=require('../js/bosses.js');
const threats=require('../js/threats.js');

function arena() {
  const r=new Run(undefined,()=>0.5);
  r.enemies=[];
  r.items.fill(0);
  r.spawnDelay=r.nextRush=r.nextBand=r.nextElite=r.nextEvent=r.nextBoss=Infinity;
  r.schedule=[];
  return r;
}

function freeze(r) {
  r.drop(r.player,35);
  r.collect(0.2);
  assert.equal(r.freeze,4);
}

test('Frost seals have a separate drop cooldown and must be collected',()=>{
  const r=arena();
  r.random=()=>0.964;
  for(const t of [0,0,24,25]) {
    r.time=t;
    r.hit(r.spawn(0,100,0),100);
    assert.equal(r.drops.filter(d=>d.id===35).length,t<25?1:2);
  }
  r.collect(0.2);
  assert.equal(r.freeze,0);
  r.player.x=112;
  r.collect(0.2);
  assert.equal(r.freeze,4);
  assert.equal(r.drops.some(d=>d.id===35),false);
});

test('Frost seal stops contact, pursuit and bolts for four seconds of live time',()=>{
  const r=arena(),p=r.player;
  const foe=r.spawn(0,100,0);
  r.spawn(0,0,0);
  const shot=r.projectile({x:40,y:0},Math.PI,60,2,15);
  r.pull={owner:foe};
  freeze(r);
  assert.equal(r.pull,null);
  r.state='draft';
  r.update(1);
  assert.equal(r.freeze,4);
  r.state='play';
  for(let i=0;i<240;i++) r.update(1/60);
  assert.equal(r.freeze,0);
  assert.equal(foe.x,100);
  assert.equal(shot.age,0);
  assert.equal(p.hp,p.max);
  r.update(1/60);
  assert.ok(foe.x<100);
  assert.ok(shot.x<40);
  assert.ok(p.hp<p.max);
});

test('frozen boss and sniper resume their telegraphs while the knight remains mobile and armed',()=>{
  const r=arena();
  const b=Bosses.spawn(r,10);
  b.intro=b.next=0;
  const s=r.spawn(threats.sniper,-150,0);
  s.next=0;
  r.advanceEnemies(0.01);
  const cast=b.cast,warning=s.lane.remaining;
  assert.ok(cast>0&&warning>0);
  freeze(r);
  r.projectile(r.player,Math.PI,230,3,4);
  for(let i=0;i<240;i++) r.update(1/60,0,1);
  assert.ok(r.player.y>0);
  assert.ok(s.hp<s.max);
  assert.equal(s.lane.remaining,warning);
  assert.equal(b.cast,cast);
  r.update(1/60);
  assert.ok(s.lane.remaining<warning);
  assert.ok(b.cast<cast);
});

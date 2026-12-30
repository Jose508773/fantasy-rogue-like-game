'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');
const events=require('../js/events.js');

function arena(mode='standard',seed=29) {
  const r=new Run(undefined,()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  },mode);
  r.enemies.length=0;
  r.drops.length=0;
  r.player.inv=0;
  return r;
}

test('both routes offer all six events in shuffled order, then continue in endless play',()=>{
  for(const mode of ['standard','quick']) {
    const r=arena(mode);
    assert.notDeepEqual(r.eventQueue,arena(mode,103).eventQueue);
    if(r.quick) assert.ok(Math.abs(r.nextEvent-35)<=3);
    else {
      assert.equal(r.nextEvent,120);
      assert.ok(!['merchant','shrine'].includes(r.eventQueue[0]));
    }
    const seen=[];
    for(let i=0;i<6;i++) {
      const start=r.nextEvent;
      r.time=start;
      // Jump across completed boss encounters without simulating their combat.
      while(r.schedule.length && r.schedule[0][0]<start) r.schedule.shift();
      events.tick(r,1/60);
      const ev=r.event;
      assert.ok(ev);
      assert.ok(start+ev.duration<Math.min(r.schedule[0]?.[0]??Infinity,r.duration));
      seen.push(ev.type);
      if(ev.choices.length) events.choose(r,ev.choices.length-1);
      else events.tick(r,ev.duration);
      assert.equal(r.event,null);
    }
    assert.deepEqual(seen.sort(),['blood','goblin','merchant','meteor','shrine','siege']);
    assert.ok(r.nextEvent>r.duration);
    r.time=r.nextEvent;
    r.nextBoss=r.time+70;
    events.tick(r,1/60);
    assert.ok(r.event);
  }
});

test('upcoming chapter bosses, the King and current boss fights delay events',()=>{
  const r=arena();
  r.nextEvent=0;
  r.eventQueue[0]='meteor';
  r.time=r.schedule[0][0]-5;
  events.tick(r,1/60);
  assert.equal(r.event,null);
  r.schedule.length=0;
  r.time=r.nextBoss-5;
  events.tick(r,1/60);
  assert.equal(r.event,null);
  r.nextBoss+=90;
  r.boss={};
  events.tick(r,1/60);
  assert.equal(r.event,null);
  r.boss=null;
  events.tick(r,1/60);
  assert.equal(r.event.type,'meteor');
});

test('Blood Moon buffs living enemies and preserves double XP on uncollected crystals',()=>{
  const r=arena();
  const e=r.spawn(0,100,0);
  r.advanceEnemies(0.1);
  const baseStep=100-e.x;
  e.x=100;
  events.start(r,'blood');
  assert.ok(r.bloodMoon);
  r.advanceEnemies(0.1);
  assert.ok(Math.abs(100-e.x-baseStep*1.2)<1e-6);
  const hp=r.player.hp;
  r.hurt(20);
  assert.equal(hp-r.player.hp,25);
  r.drop(r.player,14);
  events.tick(r,r.event.duration);
  assert.ok(!r.bloodMoon);
  r.drop(r.player,14);
  r.collect(0.2);
  assert.equal(r.xp,3);
});

test('the goblin leaves a boss chest on defeat and vanishes without loot on timeout',()=>{
  const r=arena();
  events.start(r,'goblin');
  const first=r.event.goblin;
  assert.equal(first.kind,12);
  assert.ok(first.goblin && r.enemies.includes(first));
  events.tick(r,r.event.duration);
  assert.equal(r.event,null);
  assert.ok(!r.enemies.includes(first));
  assert.equal(r.drops.length,0);
  events.start(r,'goblin');
  const target=r.event.goblin;
  r.hit(target,target.hp*2,0,false);
  assert.equal(r.event,null);
  assert.equal(r.drops.filter(d=>d.id===13 && d.boss).length,1);
  assert.equal(r.drops.find(d=>d.id===17).value,35);
});

test('a shrine pauses combat and never lets a sacrifice kill the player',()=>{
  const r=arena();
  r.player.hp=30;
  events.start(r,'shrine');
  assert.equal(r.state,'event');
  assert.deepEqual(r.event.choices.map(c=>c.cost),[30,20,0]);
  r.update(1,1,0);
  assert.equal(r.time,0);
  assert.equal(events.choose(r,0),false);
  assert.equal(r.player.hp,30);
  assert.equal(events.choose(r,1),true);
  assert.equal(r.player.hp,10);
  assert.equal(r.eventBuffs.armor,0.12);
  assert.equal(r.state,'play');
  assert.equal(events.choose(r,1),false);
  r.player.hp=31;
  const power=r.power;
  events.start(r,'shrine');
  events.choose(r,0);
  assert.equal(r.player.hp,1);
  assert.ok(r.power>power);
});

test('the merchant validates funds and limits each visit to one purchase',()=>{
  const r=arena();
  r.player.hp=20;
  r.gold=7;
  events.start(r,'merchant');
  assert.deepEqual(r.event.choices.map(c=>c.cost),[8,18,30,0]);
  assert.equal(events.choose(r,0),false);
  assert.equal(events.choose(r,3),true);
  assert.equal(r.gold,7);
  r.gold=56;
  events.start(r,'merchant');
  assert.ok(events.choose(r,0));
  assert.equal(r.player.hp,80);
  assert.equal(r.gold,48);
  assert.equal(events.choose(r,0),false);
  const power=r.power;
  events.start(r,'merchant');
  assert.ok(events.choose(r,1));
  assert.ok(r.power>power);
  assert.equal(r.gold,30);
  events.start(r,'merchant');
  assert.ok(events.choose(r,2));
  assert.equal(r.gold,0);
  assert.equal(r.drops.filter(d=>d.id===13 && d.boss).length,1);
});

test('a siege sends several waves and awards a single chest for marked foes only',()=>{
  const r=arena();
  events.start(r,'siege');
  const initial=r.enemies.length;
  assert.ok(initial>0);
  const outsider=r.spawn(0,40,0);
  r.hit(outsider,1000);
  assert.equal(r.event.kills,0);
  events.tick(r,1.5);
  events.tick(r,1.5);
  assert.ok(r.enemies.length>initial);
  for(const e of r.enemies) if(e.hp>0) r.hit(e,e.hp*2);
  assert.ok(r.event.kills>=r.event.goal);
  assert.equal(r.drops.filter(d=>d.id===13 && !d.boss).length,1);
  events.tick(r,r.event.remaining);
  assert.equal(r.event,null);
});

test('meteor warnings last a live second and hurt both sides while respecting immunity',()=>{
  for(const immune of [true,false]) {
    const r=arena('quick');
    events.start(r,'meteor');
    const m=r.meteors[0];
    const target=r.spawn(0,m.x,m.y);
    const hp=r.player.hp;
    r.player.inv=immune?2:0;
    r.state='pause';
    events.tick(r,1);
    assert.equal(m.remaining,1);
    r.state='play';
    events.tick(r,0.99);
    assert.equal(r.player.hp,hp);
    assert.ok(target.hp>0);
    events.tick(r,0.02);
    assert.ok(target.hp<=0);
    assert.equal(r.player.hp,hp-(immune?0:14));
    assert.ok(!r.meteors.includes(m));
  }
});

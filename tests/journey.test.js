'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');
const events=require('../js/events.js');
const threats=require('../js/threats.js');
const journey=require('../js/journey.js');

function arena(mode='standard') {
  const r=new Run(undefined,()=>0.5,mode);
  r.enemies=[];
  r.spawnDelay=r.nextRush=Infinity;
  return r;
}

test('the opening flanks the knight with wolves and shades but leaves time to move',()=>{
  for(const mode of ['standard','quick']) {
    const r=new Run(undefined,()=>0.5,mode);
    assert.equal(r.enemies.length,18);
    assert.ok(r.enemies.every(e=>Math.hypot(e.x,e.y)>75));
    assert.equal(r.enemies.filter(e=>e.kind===3).length,1);
    assert.equal(r.enemies.filter(e=>e.kind===4).length,1);
    for(const kind of [2,6]) {
      const pair=r.enemies.filter(e=>e.kind===kind);
      assert.equal(pair.length,2);
      const [a,b]=pair;
      assert.ok(a.x*b.x+a.y*b.y<0);
    }
    const specialists=r.enemies.filter(e=>e.kind>=threats.sniper);
    assert.equal(specialists.length,1);
    assert.equal(specialists[0].next,4);
    assert.ok(!specialists[0].elite);
    assert.equal(r.nextBand,r.quick?10:12);
    r.time=r.nextBand;
    threats.waves(r);
    assert.equal(r.enemies.length,19);
    assert.equal(r.enemies.at(-1).kind,threats.warden);
    assert.ok(r.nextBand-r.time<=(r.quick?10:12));
    // Two concurrent specialists are enough in the opening seconds.
    r.time=r.nextBand;
    threats.waves(r);
    assert.equal(r.enemies.length,19);
    specialists[0].hp=0;
    r.time=r.nextBand;
    threats.waves(r);
    assert.equal(r.enemies.length,20);
  }
});

test('both routes start faster, rush at 18 seconds and rejoin their usual spawn curve',()=>{
  for(const mode of ['standard','quick']) {
    const r=new Run(undefined,()=>0.5,mode);
    r.enemies=[];
    r.spawnDelay=0;
    r.waves(0);
    assert.ok(r.spawnDelay<0.52);
    assert.equal(r.enemies[0].kind,7);
    r.spawnDelay=Infinity;
    r.time=17.99;
    r.waves(0);
    assert.equal(r.rush,0);
    r.time=18;
    r.waves(0);
    assert.equal(r.rush,1);
    assert.ok(r.enemies.filter(e=>e.kind===1).length>=10);
    r.time=r.quick?45:90;
    r.spawnDelay=0;
    r.waves(0);
    assert.equal(r.spawnDelay,0.68/(1+(r.quick?45:90*0.54)/39));
  }
});

test('tougher enemies gain weight and arrive more often as either route progresses',()=>{
  const tough=[threats.knight,threats.warden,threats.necromancer,threats.weaver];
  for(const mode of ['standard','quick']) {
    const r=arena(mode);
    const stages=[0,0.375,0.75,1.5].map(fraction=>{
      let hardCount=0;
      // Sample the center of each percentile to avoid probabilistic assertions.
      for(let i=0;i<100;i++) {
        r.enemies=[];
        r.random=()=>(i+0.5)/100;
        r.time=r.nextBand=r.duration*fraction;
        threats.waves(r);
        if(tough.includes(r.enemies[0].kind)) hardCount++;
      }
      return {hardCount,gap:r.nextBand-r.time};
    });
    assert.deepEqual(stages.map(s=>s.hardCount),[40,60,80,80]);
    assert.ok(stages[0].gap>stages[1].gap && stages[1].gap>stages[2].gap);
    assert.equal(stages[2].gap,stages[3].gap);
  }
});

test('regular early waves can bring wolves, brutes and mages, then watchers at 30 seconds',()=>{
  for(const mode of ['standard','quick']) {
    const r=arena(mode);
    r.nextBand=Infinity;
    for(const [time,roll,kind] of [[0,0.75,6],[1,0.09,3],[2,0.02,4],[29,0.06,3],[30,0.06,8]]) {
      r.time=time;
      r.random=()=>roll;
      r.spawnDelay=0;
      r.waves(0);
      assert.equal(r.enemies.at(-1).kind,kind);
    }
  }
});

test('Standard keeps the first event and elite hunting party on schedule',()=>{
  const r=arena();
  r.time=59.9;
  r.update(0.05);
  assert.equal(r.event,null);
  assert.equal(r.enemies.length,1);
  assert.ok(r.enemies[0].kind>=threats.sniper);
  r.update(0.06);
  assert.ok(r.event.remaining>0);
  events.tick(r,30);
  r.time=180;
  r.waves(1/60);
  assert.equal(r.banner,'Elite hunting party');
  assert.ok(r.enemies.some(e=>e.elite && e.kind===threats.warden));
  assert.ok(r.enemies.some(e=>e.kind===threats.sniper));
  assert.equal(r.enemies.filter(e=>e.kind===threats.knight).length,2);
  const count=r.enemies.length;
  r.waves(1/60);
  assert.equal(r.enemies.length,count);
  r.time=240;
  r.waves(1/60);
  assert.equal(r.boss.kind,10);
});

test('both modes introduce all six specialists and keep their original boss times',()=>{
  for(const mode of ['quick','standard']) {
    const r=arena(mode);
    const seen=new Set(r.seenThreats);
    r.nextElite=Infinity;
    assert.deepEqual(r.schedule,r.quick?[[90,10],[210,11]]:[[240,10],[540,11]]);
    assert.equal(r.nextBoss,r.quick?300:900);
    while(r.nextBand<r.duration) {
      r.time=r.nextBand;
      if(r.schedule.length && r.time>=r.schedule[0][0]) r.schedule.shift();
      r.waves(0.01);
      assert.ok(r.nextBand>r.time);
      for(const e of r.enemies) if(e.kind>=threats.sniper) seen.add(e.kind);
      r.enemies=[];
    }
    assert.deepEqual([...seen].sort(),[13,14,15,16,17,18]);
    if(r.quick) {
      r.time=780;
      r.nextEvent=Infinity;
      journey.tick(r,0.1);
      events.tick(r,0.1);
      assert.equal(r.terrain,'graveyard');
      assert.equal(r.event,null);
      assert.equal(r.zones.length,0);
    }
  }
});

test('blight and fire lock onto the path at every boot rank, pause and expire',()=>{
  for(const time of [300,600]) for(const boots of [0,5]) {
    const r=arena();
    r.schedule=[];
    r.nextBand=r.nextElite=r.nextEvent=Infinity;
    r.time=time;
    r.items[8]=boots;
    r.player.move=true;
    journey.tick(r,0);
    const fire=time===600;
    assert.equal(r.terrain,fire?'fire':'blight');
    assert.equal(r.zones.length,fire?4:3);
    const delay=r.zones[0].delay;
    const marker=r.zones.find(z=>z.y===0 && z.x>0);
    assert.ok(Math.abs(marker.x-r.speed*delay)<marker.radius);
    r.state='draft';
    r.update(2,1,0);
    assert.equal(marker.wait,delay);
    r.state='play';
    r.update(delay-0.05,1,0);
    assert.equal(r.player.hp,100);
    r.update(0.06,1,0);
    assert.equal(r.player.hp,fire?81:86);
    r.player.y=220;
    journey.tick(r,4.1);
    assert.equal(r.zones.length,0);
    r.time=fire?720:480;
    journey.tick(r,0.1);
    assert.equal(r.zones.length,0);
  }
});

test('the burning rush has two elite captains, without two extra boss chests',()=>{
  const r=arena();
  r.schedule=[];
  r.time=r.nextRush=600;
  r.nextElite=r.nextBand=Infinity;
  r.waves(0.1);
  const captains=r.enemies.filter(e=>e.elite);
  assert.equal(captains.length,2);
  assert.ok(captains.some(e=>e.kind>=threats.sniper));
  for(const e of captains) r.hit(e,10000);
  assert.ok(!r.drops.some(d=>d.boss));
});

function hunt() {
  const r=arena();
  r.schedule=[];
  r.time=780;
  r.nextEvent=Infinity;
  events.tick(r,0.01);
  assert.equal(r.state,'event');
  assert.equal(r.event.type,'hunt');
  return r;
}

test('the Pale Hunt is optional, offered once, and cannot interrupt a boss',()=>{
  const r=hunt();
  assert.ok(events.choose(r,1));
  events.tick(r,0.01);
  assert.equal(r.event,null);
  assert.equal(r.enemies.length,0);
  assert.equal(r.player.hp,100);
  const delayed=arena();
  delayed.time=780;
  delayed.boss={};
  events.tick(delayed,1);
  assert.ok(['shrine','merchant'].includes(delayed.event.type));
  events.choose(delayed,delayed.event.choices.length-1);
  events.tick(delayed,1);
  assert.equal(delayed.event,null);
  delayed.boss=null;
  events.tick(delayed,1);
  assert.equal(delayed.event.type,'hunt');
});

test('winning the hunt unlocks one legendary chest and restores healing',()=>{
  const r=hunt();
  r.player.hp=50;
  events.choose(r,0);
  assert.equal(r.event.remaining,45);
  assert.equal(r.enemies.length,3);
  assert.ok(r.enemies.every(e=>e.elite && e.hunter));
  r.heal(40);
  assert.equal(r.player.hp,50);
  r.hit(r.spawn(0,60,0),1000);
  assert.equal(r.event.kills,0);
  for(const e of r.enemies) if(e.hunter) r.hit(e,10000);
  assert.equal(r.event,null);
  assert.equal(r.drops.filter(d=>d.boss).length,1);
  const normal=r.dashTime;
  r.collect(0.2);
  assert.equal(r.state,'reward');
  assert.equal(r.reward.legend,events.huntRelic);
  assert.equal(r.legendary[events.huntRelic],1);
  r.acceptReward();
  r.dash(1,0);
  assert.equal(r.player.recovery,normal*0.6);
  r.heal(20);
  assert.equal(r.player.hp,70);
});

test('the hunt times out cleanly and leaves the ordinary horde alive',()=>{
  const r=hunt();
  events.choose(r,0);
  const other=r.spawn(0,65,65);
  r.pull={owner:r.enemies[1],remaining:0.2};
  events.tick(r,45);
  assert.equal(r.event,null);
  assert.equal(r.pull,null);
  assert.deepEqual(r.enemies,[other]);
  assert.equal(r.drops.length,0);
  r.player.hp=50;
  r.heal(40);
  assert.equal(r.player.hp,90);
});

test('darkness holds a fixed center, confines dashes and lifts after the King',()=>{
  const r=arena();
  r.schedule=[];
  r.nextEvent=r.nextBand=r.nextElite=Infinity;
  r.player.x=370;
  r.player.y=260;
  const chest=r.drop({x:780,y:200},13);
  chest.boss=true;
  r.time=840;
  journey.tick(r,0);
  assert.equal(r.ring.radius,330);
  r.time=870;
  journey.tick(r,0);
  assert.equal(r.ring.radius,235);
  r.player.x=370+235;
  r.dash(1,0);
  r.update(0.1,1,0);
  assert.ok(r.player.x<=370+r.ring.radius);
  assert.equal(r.ring.x,370);
  assert.ok(Math.hypot(chest.x-370,chest.y-260)<r.ring.radius);
  r.time=900;
  r.update(0.01);
  assert.equal(r.ring.radius,140);
  assert.equal(r.boss.kind,5);
  assert.ok(Math.hypot(r.boss.x-370,r.boss.y-260)<140);
  r.boss.intro=0;
  r.hit(r.boss,1e6);
  assert.equal(r.ring,null);
  journey.tick(r,0.1);
  assert.equal(r.ring,null);
});

test('potion drops have a shared cooldown, with no extra magnets on blocked rolls',()=>{
  for(const [mode,time,gap] of [['quick',200,12],['standard',75,12],
    ['standard',300,20],['standard',600,30]]) {
    const r=arena(mode);
    r.random=()=>0.99;
    r.time=time;
    const kill=()=>r.hit(r.spawn(0,20,20),120);
    kill();
    r.time=time+gap-0.1;
    kill();
    assert.equal(r.drops.filter(d=>d.id===12).length,1);
    assert.ok(!r.drops.some(d=>d.id===11));
    r.time=time+gap;
    kill();
    assert.equal(r.drops.filter(d=>d.id===12).length,2);
  }
});

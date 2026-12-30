'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');

test('the 10:00 trade cannot pause before the gold armor and fire terrain appear',()=>{
  const r=new Run(undefined,()=>0.5);
  r.enemies=[];r.items.fill(0);r.schedule=[];
  r.spawnDelay=r.nextRush=r.nextElite=r.nextBoss=r.nextBand=Infinity;
  r.player.inv=1000;
  r.nextEvent=600;
  r.eventQueue=['merchant'];
  const skeleton=r.spawn(0,120,0);
  skeleton.speed=0;
  for(let i=0;i<600*60-1;i++) r.update(1/60);
  assert.equal(r.state,'play');
  assert.equal(skeleton.armor,1);
  assert.equal(r.terrain,'blight');
  r.update(1/60);
  assert.equal(r.state,'event');
  assert.equal(r.time,600);
  assert.equal(skeleton.armor,2);
  assert.equal(r.terrain,'fire');
});

test('both armor tiers apply once to living troops and later spawns without upgrading bosses',()=>{
  for(const mode of ['standard','quick']) {
    const r=new Run(undefined,()=>0.5,mode);
    r.schedule=[];r.enemies=[];
    r.nextElite=r.nextBoss=r.nextRush=r.spawnDelay=r.nextBand=Infinity;
    r.time=299.9;
    const kinds=[0,1,2,3,4,6,7,8,9];
    const troops=kinds.map(kind=>r.spawn(kind,70,0));
    const before=troops.map(e=>({...e}));
    const king=r.spawn(5,150,0);
    troops[0].hp=Math.floor(troops[0].max/2);
    const dead=r.spawn(6,40,0);
    dead.hp=0;
    for(const tier of [1,2]) {
      r.time=tier*300;
      r.waves(0.01);
      r.waves(0.01);
      assert.equal(king.armor,undefined);
      assert.equal(dead.hp,0);
      assert.ok(Math.abs(troops[0].hp/troops[0].max-0.5)<0.04);
      troops.forEach((e,i)=>{
        assert.equal(e.row,24+(tier-1)*9+i);
        assert.equal(e.damage,before[i].damage+2*tier);
        assert.ok(e.max>before[i].max);
        assert.equal(e.speed,before[i].speed*(tier===1?1:1.08));
        assert.equal(r.spawn(e.kind,100,0).row,e.row);
      });
    }
    r.hurt(1000,troops[5]);
    assert.equal(r.report.death,'Gilded dire wolf');
  }
});

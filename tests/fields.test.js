'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');

for(const id of [1,2]) {
  test('evolution '+id+' makes a single field per shot even when side shots miss',()=>{
    const r=new Run(undefined,()=>0.5);
    r.items.fill(0);
    r.items[id]=5;
    r.evolved[id]=true;
    r.enemies=[];
    r.spawn(9,135,0);
    r.attack(1/60);
    for(let i=0;i<110;i++) r.advanceShots(1/60);
    assert.equal(r.fields.length,3);
    assert.ok(r.fields.every(f=>f.weapon===id&&f.x>85&&f.x<170));
    assert.equal(r.zones.length,0);
  });

  test('evolution '+id+' hurts late arrivals for six ticks, credits damage and spares the knight',()=>{
    const r=new Run(undefined,()=>0.5);
    r.enemies=[];
    r.items.fill(0);
    r.nextBand=r.nextElite=r.nextRush=r.spawnDelay=Infinity;
    const origin={x:0,y:0};
    for(let j=0;j<2;j++) r.burst({type:id-1,damage:100,rank:5,evolved:true},origin);
    const e=r.spawn(9,35,0);
    e.speed=0;
    e.hp=e.max=500;
    const outside=r.spawn(9,90,0);
    outside.speed=0;
    r.state='draft';r.update(1);
    assert.equal(r.fields[0].remaining,3);
    r.state='play';
    for(let i=0;i<180;i++) r.update(1/60);
    assert.equal(r.fields.length,0);
    assert.equal(r.player.hp,100);
    assert.equal(r.report.damage[id],6*(id===1?15:22));
    assert.equal(e.max-e.hp,r.report.damage[id]);
    assert.equal(e.slow>0,id===1);
    assert.equal(outside.hp,outside.max);
  });
}
test('ordinary attacks never leave elemental fields',()=>{
  const r=new Run();
  r.enemies=[];r.spawn(9,40,0);
  for(const type of [0,1]) r.projectile(r.player,0,200,type,30);
  r.advanceShots(0.2);
  assert.deepEqual(r.fields,[]);
});

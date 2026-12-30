'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run,weapons}=require('../js/run.js');
const expedition=require('../js/expedition.js');
const bosses=require('../js/bosses.js');
const events=require('../js/events.js');

function arena(mode='standard') {
  const r=new Run(undefined,()=>0.2,mode);
  r.enemies=[];
  r.critChance=0;
  r.nextBand=r.nextRush=r.nextElite=r.spawnDelay=r.nextEvent=Infinity;
  return r;
}
function site(r,type,x=0) {
  const s={type,x,y:0,used:false,found:type!=='stone'};
  r.sites.push(s);
  return s;
}

test('chapel defends for 20 live seconds inside, leaves a grace period and grants one blessing',()=>{
  const r=arena(),s=site(r,'chapel');
  r.player.hp=67;
  assert.ok(expedition.use(r,s));
  r.nextEvent=1;
  r.time=10;
  events.tick(r,1);
  assert.ok(['merchant','shrine'].includes(r.event.type));
  events.choose(r,r.event.choices.length-1);
  expedition.tick(r,10);
  r.player.x=125;
  expedition.tick(r,3);
  assert.equal(r.trial.remaining,10);
  expedition.tick(r,1);
  assert.equal(r.trial,null);
  assert.ok(!s.used&&!r.blessed);
  r.player.x=0;
  assert.ok(expedition.use(r,s));
  for(let i=0;i<1199;i++) expedition.tick(r,1/60);
  assert.ok(!r.blessed);
  expedition.tick(r,1/60);
  assert.equal(r.trial,null);
  assert.equal(r.player.hp,97);
  assert.equal(r.souls,10);
  assert.ok(!expedition.use(r,s));
  r.player.inv=0;
  r.hurt(30);
  assert.equal(r.player.hp,70);
});

test('long trials yield to scheduled bosses and the Pale Hunt',()=>{
  const r=arena('quick'),s=site(r,'bell');
  r.time=65;
  assert.ok(!expedition.use(r,s));
  assert.equal(s.used,false);
  r.time=20;
  events.start(r,'blood');
  assert.ok(!expedition.use(r,s));
  const standard=arena(),chapel=site(standard,'chapel');
  standard.schedule=[];
  standard.time=740;
  expedition.use(standard,chapel);
  standard.time=780;
  expedition.tick(standard,0.1);
  events.tick(standard,0.1);
  assert.equal(standard.trial,null);
  assert.equal(standard.event.type,'hunt');
});

test('bell sends all 60 foes, counts only its own kills and pays out once',()=>{
  const r=arena(),s=site(r,'bell');
  assert.ok(expedition.use(r,s));
  r.hit(r.spawn(0,30,0),100);
  assert.equal(r.trial.kills,0);
  for(let i=0;i<5;i++) {
    expedition.tick(r,2);
    for(const e of r.enemies) if(e.hp>0) r.hit(e,9999);
  }
  assert.equal(r.enemies.filter(e=>e.bell).length,60);
  assert.equal(r.trial,null);
  assert.equal(r.drops.filter(d=>d.boss).length,1);
  assert.equal(r.report.bonus,10);
  assert.ok(!expedition.use(r,s));
  const failed=arena();
  expedition.use(failed,site(failed,'bell'));
  expedition.tick(failed,30);
  assert.equal(failed.trial,null);
  assert.equal(failed.souls,0);
});

test('forge requires an owned weapon and offers mastery at cap, altar caps health once',()=>{
  const r=arena(),s=site(r,'forge',100);
  r.items[6]=1;
  assert.ok(!expedition.use(r,s,0));
  r.player.x=22;
  assert.ok(!expedition.use(r,s,6));
  assert.ok(!expedition.use(r,s,1));
  assert.ok(expedition.use(r,s,0));
  assert.equal(r.items[0],2);
  assert.ok(!expedition.use(r,s,0));
  r.items[1]=5;
  assert.ok(expedition.use(r,site(r,'forge'),1));
  assert.equal(r.items[1],5);
  assert.equal(r.mastery[1],1);
  const altar=site(r,'altar');
  assert.ok(expedition.use(r,altar));
  assert.ok(!expedition.use(r,altar));
  assert.equal(r.player.max,80);
  assert.equal(r.player.hp,80);
  assert.equal(r.power,1.25);
  assert.equal(r.report.taken,0);
});

test('the crypt grants its rare relic through the guardian chest, not a roaming one',()=>{
  const r=arena(),s=site(r,'crypt');
  assert.ok(expedition.use(r,s));
  const guardian=r.enemies[0];
  r.hit(guardian,9999);
  const chest=r.drops.find(d=>d.boss);
  assert.ok(chest.rare&&!r.gravesilver);
  r.openBossChest(chest);
  assert.ok(r.gravesilver&&r.reward.rare);
  r.acceptReward();
  assert.equal(r.report.minis[guardian.mini.name],1);
  assert.ok(!expedition.use(r,s));
  const other=expedition.summonMini(r,45,0);
  r.attack(1/60);
  assert.equal(r.cool[0],(0.68-0.054*r.items[0])*0.88);
  r.hit(other,9999);
  assert.ok(!r.drops.find(d=>d.boss).rare);
});

test('the three roaming minibosses rotate, lock their warnings, then charge, blast and fire',()=>{
  const r=arena('quick');
  r.schedule=[]; // Isolate the rotation from the 90-second Lich.
  for(let i=0;i<3;i++) {
    r.time=r.nextElite=35+i*41;
    r.waves(0.01);
    const e=r.enemies[0];
    assert.equal(e.mini,expedition.minibosses[i]);
    Object.assign(e,{x:105,y:0,next:0});
    r.advanceEnemies(0.01);
    assert.equal(e.marks.length,[1,3,7][i]);
    assert.equal(r.player.hp,100);
    r.advanceEnemies(e.cast);
    if(i===0) {
      assert.equal(e.charge,0.5);
      r.advanceEnemies(0.1);
      assert.ok(e.x<75);
    }
    if(i===1) assert.ok(r.player.hp<100);
    if(i===2) assert.ok(r.shots.length===7&&r.shots.every(s=>s.cause==='Mourning Siren'));
    r.player.hp=100;
    r.enemies=[];
  }
});

test('three unique monuments summon a three-phase Seraph without consuming a scheduled boss',()=>{
  const r=arena();
  const stones=[site(r,'stone'),site(r,'stone'),site(r,'stone',500)];
  expedition.tick(r,0.1);
  assert.deepEqual(stones.map(s=>s.found),[true,true,false]);
  assert.ok(expedition.use(r,stones[0]));
  assert.ok(!expedition.use(r,stones[0]));
  assert.ok(expedition.use(r,stones[1]));
  assert.equal(r.boss,null);
  r.player.x=500;
  r.time=220;
  assert.ok(!expedition.use(r,stones[2]));
  assert.equal(r.stones,2);
  r.time=100;
  assert.ok(expedition.use(r,stones[2]));
  const b=r.boss;
  assert.equal(b.kind,expedition.secret);
  b.intro=0;
  for(let i=1;i<=3;i++) {
    if(b.guard>0) bosses.move(r,b,b.guard);
    bosses.move(r,b,b.next);
    assert.equal(b.phase,i);
    assert.equal(b.spell,['Fallen stars','Wing blades','Black halo'][i-1]);
    bosses.move(r,b,b.cast);
    r.hit(b,Math.ceil(b.max*0.36));
  }
  assert.equal(r.state,'slain');
  r.update(2);
  assert.equal(r.state,'play');
  assert.equal(r.report.bosses['Hollow Seraph'],1);
  assert.equal(r.souls,50);
  r.openBossChest(r.drops.find(d=>d.boss));
  assert.equal(r.legendary[22],1);
  r.acceptReward();
  r.time=240;
  r.waves(0.01);
  assert.equal(r.boss.kind,10);
});

test('all ten evolved weapons credit only their own attacks, including delayed damage',()=>{
  for(const id of weapons) {
    const r=arena();
    r.items.fill(0);
    r.items[id]=5;
    r.evolved[id]=true;
    const e=r.spawn(3,64,0);
    e.hp=e.max=10000;
    r.attack(1/60);
    for(let i=0;i<100;i++) {
      r.advanceShots(1/60);
      r.advanceBlasts(1/60);
    }
    assert.ok(r.report.damage[id]>0,'missing weapon '+id);
    assert.equal(r.report.damage[id],10000-e.hp);
    assert.equal(r.report.damage.reduce((a,b)=>a+b),10000-e.hp);
  }
});

test('report excludes overkill, overheal, blocks and counts revival before the true cause of death',()=>{
  const r=arena();
  r.critChance=1;
  r.attack(0.01);
  const foe=r.spawn(0,30,0);
  r.attack(0.01);
  assert.equal(r.report.damage[0],foe.max);
  assert.equal(r.report.critical,46);
  r.player.inv=0;
  r.hurt(11);
  r.hurt(99);
  r.heal(40);
  assert.equal(r.report.taken,11);
  assert.equal(r.report.healed,11);
  r.revives=1;
  r.player.inv=0;
  r.hurt(500);
  assert.equal(r.report.death,'');
  assert.equal(r.report.healed,61);
  r.player.inv=0;
  r.projectile({x:0,y:0,kind:4},0,15,2,100);
  r.advanceShots(0.01);
  assert.equal(r.report.death,'Grave mage');
  assert.equal(r.report.taken,161);
});

test('returning to results and Endless only bank new earnings and new starter unlocks',()=>{
  const r=arena(),profile={souls:48,starters:[0]};
  r.kills=50;
  r.gravesilver=true;
  r.settle(profile);
  r.settle(profile);
  assert.equal(profile.souls,50);
  assert.deepEqual(r.report.unlocks,['Frost lance','Cinder orb']);
  r.report.bosses['Hollow Seraph']=1;
  r.report.bonus+=50;
  r.settle(profile);
  assert.equal(profile.souls,100);
  assert.deepEqual(profile.starters,[0,1,2,3]);
  const other=arena();
  other.settle(profile);
  assert.deepEqual(other.report.unlocks,[]);
});

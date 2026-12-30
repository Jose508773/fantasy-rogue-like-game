'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {inflateSync}=require('node:zlib');
const {Run}=require('../js/run.js');

const sheet=fs.readFileSync(require.resolve('../assets/weapons.png'));
const source=fs.readFileSync(require.resolve('../js/weapon-art.js'),'utf8');
const art=vm.runInNewContext(source+'\nWeaponArt');

test('every weapon clip has twelve distinct frames in the shipped atlas',()=>{
  const width=sheet.readUInt32BE(16),height=sheet.readUInt32BE(20);
  const clips=Object.values(art.clips);
  assert.equal(width,128*12);
  assert.equal(height,128*clips.length);
  assert.deepEqual(clips.map(c=>c.row).sort((a,b)=>a-b),clips.map((_,i)=>i));
  // The sprite compiler writes a single IDAT with unfiltered RGBA rows.
  const data=inflateSync(sheet.subarray(41,41+sheet.readUInt32BE(33)));
  const stride=width*4+1;
  for(const {row} of clips) {
    const frames=new Set();
    for(let x=0;x<12;x++) {
      const pixels=[];
      for(let y=0;y<128;y++) {
        const start=(row*128+y)*stride+1+x*512;
        pixels.push(data.subarray(start,start+512));
      }
      frames.add(Buffer.concat(pixels).toString('latin1'));
    }
    assert.equal(frames.size,12,'row '+row);
  }
});

function scene(id,evolved) {
  const r=new Run(undefined,()=>0.5);
  r.enemies=[];
  r.items.fill(0);
  r.items[id]=5;
  r.evolved[id]=evolved;
  r.spawn(9,55,0);
  r.attack(1/60);
  return r;
}

test('Duskblade and Blood cleaver retain their aim, reach and paused animation time',()=>{
  for(const evo of [false,true]) {
    const r=scene(0,evo);
    const fx=r.fx.find(f=>f.art);
    assert.equal(fx.art,evo?'cleaver':'duskblade');
    assert.equal(fx.radius,evo?94:83);
    assert.equal(fx.angle,0);
    r.state='draft';r.update(1);
    assert.equal(fx.age,0);
    r.state='play';r.update(0.12,1,0);
    assert.ok(r.player.x>fx.x);
    assert.ok(fx.age>0);
    r.decay(0.2);
    assert.ok(!r.fx.includes(fx));
  }
});

test('Soul Reaper impacts stay at the hit and Death Halo adds a reverse sweep',()=>{
  for(const evo of [false,true]) {
    const r=scene(3,evo);
    const blades=r.blades();
    assert.equal(blades.length,evo?10:5);
    assert.equal(blades.filter(b=>b.sign<0).length,evo?5:0);
    const cut=r.fx.find(f=>f.art==='soulCut');
    assert.equal(cut.x,55);
    r.update(0.05,1,0);
    assert.equal(cut.x,55);
    assert.ok(r.blades()[0].y>blades[0].y);
  }
});

test('Skybreaker chains keep both strike points fixed through knockback',()=>{
  for(const evo of [false,true]) {
    const r=scene(4,evo);
    assert.equal(r.fx[0].art,evo?'breaker':'storm');
    r.enemies=[];r.fx=[];r.cool[4]=0;r.items[4]=1;
    for(const x of [40,70,99])r.spawn(9,x,0);
    r.attack(1/60);
    const link=r.fx.find(f=>f.art==='chain');
    assert.equal(!!link,evo);
    r.advanceEnemies(0.1);
    if(evo) assert.deepEqual([link.x,link.y,link.toX,link.toY],[40,0,99,0]);
  }
});

test('Plague Bloom stays on the original ground for exactly three later blossoms',()=>{
  for(const evo of [false,true]) {
    const r=scene(5,evo);
    assert.equal(r.fx[0].art,evo?'plague':'blight');
    r.player.x=200;
    for(let i=1;i<=3;i++) {
      r.advanceBlasts(0.41);
      const blooms=r.fx.filter(f=>f.art==='plague');
      assert.equal(blooms.length,evo?i+1:0);
      if(evo)assert.ok(blooms.slice(1).every(f=>f.x===0&&f.radius===83));
    }
  }
});

test('Briar impacts scatter leaves and only piercing volleys leave a thorn snare',()=>{
  for(const evo of [false,true]) {
    const r=scene(12,evo);
    for(let i=0;i<12;i++) r.advanceShots(1/60);
    const hits=r.fx.filter(f=>f.art);
    assert.ok(hits.length>0);
    assert.ok(hits.every(f=>f.art===(evo?'snare':'leaves')));
    assert.equal(r.enemies[0].slow>0,evo);
  }
});

test('Rune Axe and Titan Maul land at their original marks before any aftershocks',()=>{
  for(const evo of [false,true]) {
    const r=scene(13,evo);
    r.enemies[0].x=120;
    r.advanceBlasts(0.25);
    assert.equal(r.fx.length,0);
    r.advanceBlasts(0.02);
    assert.equal(r.fx[0].art,evo?'crater':'split');
    assert.equal(r.fx[0].x,55);
    r.advanceBlasts(0.18);
    assert.equal(r.fx.filter(f=>f.art).length,evo?2:1);
    r.advanceBlasts(0.25);
    const shocks=r.fx.filter(f=>f.art==='aftershock');
    assert.deepEqual(shocks.map(f=>f.radius),evo?[68,68]:[]);
    assert.equal(r.pending.length,0);
  }
});

test('Moon Disc catches have no area damage and each returning Eclipse detonates once',()=>{
  for(const evo of [false,true]) {
    const r=scene(14,evo);
    r.enemies=[];
    for(let i=0;i<34;i++)r.advanceShots(1/60);
    assert.equal(r.shots.length,evo?2:1);
    assert.ok(r.shots.every(s=>s.returning));
    const atCatch=r.spawn(9,0,41);
    const hp=atCatch.hp;
    for(let i=0;i<40;i++)r.advanceShots(1/60);
    assert.equal(r.shots.length,0);
    const fx=r.fx.filter(f=>f.art);
    assert.deepEqual(fx.map(f=>f.art),evo?['eclipse','eclipse']:['lunar']);
    assert.equal(atCatch.hp<hp,evo);
    assert.ok(fx.every(f=>f.radius===(evo?60:24)));
  }
});

test('Sun Bell and Dawn Choir waves keep their original center and match each pulse radius',()=>{
  for(const evo of [false,true]) {
    const r=scene(15,evo);
    r.player.x+=150;
    r.advanceBlasts(0.36);
    assert.equal(r.fx.filter(f=>f.art).length,1);
    r.advanceBlasts(0.02);
    assert.equal(r.fx.filter(f=>f.art).length,evo?2:1);
    r.advanceBlasts(0.37);
    const waves=r.fx.filter(f=>f.art);
    assert.ok(waves.every(f=>f.art===(evo?'choir':'sunBell')&&f.x===0&&f.y===0));
    assert.deepEqual(waves.map(f=>f.radius),evo?[106,123,140]:[106]);
  }
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {inflateSync}=require('node:zlib');
const {Run}=require('../js/run.js');
const art=require('../js/foe-art.js');

const sheet=fs.readFileSync(require.resolve('../assets/monsters.png'));
const data=inflateSync(sheet.subarray(41,41+sheet.readUInt32BE(33)));
const width=sheet.readUInt32BE(16);

test('each monster, including both armor tiers, owns a complete row',()=>{
  assert.equal(width,80*30);
  assert.equal(sheet.readUInt32BE(20),art.rows*80);
  for(let row=0;row<art.rows;row++) {
    const frames=new Set();
    for(let frame=0;frame<30;frame++) {
      const pixels=[];
      for(let j=0;j<80;j++) {
        const start=(row*80+j)*(width*4+1)+1+frame*320;
        pixels.push(data.subarray(start,start+320));
      }
      const cell=Buffer.concat(pixels);
      assert.ok(cell.some(v=>v>0),'empty '+row+'/'+frame);
      frames.add(cell.toString('latin1'));
    }
    assert.ok(frames.size>=26,'too few poses for row '+row+' / '+frames.size);
  }
});

function arena(kind,x=90,tier=0) {
  const r=new Run(undefined,()=>0.5);
  r.items.fill(0); r.enemies=[]; r.time=tier*300;
  r.player.inv=5;
  const e=r.spawn(kind,x,0);
  return {r,e};
}

for(const kind of [0,3,9,1,6,7,2]) test('melee foe '+kind+' anticipates, strikes, freezes and leaves its original armor',()=>{
  for(const tier of [0,1,2]) {
    const {r,e}=arena(kind,90,tier);
    const frame=()=>art.frame(e,r.time-r.frozenTime);
    assert.ok(frame()<6);
    e.x=e.r+12;
    r.advanceEnemies(1/60);
    assert.ok(frame()>=6&&frame()<11);
    e.x=e.r+4;
    r.advanceEnemies(1/60);
    assert.equal(frame(),11);
    r.freeze=1;r.advanceEnemies(0.1);
    assert.equal(frame(),11);
    r.freeze=0;r.advanceEnemies(0.12);
    assert.ok(frame()>11&&frame()<18);
    r.hit(e,1e6);
    const body=r.corpses[0];
    assert.equal(body.armor||0,tier);
    assert.equal(body.kind,kind);
    assert.equal(body.canRaise,true);
    r.decay(3.1);
    assert.equal(r.corpses.length,0);
  }
});

test('a wolf crouches through its windup and extends its paws along the marked lane',()=>{
  const {r,e}=arena(6,90);
  e.next=0;
  r.advanceEnemies(1/60);
  assert.equal(art.frame(e,0),6);
  r.advanceEnemies(0.30);
  assert.equal(art.frame(e,0),9);
  r.advanceEnemies(0.1);
  assert.equal(art.frame(e,0),11);
  r.advanceEnemies(0.2);
  assert.equal(art.frame(e,0),14);
});

for(const kind of [4,8]) test('ranged foe '+kind+' gathers light and releases exactly on its volley',()=>{
  const {r,e}=arena(kind,128);
  e.next=0.4;
  r.advanceEnemies(0.1);
  assert.ok(art.frame(e,0)>=6&&art.frame(e,0)<11);
  r.advanceEnemies(0.31);
  assert.equal(r.shots.length,kind===4?1:3);
  assert.equal(art.frame(e,0),11);
  r.freeze=1; r.advanceEnemies(0.2);
  assert.equal(art.frame(e,0),11);
  r.freeze=0; r.advanceEnemies(0.4);
  assert.ok(art.frame(e,0)<6);
});

for(const kind of [13,15]) test('specialist '+kind+' draws back, holds its lane and releases with the shot',()=>{
  const {r,e}=arena(kind,110);
  e.next=0;
  r.advanceEnemies(1/60);
  assert.equal(art.frame(e,0),6);
  r.advanceEnemies(e.lane.duration*0.91);
  assert.equal(art.frame(e,0),10);
  r.advanceEnemies(0.25);
  assert.equal(art.frame(e,0),11);
  assert.equal(r.shots[0].caster,kind);
});

test('Shield Knight braces and keeps the shield aligned on a blocked hit',()=>{
  const {r,e}=arena(17);
  const hp=e.hp;
  r.hit(e,12);
  assert.equal(art.frame(e,0),11);
  assert.equal(e.hp,hp);
  r.advanceEnemies(0.2);
  assert.equal(art.frame(e,0),15);
});

test('raising bodies, weaving beams and bursting into poison retain their timing',()=>{
  for(const k of [14,18]) {
    const {r,e}=arena(k,120);
    const minion=r.spawn(0,68,0);
    if(k===14) r.hit(minion,1e6);
    else r.spawn(3,128,28);
    e.next=0;
    r.advanceEnemies(1/60);
    assert.equal(art.frame(e,0),6);
    for(let i=0;i<52;i++) r.advanceEnemies(1/60);
    assert.ok(art.frame(e,0)>=11);
    if(k===14) assert.ok(r.enemies.some(b=>b.raised));
    else assert.ok(e.link.warmup<=0);
  }
  const {r,e}=arena(16,12);
  r.advanceEnemies(1/60);
  assert.equal(art.frame(e,0),11);
  r.hit(e,1e6);
  assert.equal(r.zones[0].wait,art.styles[16].death);
});

for(const kind of [19,20,21]) test('miniboss '+kind+' holds its cast and releases on its actual attack',()=>{
  const {r}=arena(0);
  r.enemies=[];
  r.miniIndex=kind-19;
  const e=require('../js/expedition.js').summonMini(r,100,0,true);
  e.next=0;
  r.advanceEnemies(1/60);
  assert.equal(art.frame(e,0),6);
  r.advanceEnemies(e.castTime*0.9);
  assert.equal(art.frame(e,0),10);
  r.advanceEnemies(0.14);
  assert.equal(art.frame(e,0),11);
  if(kind===19)assert.equal(e.charge,0.5);
  if(kind===20)assert.deepEqual(r.fx.filter(f=>f.web).map(f=>f.web),[34,34,34]);
  if(kind===21)assert.equal(r.shots.length,7);
  r.hit(e,1e6);
  assert.equal(r.corpses[0].canRaise,false);
  assert.ok(r.drops.some(d=>d.rare));
});

test('the treasure goblin scatters cosmetic coins on hit but cannot harm or be raised',()=>{
  const {r,e}=arena(12,3);
  e.goblin=true;
  r.player.inv=0;
  r.advanceEnemies(1/60);
  r.hit(e,1);
  assert.equal(art.frame(e,0),11);
  assert.equal(r.player.hp,r.player.max);
  assert.equal(r.drops.length,0);
  r.hit(e,1e6);
  assert.equal(r.corpses[0].canRaise,false);
});

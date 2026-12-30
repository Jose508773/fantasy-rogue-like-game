'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {Run}=require('../js/run.js');

test('all nine hostile shot types keep their own flight art when frozen',()=>{
  const bolts=fs.readFileSync(require.resolve('../assets/bolts.png'));
  assert.equal(bolts.readUInt32BE(16),12*64);
  assert.equal(bolts.readUInt32BE(20),9*64);
  const gfx={save(){},restore(){},translate(){},rotate(){},drawImage(img,x,y) {
    assert.equal(img,bolts);
    this.frame=x/64;this.row=y/64;
  }};
  const art=vm.runInNewContext(fs.readFileSync(require.resolve('../js/danger-art.js'),'utf8')+
    '\nDangerArt',{gfx,assets:{bolts}});
  const r=new Run();
  const kinds=[4,8,10,11,5,21,22,13,15];
  kinds.forEach((kind,row)=>{
    const s=r.projectile({kind,x:120,y:0},0,90,2,18);
    r.freeze=0;r.advanceShots(0.125);
    art.missile(s);
    assert.equal(gfx.row,row);
    assert.equal(gfx.frame,3);
    r.freeze=1;r.advanceShots(0.06);
    art.missile(s);
    assert.equal(gfx.frame,3);
    assert.equal(s.x,131.25);
  });
});

'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {Run}=require('../js/run.js');

for(const [spell,type,offset] of [['fire',1,0],['ice',0,32]])
test(spell+' matches live time through impact, two cycles and decay',()=>{
  const fields=fs.readFileSync(require.resolve('../assets/fields.png'));
  assert.equal(fields.readUInt32BE(16),8*128);
  assert.equal(fields.readUInt32BE(20),8*128);
  let tile;
  const gfx={save(){},restore(){},drawImage(img,x,y,w,h) {
    assert.equal(img,fields);
    assert.equal(w,128);
    assert.equal(h,128);
    tile=(y/128)*8+x/128;
  }};
  const art=vm.runInNewContext(fs.readFileSync(require.resolve('../js/danger-art.js'),'utf8')+
    '\nDangerArt',{gfx,assets:{fields}});
  const r=new Run();
  r.enemies=[];
  r.burst({type,rank:5,evolved:true,damage:100},r.player);
  for(let frame=0;frame<180;frame++) {
    tile=null;
    art.floor(r);
    const tick=Math.floor(frame*16/60);
    assert.equal(tile,offset+(tick<24?tick:tick-16));
    assert.ok(gfx.globalAlpha>0&&gfx.globalAlpha<=1);
    r.advanceFields(1/60);
  }
  tile=null;
  art.floor(r);
  assert.equal(tile,null);
});

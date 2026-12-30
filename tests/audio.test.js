'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('music follows full live minutes across mute, pause, endless and retry',()=>{
  const score={src:'battle',paused:true,currentTime:0,dataset:{tracks:'lanterns glacier embers eclipse'},
    getAttribute(){return this.src;}, pause(){this.paused=true;}, async play(){this.paused=false;}};
  const context={window:{},document:{querySelector:()=>score}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/audio.js'),'utf8'),context);
  const audio=context.window.AudioFX;
  audio.restart();
  audio.follow(59.98);
  assert.equal(score.src,'battle');
  for(const [i,name] of ['lanterns','glacier','embers','eclipse','battle','lanterns'].entries()){
    audio.follow(60*(i+1));
    assert.equal(score.src,name);
    audio.music(false);
    assert.ok(score.paused);
    audio.music(true);
    assert.ok(!score.paused);
  }
  audio.mute(true);
  audio.follow(447);
  assert.equal(score.src,'glacier');
  assert.ok(score.paused);
  audio.mute(false);
  assert.equal(score.currentTime,27);
  audio.restart();
  assert.equal(score.src,'battle');
  assert.equal(score.currentTime,0);
});

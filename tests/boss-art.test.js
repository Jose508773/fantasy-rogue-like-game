'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');
const bosses=require('../js/bosses.js');
const fs=require('node:fs');
const vm=require('node:vm');

test('boss poses, spell effects and fragments stay inside the original sprite cells',()=>{
  const sheet=fs.readFileSync(require.resolve('../assets/bosses.png'));
  const width=sheet.readUInt32BE(16),height=sheet.readUInt32BE(20);
  const flash={getContext:()=>c};
  const scope={window:{},assets:{bosses:sheet},document:{createElement:()=>flash}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/boss-art.js'),'utf8'),scope);
  const art=scope.window.BossArt;
  const rows=new Set();
  let depth=0;
  const c={
    save(){depth++;},restore(){depth--;},scale(){},translate(){},rotate(){},
    globalAlpha:1,fillRect(){},canvas:flash,
    createRadialGradient(){return {addColorStop(){}};},
    drawImage(image,x,y,w,h,...target) {
      if(image===flash) return;
      assert.equal(image,sheet);
      assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height);
      assert.ok(target.every(Number.isFinite));
      rows.add(Math.floor(y/128));
    }
  };
  for(const kind of [10,11,5,22]) {
    const r=new Run();
    bosses.spawn(r,kind);
    const e=r.boss;
    e.intro=0;e.x=110;e.y=0;r.player.inv=120;
    for(const phase of [1,3]) {
      e.phase=phase;
      for(let n=0;n<3;n++) {
        e.charge=0;e.next=0;e.x=110;e.y=0;
        for(let i=0;i<80;i++) {
          bosses.move(r,e,0.02);
          art.draw(c,e,i*0.02);
          assert.equal(depth,0);
        }
      }
    }
    for(let i=0;i<31;i++) art.death(c,e,i/30,i/30);
    assert.equal(depth,0);
  }
  for(let row=15;row<=26;row++)assert.ok(rows.has(row),'missing boss animation '+row);
});

for(const kind of [10,11,5,22]) {
  test(bosses.list[kind].name+' preserves all three telegraphs through release, freeze and death',()=>{
    for(const phase of [1,2,3]) {
      const r=new Run(undefined,()=>0.5);
      r.enemies=[];r.items.fill(0);
      bosses.spawn(r,kind);
      const b=r.boss;
      b.phase=phase;b.intro=0;r.player.inv=200;
      const spells=new Set();
      for(let step=0;step<3;step++) {
        b.x=-120;b.y=0;b.next=0;b.charge=0;
        bosses.move(r,b,1/60);
        spells.add(b.spell);
        const marks=structuredClone(b.marks);
        const hp=b.hp;
        bosses.move(r,b,b.castTime+0.001);
        assert.deepEqual(b.trace,marks);
        assert.equal(b.marks.length,0);
        r.freeze=0.5;
        r.advanceEnemies(0.1);
        assert.equal(b.strike,0.35);
        assert.equal(b.hp,hp);
        r.freeze=0;
        bosses.move(r,b,0.36);
        assert.equal(b.strike,0);
        assert.equal(b.trace,null);
      }
      assert.equal(spells.size,3);
      r.hit(b,1e7);
      assert.equal(r.state,'slain');
      r.update(1);
      assert.equal(r.dying.enemy,b);
      r.update(0.46);
      assert.equal(r.dying,null);
      assert.equal(r.state,kind===5?'won':'play');
    }
  });
}

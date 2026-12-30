'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run}=require('../js/run.js');
const bosses=require('../js/bosses.js');

for(const kind of [10,11,5]) {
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

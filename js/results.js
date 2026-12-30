'use strict';

const Results=(()=>{
  const count=book=>Object.values(book).reduce((n,k)=>n+k,0);
  const format=n=>n.toLocaleString('en-US');
  function summary() {
    const won=view==='won', log=run.report;
    const title=won?'VICTORY':view==='retired'?'RUN ENDED':'YOU FELL';
    const sub=log.death?'Felled by '+log.death:won?'The Spire King has fallen.':'You left the graveyard.';
    const w=Math.min(W-22,417),{x,y}=modal(w,386,title,sub);
    const cx=Math.round(W/2);
    stats(y+84);
    const rows=[
      ['Damage taken',log.taken,'HP restored',log.healed],
      ['Highest crit',log.critical,'Evolutions',run.evolved.filter(Boolean).length],
      ['Bosses',count(log.bosses),'Minibosses',count(log.minis)]
    ];
    rows.forEach((row,i)=>{
      const v=y+125+i*22;
      cut(ctx,x+16,v,w-32,20,3,i%2?'#21192e':'#0b0916');
      for(const j of [0,1]) {
        const u=j?cx:x+16;
        label(ctx,row[j*2],u+8,v+6,dim,1,'left');
        label(ctx,format(row[j*2+1]),u+(w-32)/2-9,v+6,cream,1,'right');
      }
    });
    cut(ctx,x+16,y+198,w-32,56,6,'#101526');
    for(const dx of [-105,105]) diamond(ctx,cx+dx,y+212,3,'#83e4f1');
    label(ctx,'+'+run.souls+' SOULS   /   '+profile.souls+' TOTAL',cx,y+209,'#92f9ff',1,'center',2);
    if(log.unlocks.length) {
      label(ctx,'NEW STARTERS IN ARMORY',cx,y+225,gold,1,'center',2);
      label(ctx,log.unlocks.join('  /  '),cx,y+238,cream);
    } else {
      label(ctx,'NO NEW UNLOCKS',cx,y+226,dim,1,'center',2);
      label(ctx,'Best time   '+clockText(run.quick?scores.quick:scores.standard),cx,y+239,gold);
    }
    if(won&&run.kingChest) {
      button('claim',cx,y+342,195,33,'OPEN CHEST',claimKingChest,34);
    } else {
      button('again',cx-64,y+341,156,32,won?'ENDLESS MODE':'TRY AGAIN',
        won?continueRun:()=>startRun(run.quick?'quick':'standard'));
      button('home',cx+88,y+341,111,32,'MAIN MENU',goHome);
    }
    button('damage',cx-74,y+283,138,28,'WEAPONS',()=>openMenu('damage'));
    button('foes',cx+74,y+283,138,28,'BOSSES',()=>openMenu('foes'));
  }
  function details() {
    const log=run.report, damage=view==='damage';
    const ids=weapons.filter(id=>run.items[id]).sort((a,b)=>log.damage[b]-log.damage[a]);
    const top=Math.max(1,...log.damage), total=log.damage.reduce((a,b)=>a+b,0);
    const w=Math.min(W-22,433),cx=Math.round(W/2);
    const {x,y}=modal(w,386,damage?'WEAPON DAMAGE':'BOSSES SLAIN',damage?
      format(total)+' damage   /   Gold marks evolved weapons':
      count(log.bosses)+' bosses   /   '+count(log.minis)+' minibosses');
    if(damage) {
      ids.forEach((id,i)=>{
        const value=log.damage[id],evo=run.evolved[id],v=y+82+i*25;
        const tint=evo?gold:'#93e0ef';
        cut(ctx,x+15,v,w-30,23,4,'#0c0a18');
        icon(ctx,gearIcon(id,evo),x+30,v+11,21);
        label(ctx,evo?evolutions[id][2]:gear[id][0],x+48,v+4,evo?gold:cream,1,'left');
        label(ctx,format(value),x+w-26,v+4,tint,1,'right');
        box(ctx,x+48,v+16,w-74,3,'#39334a');
        box(ctx,x+48,v+16,(w-74)*value/top,3,tint);
      });
    } else {
      let line=0;
      for(const [title,book,color] of [['BOSSES',log.bosses,gold],['MINIBOSSES',log.minis,'#8edfff']]) {
        label(ctx,title,x+25,y+88+line++*22,color,1,'left',2);
        for(const [name,n] of Object.entries(book)) {
          const v=y+82+line++*22;
          cut(ctx,x+16,v,w-32,20,3,'#0a0916');
          diamond(ctx,x+30,v+10,3,color);
          label(ctx,name,x+44,v+6,cream,1,'left');
          label(ctx,'x '+n,x+w-28,v+6,color,1,'right');
        }
        if(!count(book)) label(ctx,'None this run',cx,y+88+line++*22,dim);
      }
    }
    button('return',cx,y+354,144,29,'BACK',back);
  }
  return {summary,details};
})();

'use strict';

function addButton(id,x,y,w,h,action,focus=true) {
  const index=focus?buttons.filter(b=>b.focus).length:-1;
  buttons.push({id,x,y,w,h,action,focus,index});
  return focus?index===cursor:hover===id;
}
function toolSymbol(id,x,y,color) {
  const r=(u,v,w,h)=>box(ctx,x+u,y+v,w,h,color);
  if(id==='pause') { r(-5,-6,4,12); r(2,-6,4,12); }
  if(id==='sound') {
    r(-7,-2,3,5);
    for(let i=0;i<5;i++) r(-5+i,-2-i,1,5+i*2);
    if(muted) {
      for(let i=0;i<6;i++) { r(2+i,-3+i,1,2); r(2+i,2-i,1,2); }
    } else {
      for(let i=-2;i<=2;i++) r(Math.abs(i)===2?2:3,i,1,1);
      for(let i=-5;i<=5;i++) r(7-Math.floor(i*i/8),i,1,1);
    }
  }
  if(id==='full') {
    for(const i of [-1,1]) for(const j of [-1,1]) {
      for(let a=0;a<5;a++){r(i*6,j*(6-a),1,1); r(i*(6-a),j*6,1,1);}
      r(i*5,j*5,1,1);
    }
  }
  if(id==='back') {
    for(let a=-5;a<=5;a++){r(a,a,2,2);r(-a,a,2,2);}
  }
}
function tool(id,x,y,action,size=26) {
  const lit=addButton(id,x-size/2,y-size/2,size,size,action,false);
  plate(x-size/2,y-size/2,size,size,lit,true);
  toolSymbol(id,x,y,lit?cream:'#ead9c4');
}
function utilities() {
  let x=W-26;
  if(document.fullscreenEnabled) { tool('full',x,25,toggleFull); x-=31; }
  tool('sound',x,25,toggleMute);
}
function button(id,x,y,w,h,text,action,symbol=null) {
  const lit=addButton(id,x-w/2,y-h/2,w,h,action);
  plate(x-w/2,y-h/2,w,h,lit);
  if(lit) {
    const dis=w/2+5+Math.round(Math.sin(now*5)*1.5);
    chevron(x-dis,y,1);
    chevron(x+dis,y,-1);
  }
  const color=lit?cream:'#dbd5d6';
  if(symbol!==null) icon(ctx,symbol,x-w/2+21,y-1,20);
  const s=measure(text,2)<=w-(symbol===null?22:52) && h>27 ? 2:1;
  const dx=symbol===null?0:10;
  label(ctx,text,x+dx,y-s*3.5-1,color,s,'center',s===2?1:2);
}
function keycap(text,x,y) {
  const w=Math.max(15,measure(text)+8);
  cut(ctx,x-w/2,y-6,w,15,2,'#282235');
  cut(ctx,x-w/2,y-7,w,14,2,'#8b8090');
  cut(ctx,x-w/2+1,y-6,w-2,12,1,'#171422');
  label(ctx,text,x,y-4,'#ece1d0');
}

// The knight's crest above the wordmark.
function crest(x,y) {
  ctx.save(); ctx.translate(x,y);
  for(const d of [-1,1]) {
    ctx.save(); ctx.scale(d,1);
    for(let j=0;j<3;j++) {
      const k=16-j*6, h=j*4;
      for(let i=0;i<k+13;i++) {
        const u=i+4, v=h-Math.round(i*i/(k*2.4));
        const thickness=Math.max(2,Math.round(5-3*i/(k+12)));
        box(ctx,u,v,1,thickness+1,'#51303b');
        box(ctx,u,v,1,thickness,j===0?'#b77e54':'#935d46');
        box(ctx,u,v,1,1,j===0?'#fff0b3':gold);
      }
    }
    for(let i=0;i<9;i++) {
      box(ctx,2+i,-2-Math.round(i*i/7),2,3,'#c8925c');
      box(ctx,2+i,-2-Math.round(i*i/7),1,1,cream);
    }
    ctx.restore();
  }
  for(let j=-23;j<21;j++) {
    const k=Math.max(0,Math.round(4-Math.abs(j)/5));
    box(ctx,-k,j,k+1,1,'#fff1b8'); box(ctx,1,j,k,1,'#a16455');
  }
  jewel(ctx,0,1,6);
  ctx.restore();
}
function title() {
  const upright=W/H<1.08;
  const x=Math.round(upright?W/2:Math.max(148,W*0.238));
  const y=Math.round(upright?Math.min(H-259,H*0.56):H*0.272);
  if(upright) box(ctx,0,0,W,H,gradient(ctx,H*0.18,H*0.55,'#09081a00','#09081aae','#080814'));
  else {
    const shade=ctx.createLinearGradient(0,0,W*0.52,0);
    shade.addColorStop(0,'#05051621'); shade.addColorStop(0.6,'#08081b42'); shade.addColorStop(1,'#09071900');
    box(ctx,0,0,W,H,shade);
  }
  for(let i=0;i<100;i++) {
    const q=(i*111.83+now*(8+(i*37)%26))%(H+20);
    const u=(i*331.73+13*Math.sin(now+i)+q*0.63)%(W+12);
    ctx.globalAlpha=Math.max(0,(1-q/(H+20))*0.9*(0.71+0.28*Math.sin(i*414+now*3.1)));
    const v=H-q;
    box(ctx,u,v,1+i%2,1+i%2,i%3?'#ff6945':'#ffbb6a');
    box(ctx,u-1,v+1,1,2,'#f42727');
  }
  ctx.globalAlpha=1;
  const scale=clamp(Math.min(W/644,H/380),0.94,1.12);
  crest(x,y-Math.round(51*scale));
  ctx.drawImage(logo,Math.round(x-143*scale),Math.round(y-41*scale),Math.round(286*scale),Math.round(82*scale));
  flourish(x,y+Math.round(37*scale),188);
  const by=y+Math.round(78*scale);
  for(const [i,id,name,time,mode] of [[0,'start','STANDARD','15:00','standard'],[1,'quick','QUICK PLAY','05:00','quick']]) {
    const cy=by+40*i;
    const lit=addButton(id,x-104,cy-16,208,33,()=>startRun(mode));
    plate(x-104,cy-16,208,33,lit);
    if(lit) {
      const dx=110+Math.round(Math.sin(now*5)*1.5);
      chevron(x-dx,cy,1); chevron(x+dx,cy,-1);
    }
    icon(ctx,i?8:0,x-84,cy,20);
    label(ctx,name,x-63,cy-7,lit?cream:'#dbd5d6',2,'left');
    cut(ctx,x+54,cy-9,42,19,3,'#110d1aca');
    label(ctx,time,x+75,cy-3,lit?gold:pale);
  }
  button('armory',x,by+80,208,33,'ARMORY',()=>openMenu('armory'),13);
  button('guide',x,by+120,208,33,'HOW TO PLAY',()=>openMenu('guide'),10);
  utilities();
  const best=cursor===1?scores.quick:scores.standard;
  if(best>0) {
    icon(ctx,18,x-44,by+154,14);
    label(ctx,'BEST  '+clockText(best),x+8,by+150,gold,1,'center',2);
  }
  if(!touch && H>by+194) {
    const bottom=H-22;
    cut(ctx,x-96,bottom-11,192,23,7,'#060613ad');
    keycap('W',x-78,bottom);keycap('S',x-60,bottom);
    label(ctx,'Navigate',x-47,bottom-4,dim,1,'left');
    keycap('Enter',x+23,bottom);
    label(ctx,'Select',x+48,bottom-4,dim,1,'left');
  }
}
function modal(w,h,name,subtitle='') {
  const x=Math.floor((W-w)/2), y=Math.floor((H-h)/2);
  box(ctx,0,0,W,H,'#050412bc');
  panel(x,y,w,h);
  label(ctx,name,W/2,y+21,cream,2,'center',1);
  flourish(Math.round(W/2),y+48,Math.min(w-54,235));
  if(subtitle) label(ctx,subtitle,W/2,y+62,dim);
  return {x,y};
}
function guide() {
  const w=Math.min(430,W-24),h=372;
  const {x,y}=modal(w,h,'HOW TO PLAY');
  const rows=[
    [8,'Move',touch?'Drag anywhere to move.':'Use WASD, arrows or drag to move.'],
    [0,'Fight','Your weapons automatically attack nearby foes.'],
    [14,'Collect','Gather crystals to level up and improve gear.'],
    [13,'Explore','Use the map to find treasure and hidden ruins.'],
    [34,'Boss chests','Upgrade gear. Major bosses also grant a relic.'],
    [24,'Evolve','Pair a rank 5 weapon and relic, then loot a boss.'],
    [10,'Dash',touch?'Tap DASH to dodge through danger.':'Press Space to dash through danger.'],
    [18,'Survive','Defeat the King at 15:00 or 05:00 in Quick Play.']
  ];
  rows.forEach(([id,name,desc],i)=>{
    const yy=y+70+i*32;
    icon(ctx,id,x+35,yy+3,22);
    label(ctx,name.toUpperCase(),x+58,yy-6,gold,1,'left',2);
    label(ctx,desc,x+58,yy+7,pale,1,'left');
  });
  button('return',W/2,y+h-31,128,28,'BACK',back);
}
const armoryOrder=[...weapons,6,7,8,9,10,11];
function armory() {
  const w=Math.min(508,W-22),h=386;
  const {x,y}=modal(w,h,'ARMORY','Rank 5 weapon + relic + boss chest');
  const center=Math.round(W/2);
  const gap=Math.floor((w-32)/8),size=Math.min(44,2*Math.floor((gap-3)/2));
  armoryOrder.forEach((item,i)=>{
    const cx=center+Math.round((i%8-3.5)*gap);
    const cy=y+105+Math.floor(i/8)*49;
    const lit=addButton('gear'+item,cx-gap/2,cy-24,gap,48,()=>{cursor=i;});
    plate(cx-size/2,cy-size/2,size,size,lit);
    icon(ctx,gearIcon(item),cx,cy,Math.min(32,size-6));
    if(run?.items[item]) {
      for(let j=0;j<run.items[item];j++) box(ctx,cx-9+4*j,cy+size/2-5,3,2,gold);
      if(run.evolved[item]) jewel(ctx,cx+size/2-2,cy-size/2+2,3);
    }
  });
  if(cursor!==16) lastGear=cursor;
  const id=armoryOrder[lastGear];
  const [name,desc,stat]=gear[id];
  label(ctx,name.toUpperCase(),center,y+190,cream,2);
  label(ctx,desc,center,y+213,pale);
  label(ctx,'Rank 1   '+stat(1),center,y+230,dim);
  label(ctx,'Rank 5   '+stat(5),center,y+244,gold);
  cut(ctx,x+17,y+263,w-34,63,6,'#090915');
  if(evolutions[id]) {
    const [relic,result,title,detail]=evolutions[id];
    const state=run?.evolved[id]?'EVOLVED':run?.canEvolve(id)?'READY':'PAIR';
    icon(ctx,gearIcon(relic),center-119,y+287,25);
    icon(ctx,result,center+119,y+287,30);
    label(ctx,state+'   /   '+gear[relic][0],center,y+274,dim);
    label(ctx,title.toUpperCase(),center,y+289,gold,1,'center',2);
    label(ctx,detail,center,y+306,pale);
  } else {
    label(ctx,'EVOLVES',center,y+271,gold,1,'center',2);
    weapons.filter(wid=>evolutions[wid][0]===id).forEach((wid,i)=>{
      label(ctx,gear[wid][0]+'  >  '+evolutions[wid][2],center,y+287+15*i,pale);
    });
  }
  button('return',center,y+h-31,122,28,'BACK',back);
}
function pairingHint(id,rank) {
  if(evolutions[id]) {
    const [relic,,name]=evolutions[id];
    if(rank===5&&run.items[relic]) return 'Boss chest ready  >  '+name;
    return 'Rank 5 + '+gear[relic][0]+'  >  '+name;
  }
  const pairs=weapons.filter(w=>evolutions[w][0]===id&&!run.evolved[w]);
  if(!pairs.length) return 'All paired weapons evolved';
  const ready=pairs.find(w=>run.items[w]===5);
  if(ready!==undefined) return 'Boss chest ready  >  '+evolutions[ready][2];
  return 'Pairs with '+pairs.map(w=>gear[w][0]).join(' / ');
}
function drawDraft() {
  if(run.chest && now-menuSince<0.85) {
    const {y}=modal(Math.min(340,W-24),198,'TREASURE CHEST');
    ChestArt.draw(ctx,W/2,y+116,now-menuSince,false,null);
    return;
  }
  const n=run.options.length, w=Math.min(449,W-24),h=371;
  const {x,y}=modal(w,h,run.chest?'TREASURE CHEST':'LEVEL UP',
    (run.chest?'Bonus reward':'Level '+run.level)+'   /   Choose an upgrade');
  const cardW=w-48;
  run.options.forEach((id,i)=>{
    const yy=y+83+i*76+Math.floor((3-n)*38);
    const lit=addButton('pick'+i,x+24,yy,cardW,70,()=>pick(i));
    plate(x+24,yy,cardW,70,lit);
    const rank=(run.items[id]||0)+1;
    const [name,desc,stat]=gear[id];
    const ax=x+80;
    icon(ctx,gearIcon(id),x+51,yy+34,36);
    label(ctx,name.toUpperCase(),ax,yy+9,lit?cream:gold,1,'left',2);
    label(ctx,rank===1?'NEW':'RANK '+rank,x+w-37,yy+9,lit?'#ffe399':'#80e9eb',1,'right');
    label(ctx,desc,ax,yy+24,pale,1,'left');
    label(ctx,stat(rank),ax,yy+38,lit?'#ffdc93':'#98d9de',1,'left');
    label(ctx,pairingHint(id,rank),ax,yy+52,lit?cream:'#cdb5ef',1,'left');
    if(lit) chevron(x+21,yy+34,1);
  });
  if(run.canReroll) {
    button('reroll',Math.round(W/2),y+h-33,150,24,'REROLL  ('+run.rerolls+')',reroll);
  } else label(ctx,'Choose your reward',W/2,y+h-36,dim);
}
function drawReward() {
  const {id,kind,legend}=run.reward;
  const evolved=kind==='evolution',mastery=kind==='mastery';
  const h=legend?366:307;
  const {y}=modal(Math.min(388,W-24),h,evolved?'WEAPON EVOLVED':'BOSS CHEST');
  const cx=Math.round(W/2),cy=y+111,age=now-menuSince;
  const result=gearIcon(id,run.evolved[id]);
  const name=run.evolved[id]?evolutions[id][2]:gear[id][0];
  ChestArt.draw(ctx,cx,cy,age,true,result,legend);
  if(age<0.46) return;
  if(evolved) {
    icon(ctx,gearIcon(id),cx-102,cy,30);
    icon(ctx,evolutions[id][0],cx+102,cy,30);
  }
  label(ctx,name.toUpperCase(),cx,y+167,gold,2);
  const status=evolved?gear[id][0]+'  +  '+gear[evolutions[id][0]][0]:
    mastery?'MASTERY '+run.mastery[id]:'RANK '+(run.items[id]-1)+'  >  '+run.items[id];
  label(ctx,status,cx,y+195,cream);
  const detail=evolved?evolutions[id][3]:mastery?'+'+run.mastery[id]*15+'% bonus weapon damage':gear[id][2](run.items[id]);
  label(ctx,detail,cx,y+214,'#9ce5ea');
  if(!evolved&&!mastery) label(ctx,pairingHint(id,run.items[id]),cx,y+231,dim);
  if(legend) {
    const spec=Bosses.list[legend];
    cut(ctx,cx-137,y+249,274,44,6,'#0b0919');
    ChestArt.legend(ctx,legend,cx-112,y+270);
    label(ctx,'LEGENDARY  /  '+spec.item.toUpperCase(),cx+10,y+259,spec.color);
    label(ctx,spec.detail,cx+10,y+276,pale);
  }
  button('continue',cx,y+h-37,154,30,'CONTINUE',acceptReward);
}
function drawEvent() {
  const ev=run.event, merchant=ev.type==='merchant';
  const w=Math.min(384,W-24),h=148+ev.choices.length*54;
  const {x,y}=modal(w,h,ev.title.toUpperCase());
  const draw=merchant?BossArt.merchant:BossArt.shrine;
  draw(ctx,{x:x+54,y:y+84},now);
  const balance=merchant?run.gold+' GOLD':run.player.hp+' / '+run.player.max+' HP';
  label(ctx,balance,x+88,y+68,merchant?gold:'#ff8a83',2,'left');
  label(ctx,ev.description,x+88,y+93,pale,1,'left');
  ev.choices.forEach(({title,description,cost,disabled},i)=>{
    const yy=y+120+i*54;
    const lit=!disabled && addButton('offer'+i,x+24,yy,w-48,48,()=>chooseEvent(i));
    plate(x+24,yy,w-48,48,lit);
    if(lit) chevron(x+21,yy+24,1);
    label(ctx,title.toUpperCase(),x+40,yy+11,disabled?dim:lit?cream:gold,1,'left',2);
    label(ctx,description,x+40,yy+28,disabled?dim:pale,1,'left');
    if(cost) label(ctx,cost+(merchant?' G':' HP'),x+w-40,yy+11,disabled?'#db797a':cream,1,'right');
  });
}
function stats(y) {
  const x=Math.round(W/2);
  for(const [i,name,v] of [[-1,'TIME',clockText(run.time)],[0,'LEVEL',run.level],[1,'SLAIN',run.kills]]) {
    label(ctx,name,x+i*93,y,dim,1,'center',2);
    label(ctx,v,x+i*93,y+14,cream,2);
  }
}
function pauseMenu() {
  const h=364;
  const {y}=modal(Math.min(390,W-23),h,run.crowns?'ENDLESS NIGHT':run.quick?'QUICK PLAY PAUSED':'STANDARD PAUSED');
  stats(y+68);
  const owned=run.items.map((rank,id)=>({rank,id})).filter(o=>o.rank);
  owned.forEach(({rank,id},i)=>{
    const x=Math.round(W/2+(i%8-(Math.min(8,owned.length-8*Math.floor(i/8))-1)/2)*36);
    const yy=y+125+Math.floor(i/8)*36+(owned.length<=8?12:0);
    icon(ctx,gearIcon(id,run.evolved[id]),x,yy,24);
    if(run.evolved[id]) jewel(ctx,x+11,yy-10,2);
    for(let j=0;j<5;j++) box(ctx,x-9+j*4,yy+14,3,2,j<rank?gold:'#504957');
  });
  Object.keys(run.legendary).forEach((kind,i)=>{
    ChestArt.legend(ctx,kind,W/2-125,y+210+39*i);
  });
  button('resume',W/2,y+210,170,30,'RESUME',back);
  button('guide',W/2,y+249,170,30,'HOW TO PLAY',()=>openMenu('guide'));
  button('armory',W/2,y+288,170,30,'ARMORY',()=>openMenu('armory'));
  button('leave',W/2,y+327,170,30,'END RUN',()=>openMenu('confirm'));
  utilities();
}
function finish() {
  const won=view==='won';
  const {y}=modal(Math.min(372,W-24),274,won?'VICTORY':'YOU FELL',
    won?'The Spire King has fallen.':'The night claims another knight.');
  stats(y+91);
  const best=run.quick?scores.quick:scores.standard;
  label(ctx,'BEST TIME   '+clockText(best),W/2,y+140,gold,1,'center',2);
  if(won && run.kingChest) {
    button('claim',W/2,y+188,190,34,'OPEN CHEST',claimKingChest,34);
    label(ctx,'Claim your reward before continuing.',W/2,y+225,pale);
    return;
  }
  button('again',W/2,y+183,184,31,won?'ENDLESS MODE':'TRY AGAIN',won?continueRun:()=>startRun(run.quick?'quick':'standard'));
  button('home',W/2,y+225,184,31,'MAIN MENU',goHome);
}
function confirmEnd() {
  const {y}=modal(Math.min(342,W-24),198,'END RUN?','You will lose your current gear.');
  button('cancel',W/2,y+105,157,30,'KEEP PLAYING',back);
  button('quit',W/2,y+147,157,30,'END RUN',goHome);
}

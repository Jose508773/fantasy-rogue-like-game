'use strict';

let W,H,now=0,run=null,view='title',cursor=0,hover='',buttons=[],lastGear=0;
let menuSince=0;
let touch=matchMedia('(pointer:coarse)').matches;
const held=new Set();
let stick=null;
const statusText=document.getElementById('status');
const storage={
  get(key) { try { return localStorage.getItem('duskspire.'+key); } catch { return null; } },
  set(key,value) { try { localStorage.setItem('duskspire.'+key,value); } catch { /* local storage is optional */ } }
};
let muted=storage.get('mute')==='true';
const scores={standard:Number(storage.get('bestStandard'))||0, quick:Number(storage.get('best'))||0};
function loadProfile() {
  let saved;
  try { saved=JSON.parse(storage.get('profile')); } catch { /* Recover from invalid data. */ }
  const souls=Number.isSafeInteger(saved?.souls)&&saved.souls>0?saved.souls:0;
  const starters=[0,...[1,2,3].filter(id=>Array.isArray(saved?.starters)&&saved.starters.includes(id))];
  return {souls,starters,equipped:starters.includes(saved?.equipped)?saved.equipped:0};
}
const profile=loadProfile();
function equipStarter(id) {
  if(run||!profile.starters.includes(id)) return;
  profile.equipped=id;
  storage.set('profile',JSON.stringify(profile));
  cursor=armoryOrder.indexOf(id);
}
AudioFX.mute(muted);

function sizeScreen() {
  const scale=Math.min(innerWidth/362, innerHeight/405);
  W=screenCanvas.width=Math.round(innerWidth/scale);
  H=screenCanvas.height=Math.round(innerHeight/scale);
  field.width=Math.round(W*0.84); field.height=Math.round(H*0.84);
  ctx.imageSmoothingEnabled=gfx.imageSmoothingEnabled=false;
  if(run) run.view={w:field.width,h:field.height};
}
function toggleMute() {
  muted=!muted; storage.set('mute',muted);
  AudioFX.mute(muted); AudioFX.play('select');
}
async function toggleFull() {
  if(!document.fullscreenEnabled) return;
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* the host may disallow fullscreen */ }
}
function record() {
  if(!run) return;
  run.settle(profile);
  storage.set('profile',JSON.stringify(profile));
  const mode=run.quick?'quick':'standard';
  if(run.time>scores[mode]) {
    scores[mode]=Math.floor(run.time);
    storage.set(run.quick?'best':'bestStandard',scores[mode]);
  }
}
function openMenu(next,focus=0) {
  view=next; cursor=focus; hover=''; buttons=[]; menuSince=now;
  if(next!=='play'&&next!=='draft'&&next!=='reward') stick=null;
  screenCanvas.style.cursor='default';
  scene.hidden=!!run;
  field.hidden=!run;
  AudioFX.music(view==='play'||view==='draft'||view==='reward');
  if(view==='dead'||view==='won'||view==='retired') record();
  paint();
}
function startRun(mode='standard') {
  run=new Run(AudioFX.play,Math.random,mode); run.view={w:field.width,h:field.height};
  run.items[0]=0;
  run.items[profile.equipped]=1;
  run.sites=World.sites?.()||[];
  for(const site of World.caches()) run.drop(site,13);
  held.clear();
  AudioFX.restart(); AudioFX.play('start');
  openMenu('play');
}
function continueRun() {
  run.state='play'; run.player.inv=2; run.heal(100); run.notify('Endless night');
  run.enemies=run.enemies.filter(e=>e.hp>0);
  openMenu('play');
}
function goHome() {
  record(); run=null;
  openMenu('title');
}
function pick(index) {
  run.choose(index); openMenu('play');
}
function acceptReward() {
  run.acceptReward();
  openMenu(run.state);
}
function claimKingChest() {
  run.openBossChest(run.kingChest);
  openMenu(run.state);
}
function reroll() {
  run.reroll(); cursor=0;
}
function chooseEvent(index) {
  if(now-menuSince>=0.2 && NightEvents.choose(run,index)) openMenu('play');
}
function back() {
  if(view==='damage'||view==='foes') openMenu(run.state);
  else if(view==='site'||view==='atlas') openMenu('play');
  else if(view==='guide') openMenu(run?'pause':'title',run?1:3);
  else if(view==='enemies') openMenu('guide',1);
  else if(view==='minibosses') openMenu('enemies',1);
  else if(view==='armory') openMenu(run?'pause':'title',2);
  else if(view==='event') chooseEvent(run.event.choices.length-1);
  else if(view==='reward') acceptReward();
  else if(view==='won'&&run.kingChest) claimKingChest();
  else if(view==='play') openMenu('pause');
  else if(view==='pause'||view==='confirm') openMenu('play');
  else if(view==='dead'||view==='won'||view==='retired') goHome();
}
function motion() {
  if(stick && (stick.dx||stick.dy)) return [stick.dx,stick.dy];
  return [Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft')),
          Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp'))];
}
function paint() {
  buttons=[];
  ctx.clearRect(0,0,W,H);
  if(run) drawField(run);
  if(view==='play') drawHud();
  if(view==='title') title();
  if(view==='guide') guide();
  if(view==='enemies') bestiary();
  if(view==='minibosses') miniGuide();
  if(view==='armory') armory();
  if(view==='draft') drawDraft();
  if(view==='reward') drawReward();
  if(view==='event') drawEvent();
  if(view==='pause') pauseMenu();
  if(view==='confirm') confirmEnd();
  if(view==='site') Landmarks.dialog();
  if(view==='atlas') Landmarks.atlas();
  if(view==='damage'||view==='foes') Results.details();
  if(view==='dead'||view==='won'||view==='retired') finish();
}
function activate(b) {
  if(!b) return;
  if(b.id!=='sound'&&b.id!=='dash') AudioFX.play('select');
  b.action();
}
function key(e) {
  if(e.altKey||e.ctrlKey||e.metaKey) return;
  const code=e.code;
  if(code==='Tab'&&view!=='play'&&view!=='atlas') return;
  const directions={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1,KeyA:-1,KeyD:1,KeyW:-1,KeyS:1};
  if(!directions[code] && !['Space','Escape','Enter','KeyM','KeyF','KeyP','KeyR','KeyE','Tab','Digit1','Digit2','Digit3'].includes(code)) return;
  e.preventDefault();
  if(e.repeat) return;
  held.add(code); AudioFX.unlock();
  if(code==='KeyM') return toggleMute();
  if(code==='KeyF') return toggleFull();
  if(code==='Escape'||code==='KeyP') return back();
  if(code==='Tab'&&view==='atlas') return back();
  if(view==='play') {
    if(run.state==='play'&&code==='Tab') return openMenu('atlas');
    if(run.state==='play'&&code==='KeyE') return Landmarks.visit();
    if(code==='Space') run.dash(...motion());
    return;
  }
  if(view==='draft') {
    if(run.chest && now-menuSince<0.85) return;
    if(code==='KeyR') return reroll();
    if(/^Digit[123]$/.test(code) && run.options[+e.key-1]!==undefined) return pick(+e.key-1);
  }
  const list=buttons.filter(b=>b.focus);
  if(code==='Enter'||code==='Space') return activate(list[cursor]);
  if(directions[code] && list.length) {
    const sign=directions[code];
    if(view==='armory' && ['ArrowDown','ArrowUp','KeyW','KeyS'].includes(code)) {
      if(cursor>=16) cursor=sign>0?0:lastGear%8+8;
      else if(cursor+sign*8<0||cursor+sign*8>=16) cursor=16;
      else cursor+=sign*8;
    } else cursor=(cursor+sign+list.length)%list.length;
    AudioFX.play('hover');
  }
}
function point(e) {
  return {x:e.clientX*W/innerWidth,y:e.clientY*H/innerHeight};
}
function hitButton({x,y}) {
  return buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
}
function pointerDown(e) {
  if(e.button!==0) return;
  e.preventDefault();
  const pt=point(e);
  if(e.pointerType==='touch') touch=true;
  AudioFX.unlock();
  const b=hitButton(pt);
  if(b) { activate(b); return; }
  if(view==='play' && !stick) {
    stick={...pt,id:e.pointerId,dx:0,dy:0};
    screenCanvas.setPointerCapture(e.pointerId);
  }
}
function pointerMove(e) {
  const pt=point(e);
  if(stick && stick.id===e.pointerId) {
    const dx=pt.x-stick.x,dy=pt.y-stick.y;
    const distance=Math.hypot(dx,dy);
    const factor=distance<3?0:Math.min(1,24/distance);
    stick.dx=dx*factor; stick.dy=dy*factor;
    return;
  }
  if(e.pointerType==='touch') return;
  const b=hitButton(pt);
  if(b && hover!==b.id) {
    AudioFX.play('hover');
    if(b.focus) cursor=b.index;
  }
  hover=b?b.id:'';
  screenCanvas.style.cursor=b?'pointer':'default';
}
function blurGame() {
  held.clear();stick=null;
  if(view==='play') openMenu('pause');
  if(document.hidden) AudioFX.music(false);
}
function boot() {
  sizeScreen();
  World.init();
  statusText.hidden=true;
  openMenu('title');
  window.addEventListener('resize',()=>{sizeScreen();paint();});
  window.addEventListener('keydown',key);
  window.addEventListener('keyup',e=>held.delete(e.code));
  window.addEventListener('blur',blurGame);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) blurGame();
    else AudioFX.music(view==='play'||view==='draft'||view==='reward');
  });
  screenCanvas.addEventListener('pointerdown',pointerDown);
  screenCanvas.addEventListener('pointermove',pointerMove);
  screenCanvas.addEventListener('contextmenu',e=>e.preventDefault());
  for(const type of ['pointerup','pointercancel','lostpointercapture']) {
    screenCanvas.addEventListener(type,e=>{if(stick?.id===e.pointerId) stick=null;});
  }
  let previous=performance.now(),debt=0;
  function frame(ms) {
    const dt=Math.min(0.1,(ms-previous)/1000);
    previous=ms; now+=dt;
    if(view==='play') {
      debt+=dt;
      const [x,y]=motion();
      while(debt>=1/60 && view==='play') {
        run.update(1/60,x,y);
        debt-=1/60;
        // Boss deaths still need fixed updates to finish their animation.
        // Only a screen that accepts input should suspend the simulation.
        if(run.state!=='play' && run.state!=='slain') {debt=0;openMenu(run.state);}
      }
    }
    paint();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
loadAssets().then(boot).catch(e=>{
  statusText.hidden=false;
  statusText.textContent='Could not load Duskspire. Check the assets folder.';
  console.error(e);
});

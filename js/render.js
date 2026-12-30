'use strict';

const heights=[34,34,34,25,17,29,37,31,55,22,17,26,40,53,30,36,35,25,33,35,37,36,42,54];
for(const tier of [1,2]) for(const kind of armorKinds) heights.push(heights[foes[kind][0]]+tier*2);
let vignette=null,hitSheet=null;
function drawActor(row,frame,x,y,face=1,scale=1,flash=false) {
  gfx.save();
  gfx.translate(Math.round(x),Math.round(y+heights[row]*scale/2));
  gfx.scale(face*scale,scale);
  gfx.drawImage(assets.actors,64*frame,64*row,64,64,-32,-60,64,64);
  if(flash) {
    if(!hitSheet) {
      hitSheet=document.createElement('canvas');
      hitSheet.width=assets.actors.width;hitSheet.height=assets.actors.height;
      const c=hitSheet.getContext('2d');
      c.drawImage(assets.actors,0,0); c.globalCompositeOperation='source-atop';
      box(c,0,0,hitSheet.width,hitSheet.height,'#ffeed9');
    }
    gfx.globalAlpha*=0.75;
    gfx.drawImage(hitSheet,64*frame,64*row,64,64,-32,-60,64,64);
  }
  gfx.restore();
}
function shadow(x,y,r) {
  cut(gfx,x-r,y-3,r*2,7,3,'#07051680');
  cut(gfx,x-r+3,y-2,r*2-6,5,2,'#08061586');
}
function chargeWarning(boss) {
  const {x,y,aim,wind}=boss;
  gfx.save(); gfx.translate(x,y); gfx.rotate(aim);
  if(boss.kind===6) gfx.scale(104/196,0.52);
  box(gfx,0,-14,196,28,'#ee24352d');
  for(const v of [-1,1]) {
    box(gfx,0,v*14,196,1,'#f74a45');
    for(let j=0;j<5;j++) {
      const dx=(j*39+Math.round(65*(1-wind)))%190;
      line(gfx,dx,-9*v,dx+7,0,'#ff8b70');
    }
  }
  gfx.restore();
}
function drawFoe(e,t) {
  if(e.major) { BossArt.draw(gfx,e,t); return; }
  if(e.goblin) {
    BossArt.goblin(gfx,e,t);
    icon(gfx,17,e.x,e.y-22,13);
    box(gfx,e.x-14,e.y+15,28,3,ink);
    box(gfx,e.x-13,e.y+16,26*e.hp/e.max,1,gold);
    return;
  }
  const scale=e.elite?1.3:e.kind===5?1.25:1;
  const h=heights[e.row]*scale/2;
  shadow(e.x,e.y+h,e.r+3);
  const anim=Math.floor((t*(e.kind===1?14:9)+e.phase)%6);
  drawActor(e.row,anim,e.x,e.y,e.face,scale,e.flash>0.065 || e.wind>0&&Math.floor(t*16)%2);
  if(e.raised || e.kind>=Threats.sniper&&!e.mini) DangerArt.details(e,t);
  if(e.bell&&run.trial===e.bell) diamond(gfx,e.x,e.y-h-6,3,gold);
  if(e.slow>0) for(let k=0;k<4;k++) {
    const a=t*4+k*1.57;
    diamond(gfx,e.x+11*Math.cos(a),e.y+5+4*Math.sin(a),1,'#97eafe');
  }
  if(e.elite) {
    const x=e.x,y=e.y-h,color=e.mini?.color||(e.hunter?'#81ffff':e.captain?'#ff883f':gold);
    if(e.mini) {
      const name=e.cast>0?e.mini.spell:e.mini.name;
      cut(gfx,x-measure(name)/2-4,y-27,measure(name)+8,13,3,'#090815e6');
      label(gfx,name,x,y-24,color);
    }
    for(let d=-1;d<=1;d++) {
      line(gfx,x+d*5,y-9,x+d*3,y-5,color);
      diamond(gfx,x+d*5,y-10,1,cream);
    }
    box(gfx,x-4,y-6,9,2,color);
    box(gfx,x-16,y-2,32,4,ink);
    box(gfx,x-15,y-1,30*e.hp/e.max,2,e.hunter?color:'#ff4a40');
  }
}
function drawHero(p,t) {
  for(const a of run.trails) {
    gfx.globalAlpha=a.life*2.1;
    drawActor(1,2,a.x,a.y,a.face);
  }
  gfx.globalAlpha=1;
  shadow(p.x,p.y+16,15);
  if(p.inv>0&&p.red>0 && Math.floor(t*24)%2) gfx.globalAlpha=0.6;
  const row=p.swing>0?2:p.move||p.dash>0?1:0;
  const frame=row===2?Math.floor((0.31-p.swing)*19):Math.floor(t*(row===1?12:7))%6;
  drawActor(row,frame,p.x,p.y,p.face,1,p.red>0.275);
  gfx.globalAlpha=1;
  if(p.hp<p.max) {
    box(gfx,p.x-13,p.y+22,26,4,ink);
    box(gfx,p.x-12,p.y+23,24*p.hp/p.max,2,'#ee3754');
  }
}
function drawMissile(s) {
  if(s.lane) { DangerArt.missile(s); return; }
  const hostile=s.type===2;
  gfx.save(); gfx.translate(Math.round(s.x),Math.round(s.y)); gfx.rotate(s.a);
  if(hostile) {
    diamond(gfx,0,0,8,'#ff206454'); diamond(gfx,0,0,6,ink);
    diamond(gfx,0,0,5,'#ff184e'); diamond(gfx,-1,0,3,'#ff75af');
    diamond(gfx,0,0,2,'#ffffdd');
  } else if(s.type===3) {
    box(gfx,-14,-1,18,2,s.evolved?'#5cff84':'#c78e40');
    for(const side of [-1,1]) {
      line(gfx,-9,0,-14,side*3,'#5acd63');
      line(gfx,6,0,0,side*3,'#8effa2');
    }
    diamond(gfx,4,0,2,'#ffffdf');
    if(s.evolved) box(gfx,-24,0,15,1,'#42ee9b');
  } else if(s.type===4) {
    for(let i=4;i>0;i--) diamond(gfx,-6*i,0,6-i,s.evolved?'#b435fc8a':'#86d9ff6b');
    gfx.rotate(s.age*13);
    icon(gfx,s.evolved?32:22,0,0,s.evolved?26:21);
  } else if(s.type===1) {
    const frame=Math.floor(s.age*24)%8, size=s.evolved?100:76;
    gfx.drawImage(assets.effects,96*frame,96*11,96,96,-size/2,-size/2,size,size);
  } else {
    const ice=s.type===0;
    for(let i=0;i<11;i++) {
      gfx.globalAlpha=1-i/11;
      box(gfx,-i*3,Math.sin(i+s.age*27)*2,4,3,ice?'#70f6ff':'#ff733c');
    }
    gfx.globalAlpha=1; gfx.rotate(Math.PI/4);
    icon(gfx,s.evolved?(ice?25:26):(ice?1:2),0,0,s.evolved?24:19);
  }
  gfx.restore();
}
function drawLoot(d,t) {
  const x=d.x,y=d.y+Math.round(Math.sin(t*4+d.x)*1.5);
  const size=d.boss?31:d.id===13?23:d.id===35?22:d.id===12||d.id===11?15:d.id===16?15:12;
  if(d.id===35) {
    for(let i=0;i<5;i++) {
      const a=t*1.8+i*TAU/5;
      diamond(gfx,x+14*Math.cos(a),y+14*Math.sin(a),1,'#9afaff');
    }
  }
  if(d.multiplier===2) diamond(gfx,x,y,9,'#ff254085');
  if(d.id===13) {
    for(let i=0;i<3;i++) {
      const height=Math.round((t*19+9*i)%28);
      box(gfx,x+Math.sin(i*8+height*0.1)*11,y-5-height,2,2,i===1?cream:gold);
    }
    box(gfx,x-8,y-32,16,28,gradient(gfx,y-32,28,'#ffd53a00',d.boss?'#ff426f9c':'#ffc42750'));
    if(d.boss) jewel(gfx,x,y-21,3);
  }
  shadow(x,y+size/2,6);
  icon(gfx,d.boss?34:d.id,x,y,size);
  if(Math.sin(t*5+d.y)>0.94) {
    box(gfx,x+1,y-3,5,1,cream);box(gfx,x+3,y-5,1,5,cream);
  }
}
function warningMark(mark,progress,color) {
  gfx.save();
  gfx.translate(Math.round(mark.x),Math.round(mark.y));
  const edge=progress>0.8?'#fff1d9':color;
  if(mark.radius) {
    const d=mark.radius;
    gfx.fillStyle=color+'38'; gfx.beginPath();gfx.arc(0,0,d,0,TAU);gfx.fill();
    for(let i=0;i<100;i++) {
      const a=i*TAU/100,c=Math.cos(a),s=Math.sin(a);
      box(gfx,d*c,d*s,2,2,edge);
      box(gfx,d*c*progress,d*s*progress,2,2,color);
    }
    for(let i=-1;i<=1;i+=2) {
      line(gfx,0,i*(d-4),0,i*(d+5),edge);
      line(gfx,i*(d-4),0,i*(d+5),0,edge);
    }
    diamond(gfx,0,0,3,edge);
  } else {
    gfx.rotate(mark.angle);
    if(mark.speed) {
      for(let d=28;d<122;d+=11) box(gfx,d,0,6,1,edge);
      diamond(gfx,28+88*progress,0,2,color);
    } else {
      const w=mark.width;
      box(gfx,0,-w,mark.length,2*w,color+'42');
      for(const side of [-1,1]) {
        box(gfx,0,w*side,mark.length,1,edge);
        box(gfx,0,w*side,mark.length*progress,2,cream);
        for(let j=12;j<mark.length;j+=27) line(gfx,j-6,side*7,j,0,color);
      }
    }
  }
  gfx.restore();
}
function danger(r) {
  DangerArt.warnings(r);
  for(const e of r.enemies) if(e.hp>0&&e.mini&&e.cast>0) {
    for(const mark of e.marks) warningMark(mark,1-e.cast/e.castTime,e.mini.color);
  }
  if(r.boss?.cast>0) {
    const b=r.boss;
    for(const mark of b.marks)
      warningMark(mark,1-b.cast/b.castTime,b.phase===3?'#ff2b52':b.kind===22?'#91ebff':b.kind===10?'#ff5cf5':'#ff6d39');
  }
  for(const m of r.meteors) {
    const f=m.remaining/m.duration;
    warningMark({x:m.x,y:m.y,radius:m.r},1-f,'#ff642a');
    const x=m.x+f*54,y=m.y-f*134;
    for(let i=8;i>=0;i--) diamond(gfx,x+i*2,y-i*5,9-i,i>2?'#fc4c1c9a':'#ff9b1c');
    diamond(gfx,x,y,7,'#692538');diamond(gfx,x-2,y+2,4,'#ffeb8c');
  }
}
function drawEffect(f) {
  const frame=Math.floor(f.age*Run.rates[f.row]);
  if(f.toX!==undefined) {
    let x=f.x,y=f.y;
    for(let j=1;j<=7;j++) {
      const offset=j===7?0:Math.sin(frame*7+j*37)*6;
      const u=f.x+(f.toX-f.x)*j/7+offset,v=f.y+(f.toY-f.y)*j/7-offset;
      line(gfx,x,y,u,v,frame<4?cream:gold);x=u;y=v;
    }
    return;
  }
  gfx.save(); gfx.translate(Math.round(f.x),Math.round(f.y));
  gfx.rotate(f.angle); gfx.scale(f.scale,f.scale);
  gfx.drawImage(assets.effects,96*frame,96*f.row,96,96,-48,f.row===4?-76:-48,96,96);
  gfx.restore();
}
function elementalBurst(f) { return f.row===1||f.row===10; }
function drawField(r) {
  const t=r.time,p=r.player,w=field.width,h=field.height;
  const l=Math.round(p.x-w/2+r.shake*Math.sin(t*271));
  const top=Math.round(p.y-h/2+r.shake*Math.cos(t*312));
  World.draw(gfx,l,top,w,h,t);
  gfx.save(); gfx.translate(-l,-top);
  DangerArt.landscape(r,l,top,w,h);
  Atmosphere.floor(gfx,r,l,top,w,h);
  Landmarks.draw(r,l,top,w,h);
  DangerArt.floor(r);
  for(const e of r.enemies) if(e.wind>0 && e.hp>0) chargeWarning(e);
  for(const d of r.drops) {
    if(!r.dying && d.x>l-24 && d.x<l+w+24 && d.y>top-24 && d.y<top+h+24) drawLoot(d,t);
  }
  const enemyTime=t-r.frozenTime;
  for(const e of r.enemies) if(e.hp>0&&!e.major) drawFoe(e,enemyTime);
  if(r.boss) drawFoe(r.boss,enemyTime);
  if(r.freeze>0) {
    gfx.save();
    gfx.globalAlpha=Math.min(0.78,r.freeze*2);
    for(const e of r.enemies) if(e.hp>0) {
      const y=e.y+e.r;
      for(const dx of [-1,1]) {
        line(gfx,e.x,y+3,e.x+dx*e.r,y-3,'#55afff');
        line(gfx,e.x+dx*e.r,y-3,e.x+dx*e.r*0.75,y-13,'#baffff');
      }
      icon(gfx,35,e.x,y,12);
    }
    gfx.restore();
  }
  // Keep the knight visible even when several bursts land at point-blank range.
  for(const f of r.fx) if(elementalBurst(f)) drawEffect(f);
  for(const s of r.shots) if(s.hits>0&&s.type!==2) drawMissile(s);
  drawHero(p,t);
  Atmosphere.equipment(gfx,r);
  if(r.legendary[10] && r.ward<=0) {
    for(let i=0;i<36;i++) {
      const a=TAU*i/36+t;
      box(gfx,p.x+23*Math.cos(a),p.y+23*Math.sin(a),2,1,'#75ffe8bd');
    }
  }
  if(r.legendary[11]) {
    for(let i of [-1,1]) diamond(gfx,p.x+i*14,p.y-10+Math.sin(t*5)*4,2,'#ff8830');
  }
  if(r.legendary[5]) ChestArt.legend(gfx,5,p.x,p.y-22);
  for(const b of r.pending) {
    if(b.weapon===null) continue;
    const y=b.y-Math.round(84*(b.wait/b.delay)**2);
    diamond(gfx,b.x,b.y,8,'#ff9d4355');
    line(gfx,b.x-6,b.y,b.x+6,b.y,gold);
    line(gfx,b.x,b.y-6,b.x,b.y+6,gold);
    box(gfx,b.x-4,y-17,8,22,gradient(gfx,y-17,22,'#ee932400','#ffe98499'));
    icon(gfx,b.weapon,b.x,y-8,29);
  }
  for(const {a,sign,radius} of r.blades()) {
    for(let j=0;j<9;j++) {
      const b=a-j*sign*0.048; gfx.globalAlpha=0.8-j*0.08;
      diamond(gfx,p.x+radius*Math.cos(b),p.y+radius*Math.sin(b),3-Math.floor(j/3),sign===1?'#a35aff':'#ec49ff');
    }
    gfx.globalAlpha=1;
    gfx.save(); gfx.translate(p.x+radius*Math.cos(a),p.y+radius*Math.sin(a));
    gfx.rotate(-1+a);icon(gfx,sign===1?3:27,0,0,22);gfx.restore();
  }
  for(const f of r.fx) if(!elementalBurst(f)) drawEffect(f);
  danger(r);
  for(const s of r.shots) if(s.hits>0&&s.type===2) drawMissile(s);
  for(const d of r.dust) {
    gfx.globalAlpha=Math.min(1,d.life*6);
    box(gfx,d.x,d.y,2,2,d.color);
  }
  for(const d of r.texts) {
    gfx.globalAlpha=Math.min(1,d.life*4);
    label(gfx,d.text,d.x,d.y,d.color,d.critical&&d.life>0.46?2:1);
  }
  gfx.globalAlpha=1;
  if(r.dying) BossArt.death(gfx,r.dying.enemy,t+r.dying.age,r.dying.age/Bosses.deathDuration);
  Atmosphere.air(gfx,r,l,top,w,h);
  gfx.restore();
  if(!vignette||vignette.w!==w||vignette.h!==h) {
    const c=document.createElement('canvas'); c.width=w;c.height=h;
    const v=c.getContext('2d');
    v.scale(w,h);
    const radial=v.createRadialGradient(0.5,0.5,0.28,0.5,0.5,0.7);
    radial.addColorStop(0,'#07031400');radial.addColorStop(1,'#06051acc');
    box(v,0,0,1,1,radial);vignette={c,w,h};
  }
  gfx.drawImage(vignette.c,0,0);
  if(p.red>0) {
    gfx.globalAlpha=p.red*0.75; box(gfx,0,0,w,h,'#f42a3a'); gfx.globalAlpha=1;
  }
  if(r.boss && (Math.abs(r.boss.x-p.x)>w/2-12||Math.abs(r.boss.y-p.y)>h/2-12)) {
    const a=angleTo(p,r.boss);
    const d=Math.min((w/2-20)/Math.abs(Math.cos(a)),(h/2-65)/Math.abs(Math.sin(a)));
    gfx.save();gfx.translate(w/2,h/2);gfx.rotate(a);
    for(let k=0;k<9;k++)box(gfx,d-k,-k,1,k*2+1,'#ff6551');
    gfx.restore();
  }
}
function meter(x,y,w,h,fraction,colors) {
  cut(ctx,x,y,w,h,3,'#826571');
  cut(ctx,x+1,y+1,w-2,h-2,2,'#0d0a13');
  const fill=Math.round((w-4)*clamp(fraction,0,1));
  if(fill>2) cut(ctx,x+2,y+2,fill,h-4,1,gradient(ctx,y+2,h-4,...colors));
}
function drawHud() {
  const r=run, p=r.player,compact=W<515;
  const bw=compact?96:148;
  plate(9,10,bw+32,39,false,true);
  cut(ctx,12,13,31,33,4,'#38182c');
  ctx.drawImage(assets.actors,21,24,24,24,13,13,29,31);
  meter(43,14,bw-8,16,p.hp/p.max,['#ff7f62','#d9233e','#8c1736']);
  label(ctx,p.hp+' / '+p.max,39+bw/2,18,cream);
  label(ctx,'LV '+r.level,45,34,gold,1,'left');
  meter(78,33,bw-43,9,r.xp/r.need,['#bcfeff','#45d9ff','#346cc7']);
  const cx=Math.round(W/2),full=W>=585;
  plate(cx-39,8,78,31,false,true);
  label(ctx,clockText(r.time),cx,16,cream,2);
  const kx=W-(full?149:110);
  if(!compact) {
    plate(kx-5,11,full?78:68,25,false,true);
    icon(ctx,18,kx+9,23,17);
    const big=r.kills<1000;
    label(ctx,r.kills,kx+22,big?16:20,pale,big?2:1,'left');
  } else {
    icon(ctx,18,W-85,23,15); label(ctx,r.kills,W-75,20,pale,1,'left');
  }
  if(full) tool('sound',W-54,24,toggleMute);
  tool('pause',W-23,24,back,28);
  const mapW=compact?66:87,mapH=compact?46:61;
  Atmosphere.map(ctx,r,W-mapW-11,44,mapW,mapH);
  const mapX=W-mapW/2-11;
  cut(ctx,mapX-30,45+mapH,60,14,3,'#080614cf');
  label(ctx,touch?'MAP':'MAP / TAB',mapX,48+mapH,gold);
  if(r.state==='play') addButton('atlas',W-mapW-11,44,mapW,mapH+15,()=>openMenu('atlas'),false);
  cut(ctx,11,53,61,19,4,'#0a0818dc');
  icon(ctx,17,22,62,14); label(ctx,r.gold,34,59,gold,1,'left');
  if(r.freeze>0) {
    const cy=!r.quick&&r.terrain!=='graveyard'&&!r.crowns?102:83;
    cut(ctx,11,cy-10,61,20,4,'#0a162dea');
    icon(ctx,35,23,cy,17);
    label(ctx,r.freeze.toFixed(1)+'s',36,cy-4,'#a5ffff',1,'left');
  }
  if(!r.quick && r.terrain!=='graveyard' && !r.crowns) {
    const [name,color]=r.ring?['DARKNESS','#d3b3ff']:r.terrain==='fire'?
      ['INFERNO','#ffad65']:['BLIGHT','#ef9cff'];
    cut(ctx,11,74,61,16,4,'#0a0818dc');
    label(ctx,name,41,79,color);
  }
  const leader=r.boss;
  if(leader) {
    const y=compact?67:60;
    const spec=Bosses.list[leader.kind];
    const rage=leader.phase===3;
    const text=spec.name.toUpperCase()+'   /   '+(rage?'ENRAGED':'PHASE '+leader.phase);
    cut(ctx,cx-90,y-16,180,29,5,'#080815de');
    label(ctx,text,cx,y-11,rage?'#ff9d7b':cream);
    meter(cx-84,y,168,10,leader.hp/leader.max,[cream,rage?'#ff1835':spec.color,'#781134']);
    for(const pos of [0.30,0.65])box(ctx,cx-82+164*pos,y+1,1,8,ink);
    if(leader.cast>0||leader.intro>0) {
      const message=leader.intro>0?'THE '+spec.name.toUpperCase():leader.spell.toUpperCase();
      const w=measure(message,1,2)+26;
      cut(ctx,cx-w/2,y+16,w,17,4,'#200919e6');
      label(ctx,message,cx,y+21,leader.intro>0?spec.color:'#ffaf79',1,'center',2);
    }
  } else if(r.dying) {
    const spec=Bosses.list[r.dying.enemy.kind];
    cut(ctx,cx-89,49,178,26,5,'#080815de');
    label(ctx,spec.name.toUpperCase()+' DEFEATED',cx,56,cream,1,'center',2);
    box(ctx,cx-78,68,Math.round(156*r.dying.age/Bosses.deathDuration),2,spec.color);
  } else if(r.trial) {
    const t=r.trial,bell=t.site.type==='bell';
    const text=(bell?'BELL HORDE':'CHAPEL VIGIL')+'   '+Math.ceil(t.remaining)+'s';
    const hint=bell?'Slay marked foes  '+t.kills+' / 35':t.away?
      'Return in '+Math.ceil(4-t.away)+'s':'Stay inside the circle';
    cut(ctx,cx-84,49,168,32,5,'#110b1ee6');
    label(ctx,text,cx,55,gold);
    label(ctx,hint,cx,68,t.away?'#ff9482':pale);
  } else if(r.event) {
    const ev=r.event;
    const text=ev.title.toUpperCase()+'   '+Math.ceil(ev.remaining)+'s';
    const subtitle=ev.type==='hunt'?'Hunters '+ev.kills+'/3   No healing':
      ev.type==='siege'?'Invaders slain   '+ev.kills+' / '+ev.goal:ev.description;
    const mw=Math.min(W-167,Math.max(measure(text)+20,measure(subtitle)+16));
    cut(ctx,cx-mw/2,49,mw,32,5,'#110b1ee6');
    label(ctx,text,cx,55,ev.type==='blood'?'#ff8387':gold);
    label(ctx,subtitle,cx,68,pale);
  }
  if(r.bannerTime>0 && !leader && !r.event && !r.dying && !r.trial) {
    ctx.globalAlpha=clamp(r.bannerTime*2,0,1);
    const w=measure(r.banner,1,2)+22;
    cut(ctx,cx-w/2,53,w,25,6,'#0c0718df');
    label(ctx,r.banner,cx,62,gold,1,'center',2);
    ctx.globalAlpha=1;
  }
  const y=H-28;
  const active=weapons.filter(id=>r.items[id]);
  if(W>=600) for(let id=6;id<=11;id++) if(r.items[id]) active.push(id);
  const gap=Math.min(32,Math.floor((W-(compact?112:190))/active.length));
  const start=compact?22:Math.round(W/2-(active.length-1)*gap/2);
  active.forEach((id,i)=>{
    const x=start+i*gap;
    cut(ctx,x-12,y-13,25,27,4,r.evolved[id]?gold:'#8e7580');
    cut(ctx,x-11,y-12,23,25,3,'#13101edc');
    icon(ctx,gearIcon(id,r.evolved[id]),x,y-2,19);
    if(r.evolved[id]) jewel(ctx,x,y+10,2);
    else for(let rank=0;rank<5;rank++)box(ctx,x-9+rank*4,y+9,3,2,rank<r.items[id]?gold:'#4b3e4d');
  });
  if(!touch&&r.time<7 && !compact && r.level===1&&!r.targetSite) {
    cut(ctx,10,H-35,90,20,3,'#100e1ec9');
    label(ctx,'WASD  Move',55,H-29,pale,1);
  } else {
    const target=r.targetSite||r.drops.reduce((nearest,d)=>d.id===13&&(!nearest||distance2(p,d)<distance2(p,nearest))?d:nearest,null);
    if(target) {
      const cy=compact?H-68:y;
      const angle=angleTo(p,target);
      cut(ctx,10,cy-13,75,26,4,'#0a0818d9');
      if(target.type) {
        const {color,name}=Expedition.sites[target.type];
        diamond(ctx,23,cy,6,color);
        diamond(ctx,23,cy,3,ink);
        cut(ctx,10,cy-29,measure(name)+10,15,3,'#0a0818d9');
        label(ctx,name,15,cy-25,color,1,'left');
      } else icon(ctx,target.boss?34:13,23,cy,18);
      label(ctx,Math.ceil(Math.sqrt(distance2(p,target))/8)+'m',36,cy-3,gold,1,'left');
      ctx.save(); ctx.translate(72,cy); ctx.rotate(angle);
      for(let i=0;i<7;i++) {
        box(ctx,6-i,-i,2,i+1,cream);
        box(ctx,6-i,1,2,i,gold);
      }
      box(ctx,-6,-1,7,3,gold);
      ctx.restore();
    }
  }
  const ready=p.recovery<=0;
  const x=W-51,dy=touch?H-56:y;
  addButton('dash',x-34,dy-20,68,40,()=>r.dash(...motion()),false);
  plate(x-34,dy-18,68,36,ready,true);
  label(ctx,ready?'DASH':Math.max(0,p.recovery).toFixed(1)+'s',x,dy-10,cream,1,'center',2);
  if(!touch) label(ctx,'SPACE',x,dy+2,pale);
  else meter(x-23,dy+3,46,7,1-p.recovery/r.dashTime,[cream,gold]);
  if(r.legendary[NightEvents.huntRelic]) ChestArt.legend(ctx,NightEvents.huntRelic,x+28,dy-16);
  Landmarks.prompt(r);
  if(stick) {
    ctx.globalAlpha=0.6;
    diamond(ctx,stick.x,stick.y,30,'#080615');
    diamond(ctx,stick.x,stick.y,28,'#4e4562');
    diamond(ctx,stick.x+stick.dx,stick.y+stick.dy,10,cream);
    ctx.globalAlpha=1;
  }
}

'use strict';

const Landmarks=(()=>{
  const {sites}=Expedition;
  const stone='#575371',paleStone='#9897ae',dark='#28233e';
  const tiles=new Map();
  // The same carved stone and metalwork appears on the ground and in the prompt.
  function tile(type) {
    if(tiles.has(type)) return tiles.get(type);
    const image=document.createElement('canvas');
    image.width=104; image.height=112;
    const c=image.getContext('2d'), accent=sites[type].color;
    c.translate(52,101);
    function masonry(x,y,w,h) {
      cut(c,x-2,y-2,w+4,h+4,3,ink);
      cut(c,x,y,w,h,2,dark);
      for(let j=0;j<h-2;j+=6) for(let i=0;i<w-1;i++){
        const k=(i+j*3)%13;
        if(!k) continue;
        box(c,x+i,y+j,1,Math.min(5,h-j),(i>w-5||k===1)?'#39354f':stone);
        box(c,x+i,y+j,1,1,k<5?'#756f87':'#898499');
      }
    }
    function ledge(x,y,w) {
      cut(c,x-1,y-1,w+2,7,2,ink);
      cut(c,x,y,w,5,1,stone);
      box(c,x+1,y,w-2,1,paleStone);
      box(c,x+1,y+3,w-2,1,dark);
    }
    function roof(u,v,w,h) {
      for(let j=0;j<=h;j++){
        const d=Math.round(w*j/h);
        box(c,u-d-2,v+j,2*d+5,2,ink);
        box(c,u-d,v+j,2*d+1,1,j%5?'#3f3254':'#231e34');
        box(c,u-d,v+j,3,1,'#a77665');
        box(c,u+d-2,v+j,3,1,'#764752');
        if(j%5===0) box(c,u-d+2,v+j,2*d-3,1,'#655072');
      }
    }
    function arch(x,y,w,h,color) {
      for(let i=0;i<w;i++) {
        const k=Math.abs(i-w/2);
        box(c,x+i,y+k,1,h-k,color);
      }
    }
    for(let i=0;i<3;i++) ledge(-38+i*4,-3-i*5,76-i*8);
    if(type==='chapel'||type==='crypt') {
      const high=type==='chapel',y=high?-60:-39;
      masonry(-26,y,52,-y-12);
      roof(0,y-16,32,23);
      for(const side of [-1,1]) {
        const x=side*25;
        masonry(x-5,y+2,11,-y-13);
        ledge(x-7,y,15);
        roof(x,y-(high?16:6),8,7+(high?10:0));
        arch(x-2,y+9,5,high?17:10,ink);
        box(c,x,y+12,1,high?11:4,accent);
      }
      arch(-13,y+7,27,-y-19,ink);
      arch(-10,y+11,21,-y-24,high?'#244054':'#4b2862');
      if(high) {
        for(let i=-7;i<=7;i+=7) arch(i-2,-39,5,22,accent);
        box(c,-9,-29,19,2,stone);
        diamond(c,0,-43,5,gold);
        diamond(c,0,-43,3,cream);
        box(c,-2,-92,5,19,ink);box(c,-7,-87,15,5,ink);
        box(c,-1,-91,3,16,gold);box(c,-6,-86,13,3,gold);
        box(c,0,-89,1,13,cream);
      } else {
        for(let i=-8;i<=8;i+=4) box(c,i,-24,2,11,ink);
        icon(c,18,0,-35,17);
      }
    } else if(type==='bell') {
      for(const x of [-20,20]) {
        masonry(x-6,-72,12,60);
        ledge(x-8,-53,16);
        ledge(x-8,-21,16);
      }
      ledge(-29,-72,58);
      roof(0,-95,32,22);
      box(c,-2,-67,5,16,gold);
      diamond(c,0,-25,5,'#a65b35');
      for(let j=0;j<29;j++) {
        const w=6+Math.floor(Math.sqrt(j))+Math.max(0,j-21);
        box(c,-w-1,j-58,w*2+3,2,ink);
        box(c,-w,j-58,w*2+1,1,j>24?gold:'#ae6336');
        box(c,-w+3,j-58,3,1,accent);
        box(c,w-5,j-58,5,1,'#6d3b36');
      }
      box(c,-17,-33,35,2,'#ffe289');
    } else if(type==='forge') {
      masonry(-26,-45,52,33);
      masonry(11,-66,14,28);
      ledge(8,-68,20); ledge(-30,-47,60);
      arch(-18,-41,36,29,ink);
      arch(-15,-38,30,26,'#a9292e');
      for(let i=-11;i<=11;i++) {
        const d=7+Math.round(4*Math.cos(i*9));
        box(c,i,-14-d,1,d,'#ff7329');box(c,i,-16,1,3,'#ffdb51');
      }
      box(c,-6,-23,12,17,stone);
      ledge(-12,-9,24);
      for(let i=0;i<8;i++) {
        box(c,-21+i,-28+i,36-i,1,i===0?'#eefbff':i>4?'#494860':'#929bb9');
      }
    } else if(type==='altar') {
      masonry(-18,-31,36,19);
      ledge(-25,-33,50);
      for(const side of [-1,1]){
        const x=side*26;
        masonry(x-3,-53,7,40);
        diamond(c,x,-55,5,'#6d1d3d');
        diamond(c,x,-55,3,accent);
        box(c,x-1,-63,2,6,cream);
      }
      for(let i=-16;i<=16;i+=8) box(c,i,-32,3,8+Math.abs(i%11),'#aa183a');
      jewel(c,0,-21,5);
      jewel(c,0,-51,10);
    } else {
      for(let j=0;j<52;j++) {
        const r=Math.min(j,10)+Math.floor(j/18);
        box(c,-r-2,j-65,2*r+5,2,ink);
        box(c,-r,j-65,2*r+1,1,dark);
        box(c,-r,j-65,3,1,paleStone);
        box(c,r-3,j-65,4,1,stone);
      }
      diamond(c,0,-40,8,accent);
      diamond(c,0,-40,6,dark);
      box(c,0,-54,1,29,accent);
      diamond(c,0,-40,2,cream);
    }
    tiles.set(type,image);
    return image;
  }

  function draw(r,left,top,w,h) {
    for(const s of r.sites) {
      const {x,y,type}=s,spec=sites[type],color=spec.color;
      if(x<left-125||x>left+w+125||y<top-125||y>top+h+135) continue;
      gfx.save();
      gfx.translate(Math.round(x),Math.round(y));
      if(r.trial?.site===s&&type==='chapel') {
        gfx.beginPath();gfx.arc(0,0,112,0,TAU);
        gfx.fillStyle='#55ffbd10';gfx.fill();
        gfx.strokeStyle=r.trial.away?'#ff8866':color;gfx.lineWidth=2;gfx.stroke();
      }
      const lit=type==='stone'?s.used:!s.used;
      const a=r.time*2.5;
      const halo=gfx.createRadialGradient(0,-28,1,0,-28,65);
      halo.addColorStop(0,color+(lit?'66':'22'));halo.addColorStop(1,color+'00');
      box(gfx,-65,-93,130,130,halo);
      if(s.used&&type!=='stone') gfx.globalAlpha=0.55;
      gfx.drawImage(tile(type),-52,-117);
      if(lit) {
        gfx.globalCompositeOperation='lighter';
        gfx.globalAlpha=0.5+0.19*Math.sin(a);
        box(gfx,-65,-110,130,130,halo);
        for(let i=0;i<11;i++) {
          const v=(i*17+r.time*19)%60;
          diamond(gfx,Math.sin(i*12+a*0.45)*28,-17-v,i%4?1:2,color);
        }
      }
      gfx.restore();
      if(!s.used&&s.found&&Math.hypot(r.player.x-x,r.player.y-y)>84) {
        const name=spec.name.toUpperCase(),width=measure(name)+14;
        cut(gfx,x-width/2,y+7,width,16,4,'#0b081ae8');
        label(gfx,name,x,y+11,color);
      }
    }
  }

  function visit() {
    if(run.state==='play'&&Expedition.near(run)) openMenu('site');
  }
  function prompt(r) {
    const s=Expedition.near(r);
    if(!s||r.state!=='play') return;
    const cx=Math.round(W/2),cy=H-(W<515?105:77),w=186;
    const lit=addButton('interact',cx-w/2,cy-17,w,34,visit,false);
    plate(cx-w/2,cy-15,w,30,lit);
    const name=sites[s.type].name;
    if(!touch) keycap('E',cx-75,cy);
    label(ctx,touch?'Visit  /  '+name:name,cx+(touch?0:7),cy-4,sites[s.type].color);
  }

  function dialog() {
    const s=Expedition.near(run),spec=sites[s.type],forge=s.type==='forge';
    const w=Math.min(W-22,380),h=forge?380:320,cx=Math.round(W/2);
    const {x,y}=modal(w,h,spec.name.toUpperCase());
    const lock=Expedition.blocked(run,s);
    function accept(id) {
      if(Expedition.use(run,s,id)) back();
    }
    if(forge) {
      const ids=weapons.filter(id=>run.items[id]);
      const width=Math.floor((w-50)/2);
      ids.forEach((id,i)=>{
        const u=x+20+(width+10)*(i%2),v=y+97+Math.floor(i/2)*43;
        const lit=addButton('temper'+id,u,v,width,38,()=>accept(id));
        plate(u,v,width,38,lit);
        icon(ctx,gearIcon(id,run.evolved[id]),u+18,v+19,24);
        label(ctx,run.evolved[id]?evolutions[id][2]:gear[id][0],u+35,v+9,cream,1,'left');
        const n=run.items[id];
        label(ctx,n===5?'+15% mastery':'Rank '+n+' > '+(n+1),u+35,v+22,gold,1,'left');
      });
    } else {
      ctx.drawImage(tile(s.type),cx-52,y+50);
      if(s.type==='stone') label(ctx,run.stones+' / 3',cx+62,y+123,spec.color);
    }
    spec.lines.forEach((str,i)=>label(ctx,str,cx,y+(forge?60:167)+15*i,i===spec.lines.length-1?spec.color:pale));
    if(lock) label(ctx,lock,cx,y+232,'#ff958c');
    else if(!forge) button('accept',cx,y+237,246,31,
      s.type==='stone'&&run.stones===2?'SUMMON SERAPH':spec.action.toUpperCase(),accept);
    button('leave',cx,y+h-39,136,29,'LEAVE',back);
  }

  function atlas() {
    const w=Math.min(395,W-22),{x,y}=modal(w,386,'GRAVEYARD',touch?
      'Tap a site to track it. Tap its prompt nearby.':'Track a site. Press E nearby to interact.');
    const p=run.player;
    run.sites.forEach((s,i)=>{
      const spec=sites[s.type],v=y+80+i*29,u=x+19,ww=w-38;
      const lit=s.found&&!s.used&&addButton('site'+i,u,v,ww,26,()=>{
        run.targetSite=run.targetSite===s?null:s;back();
      });
      const tracked=run.targetSite===s;
      cut(ctx,u,v,ww,26,4,lit?'#513141':'#0c0b19');
      if(lit) chevron(u+3,v+13,1);
      diamond(ctx,u+18,v+13,4,s.used||!s.found?dim:spec.color);
      diamond(ctx,u+18,v+13,2,tracked?cream:ink);
      label(ctx,s.found?spec.name:'Uncharted ruins',u+30,v+9,s.used?dim:cream,1,'left');
      const dist=Math.ceil(Math.hypot(s.x-p.x,s.y-p.y)/8);
      const dir=(s.y<-200?'N':s.y>200?'S':'')+(s.x<-200?'W':s.x>200?'E':'');
      const active=run.trial?.site===s||s.type==='crypt'&&run.enemies.some(e=>e.crypt&&e.hp>0);
      const right=active?'IN PROGRESS':s.failed?'FAILED':s.used?'COMPLETE':
        !s.found?'Explore '+dir:(tracked?'TRACKING  ':'')+dist+'m';
      label(ctx,right,u+ww-12,v+9,s.used?dim:gold,1,'right');
    });
    label(ctx,'Runes lit   '+run.stones+' / 3    '+(run.stones===3?'Seal broken':'Directions from spawn'),W/2,y+322,'#99deff');
    button('return',W/2,y+354,140,28,'BACK',back);
  }
  return {draw,prompt,dialog,visit,atlas};
})();

'use strict';

// Draw only from simulation state. All decoration uses world coordinates so
// the same scorch marks and roots stay put when the camera moves.
const DangerArt=(()=>{
  const colors={poison:'#b3ff4e',blight:'#d075ff',fire:'#ff762e'};
  const red='#ff4365',amber='#ffae42',pink='#ff49cb',aqua='#81ffff';
  const terrainTiles=new Map();

  function flame(x,y,t,size) {
    const k=Math.floor(t*9+x);
    for(let i=-2;i<=2;i++) {
      const h=2+Math.round((size-Math.abs(i)*2)*(0.8+0.25*Math.sin(k+i*5)));
      box(gfx,x+i,y-h,1,h,'#ec3d19');
      box(gfx,x+i,y-h/2,1,h/2,i?'#ff922a':'#fff5ac');
    }
    box(gfx,x+Math.sin(k)*2,y-size-2,1,1,'#ff9d3d');
  }

  // Cache the pixel traces. Only embers and wisps need to animate each frame.
  function terrainTile(fire,variant) {
    const key=variant+(fire?16:0);
    if(terrainTiles.has(key)) return terrainTiles.get(key);
    const tile=document.createElement('canvas');
    tile.width=96; tile.height=64;
    const c=tile.getContext('2d');
    c.translate(48,32);
    const halo=c.createRadialGradient(0,0,1,0,0,29);
    halo.addColorStop(0,fire?'#ed360e71':'#8426ae74');
    halo.addColorStop(1,'#180d2e00');
    box(c,-30,-30,60,60,halo);
    for(let b=0;b<2+variant%3;b++) {
      const dir=variant*1.7+b*2.24;
      let u=0,v=0;
      for(let n=0;n<3+(variant+b)%3;n++) {
        const a=dir+0.77*Math.sin(variant+n*11+b);
        const dx=u+Math.cos(a)*8,dy=v+Math.sin(a)*5;
        line(c,u,v+1,dx,dy+1,'#130a20');
        line(c,u,v,dx,dy,fire?(n<2?'#ff7721':'#8e361b'):(n<2?'#c86cec':'#804291'));
        if(n===2) {
          const end=dir+1.25;
          line(c,dx,dy,dx+7*Math.cos(end),dy+5*Math.sin(end),fire?'#ee5720':'#b052bf');
        }
        u=dx; v=dy;
      }
    }
    for(let i=0;i<7;i++) {
      const x=Math.sin(i*13+variant)*10,y=Math.cos(i*21+variant)*5;
      diamond(c,x,y,2,'#1e1224');
      if(fire) box(c,x-1,y,2,1,i%2?'#ad3019':'#ff9a33');
      else {
        const h=4+i%3*2;
        line(c,x,y,x-2,y-h,'#532561');
        line(c,x+1,y,x-1,y-h,'#a34bce');
        box(c,x-1,y-h,1,2,'#ff9bff');
      }
    }
    terrainTiles.set(key,tile);
    return tile;
  }

  function landscape(r,l,top,w,h) {
    if(r.terrain==='graveyard') return;
    const fire=r.terrain==='fire',dark=r.terrain==='darkness',t=r.time;
    const tone=dark?'#1e0c5366':fire?'#99220a47':'#601c7547';
    box(gfx,l,top,w,h,tone);
    if(dark) return;
    for(let i=Math.floor(l/112)-1;i*112<l+w+40;i++) {
      for(let j=Math.floor(top/93)-1;j*93<top+h+40;j++) {
        const k=(Math.imul(i,73856093)^Math.imul(j,19349663))>>>0;
        const x=i*112+k%71,y=j*93+(k>>>9)%46;
        gfx.save();
        gfx.translate(x,y);
        gfx.scale(k%2?1:-1,1);
        gfx.drawImage(terrainTile(fire,k%16),-48,-32);
        if(fire) {
          if(k%3) flame(0,0,t+k,9);
          if(k%2) flame(5,1,t,6);
        } else {
          for(let n=0;n<4;n++) {
            const f=(t*0.37+n/4+(k%5)/5)%1;
            diamond(gfx,Math.sin(k+n+f*4)*6,-f*19,f<0.6?1:0,'#dc7aff');
          }
        }
        gfx.restore();
      }
    }
  }

  function ground(z,t) {
    const c=colors[z.kind];
    const active=z.wait<=0;
    gfx.save();
    gfx.translate(Math.round(z.x),Math.round(z.y));
    gfx.globalAlpha=active?Math.min(1,0.48+z.remaining*2):0.8;
    gfx.fillStyle=active?c+'60':c+'22';
    gfx.beginPath(); gfx.arc(0,0,z.radius,0,TAU); gfx.fill();
    for(let i=0;i<76;i++) {
      const a=TAU*i/76;
      const radius=active?z.radius+Math.sin(i*11+t*9):z.radius;
      box(gfx,radius*Math.cos(a),radius*Math.sin(a),2,2,c);
    }
    if(active) {
      for(let i=0;i<13;i++) {
        const a=i*2.4, d=z.radius*Math.sqrt(i/15);
        const x=d*Math.cos(a),y=d*Math.sin(a);
        const f=(t*1.3+i*0.37)%1;
        if(z.kind==='fire') flame(x,y,t,8+i%5);
        else if(z.kind==='poison') {
          const size=1+Math.floor(3*f);
          diamond(gfx,x,y-f*8,size,c);
          diamond(gfx,x,y-f*8,size-1,'#668628');
          box(gfx,x-1,y-f*8-1,1,1,cream);
        } else {
          const h=5+Math.sin(i+t*4)*4;
          line(gfx,x,y,x-2,y-h,'#450b55');
          line(gfx,x+1,y,x-1,y-h,c);
          box(gfx,x-1,y-h-1,1,1,cream);
        }
      }
    }
    gfx.restore();
  }

  function ring(boundary,t) {
    const {x,y,radius:d}=boundary;
    gfx.save(); gfx.translate(Math.round(x),Math.round(y));
    const shade=gfx.createRadialGradient(0,0,d-12,0,0,d+84);
    shade.addColorStop(0,'#13092a00');
    shade.addColorStop(0.14,'#6c3eae71');
    shade.addColorStop(0.28,'#33135894');
    shade.addColorStop(1,'#060315d6');
    gfx.fillStyle=shade;
    gfx.fillRect(-field.width-d,-field.height-d,2*(field.width+d),2*(field.height+d));
    for(const k of [-5,0,3]) {
      gfx.beginPath(); gfx.arc(0,0,d+k,0,TAU);
      gfx.lineWidth=k===0?2:1;
      gfx.strokeStyle=k===0?'#ddc3ff':'#aa70ff';
      gfx.stroke();
    }
    for(let i=0;i<80;i++) {
      const a=TAU*i/80+t*0.035;
      const s=Math.sin(a),c=Math.cos(a);
      if(i%4===0) {
        diamond(gfx,d*c,d*s,5,'#541e89');
        diamond(gfx,d*c,d*s,3,'#db9bff');
        diamond(gfx,d*c,d*s,1,cream);
      } else {
        const v=d+8+(t*32+i*15)%36;
        box(gfx,c*v,s*v,2,2,'#ac79ff');
      }
    }
    gfx.restore();
  }

  function friendly(f,t) {
    const ice=f.weapon===1,d=f.radius;
    gfx.save();
    gfx.translate(Math.round(f.x),Math.round(f.y));
    if(!ice) {
      // 8 frames of impact, two 16-frame cycles, then 8 frames of decay.
      // Read the live timer so the pulse stays aligned with damage ticks.
      const tick=Math.min(47,Math.floor((3-f.remaining)*16+1e-7));
      const frame=tick>=24?tick-16:tick;
      gfx.globalAlpha=Math.min(0.92,2*f.remaining);
      gfx.drawImage(assets.fields,128*(frame%8),128*Math.floor(frame/8),128,128,-64,-64,128,128);
      gfx.restore();
      return;
    }
    gfx.globalAlpha=Math.min(0.84,f.remaining*2);
    gfx.beginPath();gfx.arc(0,0,d,0,TAU);
    gfx.fillStyle=ice?'#42c5ff38':'#ff501c36';gfx.fill();
    gfx.strokeStyle=ice?'#9efaff':'#ffc363';gfx.lineWidth=1;gfx.stroke();
    for(let i=0;i<12;i++) {
      const a=i*TAU/12;
      const x=d*Math.cos(a),y=d*Math.sin(a);
      if(i%3===0) {
        diamond(gfx,x,y,3,'#31223a');
        diamond(gfx,x,y,2,'#75ffdb');
      }
      const u=x*0.81,v=y*0.81;
      if(ice) {
        const h=6+3*Math.sin(i+t*4);
        line(gfx,u-2,v,u,v-h,'#deffff');
        line(gfx,u+1,v,u,v-h,'#52b5ff');
        diamond(gfx,u*0.61,v*0.61,1,'#9affff');
      } else flame(u,v,t,6+i%4);
    }
    gfx.restore();
  }
  function floor(r) {
    for(const f of r.fields) friendly(f,r.time);
    if(r.ring) ring(r.ring,r.time);
    for(const z of r.zones) ground(z,r.time);
  }
  function details(e,t) {
    if(e.raised) {
      for(let i=0;i<3;i++) diamond(gfx,e.x+Math.sin(t*3+i*2)*8,e.y-(t*21+i*7)%21,1,'#65ffc8');
    }
    if(e.kind===Threats.knight) {
      const d=e.r+6;
      const arc=Threats.shieldArc;
      for(let i=0;i<=36;i++) {
        const a=e.heading+arc*(i/18-1);
        const x=e.x+d*Math.cos(a),y=e.y+d*Math.sin(a);
        box(gfx,x,y,2,2,e.block>0?cream:'#68dfff');
        if(i%36===0) diamond(gfx,x,y,2,cream);
      }
    }
    if(e.hunter) {
      const v=e.y-heights[e.row]*0.65-17;
      diamond(gfx,e.x,v,5,'#103467');
      diamond(gfx,e.x,v,3,aqua);
      diamond(gfx,e.x,v,1,cream);
    }
  }

  function chain(a,b) {
    gfx.save();
    gfx.translate(a.x,a.y);
    gfx.rotate(angleTo(a,b));
    const d=Math.hypot(b.x-a.x,b.y-a.y);
    box(gfx,0,-1,d,3,ink);
    for(let x=0;x<d;x+=7) {
      box(gfx,x,-2,5,4,amber);
      box(gfx,x+1,-1,3,2,ink);
      box(gfx,x+3,0,5,1,cream);
    }
    gfx.restore();
  }

  function beam(e,t) {
    const {a,b,warmup}=e.link;
    if(a.hp<=0 || b.hp<=0) return;
    const d=Math.hypot(b.x-a.x,b.y-a.y);
    gfx.save();
    gfx.translate(a.x,a.y); gfx.rotate(angleTo(a,b));
    if(warmup>0) {
      for(let x=0;x<d;x+=9) box(gfx,x,-1,5,2,pink);
    } else {
      box(gfx,0,-6,d,13,'#e82ca957');
      box(gfx,0,-2,d,5,'#c61378');
      box(gfx,0,-1,d,3,pink);
      box(gfx,0,0,d,1,'#fff7e9');
      if(d>0) for(let i=0;i<6;i++) diamond(gfx,(t*72+i*d/6)%d,Math.sin(t*11+i)*3,1,cream);
    }
    gfx.restore();
    for(const node of [a,b]) {
      diamond(gfx,node.x,node.y,5,ink);
      diamond(gfx,node.x,node.y,4,pink);
      diamond(gfx,node.x,node.y,2,cream);
    }
  }

  function warnings(r) {
    for(const z of r.zones) if(z.wait>0)
      warningMark(z,1-z.wait/z.delay,colors[z.kind]);
    for(const e of r.enemies) {
      if(e.hp<=0) continue;
      if(e.lane) {
        const m=e.lane;
        warningMark(m,1-m.remaining/m.duration,m.hook?amber:red);
        if(!m.hook) {
          line(gfx,m.x,m.y,m.x+Math.cos(m.angle)*m.length,m.y+Math.sin(m.angle)*m.length,red);
        }
      }
      if(e.link) beam(e,r.time);
      if(e.ritual) for(const body of e.ritual.bodies) {
        const f=1-e.ritual.remaining/0.85;
        const x=body.x,y=body.y;
        line(gfx,e.x,e.y,x,y,'#3abe92');
        diamond(gfx,x,y,8,'#0c3927');
        for(const side of [-1,1]) line(gfx,x,y-5,x+side*4,y-1,'#6affc9');
        box(gfx,x,y-5,1,11,cream);
        box(gfx,x-7,y+9,f*14,2,'#63ffae');
      }
    }
    if(r.pull) chain(r.pull.owner,r.player);
  }

  function missile(s) {
    if(s.owner) chain(s.owner,s);
    gfx.save(); gfx.translate(s.x,s.y); gfx.rotate(s.a);
    if(s.owner) {
      for(const side of [-1,1]) {
        line(gfx,-4,side*6,6,0,ink);
        line(gfx,-5,side*5,6,0,amber);
        line(gfx,-5,side*5,-3,side*2,cream);
      }
      box(gfx,-5,-1,11,3,cream);
    } else {
      box(gfx,-29,-4,34,9,'#ff294b69');
      box(gfx,-21,-2,28,5,red);
      box(gfx,-13,-1,22,3,cream);
      diamond(gfx,4,0,4,cream);
    }
    gfx.restore();
  }

  return {landscape,floor,details,warnings,missile};
})();

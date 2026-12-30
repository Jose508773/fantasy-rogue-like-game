// 160 by 128 pixel cells. Boss positions and all effects use world coordinates.
window.BossArt = (() => {
  'use strict';
  const TAU = Math.PI*2;
  const rows = {10:0, 11:4, 5:8};
  const colors = {10:'#5affbb', 11:'#ff952e', 5:'#ff274b',22:'#77e5ff'};
  const {sin,cos,round} = Math;
  const unit = t => Math.min(1,Math.max(0,t));
  let flash;

  function pixel(c,x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(round(x),round(y),w,h);
  }
  function line(c,x,y,u,v,color,size=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))/size));
    for(let i=0;i<=n;i++) pixel(c,x+(u-x)*i/n,y+(v-y)*i/n,size,size,color);
  }
  function ring(c,x,y,r,ratio,color) {
    const n=Math.ceil(TAU*r);
    for(let i=0;i<n;i++) {
      const angle=i*TAU/n;
      pixel(c,x+r*cos(angle),y+r*ratio*sin(angle),1,1,color);
    }
  }
  function glow(c,x,y,r,color) {
    if(r<=0) return;
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color+'a8');
    grad.addColorStop(1,color+'00');
    pixel(c,x-r,y-r,2*r,2*r,grad);
  }
  function star(c,x,y,size,color) {
    const r=round(size);
    if(r<1) return;
    pixel(c,x-r,y,2*r+1,1,color);
    pixel(c,x,y-r,1,2*r+1,color);
    if(r>=3) pixel(c,x-1,y-1,3,3,'#fff6d6');
  }
  function shadow(c,y,width) {
    for(let j=-6;j<=6;j++) {
      const r=round(width*Math.sqrt(1-j*j/42));
      pixel(c,-r,y+j,2*r,1,'#080412a0');
    }
  }
  function sprite(c,row,f,hit=0) {
    c.drawImage(assets.bosses,f*160,row*128,160,128,-80,-64,160,128);
    if(hit<=0) return;
    // Tint a single frame without applying a canvas filter to the whole map.
    if(!flash) {
      const canvas=document.createElement('canvas');
      canvas.width=160; canvas.height=128;
      flash=canvas.getContext('2d');
    }
    flash.globalCompositeOperation='copy';
    flash.drawImage(assets.bosses,f*160,row*128,160,128,0,0,160,128);
    flash.globalCompositeOperation='source-in';
    pixel(flash,0,0,160,128,'#fff4d7');
    c.save();
    c.globalAlpha*=hit;
    c.drawImage(flash.canvas,-80,-64);
    c.restore();
  }
  function enter(c,e) {
    c.save();
    c.translate(round(e.x),round(e.y));
    c.scale(e.face===-1?-1:1,1);
  }
  function sigil(c,t,r,color) {
    ring(c,0,43,r,0.25,color);
    ring(c,0,43,r*0.88,0.25,color);
    for(let i=0;i<7;i++) {
      const a=t+i*TAU/7;
      const u=cos(a)*r, v=sin(a)*r*0.25;
      star(c,u,v+43,3,color);
      line(c,u*0.83,43+v*0.83,r*0.83*cos(a+TAU*3/7),43+r*0.21*sin(a+TAU*3/7),color+'a0');
    }
  }
  function entrance(c,kind,t,p,f) {
    const color=colors[kind], row=rows[kind];
    const rise=unit((p-0.15)/0.62);
    const fade=unit((1-p)*4);
    c.save();
    c.globalAlpha*=fade;
    if(kind===10) {
      // Draw the seal, then materialize the sorcerer between rising wisps.
      sigil(c,t,65*unit(p*5),color);
      for(let i=0;i<17;i++) {
        const a=i*2.4+t;
        const h=((i*67+p*135)%96)*unit(p*4);
        const x=cos(a)*52;
        line(c,x,43-h,x,43-h*0.6,'#72ffb45c');
        star(c,x,43-h,3,color);
      }
    } else if(kind===11) {
      // A moving shadow precedes the swoop, then a ring of cinders on landing.
      const impact=unit((p-0.6)*3);
      ring(c,0,40,88*impact,0.24,color);
      for(let i=0;i<32;i++) {
        const dx=cos(i*2.4)*impact*109, dy=40-sin(impact*3.14)*(12+i%7*5);
        line(c,dx,dy,dx*0.92,dy+5,'#ff5227');
        pixel(c,dx,dy,2,2,'#ffdf87');
      }
    } else {
      // Cracks open before the King thrusts through the floor.
      for(let j=0;j<8;j++) {
        let x=0,y=44;
        for(let i=0;i<8*unit(p*4);i++) {
          const a=j*TAU/8+0.62*sin(17*i+j);
          const u=x+13*cos(a),v=y+6*sin(a);
          line(c,x,y,u,v,'#4e0917',4);
          line(c,x,y,u,v,color,2);
          line(c,x,y,u,v,'#ffc95b');
          x=u; y=v;
        }
      }
      glow(c,0,38,88*unit(p*5),color);
    }
    c.restore();
    c.save();
    if(kind===10) {
      c.globalAlpha*=rise;
      c.translate(0,round((1-rise)*25));
    } else if(kind===11) {
      const fall=1-unit(p/0.62);
      c.translate(round(-fall*118),round(-200*fall*fall+5*sin(rise*Math.PI)));
    } else {
      c.beginPath(); c.rect(-80,-64,160,111); c.clip();
      c.translate(0,round(110*(1-rise)**2));
    }
    sprite(c,row+(p<0.86?1:0),f,0.68*unit(1-Math.abs(p-0.7)*7));
    c.restore();
  }
  function draw(c,e,t) {
    const k=e.kind, rage=e.phase===3 || e.hp<e.max*0.3;
    const color=k===10 && rage?'#f187ff':colors[k];
    const f=Math.floor(t*(rage?12:8))%6;
    enter(c,e);
    shadow(c,44,k===11?50:37);
    if(k===22) {
      const rise=unit(1-e.intro/1.6);
      const hue=rage?'#fd88ef':color;
      glow(c,0,0,e.cast>0||e.guard>0?88:62,hue);
      ring(c,0,-12,38+4*sin(t*3),1,hue);
      sigil(c,t*1.3,46+7*sin(t*4),hue);
      c.globalAlpha=rise;
      c.translate(0,round((1-rise)*40));
      c.scale(1.8,1.8);
      drawActor(23,f,0,0,1,1,e.flash>0.07||e.guard>0&&f%2);
      c.restore();
      return;
    }
    if(e.intro>0) {
      entrance(c,k,t,unit(1-e.intro/1.6),f);
      c.restore();
      return;
    }
    if(rage || e.guard>0) {
      glow(c,0,0,76+sin(t*7)*6,color);
      for(let i=0;i<24;i++) {
        const a=i*2.4+t*0.7, h=(i*51+t*72)%108;
        const x=cos(a)*(k===11?73:55), y=44-h+12*sin(a);
        star(c,x,y,1+2*sin(i+t*7),color);
      }
      if(e.guard>0) ring(c,0,0,56+18*(1-e.guard/0.64),1,color);
    }
    const casting=e.cast>0;
    const row=rows[k]+(rage?2:0)+(casting?1:0);
    sprite(c,row,f,e.flash>0.065?0.38:0);
    if(casting) {
      const u=k===10?-36:k===11?36:51;
      const v=k===10?-25:k===11?-17:-39;
      const power=unit(1-e.cast/(e.castTime || 1.07));
      glow(c,u,v,14+power*19,color);
      for(let i=0;i<14;i++) {
        const a=i*2.4+t*4;
        const r=4+(1-power)*30+i%3*3;
        star(c,u+r*cos(a),v+r*sin(a),1+i%3,color);
      }
      star(c,u,v,4+7*power,'#fff8be');
    }
    c.restore();
  }

  // Keep fragments tied to their original pixel positions so each break-up
  // is deterministic even while the simulation clock is frozen.
  function death(c,e,t,progress) {
    const k=e.kind, p=unit(progress), color=colors[k];
    const row=rows[k]+2, f=Math.floor(t*12)%6;
    const burst=unit((p-0.24)/0.76);
    enter(c,e);
    if(k===22) {
      c.save();
      c.globalAlpha=1-burst;
      c.scale(1.8,1.8);
      drawActor(23,f,0,-burst*22,1,1,p>0.15);
      c.restore();
    } else if(p<0.24) {
      c.translate(round(3*sin(p*130)),0);
      sprite(c,row,f,p*3.8);
    } else {
      c.save();
      c.globalAlpha*=unit((1-burst)*2-0.28);
      for(let y=-56;y<48;y+=8) for(let x=-80;x<80;x+=8) {
        const seed=sin(377*x+521*y);
        let u=x, v=y;
        if(k===10) {
          // The body contracts into the gem. Loose souls spiral upward.
          const r=unit(1-2*burst);
          const a=burst*(3+seed);
          u=r*(x*cos(a)-y*sin(a));
          v=r*(x*sin(a)+y*cos(a))-60*burst*burst;
        } else if(k===11) {
          // Burning feathers and scales fall back into the arena.
          u+=burst*(x*0.77+seed*29);
          v+=burst*(96*burst-46+seed*42);
        } else {
          // The suit of armor tears apart along its glowing fault lines.
          u+=Math.sign(x+4)*burst*(85+42*seed);
          v+=burst*(y*0.84-10+30*seed);
        }
        c.drawImage(assets.bosses,f*160+80+x,row*128+64+y,8,8,round(u),round(v),8,8);
      }
      c.restore();
    }
    c.globalAlpha*=unit((1-p)*3);
    if(k===10) sigil(c,p*5,58*(1-burst),color);
    if(k===5) {
      const length=round(130*sin(Math.PI*p));
      line(c,0,-length,0,length,'#ff3253',4);
      line(c,-length,0,length,0,'#ffd378',2);
    }
    glow(c,0,0,31+55*sin(p*Math.PI),color);
    star(c,0,0,round(22*sin(p*Math.PI)),'#fff9cf');
    for(let j=0;j<46;j++) {
      const a=j*2.4+burst*(k===10?4:0);
      const r=burst*(62+j%7*9);
      const x=cos(a)*r, y=sin(a)*r+(k===10?-62*burst:k===11?45*burst*burst:0);
      star(c,x,y,(1-burst)*(j%6+1),j%3?color:'#ffe4a8');
    }
    ring(c,0,0,burst*110,0.76,color);
    c.restore();
  }
  function small(c,e,t,row) {
    enter(c,e);
    shadow(c,row===12?10:19,row===12?11:23);
    sprite(c,row,Math.floor(t*(row===12?12:7))%6,e.flash>0.065?0.6:0);
    c.restore();
  }
  return {
    draw, death,
    goblin:(c,e,t)=>small(c,e,t,12),
    merchant:(c,e,t)=>small(c,e,t,13),
    shrine:(c,e,t)=>small(c,e,t,14)
  };
})();

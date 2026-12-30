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
  // The six intermediate poses play forward on anticipation and back on release.
  function castingPose(c,e,f,rage,row,power,hit) {
    const lift=e.cast>0?unit(power*1.9):unit(e.strike/0.35);
    if(lift>0&&lift<1) sprite(c,row+Number(rage),Math.floor(6*lift),hit);
    else sprite(c,rows[e.kind]+(rage?2:0)+(lift===1?1:0),f,hit);
  }
  function spirit(c,x,y,a,color) {
    for(let j=6;j>0;j--) {
      const w=a+j*0.09;
      pixel(c,x-2*j*cos(w),y-2*j*sin(w),4-j/2,4-j/2,color+'88');
    }
    pixel(c,x-3,y-3,7,5,color);
    pixel(c,x-2,y,5,4,'#d4fff7');
    for(const s of [-1,1]) pixel(c,x+2*s-1,y-1,2,2,'#211735');
  }
  function lich(c,e,t,f,rage,color,power,hit) {
    const lift=sin(t*2.8)*4-9*power;
    // Loose souls weave behind the robe and gather at the staff.
    for(let j=0;j<6;j++) {
      const a=t*2+TAU*j/6;
      const pact=e.spell==='Grave pact';
      const r=46+8*sin(t+j)+(e.spell==='Soul volley'?17:-21)*power;
      const y=lift+12+sin(a)*(pact?22:36)-power*22;
      const x=r*cos(a);
      if(e.cast>0||j%2===0) spirit(c,x,y,a+Math.PI/2,color);
    }
    c.translate(round(2*sin(t*1.7)),round(lift+6*sin(Math.PI*e.strike/0.35)));
    castingPose(c,e,f,rage,15,power,hit);
    if(e.cast>0) {
      const r=14+power*20;
      const x=-36+2*sin(t*6),y=-8-power*20;
      glow(c,x,y,r,color);
      if(e.spell==='Soul volley') {
        for(let i=0;i<10;i++) {
          const a=t*3+TAU*i/10;
          star(c,x+cos(a)*r,y+sin(a)*r,3,color);
        }
      } else if(e.spell==='Death seals') {
        ring(c,x,y,r,1,color);
        for(const side of [-1,1]) line(c,x-r,y+side*r,x+r,y-side*r,'#ffd4ff');
      } else {
        for(let i=0;i<3;i++) {
          const u=x-12+i*12;
          line(c,u,y-15,u,y+15,'#d2fff1',2);
          line(c,u-4,y-8,u+4,y-8,'#92ffb6',2);
        }
      }
      star(c,x,y,3+power*10,'#f6ffde');
    }
  }

  function seals(c,b,u) {
    for(const m of b.trace) if(m.radius) {
      const {x,y,radius:r}=m;
      glow(c,x,y,r*1.55,'#b228de');
      ring(c,x,y,r,1,'#e8abff');
      for(let j=0;j<6;j++) {
        const a=j*TAU/6+u*1.2;
        const dx=cos(a)*r*0.75,dy=sin(a)*r*0.75;
        if(b.spell==='Grave pact') {
          const h=24*sin(u*Math.PI);
          line(c,x+dx,y+dy,x+dx,y+dy-h,'#76ffcc99',2);
          spirit(c,x+dx,y+dy-h,-Math.PI/2,'#78ffbb');
        } else {
          line(c,x+dx,y+dy,x-dy,y+dx,'#ff9cff');
          star(c,x+dx,y+dy,5,'#fff2e1');
        }
      }
    }
  }

  function wyrm(c,e,t,f,rage,power,hit) {
    // A downstroke lifts the torso. The dragon banks back to inhale.
    const stroke=sin(f*TAU/6-1.02),recoil=sin(Math.PI*e.strike/0.35);
    const heat=rage?'#ff4134':'#ff9225';
    c.translate(round(-7*power-5*recoil),round(-stroke*5-5*power));
    c.rotate(0.045*stroke-0.1*power+0.08*recoil);
    for(const sign of [-1,1]) {
      for(let i=0;i<7;i++) {
        const u=(t*1.7+i/7)%1;
        const x=sign*(48+22*u+4*sin(t*6+i)),y=8+41*u;
        pixel(c,x,y,2,2,i%2?'#ffd146':heat);
      }
      if(e.spell==='Wing storm'&&(power||recoil)) {
        const span=31+power*42;
        line(c,sign*25,-9,sign*span,-35+12*stroke,heat,2);
        glow(c,sign*span,-35+12*stroke,22,heat);
      }
    }
    castingPose(c,e,f,rage,17,power,hit);
    if(e.spell==='Dragon fire'&&e.strike>0) {
      glow(c,33,-15,25,'#ff5614');
      star(c,33,-15,11*recoil,'#fff3a4');
    }
    if(e.cast<=0) return;
    const ash=e.spell==='Ashfall';
    const x=34,y=-17;
    glow(c,x,y,18+20*power,heat);
    for(let i=0;i<14;i++) {
      const u=(i/14+t*2)%1;
      const dx=cos(i*7)*u*32,dy=sin(i*7)*u*32;
      if(ash) {
        const h=25+45*u;
        line(c,dx*1.8,-h,dx*1.8,-h+9,heat,2);
        star(c,dx*1.8,-h,3,'#ffed92');
      } else {
        line(c,x+dx+u*27,y+dy,x+dx*0.7+u*19,y+dy*0.7,heat,2);
      }
    }
    star(c,x,y,3+power*8,'#fff4a5');
  }
  function inferno(c,b,u) {
    for(const m of b.trace) {
      if(m.speed) continue;
      if(m.radius) {
        const r=m.radius;
        glow(c,m.x,m.y,r*1.45,'#ff4818');
        ring(c,m.x,m.y,r,1,'#ffb736');
        for(let i=0;i<15;i++) {
          const a=i*2.4;
          const x=m.x+r*cos(a)*u,y=m.y+r*sin(a)*u-65*u*(1-u);
          line(c,x,y,x-4*cos(a),y+7,'#ff5913',3);
          pixel(c,x,y,2,3,'#fff391');
        }
      } else {
        // Edge and core both end exactly at the marked lane's far cap.
        c.save();c.translate(m.x,m.y);c.rotate(m.angle);
        const start=m.length*u*u;
        for(let j=Math.floor(start);j<m.length;j+=3) {
          const flow=j-190*u;
          const h=round((0.77+0.14*sin(flow*0.16)+0.09*sin(flow*0.59))*m.width);
          const width=Math.min(3,m.length-j),y=2*sin(flow*0.1);
          pixel(c,j,-h,width,h*2,'#eb3d0a');
          pixel(c,j,y-h*0.7,width,h*1.4,'#ff9218');
          pixel(c,j,y-h*0.42,width,h*0.84,'#ffdb55');
          pixel(c,j,y-1,width,3,'#ffffcf');
          if(j%7===0) star(c,j,sin(j)*m.width,3,'#ffe78d');
        }
        c.restore();
      }
    }
  }
  function pyre(c,p,burst) {
    // The wing spars burn from the outside in before a plume of ash falls.
    for(const side of [-1,1]) {
      for(let i=0;i<9;i++) {
        const x=side*(15+i*7)*(1-burst*0.27),y=-7-i*3+69*burst*burst;
        const h=(12+10*sin(i*7+p*32))*sin(Math.PI*p);
        line(c,x,y,x+4*side,y-h,'#ff4912',4);
        line(c,x+1,y,x+3*side,y-h*0.8,'#ffe444',2);
      }
    }
    ring(c,0,41,99*burst,0.23,'#ff8c26');
    for(let i=0;i<36;i++) {
      const a=i*2.4,r=burst*(60+21*cos(i));
      const x=cos(a)*r,y=sin(a)*r-58*sin(burst*Math.PI)+83*burst*burst;
      line(c,x,y,x+3,y+6,'#351727',4);
      pixel(c,x,y,3,3,i%3?'#ff6c19':'#ffdf6d');
    }
  }

  function king(c,e,t,f,rage,power,hit) {
    const charge=e.charge>0;
    const foot=sin(f*Math.PI/3);
    const stride=charge?0.2:0.035*foot;
    if(charge) {
      // Echoes trail along the actual charge direction, including vertical rushes.
      for(let i=3;i>0;i--) {
        c.save();
        c.translate(-i*14*cos(e.aim)*e.face,-i*14*sin(e.aim));
        c.globalAlpha*=0.26-i*0.05;
        sprite(c,rage?10:8,f);
        c.restore();
      }
    } else if(!e.cast) {
      for(const s of [-1,1]) {
        const r=8+19*((t*3+(s+1)*0.25)%1);
        ring(c,s*15,43,r,0.2,'#ff67382e');
      }
    }
    c.translate(round(foot*2-power*3),round(2*cos(f*TAU/3)+4*power));
    c.rotate(stride-power*0.06);
    if(e.strike>0) sprite(c,21+Number(rage),Math.floor(6*(1-e.strike/0.35)),hit);
    else castingPose(c,e,f,rage,19,power,hit);
    if(e.cast>0) {
      const l=power*25+8;
      const x=50-12*power,y=-38-7*power;
      glow(c,x,y,l,'#ff2334');
      star(c,x,y,4+power*7,'#fff3a2');
      if(e.spell==='Throne of thorns') {
        for(let j=-4;j<=4;j++) {
          const u=16*j,h=23+23*cos(j);
          line(c,u*0.7,42,u,42-h*power,'#d12337',4);
          line(c,u*0.7,42,u,42-h*power,'#ffb139',1);
          star(c,u,42-h*power,3,'#ffeab3');
        }
      } else if(e.spell==='Crimson cross') {
        for(const s of [-1,1]) line(c,x-l,y+s*l,x+l,y-s*l,'#ff7589',2);
      } else {
        for(let i=0;i<12;i++) {
          const y=-34+i*6;
          line(c,-48,y,-48-(16+i%3*9)*power,y,'#ff333caa',2);
        }
      }
    }
    if(e.strike>0) {
      const a=(1-e.strike/0.35)*1.3-1.7;
      for(let i=0;i<30;i++) {
        const b=a-i/44;
        pixel(c,30+49*cos(b),7+49*sin(b),2,2,'#ffdb6e');
        pixel(c,30+45*cos(b),7+45*sin(b),3,3,'#ff2e43');
      }
    }
  }
  function crimson(c,b,u) {
    if(b.spell==='Royal charge') return;
    for(const m of b.trace) {
      if(m.speed) continue;
      if(m.radius) {
        glow(c,m.x,m.y,m.radius,'#fc1835');
        ring(c,m.x,m.y,m.radius,1,'#f43042');
        for(let i=0;i<16;i++) {
          const a=TAU*i/16;
          const x=m.x+cos(a)*m.radius,y=m.y+sin(a)*m.radius;
          line(c,x,y,x-10*cos(a),y-10*sin(a),'#ffcc61',2);
        }
      } else {
        c.save();c.translate(m.x,m.y);c.rotate(m.angle);
        const height=m.width*(1-u);
        pixel(c,0,-height,m.length,height*2,'#ec163e8f');
        pixel(c,0,-height*0.5,m.length,height,'#ff4352');
        pixel(c,0,-1,m.length,2,'#fffaa7');
        for(let x=6;x<m.length;x+=12) {
          const side=x%24===6?1:-1;
          line(c,x,0,x+6,height*side,'#ffef9c',2);
          star(c,x+5,height*side,2,'#fff0a2');
        }
        c.restore();
      }
    }
  }
  function crownFall(c,burst) {
    // The crown is kicked free of the helmet, then bounces below the split cuirass.
    const t=unit(burst*1.45);
    const y=-39+78*t*t-21*sin(Math.PI*t)-12*Math.abs(sin((burst*1.45-t)*9));
    c.save();
    c.translate(-27*t,y);
    c.rotate(t*TAU-0.23);
    pixel(c,-17,-2,34,8,'#9e3619');
    for(let i=-2;i<=2;i++) {
      const x=i*7,h=15-3*Math.abs(i);
      for(let j=0;j<h;j++) pixel(c,x-3+j/5,-j,7-j/3,1,'#ffbb26');
      star(c,x,-h,3,'#fffdb2');
    }
    pixel(c,-17,0,34,3,'#ffe77d');
    star(c,0,0,5,'#f51f39');
    c.restore();
  }

  function feather(c,x,y,a,size,color) {
    const dx=cos(a),dy=sin(a);
    for(let j=0;j<size;j++) {
      const span=sin(Math.PI*j/size)*size*0.21;
      const u=x+j*dx,v=y+j*dy;
      line(c,u,v,u+dy*span,v-dx*span,color);
      line(c,u,v,u-dy*span,v+dx*span,'#a27ff7');
      pixel(c,u,v,1,1,'#fffee6');
    }
  }

  function seraph(c,e,t,f,color,power,hit) {
    const rise=unit(1-e.intro/1.6);
    const release=e.strike>0;
    sigil(c,t*1.3,46+7*sin(t*4),color);
    c.globalAlpha=rise;
    const y=(1-rise)*43+5*cos(3*t)-11*power;
    c.translate(0,round(y));
    glow(c,0,0,e.cast>0||e.guard>0?88:62,color);
    const radius=39+4*sin(t*3)+10*power;
    const black=e.cast>0&&e.spell==='Black halo';
    if(black) {
      for(let j=-50;j<=50;j++) {
        const w=round(power*Math.sqrt(2500-j*j));
        pixel(c,-w,j-9,2*w,1,'#090218d9');
      }
    }
    ring(c,0,-9,radius,1,black?'#ff94eb':color);
    for(let i=0;i<10;i++) {
      const a=t*0.83+TAU*i/10;
      feather(c,cos(a)*radius,sin(a)*radius-9,a+Math.PI*0.38,10+5*power,color);
    }
    c.save();
    c.scale(1.8,1.8);
    const lift=unit(power*1.85);
    const row=release?26:lift>=1?25:e.cast>0?24:23;
    const frame=release?Math.floor(6*(1-e.strike/0.35)):row===24?Math.floor(lift*6):f;
    sprite(c,row,frame,hit||((e.guard>0&&f%2)?0.46:0));
    c.restore();
    if(e.cast<=0) return;
    if(e.spell==='Fallen stars') {
      for(let i=-2;i<=2;i++) {
        const x=i*22,y=-69+i*i*5+5*cos(9*t+i);
        star(c,x,y,4+7*power,'#fff0b2');
        line(c,x,y+3,x,y+13*power,color);
      }
    } else if(black) {
      ring(c,0,2,20*power,1,'#ffe3ff');
      glow(c,0,2,18,'#bc22ef');
      star(c,0,2,8,'#ffdeff');
    } else {
      for(const side of [-1,1]) {
        for(let j=0;j<4;j++) {
          const a=-1+j*0.43,d=46+power*21;
          feather(c,side*cos(a)*d,sin(a)*d,side===1?a:Math.PI-a,17,color);
        }
      }
    }
  }

  function starlight(c,b,u) {
    for(const m of b.trace) {
      if(m.speed) continue;
      c.save();c.translate(m.x,m.y);
      if(m.radius) {
        const r=m.radius;
        ring(c,0,0,r,1,'#a4ffff');
        if(b.spell==='Black halo') {
          glow(c,0,0,r,'#6810e3');
          ring(c,0,0,r*(1-u),1,'#fb7fff');
          for(let i=0;i<12;i++) {
            const a=i*TAU/12+u*2;
            feather(c,r*cos(a),r*sin(a),a+2.5,22,'#ee9fff');
          }
        } else {
          const h=round(110*(1-u));
          pixel(c,-4,-h,8,h,'#81ffff88');
          pixel(c,-1,-h,2,h,'#fff7c2');
          glow(c,0,0,r*1.5,'#92daff');
          star(c,0,0,17*(1-u),'#fffed1');
        }
      } else {
        c.rotate(m.angle);
        pixel(c,0,-m.width,m.length,2*m.width,'#6f42dd77');
        pixel(c,0,-1,m.length,3,'#affcff');
        for(let x=20;x<m.length-10;x+=30) {
          feather(c,x,0,Math.PI-0.5,18,'#96fdff');
          feather(c,x+12,0,Math.PI+0.5,18,'#96fdff');
        }
      }
      c.restore();
    }
  }

  function eclipse(c,p,burst,f) {
    // Split the halo and let the two wings tumble independently into the eclipse.
    const r=44*sin(p*Math.PI);
    c.globalAlpha=unit(3*(1-p));
    glow(c,0,-6,r*2.6,'#a12ffd');
    for(let j=-round(r);j<=round(r);j++) {
      const w=round(Math.sqrt(Math.max(0,r*r-j*j)));
      pixel(c,-w,j-6,w*2,1,'#100628');
    }
    ring(c,0,-6,r,1,'#fff5b6');
    if(p<0.24) {
      c.save();c.scale(1.8,1.8);sprite(c,25,f,p*3.6);c.restore();
    } else {
      for(const side of [-1,1]) {
        c.save();
        c.translate(side*72*burst,69*burst*burst-27*sin(burst*Math.PI));
        c.rotate(side*burst*2.65);
        c.scale(1.8,1.8);
        c.globalAlpha*=1-burst;
        c.drawImage(assets.bosses,160*f+(side>0?80:0),25*128,80,128,
          side>0?0:-80,-64,80,128);
        c.restore();
      }
    }
    for(let i=0;i<24;i++) {
      const a=i*2.4+burst*2,d=42+burst*(42+40*sin(i*5));
      feather(c,d*cos(a),d*sin(a)+burst*burst*49,a+burst*5,13,'#70fafa');
    }
    for(let i=0;i<8;i++) {
      const a=i*TAU/8,d=burst*78;
      const x=d*cos(a),y=-48+d*sin(a)+66*burst*burst;
      line(c,x,y,x+11*cos(6*burst+a),y+7*sin(6*burst+a),'#ffce66',3);
      star(c,x,y,3,'#fff7ac');
    }
    star(c,0,-6,29*Math.max(0,1-6*Math.abs(p-0.78)),'#fffeed');
  }

  function draw(c,e,t) {
    const k=e.kind, rage=e.phase===3 || e.hp<e.max*0.3;
    const color=k===10 && rage?'#f187ff':colors[k];
    const f=Math.floor(Math.max(0,t)*(rage?12:8))%6;
    const power=e.cast>0?unit(1-e.cast/e.castTime):0;
    const hit=e.flash>0.065?0.38:0;
    if(e.trace&&e.strike>0) {
      const u=1-e.strike/0.35;
      c.save();c.globalAlpha=unit(2*(1-u));
      if(k===10) seals(c,e,u);
      if(k===11) inferno(c,e,u);
      if(k===5) crimson(c,e,u);
      if(k===22) starlight(c,e,u);
      c.restore();
    }
    enter(c,e);
    shadow(c,44,k===11?50:37);
    if(k===22) {
      seraph(c,e,t,f,rage?'#fd88ef':color,power,hit);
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
    if(k===10) lich(c,e,t,f,rage,color,power,hit);
    else if(k===11) wyrm(c,e,t,f,rage,power,hit);
    else king(c,e,t,f,rage,power,hit);
    c.restore();
  }

  // Keep fragments tied to their original pixel positions so each break-up
  // is deterministic even while the simulation clock is frozen.
  function death(c,e,t,progress) {
    const k=e.kind, p=unit(progress), color=colors[k];
    const f=Math.floor(t*12)%6;
    const burst=unit((p-0.24)/0.76);
    enter(c,e);
    if(k===22) {
      eclipse(c,p,burst,f);
      c.restore();
      return;
    }
    const row=rows[k]+2;
    if(p<0.24) {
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
    if(k===11) pyre(c,p,burst);
    if(k===10) {
      sigil(c,p*5,58*(1-burst),color);
      // The soul vessel breaks. Its prisoners spiral out in a rising column.
      for(let i=0;i<12;i++) {
        const a=TAU*i/12+burst*6;
        const r=48*(1-burst)+10*sin(3*a);
        const x=cos(a)*r,y=24+sin(a)*r*0.6-135*burst*burst*(0.55+(i%4)*0.2);
        spirit(c,x,y,-1.6,color);
      }
      if(burst>0) {
        const h=154*sin(Math.PI*burst);
        line(c,0,0,0,-h,'#5fffe977',6);
        line(c,0,0,0,-h,'#dcfff1',2);
        star(c,0,-h,10,color);
      }
    }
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
    if(k===5) crownFall(c,burst);
    c.restore();
  }
  function small(c,e,t,row) {
    enter(c,e);
    shadow(c,19,23);
    sprite(c,row,Math.floor(t*7)%6,e.flash>0.065?0.6:0);
    c.restore();
  }
  return {
    draw, death,
    merchant:(c,e,t)=>small(c,e,t,13),
    shrine:(c,e,t)=>small(c,e,t,14)
  };
})();

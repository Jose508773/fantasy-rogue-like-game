'use strict';

// Each sprite row is a twelve-frame animation. Keep this order in tools/weapons.py.
const WeaponArt=(()=>{
  const clips={
    duskblade:{row:0,light:'#655aff'},
    cleaver:{row:1,light:'#ff1845'},
    reaper:{row:2,light:'#9141ff'},
    innerHalo:{row:3,light:'#ff2d89'},
    outerHalo:{row:4,light:'#8d72ff'},
    soulCut:{row:5,light:'#b634ff'},
    storm:{row:6,light:'#278fff',anchor:102},
    breaker:{row:7,light:'#ffb412',anchor:102},
    chain:{row:8,light:'#ff951d'},
    blight:{row:9,light:'#28ff8a',ground:true},
    plague:{row:10,light:'#fc3eae',ground:true},
    briar:{row:11,light:'#92ea36'},
    thorn:{row:12,light:'#26ff80'},
    leaves:{row:13,light:'#93e636'},
    snare:{row:14,light:'#8cef67'},
    axe:{row:15,light:'#ffb059'},
    maul:{row:16,light:'#48c5ff'},
    split:{row:17,light:'#ff922d',ground:true},
    crater:{row:18,light:'#27e4ff',ground:true},
    aftershock:{row:19,light:'#47d6ff',ground:true},
    moon:{row:20,light:'#7fd4ff'},
    blackSun:{row:21,light:'#bc47ff'},
    lunar:{row:22,light:'#83daff'},
    eclipse:{row:23,light:'#cd58ff',ground:true},
    bell:{row:24,light:'#ffd454'},
    wingedBell:{row:25,light:'#ffe773'},
    sunBell:{row:26,light:'#ffcc2c',ground:true},
    choir:{row:27,light:'#ffdd80',ground:true},
  };

  // Sprites have 10 pixels of headroom for light, sparks and flying debris.
  function draw(name,frame,x,y,radius,angle=0,flip=1) {
    const clip=clips[name], scale=radius/54;
    gfx.save();
    gfx.translate(Math.round(x),Math.round(y));
    gfx.rotate(angle);
    gfx.scale(scale,scale*flip);
    gfx.drawImage(assets.weapons,128*frame,128*clip.row,128,128,-64,-(clip.anchor||64),128,128);
    gfx.restore();
  }

  function blades(r) {
    for(const blade of r.blades()) {
      const name=!r.evolved[3]?'reaper':blade.sign>0?'innerHalo':'outerHalo';
      draw(name,Math.floor(r.time*24)%12,blade.x,blade.y,36,blade.a,blade.sign);
    }
  }

  function chain(f,frame) {
    // Keep the endpoints locked even if knockback moves both targets.
    let x=f.x,y=f.y;
    gfx.save();
    gfx.globalAlpha=Math.min(1,(12-frame)/5);
    for(let j=1;j<=10;j++) {
      const offset=j===10?0:Math.sin(j*11+Math.floor(frame/2)*7)*6;
      const u=f.x+(f.toX-f.x)*j/10+offset, v=f.y+(f.toY-f.y)*j/10-offset;
      line(gfx,x,y+1,u,v+1,'#ff8108');
      line(gfx,x,y,u,v,'#ffffc5');
      if(j===frame+1||j===frame-4) diamond(gfx,u,v,3,'#ffeb8e');
      x=u; y=v;
    }
    gfx.restore();
  }

  function arrow(s) {
    draw(s.evolved?'thorn':'briar',Math.floor(s.age*24)%12,s.x,s.y,s.evolved?34:30,s.a);
  }

  function drop(b) {
    if(b.visual!=='split'&&b.visual!=='crater') return;
    const t=1-b.wait/b.delay, maul=b.visual==='crater';
    const color=maul?'#7affff':'#ffdb6c', d=18-11*t;
    for(const side of [-1,1]) {
      line(gfx,b.x-d,b.y,b.x,b.y+side*d*0.65,color);
      line(gfx,b.x+d,b.y,b.x,b.y+side*d*0.65,color);
    }
    const y=b.y-8-84*(1-t*t);
    draw(maul?'maul':'axe',Math.floor(t*12),b.x,y,maul?35:30,(maul?-0.45:1.35)*(1-t));
  }

  function disc(s) {
    const spin=Math.floor(s.age*30)%12;
    if(s.returning) {
      gfx.save();
      gfx.translate(Math.round(s.x),Math.round(s.y));
      gfx.rotate(s.a);
      const color=s.evolved?'#ef82ff':'#affdff';
      for(let i=0;i<3;i++) {
        const x=16+(spin+i*4)*2%24;
        diamond(gfx,-x,Math.sin(x*0.3)*5,2-i*0.5,color);
      }
      gfx.restore();
    }
    draw(s.evolved?'blackSun':'moon',s.returning?(spin+6)%12:spin,s.x,s.y,s.evolved?29:26,s.a);
  }

  function impact(f) {
    const frame=Math.min(11,Math.floor(f.age*12/f.duration));
    if(f.art==='chain') {
      chain(f,frame);
      draw(f.art,frame,f.toX,f.toY,f.radius);
      return;
    }
    if(f.art==='sunBell'||f.art==='choir') {
      const choir=f.art==='choir', t=f.age/f.duration;
      // Offset each wider wave by half a petal. The old bell fades before the next toll.
      draw(f.art,frame,f.x,f.y,f.radius,choir?(f.radius/17)*Math.PI/12:0);
      if(t>=0.74) return;
      gfx.save();
      gfx.globalAlpha=Math.min(1,(0.74-t)*5);
      draw(choir?'wingedBell':'bell',frame,f.x,f.y-37-12*t,choir?27:21,0.42*Math.cos(3*Math.PI*t)*(1-t));
      gfx.restore();
      return;
    }
    draw(f.art,frame,f.x,f.y,f.radius,f.angle);
  }

  return {clips,impact,blades,arrow,drop,disc};
})();

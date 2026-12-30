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
  };

  // Sprites have 10 pixels of headroom for light, sparks and flying debris.
  function draw(name,frame,x,y,radius,angle=0,flip=1) {
    const clip=clips[name], scale=radius/54;
    gfx.save();
    gfx.translate(Math.round(x),Math.round(y));
    gfx.rotate(angle);
    gfx.scale(scale,scale*flip);
    gfx.drawImage(assets.weapons,128*frame,128*clip.row,128,128,-64,-64,128,128);
    gfx.restore();
  }

  function blades(r) {
    for(const blade of r.blades()) {
      const name=!r.evolved[3]?'reaper':blade.sign>0?'innerHalo':'outerHalo';
      draw(name,Math.floor(r.time*24)%12,blade.x,blade.y,36,blade.a,blade.sign);
    }
  }

  function impact(f) {
    const frame=Math.min(11,Math.floor(f.age*12/f.duration));
    draw(f.art,frame,f.x,f.y,f.radius,f.angle);
  }

  return {clips,impact,blades};
})();

'use strict';

// The order matches tools/monsters.py. Armored and gilded poses follow each base row.
const FoeArt=(()=>{
  // Kind, walking frames per second, seconds to settle on the ground.
  const roster=[
    [0,11,0.60],[3,7,0.73],[9,5,0.86],
    [1,16,0.58],[6,13,0.77],[7,17,0.55],
    [2,8,0.79],[4,8,0.71],[8,10,0.64],
    [13,10,0.65],[15,7,0.85],[17,8,0.74],
    [14,7,0.79],[16,6,0.78],[18,9,0.72],
    [19,10,0.98],[20,13,0.89],[21,7,1.04],
    [12,15,0.84],
  ];
  const styles=[];
  let rows=0,flash;
  for(const [kind,rate,death] of roster) {
    styles[kind]={row:rows,rate,death};
    rows+=kind<10?3:1;
  }

  function frame(e,t) {
    if(e.mini) {
      if(e.cast>0) return 6+Math.floor(5*(1-e.cast/e.castTime));
      if(e.charge>0) return 11+Math.floor(7*(1-e.charge/0.5));
    }
    if(e.ritual) return 6+Math.floor(5*(1-e.ritual.remaining/0.85));
    if(e.link?.warmup>0) return 6+Math.floor(5*(1-e.link.warmup/0.8));
    if(e.lane) return 6+Math.floor(5*(1-e.lane.remaining/e.lane.duration));
    if(e.block>0) return 11+Math.floor(7*(1-e.block/0.32));
    if((e.kind===4||e.kind===8)&&e.range<(e.kind===4?228:215)&&e.next<0.45)
      return 6+Math.min(4,Math.floor(5*(1-e.next/0.45)));
    if(e.kind===6) {
      if(e.wind>0) return 6+Math.floor(5*(1-e.wind/0.38));
      if(e.charge>0) return 11+Math.floor(7*(1-e.charge/0.4));
    }
    // Five anticipation poses, seven striking and recovering, then the next stride.
    if(e.strike>0) return 11+Math.min(6,Math.floor((0.35-e.strike)*20+1e-6));
    const near=1-(e.range-e.r-7)/Math.max(9,e.speed*0.32);
    if(near>0&&e.melee) return 6+Math.min(4,Math.floor(near*5));
    return Math.floor(Math.max(0,t)*styles[e.kind].rate+e.phase)%6;
  }

  function pose(c,e,index,scale,hit=false) {
    const sx=80*index,sy=80*(styles[e.kind].row+(e.armor||0));
    c.save();
    c.translate(Math.round(e.x),Math.round(e.y));
    c.scale(e.face*scale,scale);
    c.drawImage(assets.monsters,sx,sy,80,80,-40,-40,80,80);
    if(hit) {
      // Tint only the current pose, even on devices with small texture budgets.
      if(!flash) {
        const tile=document.createElement('canvas');
        tile.width=tile.height=80;
        flash=tile.getContext('2d');
      }
      flash.globalCompositeOperation='copy';
      flash.drawImage(assets.monsters,sx,sy,80,80,0,0,80,80);
      flash.globalCompositeOperation='source-in';
      flash.fillStyle='#ffeed9'; flash.fillRect(0,0,80,80);
      c.globalAlpha*=0.7;
      c.drawImage(flash.canvas,-40,-40);
    }
    c.restore();
  }

  function draw(c,e,t,scale) {
    pose(c,e,frame(e,t),scale,e.flash>0.065);
  }

  function remains(c,d,fade) {
    const t=Math.min(1,d.age/styles[d.kind].death);
    c.globalAlpha=fade;
    pose(c,d,18+Math.min(11,Math.floor(t*12)),d.elite?1.3:1);
  }

  // The Widow spins webs inside the marked nests, then burns the spokes away.
  function web(c,mark,r,power) {
    c.save();
    c.globalAlpha=power*0.86;
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4, b=a+Math.PI/4;
      const x=r*Math.cos(a),y=r*Math.sin(a);
      line(c,mark.x,mark.y,mark.x+x,mark.y+y,'#f55132');
      for(let j=1;j<=3;j++) {
        const d=j*power/4;
        line(c,mark.x+x*d,mark.y+y*d,mark.x+r*d*Math.cos(b),mark.y+r*d*Math.sin(b),'#ffbd60');
      }
    }
    c.restore();
  }

  return {styles,rows,frame,draw,remains,web};
})();
if(typeof module!=='undefined') module.exports=FoeArt;

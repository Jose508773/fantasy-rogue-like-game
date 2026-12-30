'use strict';

// Every animation follows the run clock. Pausing and revisiting a location
// preserve the weather, and visual effects never consume gameplay randomness.
window.Atmosphere = (() => {
  const lights = new Map(), remains = new Map(), stains = [];
  const mist = [], motes = [], mapMemory = new WeakMap();
  const spellColors = [
    '#ff392c','#ff6718','#9b38fb','#04ef92','#ffd436','#ffe980',
    null,null,'#ffce52','#fb7434','#2cbaff'
  ];
  const shotColors = ['#18caff','#ff510c','#ee183b','#35e180','#806dff'];
  const mod = (n, span) => n - Math.floor(n / span) * span;
  const round = Math.round;
  const cycle = Math.PI * 2;

  function canvas(w,h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function init() {
    if (mist.length) return;
    let seed = 0x699151;
    const random = () => {
      seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
      return seed / 4294967296;
    };
    // Tileable value noise with short, wispy horizontal ridges.
    const layers = [4,8,16,32].map(n => {
      const values = Array.from({length:n*n},random);
      const sample = (x,y) => values[(x%n)+(y%n)*n];
      return (u,v) => {
        const x = Math.floor(u*n), y = Math.floor(v*n);
        const dx = u*n-x, dy = v*n-y;
        const a = sample(x,y)*(1-dx)+sample(x+1,y)*dx;
        const b = sample(x,y+1)*(1-dx)+sample(x+1,y+1)*dx;
        return a*(1-dy)+b*dy;
      };
    });
    for (const color of ['#9aabdf','#ed4446']) {
      const tile = canvas(160,80), c = tile.getContext('2d');
      c.fillStyle = color;
      for (let y=0;y<80;y++) for (let x=0;x<160;x++) {
        let a = 0;
        for (let i=0;i<layers.length;i++) a += layers[i](x/160,y/80) / (1<<i);
        c.globalAlpha = Math.max(0, Math.min(1, (a-0.81)*1.45));
        c.fillRect(x,y,1,1);
      }
      mist.push(tile);
    }
    for (let i=0;i<144;i++) {
      motes.push({x:random()*512, y:random()*384, phase:random()*cycle, speed:random()});
    }
    for (let i=0;i<6;i++) {
      const stain = canvas(48,32), c = stain.getContext('2d');
      for (let j=0;j<43;j++) {
        const a = random()*cycle, d = random()**2*21;
        const x = 24+d*Math.cos(a), y = 16+d*0.63*Math.sin(a);
        const size = round(1+(21-d)*random()*0.27);
        box(c,x-size/2,y-size/2,size,Math.ceil(size*0.62),j%3?'#5a0a24':'#860e2f');
      }
      stains.push(stain);
    }
  }

  function light(c,color,x,y,r,power,aspect=1) {
    if (!lights.has(color)) {
      const lamp = canvas(96,96), g = lamp.getContext('2d');
      const falloff = g.createRadialGradient(48,48,0,48,48,48);
      for (const [t,alpha] of [[0,'ff'],[.2,'99'],[.52,'39'],[1,'00']])
        falloff.addColorStop(t,color+alpha);
      box(g,0,0,96,96,falloff);
      lights.set(color,lamp);
    }
    c.globalAlpha = Math.min(1,power);
    c.drawImage(lights.get(color),round(x-r),round(y-r*aspect),round(r*2),round(r*2*aspect));
  }

  function corpse(c,d) {
    if (!FoeArt.styles[d.kind] && !remains.has(d.row)) {
      const body = canvas(64,64), g = body.getContext('2d');
      g.drawImage(assets.actors,128,d.row*64,64,64,0,0,64,64);
      g.globalCompositeOperation = 'source-atop';
      box(g,0,0,64,64,'#14091e85');
      remains.set(d.row,body);
    }
    const fade = Math.min(1,(3-d.age)*0.63);
    if (fade<=0) return;
    const x = round(d.x), y = round(d.y+5);
    const mark = mod(x*13+y*19,stains.length);
    c.globalAlpha = fade*0.73;
    c.drawImage(stains[mark],x-24,y-16);
    if (FoeArt.styles[d.kind]) {
      FoeArt.remains(c,d,fade);
      return;
    }
    c.save();
    c.translate(x,y);
    c.scale(d.face,0.67);
    c.rotate(-Math.min(1,d.age*6+0.12)*1.54);
    c.globalAlpha = fade*0.82;
    c.drawImage(remains.get(d.row),-32,-60+(heights[d.row]||28)/2);
    c.restore();
  }

  function floor(c,r,left,top,w,h) {
    init();
    c.save();
    const t = r.time, blood = r.event?.type==='blood';
    if (blood) box(c,left,top,w,h,'#8d081f38');
    for (const d of r.corpses || []) {
      if (d.x>=left-32 && d.x<=left+w+32 && d.y>=top-32 && d.y<=top+h+32) corpse(c,d);
    }
    c.globalCompositeOperation = 'lighter';
    // World.draw handles the flames. Cast their light on the ground below them.
    for (const tile of World.visibleDistricts || []) for (const f of tile.fires) {
      const x = 640*tile.cx+f.x, y = 448*tile.cy+f.y+33;
      if (x<left-84 || x>left+w+84 || y<top-46 || y>top+h+46) continue;
      const pulse = Math.sin(t*12+f.phase)+Math.cos(t*23+f.phase);
      light(c,'#ff6421',x,y,84+4*pulse,0.14+pulse*0.025,0.5);
    }
    light(c,blood?'#fb3d29':'#ffbd81',r.player.x,r.player.y,78,0.10+0.016*Math.sin(t*3));
    let budget = 32;
    for (let i=r.fx.length-1;i>=0 && budget>0;i--) {
      const f = r.fx[i], color = f.art?WeaponArt.clips[f.art].light:spellColors[f.row];
      if (!color) continue;
      const a = 1-f.age/f.duration;
      if (a<=0) continue;
      const radius = Math.min(150,f.art?f.radius*1.4:56*f.scale);
      light(c,color,f.x,f.y,radius,a*(f.row===4?0.48:0.26));
      budget--;
    }
    for (const s of r.shots) {
      if (!budget || !shotColors[s.type] || s.x<left-36 || s.x>left+w+36 ||
          s.y<top-36 || s.y>top+h+36) continue;
      light(c,shotColors[s.type],s.x,s.y,s.type===2?22:34,s.type===3?0.16:0.26);
      budget--;
    }
    c.restore();
  }

  function air(c,r,left,top,w,h) {
    c.save();
    const t = r.time, blood = r.event?.type==='blood';
    const fire=r.terrain==='fire',blight=r.terrain==='blight';
    const rain = blood || fire ? 0 : Math.max(0,Math.min(1,Math.sin((t-13)*cycle/64)*1.5));
    for (let layer=0;layer<2;layer++) {
      const width = 480-layer*160, height = 160-layer*38;
      const x0 = left-mod(left+round(t*(layer?15:-7)),width);
      const y0 = top-mod(top+round(t*3)+layer*84,height);
      c.globalAlpha = (layer?0.07:0.105)+(blood?0.06:rain*0.022);
      for (let x=x0;x<left+w;x+=width) for (let y=y0;y<top+h;y+=height)
        c.drawImage(mist[blood||fire?1:0],x,y,width,height);
    }
    // The same repeating world cell covers arbitrarily tall and wide views.
    const count = fire?126:blood?90:Math.ceil(39+rain*95);
    for (let i=0;i<count;i++) {
      const m = motes[i], drop = i>=39 && !blood && !fire;
      const u = t*(m.speed+0.5);
      const x0 = m.x+(drop ? -59*u : Math.sin(u+m.phase)*8+t*8);
      const y0 = m.y+(drop ? u*231 : -u*16);
      const px = left+mod(x0-left,512), py = top+mod(y0-top,384);
      const shimmer = (1+Math.sin(t*2.6+m.phase))/2;
      c.globalAlpha = drop ? rain*0.24 : (0.23+0.61*shimmer)*(blood?1:1-rain*.55);
      for (let x=px;x<left+w;x+=512) for (let y=py;y<top+h;y+=384) {
        if (drop) {
          box(c,x,y,1,3,'#95c3f1');
          box(c,x-1,y+3,1,3,'#bad9ff');
        } else {
          box(c,x,y,1,shimmer>0.85?2:1,blight&&!blood?'#e088ff':blood||i%4?'#ff7532':'#ffe792');
          if (shimmer>0.91) box(c,x,y+1,1,1,'#ffe684');
        }
      }
    }
    c.restore();
  }

  // Match the pose, hand, feet and cape offsets in tools/actors.py exactly.
  // All pixel positions are in the character's unmirrored local foot space.
  function equipment(c,r) {
    const p = r.player, t = r.time, rank = r.items;
    const swing = p.swing>0, run = !swing && (p.move || p.dash>0);
    const f = swing ? Math.floor((0.31-p.swing)*19) : Math.floor(t*(run?12:7))%6;
    const up = (swing?[0,-1,-1,0,0,0]:run?[0,-1,0,0,-1,0]:[0,0,0,-1,-1,-1])[f];
    const lean = swing ? [-1,-1,0,2,1,0][f] : run?1:0;
    const arm = lean+(run?round(2*Math.sin(cycle*f/6+0.52)):0);
    const bright = '#fffab8', trim = '#ffba49', dark = '#602738', mail = '#b9dffe';
    c.save();
    c.translate(round(p.x),round(p.y+17));
    c.scale(p.face,1);
    c.globalAlpha = p.inv>0&&p.red>0&&Math.floor(t*24)%2 ? 0.6 : 1;
    if (rank[12]) {
      // A quiver carried behind the left shoulder.
      for (let j=0;j<3;j++) {
        const x=lean-12-j*2, y=up-27+j;
        line(c,x,y,lean-9,up-16,'#63333a');
        line(c,x+1,y,x+1,up-21,'#bf8946');
        line(c,x-1,y-1,x+1,y+2,r.evolved[12]?'#98ff82':'#46af65');
        box(c,x,y,1,1,'#e0ffbc');
      }
    }
    if (rank[8]) for (const side of [1,-1]) {
      const x = side*(run ? round(5*Math.sin(cycle*f/6+0.52)):3);
      const y = -6-(run?Math.max(0,side*round(3*Math.sin(cycle*f/6+2.1))):0);
      box(c,x-1,y,3,1,trim);
      line(c,x-1,y,x-4,y-1,mail);
      if (rank[8]>=3) line(c,x-1,y-1,x-5,y-3,'#fffdea');
    }
    if (rank[7]) {
      // The pauldron grows an extra spike and gains gold trim at high ranks.
      const x = arm-7, y = up-16;
      for (let i=0;i<(rank[7]>=3?3:2);i++) {
        const u=x+i*3, v=y-i%2;
        line(c,u-1,v,u-3,v-5,ink);
        line(c,u,v,u-2,v-4,mail);
        line(c,u+1,v,u-1,v-2,'#627399');
        box(c,u-2,v-4,1,1,cream);
      }
      line(c,x-3,y+1,x+1,y-1,rank[7]>=4?bright:mail);
      line(c,x+1,y-1,x+5,y,rank[7]>=4?trim:'#7495b9');
    }
    if (rank[6]) {
      diamond(c,lean+2,up-16,2,dark);
      diamond(c,lean+2,up-16,1,'#fa1b3e');
      box(c,lean+2,up-17,1,1,bright);
    }
    if (rank[9]) {
      box(c,arm-7,up-11,4,3,dark);
      box(c,arm-7,up-11,4,1,trim);
      box(c,arm-6,up-10,2,1,bright);
    }
    if (rank[10]) {
      box(c,lean,up-11,3,3,trim);
      box(c,lean+1,up-10,1,1,'#fffaf1');
    }
    if (rank[11]) {
      diamond(c,lean+3,up-29,2,'#3d2d60');
      diamond(c,lean+3,up-29,1,'#54caff');
      box(c,lean+3,up-30,1,1,'#efffff');
    }
    if (rank[0]>1 && (!swing || f>1)) {
      const x = lean+(swing?[1,6,9,10,9,8][f]:8);
      const y = swing?[-19,-20,-16,-12,-9,-11][f]:-11+up;
      const angle = (swing?[-138,-99,-47,0,39,-8][f]:run?-40:-53)*Math.PI/180;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const at = (d,n) => [round(x+d*dx-n*dy),round(y+d*dy+n*dx)];
      const evolved = r.evolved[0];
      if (evolved) {
        for (let i=-2;i<=2;i++)
          line(c,...at(4,i),...at(17,i),['#ffb696','#ff4736','#f8193f','#a20c35','#4e132e'][i+2]);
        line(c,...at(17,-2),...at(20,-2),'#ffe4ab');
        line(c,...at(17,1),...at(19,-1),'#ff2347');
      } else {
        line(c,...at(4,0),...at(15,0),rank[0]>=4?bright:'#82edff');
      }
      for (const s of [-1,1]) line(c,...at(2,2*s),...at(3,4*s),trim);
    }
    c.restore();
  }

  // One map pixel = 16 world pixels. A district is 40 by 28 map pixels.
  // Remember only these tiny charts, never the full-resolution terrain canvas.
  function chart(tile) {
    const image = canvas(40,28), c = image.getContext('2d');
    const x = tile.landmark.x/16-tile.cx*40;
    const y = tile.landmark.y/16-tile.cy*28;
    const ground = tile.kind===2 ? '#233444' : '#353148';
    box(c,0,0,40,28,ground);
    for (let i=-20;i<20;i++) for (let j=-14;j<14;j++) {
      const east = j-y*Math.cos(i*Math.PI/40)-0.625*Math.sin(i*cycle/40);
      const north = i-x*Math.cos(j*Math.PI/28)+0.75*Math.sin(j*cycle/28);
      const road = Math.min(Math.abs(east),Math.abs(north));
      if (road<2) box(c,i+20,j+14,1,1,road<1?'#655a66':'#4f455a');
      else if (mod(i*37+j*23+i*j,19)<2) box(c,i+20,j+14,1,1,'#27243b');
    }
    const a = 20+round(x), b = 14+round(y);
    const stone = '#aa94a2';
    if (tile.kind===1) {
      for (const side of [-1,1]) for (let j=-1;j<=1;j++) {
        box(c,a+4*side-1,b+j*4-1,3,1,stone);
        box(c,a+4*side,b+j*4-2,1,4,stone);
      }
    } else if (tile.kind===2) {
      for (const u of [-5,0,5]) for (const v of [-3,3]) {
        diamond(c,a+u,b+v,2,'#56847a');
        box(c,a+u,b+v+2,1,1,'#bd8964');
      }
    } else if (tile.kind===4) {
      for (const v of [-5,5]) {
        box(c,a-6,b+v,13,1,stone);
        for (const u of [-6,6]) box(c,a+u-1,b+v-1,3,3,stone);
      }
    } else {
      diamond(c,a,b,4,tile.kind===5?gold:'#bd8295');
      diamond(c,a,b,3,'#392c4e');
      diamond(c,a,b,1,cream);
    }
    for (const f of tile.fires) box(c,20+f.x/16,14+(f.y+30)/16,1,1,'#ea8637');
    return image;
  }

  function explore(r) {
    if (!mapMemory.has(r)) {
      mapMemory.set(r,new Map());
      r.explored = new Set();
    }
    const charts = mapMemory.get(r);
    for (const district of World.visibleDistricts || []) {
      const key = district.cx+','+district.cy;
      if (!charts.has(key)) charts.set(key,chart(district));
    }
    const p = r.player;
    // Reveal 64-pixel tiles. Offset the Y grid to match district boundaries.
    const col = Math.floor(p.x/64), row = round(p.y/64);
    for (let i=col-4;i<=col+4;i++) for (let j=row-4;j<=row+4;j++) {
      if ((p.x-i*64-32)**2+(p.y-j*64)**2<258**2) r.explored.add(i+','+j);
    }
    return charts;
  }

  function map(c,r,x,y,w,h) {
    const charts = explore(r), p = r.player;
    const cx = round(x+w/2), cy = round(y+h/2);
    const originX = cx-round(p.x/16), originY = cy-round(p.y/16);
    c.save();
    cut(c,x-1,y-1,w+2,h+3,5,ink);
    cut(c,x,y,w,h,4,'#9d8590');
    cut(c,x+1,y+1,w-2,h-2,3,'#342c43');
    cut(c,x+2,y+2,w-4,h-4,2,'#100f22');
    c.beginPath();
    c.rect(x+3,y+3,w-6,h-6);
    c.clip();
    const x0 = Math.floor((x-originX)/4), y0 = Math.floor((y-originY+2)/4);
    for (let i=x0;i<=x0+Math.ceil(w/4);i++) for (let j=y0;j<=y0+Math.ceil(h/4);j++) {
      const a = originX+4*i, b = originY+4*j-2;
      if (!r.explored.has(i+','+j)) {
        if ((i+j)%2) box(c,a+1,b+1,1,1,'#282039');
        continue;
      }
      const dx = Math.floor((i+5)/10), dy = Math.floor((j+3)/7);
      const terrain = charts.get(dx+','+dy);
      if (terrain) c.drawImage(terrain,4*i+20-dx*40,4*j+12-dy*28,4,4,a,b,4,4);
      else box(c,a,b,4,4,'#312d44');
    }

    // Keep distant objectives on the border in their true direction.
    function point(target) {
      const u = (target.x-p.x)/16, v = (target.y-p.y)/16;
      const k = Math.max(1,Math.abs(u)/(w/2-7),Math.abs(v)/(h/2-7));
      return [cx+round(u/k),cy+round(v/k)];
    }
    if(r.ring) {
      c.beginPath();
      c.arc(cx+(r.ring.x-p.x)/16,cy+(r.ring.y-p.y)/16,r.ring.radius/16,0,cycle);
      c.strokeStyle='#debaff'; c.lineWidth=1; c.stroke();
    }
    for (const e of r.enemies) {
      if (e.hp<=0 || e.major || e.goblin) continue;
      const u = cx+round((e.x-p.x)/16), v = cy+round((e.y-p.y)/16);
      if(e.hunter) {
        const [tx,ty]=point(e);
        diamond(c,tx,ty,3,ink);
        diamond(c,tx,ty,2,'#81ffff');
      } else if (e.elite) diamond(c,u,v,1,'#ff804e');
      else box(c,u,v,1,1,'#ee5765');
    }
    for(const s of r.sites) if(s.found&&!s.used) {
      const [u,v]=point(s);
      const radius=s===r.targetSite?5:3;
      diamond(c,u,v,radius+1,ink);
      diamond(c,u,v,radius,Expedition.sites[s.type].color);
      diamond(c,u,v,radius-2,s===r.targetSite?cream:ink);
    }
    for (const d of r.drops) if (d.id===13) {
      const [u,v] = point(d);
      box(c,u-3,v-2,7,6,ink);
      box(c,u-2,v-2,5,1,cream);
      box(c,u-2,v-1,5,4,d.boss?'#ff2539':'#ffa62b');
      box(c,u-2,v,5,1,'#7d392c');
      box(c,u,v,1,2,cream);
      if (d.boss) for (const i of [-2,0,2]) box(c,u+i,v-4,1,2,gold);
    }
    for (const e of r.enemies) if (e.goblin && e.hp>0) {
      const [u,v] = point(e);
      diamond(c,u,v,3,ink);
      diamond(c,u,v,2,'#6dff72');
      box(c,u,v-1,1,2,gold);
    }
    const boss = r.boss;
    if (boss && boss.hp>0) {
      const [u,v] = point(boss);
      diamond(c,u,v,5,ink);
      diamond(c,u,v,4,Math.sin(r.time*5)>0?'#ee283e':'#9b1532');
      box(c,u-2,v-2,5,4,cream);
      box(c,u-1,v+2,3,1,cream);
      for (const i of [-1,1]) box(c,u+i,v,1,1,ink);
    }
    diamond(c,cx,cy,3,ink);
    diamond(c,cx,cy,2,'#67f5ff');
    diamond(c,cx,cy,1,'#ffffff');
    box(c,cx+4*Math.cos(p.dir),cy+4*Math.sin(p.dir),1,1,'#79fbff');
    c.restore();
    for (const i of [-1,1]) for (const j of [-1,1]) {
      const a = i===1?x:x+w-1, b = j===1?y:y+h-1;
      line(c,a+i*6,b,a,b+j*6,'#c3a095');
      box(c,a+i*2,b+j*2,2,2,gold);
      box(c,a+i*2,b+j*2,1,1,cream);
    }
  }

  return {init,floor,air,equipment,map};
})();

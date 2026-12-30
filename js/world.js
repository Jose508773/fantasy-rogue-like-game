// Duskspire's landscape is painted once, on a one-pixel grid. Adjacent
// districts share the same ground and path coordinates, even below (0,0).
window.World = (() => {
  'use strict';
  const W = 640, H = 448, TAU = Math.PI * 2;
  const sprites = {}, cache = new Map();
  const visibleDistricts=[];
  const ink = '#101123', shade = '#1d1c33', rock = '#37384e', face = '#4c5068';
  const edge = '#70768b', moon = '#9098aa', gold = '#bd8456';
  const shadow = '#0a0b1a88';
  let pen, seed;

  function rand(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 4294967296);
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function box(x, y, w, h, color) {
    pen.fillStyle = color;
    pen.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function line(x, y, u, v, color, width = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(u-x), Math.abs(v-y))));
    for (let i = 0; i <= n; i++) {
      box(x + (u-x)*i/n, y + (v-y)*i/n, width, width, color);
    }
  }

  function oval(x, y, a, b, color) {
    for (let k = -b; k <= b; k++) {
      const span = Math.round(a * Math.sqrt(1 - k*k/(b*b)));
      box(x-span, y+k, 2*span+1, 1, color);
    }
  }

  function polygon(points, color) {
    const ys = points.map(p => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const hits = [];
      points.forEach(([x0,y0], i) => {
        const [x1,y1] = points[(i+1) % points.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          hits.push(Math.round(x0 + (x1-x0)*(y-y0)/(y1-y0)));
        }
      });
      hits.sort((a,b) => a-b);
      for (let k = 0; k < hits.length; k += 2) box(hits[k],y,hits[k+1]-hits[k]+1,1,color);
    }
  }

  // Store sprite pivots at ground level so architecture can be depth sorted.
  function sprite(name, w, h, floor, paint) {
    const image = canvas(w,h), x = w>>1, y = h-floor;
    sprites[name] = {image,x,y};
    pen = image.getContext('2d');
    pen.translate(x,y);
    paint();
  }

  function stamp(name,x,y) {
    const s = sprites[name];
    pen.drawImage(s.image, x-s.x, y-s.y);
  }

  // Periodic multi-scale noise, quantized to flat patches of moss, soil,
  // and moonlit shale. The tile wraps along both axes.
  function meadow() {
    const colors = [0x191b2c,0x1b2031,0x1f2536,0x232a3a,0x253241,0x293746,0x2c3c47];
    const data = pen.createImageData(W,H);
    const fields = [64,32,16,8,4].map(size => {
      const cols = W / size, rows = H / size;
      const nodes = Array.from({length:rows}, () =>
        Array.from({length:cols}, () => (rand(1024)/1024-.5)*Math.pow(size,.38)));
      return function(x,y) {
        const a = x/size, b = y/size, i = a|0, j = b|0, k = (i+1)%cols;
        const t = a-i, f = b-j, p = nodes[j], q = nodes[(j+1)%rows];
        return ((1-t)*p[i]+t*p[k])*(1-f) + ((1-t)*q[i]+t*q[k])*f;
      };
    });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let z = rand(10)/12;
      for (const field of fields) z += field(x,y);
      const c = colors[Math.max(0,Math.min(6,Math.floor(3+z*.65)))];
      const i = (x+y*W)*4;
      data.data[i] = c>>16;
      data.data[i+1] = (c>>8)&255;
      data.data[i+2] = c&255;
      data.data[i+3] = 255;
    }
    pen.putImageData(data,0,0);
    for (let i=0; i<3600; i++) {
      const x = rand(W), y = rand(H);
      box(x,y,1+rand(4),1,rand(2) ? '#0c102341' : '#5572853c');
      if (!rand(3)) box(x+3,y-2,2,1,'#6a81913c');
    }
  }

  function paver(i) {
    const w = 23+rand(4), h = 12+rand(3);
    const top = ['#343449','#343649','#313447','#37394c'][i%4];
    const r = 1+rand(4), s = 1+rand(4);
    const shape = (y,c) => polygon([[r,y],[w-2,y],[w,y+2],[w,y+h-s],[w-s,y+h],
      [2,y+h],[0,y+h-2],[0,y+r]],c);
    shape(2,ink);
    shape(1,'#22243a');
    shape(0,top);
    box(r,0,w-r-2,1,'#4a4d60');
    line(0,r,r,0,'#52586b');
    box(0,r+1,1,h-r-3,'#41485d');
    box(3,h-1,w-s-3,1,'#2c2d40');
    for (let j=0; j<14; j++) {
      box(3+rand(w-7),1+rand(h-3),1+rand(3),1,rand(3) ? '#23264065' : '#74758d3d');
    }
    if (i%3 !== 0) {
      const x = 4+rand(12);
      line(x,0,x+3,3,shade);
      line(x+3,3,x+1,5,shade);
      line(x+1,5,x+4,7+rand(5),shade);
      box(x+1,1,2,1,'#4c5368');
    }
    for (let j=0; j<i%5; j++) {
      const x = rand(w);
      box(x,h-2,2,3,'#222b39');
      box(x,h-3,2,1,'#30424c');
    }
  }

  function grass(i) {
    const light = ['#42706a','#3e616a','#3c545d','#4b6365'][i%4];
    const dark = ['#27444b','#25394a','#263844','#283c49'][i%4];
    oval(0,0,7,2,'#0d182566');
    for (let j=0; j<8; j++) {
      const x = rand(13)-6, y = rand(3)-1, a = x+rand(7)-3, b = y-1-rand(5);
      line(x,y,a,b,ink);
      line(x+1,y,a+1,b,dark);
      box(a+1,b,1,1,light);
      if (!rand(4)) box(a,b-1,1,1,light);
    }
    if (i%5===0) {
      for (let j=0; j<3; j++) {
        const x = rand(12)-6, y = rand(4)-7;
        box(x,y,2,2,'#543752');
        box(x,y,1,1,'#b45565');
      }
    }
  }

  function stone(i) {
    const w = 3+i%6, h = 2+rand(5);
    oval(0,0,w+3,2,shadow);
    polygon([[-w,1],[-w+1,-h+2],[-w+3,-h],[w-2,-h+1],[w,-1],[w-2,2],[-2,3]],ink);
    polygon([[1-w,0],[2-w,-h+2],[4-w,-h+1],[w-2,-h+2],[w-1,-1],[w-3,1],[0,2]],rock);
    line(3-w,1-h,w-2,2-h,'#525970');
    box(-w-2,2,3,1,rock);
    box(w+2,1,2,1,'#48516a');
  }

  function sigil() {
    oval(0,4,86,55,shadow);
    oval(0,1,83,54,ink);
    oval(0,0,82,53,face);
    oval(0,1,81,52,'#2e3043');
    oval(0,0,76,49,ink);
    oval(0,0,74,48,rock);
    oval(0,0,72,47,'#27273b');
    oval(0,0,63,41,'#504f68');
    oval(0,0,61,40,shade);
    oval(0,0,60,39,'#31475a');
    oval(0,0,58,38,'#292a40');
    const spokes = (count, length, start, color) => {
      for (let i=0; i<count; i++) {
        const a = i*TAU/count;
        line(Math.cos(a)*start, Math.sin(a)*start*.65,
          Math.cos(a)*length, Math.sin(a)*length*.65, color);
      }
    };
    spokes(32,83,75,shade);
    spokes(16,59,46,'#343949');
    // A four-pointed star in a compass of inlaid brass and blue crystal.
    for (let i=0; i<4; i++) {
      const a = i*TAU/4;
      const orient = ([x,y]) => [Math.round(x*Math.cos(a)-y*Math.sin(a)),
        Math.round(.65*(y*Math.cos(a)+x*Math.sin(a)))];
      polygon([[55,0],[17,8],[24,24],[8,17],[0,55],[0,0]].map(orient),'#4e4756');
      polygon([[49,0],[14,6],[21,21],[6,14],[0,49],[0,0]].map(orient),'#25253c');
      polygon([[43,0],[9,5],[0,0]].map(orient),'#354255');
      polygon([[43,0],[9,-5],[0,0]].map(orient),'#41606c');
    }
    for (let i=0; i<40; i++) {
      const a = i*TAU/40;
      const point = (r,d) => [Math.cos(a+d)*r, Math.sin(a+d)*r*.65];
      if (i%5===0) {
        const x = Math.round(Math.cos(a)*68), y = Math.round(Math.sin(a)*44);
        oval(x,y,4,3,'#976954');
        oval(x,y,3,2,ink);
        oval(x,y,2,1,'#43868d');
        box(x-1,y-1,2,1,'#83b3b4');
      } else {
        const c = i%3 ? '#548389' : '#426376';
        line(...point(65,-.035),...point(71,-.035),c);
        line(...point(67,-.035),...point(70,.035),c);
        if (i%2) line(...point(71,.035),...point(65,.035),c);
        else line(...point(65,-.035),...point(67,.035),c);
      }
    }
    for (let i=0; i<300; i++) {
      const t = rand(360)*TAU/360, r = 24+rand(58);
      box(r*Math.cos(t),r*.65*Math.sin(t),1+rand(3),1,rand(3) ? '#1214285f' : '#9292ab3c');
    }
  }

  function block(x,y,w,h) {
    box(x,y,w,h,ink);
    box(x+1,y+1,w-2,h-2,shade);
    box(x+1,y+1,w-5,h-2,rock);
    box(x+2,y+2,2,h-3,face);
    box(x+2,y,w-4,1,edge);
    box(x+1,y+1,w-2,1,face);
    box(x+2,y,3,1,moon);
    for (let i=0; i<w/6; i++) box(x+3+rand(w-7),y+1+rand(h-2),1+rand(2),1,'#14182b77');
  }

  function finial(x,y,size) {
    const h = size*4;
    polygon([[x-size,y],[x,y-h],[x+size,y],[x,y+4]],ink);
    if (size>1) line(x-size+1,y,x,y-h+3,face);
    box(x,y-h+1,1,2,edge);
    box(x-size,y+2,size*2+1,1,ink);
  }

  function fence() {
    box(-24,0,48,3,shadow);
    for (const y of [-19,-6]) {
      box(-24,y,48,3,ink);
      box(-24,y,48,1,rock);
    }
    for (let i=-20; i<24; i+=8) {
      const top = (i+20)%16 ? -22 : -24;
      box(i-1,top,3,25,ink);
      box(i-1,top+2,1,20,rock);
      finial(i,top,2);
      box(i-2,-19,5,4,ink);
      box(i-1,-18,2,1,face);
      line(i,-14,i+4,-10,ink);
      line(i,-14,i-4,-10,ink);
    }
  }

  function spire(height) {
    oval(0,1,19,5,shadow);
    block(-13,-5,27,7);
    block(-11,-10,23,6);
    block(-8,-height+4,17,height-13);
    box(-4,9-height,9,height-21,shade);
    box(-3,11-height,1,height-26,ink);
    block(-10,-height+3,21,5);
    block(-12,-height,25,5);
    for (const d of [-1,1]) {
      const x=d*8;
      box(x-1,-height-6,3,7,ink);
      finial(x,-height-6,2);
      line(x,-height+10,x,-13,shade);
    }
    block(-5,-height-6,11,6);
    finial(0,-height-9,4);
    box(-3,-height-8,7,2,ink);
    box(-2,-height-8,3,1,'#86614d');
  }

  function banner() {
    spire(50);
    box(-17,-48,35,4,ink);
    box(-17,-48,35,1,gold);
    for (const x of [-17,17]) oval(x,-47,2,2,'#956747');
    polygon([[-11,-47],[11,-47],[11,-17],[6,-12],[6,-18],[2,-12],
      [0,-6],[-9,-15],[-9,-20],[-11,-17]],'#461c37');
    polygon([[-8,-45],[7,-45],[7,-19],[0,-10],[-8,-18]],'#75263e');
    box(-5,-44,3,24,'#8d3045');
    box(4,-45,3,23,'#632039');
    box(-9,-47,1,27,'#ad5f49');
    box(8,-47,1,26,'#9c4842');
    line(-8,-19,0,-11,'#b66047');
    line(0,-11,8,-19,'#9c4842');
    for (const x of [-8,-3,3,8]) box(x-1,-48,2,6,'#a43b45');
    // Split cross of the fallen keep
    line(0,-40,0,-17,'#d29763');
    for (const d of [-1,1]) {
      line(0,-41,4*d,-34,gold);
      line(4*d,-34,0,-27,gold);
      line(0,-29,6*d,-32,gold);
      box(6*d,-34,1,3,gold);
    }
  }

  function tomb(type) {
    oval(0,1,14,4,shadow);
    block(-10,-3,21,5);
    if (type===0) {
      block(-4,-28,9,26);
      block(-10,-22,21,7);
      box(-2,-24,5,10,rock);
      box(-1,-23,3,13,shade);
      box(-6,-20,13,2,shade);
    } else if (type===1) {
      oval(0,-16,8,8,ink);
      oval(0,-16,7,7,face);
      oval(0,-15,6,7,rock);
      box(-8,-16,17,14,ink);
      box(-7,-17,14,14,rock);
      box(-7,-17,1,14,face);
      box(-5,-13,9,1,shade);
      box(-4,-10,7,1,shade);
      box(-3,-8,6,1,shade);
      line(-3,-17,2,-17,shade);
      line(0,-19,0,-15,shade);
    } else {
      block(-8,-15,17,13);
      line(1,-16,-2,-12,shade);
      line(-2,-12,4,-8,shade);
      box(-5,-8,5,1,shade);
    }
    stamp('tuft'+rand(16),-8,1);
  }

  function brazier() {
    oval(0,2,16,4,shadow);
    block(-10,-4,21,6);
    block(-8,-8,17,5);
    block(-5,-21,11,14);
    box(-2,-17,5,8,shade);
    box(-1,-16,2,5,'#9d5745');
    block(-8,-22,17,5);
    polygon([[-11,-30],[11,-30],[8,-22],[4,-20],[-4,-20],[-8,-22]],ink);
    for (const i of [-9,-5,0,5,9]) {
      line(i,-30,i*.65,-23,'#673846',2);
      line(i,-30,i*.7,-24,'#ae604a');
      box(i,-31,1,3,'#fac16a');
    }
    box(-11,-31,23,2,'#a65442');
    box(-9,-31,18,1,'#ffb157');
    box(-7,-22,14,1,'#b5694c');
  }

  function monument() {
    oval(0,0,46,10,shadow);
    block(-38,-4,77,7);
    block(-33,-8,67,6);
    block(-26,-15,53,8);
    for (const side of [-1,1]) {
      finial(31*side,-10,3);
      finial(23*side,-17,4);
      box(23*side-2,-15,5,3,ink);
      line(16*side,-15,11*side,-23,face,3);
      line(16*side,-15,11*side,-23,edge);
    }
    block(-10,-23,21,9);
    polygon([[-7,-62],[7,-62],[7,-48],[4,-23],[-4,-23],[-7,-48]],ink);
    polygon([[-6,-61],[0,-61],[0,-23],[-3,-23],[-6,-48]],face);
    polygon([[6,-61],[0,-61],[0,-23],[3,-23],[6,-48]],rock);
    line(-6,-48,-3,-24,moon);
    box(-6,-58,1,10,edge);
    box(-1,-56,2,29,shade);
    for (let i=0; i<4; i++) {
      const y = -33-i*6;
      line(-1,y,1,y+2,'#47888a');
      line(-1,y,0,y-2,'#629092');
    }
    box(-4,-82,9,24,ink);
    box(-2,-80,5,17,'#583d46');
    for (let i=0; i<4; i++) line(-2,-70-i*3,2,-68-i*3,'#986653');
    finial(0,-84,4);
    oval(0,-81,5,5,ink);
    oval(0,-81,4,4,'#926552');
    oval(0,-81,2,2,'#365566');
    for (const d of [-1,1]) {
      const mirror = points => points.map(([x,y]) => [x*d,y]);
      polygon(mirror([[0,-68],[13,-66],[28,-73],[24,-59],[16,-56],[8,-56],[0,-49]]),ink);
      polygon(mirror([[1,-66],[13,-64],[26,-71],[20,-60],[7,-58],[1,-53]]),'#936450');
      line(d*12,-64,d*26,-71,gold);
      line(d*5,-60,d*20,-62,'#533f49',2);
      line(d*18,-61,d*12,-57,'#323247');
    }
    polygon([[0,-69],[7,-62],[0,-51],[-7,-62]],ink);
    polygon([[0,-67],[5,-62],[0,-54],[-5,-62]],'#43667a');
    line(-4,-62,0,-66,'#83b9b2');
    line(-3,-61,0,-56,'#5f9596');
    line(0,-63,0,-59,'#92c6be');
    for (let i=0; i<6; i++) {
      stamp('rock'+rand(16),rand(66)-33,rand(5)-2);
      stamp('tuft'+rand(16),rand(70)-35,rand(5));
    }
  }

  function tree(flip) {
    oval(1,0,30,7,shadow);
    const boughs = [
      [[0,0,8],[-4,-13,6],[0,-30,6],[-2,-46,4],[3,-60,3],[0,-71,2],[6,-83,1]],
      [[0,-29,4],[-10,-36,4],[-22,-39,3],[-29,-48,2],[-31,-60,1]],
      [[-21,-39,2],[-36,-41,2],[-43,-47,1]],
      [[-11,-34,3],[-15,-50,2],[-21,-58,1],[-20,-67,1]],
      [[-15,-50,1],[-12,-58,1]],
      [[3,-58,2],[12,-66,2],[16,-79,1]],
      [[1,-47,3],[-5,-58,2],[-10,-66,2],[-10,-72,1]],
      [[-10,-66,1],[-18,-71,1]],
      [[-2,-21,5],[8,-31,4],[20,-36,3],[26,-47,2],[36,-52,1]],
      [[13,-33,3],[12,-44,2],[19,-52,2],[20,-64,1]],
      [[12,-44,1],[7,-51,1]],
      [[25,-46,1],[28,-61,1]],
      [[20,-36,2],[32,-36,1],[41,-42,1]],
      [[-3,-8,6],[-13,-1,3],[-20,0,2],[-28,3,1]],
      [[-3,-9,7],[11,-2,3],[22,2,1]],
      [[-2,-9,4],[3,4,3],[8,7,1]],
      [[-3,-6,4],[-7,6,1]],
    ];
    const lean = (rand(15)-7)*.026;
    const scale = .8+rand(20)*.01;
    for (const branch of boughs) {
      const path = branch.map(([x,y,w],i) => {
        const jitter = i ? rand(7)-3 : 0;
        return [Math.round(flip*x+lean*y)+jitter,Math.round(y*scale)+rand(3)-1,w];
      });
      for (let k=1; k<path.length; k++) {
        const [x,y,w] = path[k-1], [a,b,s] = path[k];
        const n = Math.ceil(Math.hypot(x-a,y-b));
        for (let i=0; i<=n; i++) {
          const r = Math.round((w+(s-w)*i/n)*.83), u = x+(a-x)*i/n, v = y+(b-y)*i/n;
          box(u-r,v-r,2*r,2*r,ink);
          if (r>1) box(u-r+1,v-r,1+r,2*r,'#222139');
          if (r>1) box(u-r+1,v-r,1,2,rand(4) ? '#38374c' : '#494859');
          if (r>2) box(u-1,v-r,1,2,'#17172d');
          if (r===1 && !rand(4)) box(u-1,v,1,1,'#3e4153');
        }
        if (s === 1) {
          const end = a+Math.sign(a-x)*(4+rand(6)), up = b-8+rand(7);
          line(a,b,end,up,ink);
          line(a,b,a+rand(7)-3,b-7,ink);
          line(end,up,end+rand(4)-2,up-3,ink);
        }
      }
      const [x,y] = path.at(-1);
      if (y < -37 && !rand(3)) {
        for (let j=0; j<29; j++) box(x-8+rand(16),y-5+rand(9),rand(4)+1,rand(2)+1,
          ['#28223a','#4b273c','#6b2c42','#873745'][rand(4)]);
      }
    }
    stamp('tuft'+rand(16),17,3);
    stamp('tuft'+rand(16),-16,3);
  }

  function glow() {
    const gradient = pen.createRadialGradient(0,0,0,0,0,69);
    gradient.addColorStop(0,'#ffac59bd');
    gradient.addColorStop(.12,'#ff812d71');
    gradient.addColorStop(.32,'#ff5f2343');
    gradient.addColorStop(.65,'#ff432018');
    gradient.addColorStop(1,'#ff431800');
    box(-70,-70,140,140,gradient);
  }

  function flame() {
    for (let i=0; i<10; i++) {
      const x = rand(13)-6, h = 10+rand(9)-Math.abs(x), end=x+rand(9)-4;
      polygon([[x-3,0],[x-2,-h+6],[end,-h],[x+2,0]],'#d23826');
    }
    for (let i=0; i<3; i++) {
      const x = 5*i-5, h = 12+rand(9)-Math.abs(x);
      polygon([[x-4,0],[x-3,-h+7],[x+2,-h],[x+2,-h+6],[x+4,0]],'#ff742a');
    }
    for (const x of [-4,0,4]) {
      polygon([[x-3,0],[x-1,-7],[x+2,-13+rand(6)],[x+3,0]],'#ffcc46');
    }
    oval(0,-2,5,2,'#fff4a5');
    box(-2,-6,3,5,'#fffdd7');
    box(-6+rand(12),-22-rand(6),1,2,'#ffac51');
    box(-9+rand(18),-18-rand(4),1,1,'#fa6735');
  }

  function init() {
    if (sprites.meadow) return;
    seed = 34033;
    sprite('meadow',W,H,H,meadow);
    for (let i=0; i<16; i++) {
      sprite('tile'+i,28,18,18,() => paver(i));
      sprite('tuft'+i,24,16,5,() => grass(i));
      sprite('rock'+i,24,16,6,() => stone(i));
    }
    sprite('seal',180,124,62,sigil);
    sprite('fence',48,40,4,fence);
    sprite('tower',40,72,8,() => spire(36));
    sprite('banner',40,88,8,banner);
    sprite('torch',36,44,8,brazier);
    sprite('glow',140,140,70,glow);
    for (let i=0; i<8; i++) sprite('fire'+i,22,32,2,flame);
    for (let i=0; i<3; i++) sprite('grave'+i,32,38,7,() => tomb(i));
    for (let i=0; i<8; i++) sprite('tree'+i,144,120,15,() => tree(i%2?1:-1));
    sprite('monument',98,116,12,monument);
    district(0,0);
  }

  // Each district contains one handcrafted encounter and a belt of wild
  // terrain. Seeding by its signed grid coordinates makes revisits identical.
  function district(cx,cy) {
    const id = cx+','+cy;
    if (cache.has(id)) return cache.get(id);
    const image = canvas(W,H), fires = [], scene = [];
    pen = image.getContext('2d');
    pen.translate(W/2,H/2);
    stamp('meadow',0,-H/2);
    seed = (Math.imul(cx,73856093) + Math.imul(cy,19349663)) ^ 524275;
    const start = !cx && !cy;
    // Each cardinal road leads to a different landmark on the first visit.
    const ring = [2,3,4,1,0,5,3,4,2];
    const kind = (Math.abs(cx)<=1 && Math.abs(cy)<=1)
      ? ring[(cy+1)*3+cx+1] : 1+rand(5);
    const dx = start ? 0 : rand(163)-81, dy = start ? 0 : rand(101)-50;
    const dist = (x,y) => Math.hypot(x-dx,(y-dy)*1.45);
    const obj = (name,x,y) => scene.push({name,x,y});
    const loose = (x,y) => obj((rand(5) ? 'tuft' : 'rock')+rand(16),x,y);
    const grave = (x,y) => obj('grave'+rand(3),x,y);
    const oak = (x,y) => obj('tree'+rand(8),x,y);
    const fire = (x,y) => {
      obj('torch',x,y);
      fires.push({x,y:y-30,phase:rand(60)});
    };

    // Narrow ruined roads meet at the same point on either side of a
    // boundary. Alternate rows offset the paving stones.
    for (let j=-14; j<14; j++) for (let i=-12; i<12; i++) {
      const x = Math.round(i*W/24)+(j&1)*13, y = j*16;
      const a = x+13, b = y+8;
      const east = b - dy * Math.cos(a*Math.PI/W) - 10*Math.sin(a*TAU/W);
      const north = a - dx * Math.cos(b*Math.PI/H) + 12*Math.sin(b*TAU/H);
      const road = Math.min(Math.abs(east), Math.abs(north));
      const range = dist(a,b);
      if ((range < (kind===2 ? 0 : 100)+rand(43) && rand(12))
          || (road < (kind===2 ? 11 : 25)+rand(23) && rand(5)) || !rand(35)) {
        const name = 'tile'+rand(16);
        stamp(name,x+14,y);
        if (x+28>W/2) stamp(name,x+14-W,y);
        if (y+18>H/2) stamp(name,x+14,y-H);
      }
    }
    for (let i=0; i<117; i++) {
      const x = rand(W-22)-W/2+11, y = rand(H-22)-H/2+11;
      if (dist(x,y)<116) continue;
      for (let j=0; j<1+rand(5); j++) loose(x+rand(24)-12,y+rand(16)-8);
    }

    if (start) {
      stamp('seal',0,0);
      for (const d of [-1,1]) {
        obj('banner',d*64,-81);
        obj('fence',d*96,-82);
        obj('fence',d*144,-82);
        obj('tower',d*173,-82);
        fire(116*d,-28);
        fire(106*d,78);
        obj('fence',d*166,122);
        obj('tower',d*137,122);
        grave(d*192,88);
        grave(d*213,104);
        grave(d*188,-36);
        grave(d*220,-50);
        oak(d*239,-70);
        oak(d*246,69);
        oak(d*89,204);
        oak(d*158,-119);
        for (let i=0; i<15; i++) {
          loose(d*(137+rand(108)),rand(156)-64);
          loose(d*(54+rand(134)),rand(15)-86);
        }
      }
    } else if (kind===1) {
      for (const d of [-1,1]) {
        for (let col=1; col<=4; col++) for (let row=-2; row<=2; row++) {
          if (rand(5)) grave(dx+d*(36*col+rand(15)),dy+row*38+rand(11));
        }
        fire(dx+29*d,dy+15);
        obj('fence',dx+d*48,dy-94);
        obj('fence',dx+d*96,dy-94);
        obj('tower',dx+d*123,dy-94);
      }
    } else if (kind===2) {
      for (let col=-2; col<=2; col++) {
        for (let row=-1; row<=1; row++) {
          const x = dx+col*63+rand(33)-16, y = dy+row*67+rand(33)-16;
          if (row || col) oak(x,Math.max(-120,y));
          if (rand(2)) grave(x+23,y+16);
        }
      }
      for (let i=0; i<94; i++) loose(dx+rand(310)-155,dy+rand(168)-84);
    } else if (kind===3) {
      stamp('seal',dx,dy);
      for (let i=0; i<8; i++) {
        const a = i*TAU/8;
        const x = dx+Math.round(110*Math.cos(a)), y = dy+Math.round(80*Math.sin(a));
        if (i%2) fire(x,y);
        else obj('tower',x,y);
      }
    } else if (kind===4) {
      for (let i=-2; i<=2; i++) {
        for (const d of [-1,1]) {
          const x = dx+48*i, y = dy+87*d;
          obj('tower',x-23,y);
          if (i!==0) obj('fence',x,y);
        }
      }
      for (const d of [-1,1]) {
        obj('banner',dx+83*d,dy-10);
        fire(dx+43*d,dy+18);
      }
    } else {
      if(cx!==1||cy!==0) obj('monument',dx,dy);
      for (const d of [-1,1]) {
        obj('banner',dx+100*d,dy-30);
        obj('fence',dx+131*d,dy-30);
        obj('tower',dx+110*d,dy+54);
        fire(dx+69*d,dy+28);
        for (let i=0; i<3; i++) grave(dx+(52+i*28)*d,dy+83+rand(10));
        for (let i=0; i<10; i++) loose(dx+(31+rand(67))*d,dy+rand(95)-12);
      }
    }
    for (let i=0; i<30; i++) {
      const x = rand(W-142)-W/2+71, y = rand(H-120)-H/2+104;
      if (dist(x,y) < (start ? 313 : 171)) continue;
      const isTree = !rand(3);
      const occupied = scene.some(p => {
        if (p.name.startsWith('tuft') || p.name.startsWith('rock')) return false;
        const r = isTree || p.name.startsWith('tree') ? 56 : 24;
        return Math.abs(p.x-x) < r && Math.abs(p.y-y) < r;
      });
      if (!occupied) (isTree ? oak : grave)(x,y);
    }
    scene.sort((a,b) => a.y-b.y);
    for (const item of scene) stamp(item.name,item.x,item.y);
    const tile = {image,fires,cx,cy,kind, landmark:{x:cx*W+dx,y:cy*H+dy}};
    cache.set(id,tile);
    if (cache.size>20) cache.delete(cache.keys().next().value);
    return tile;
  }

  function draw(ctx,left,top,width,height,time) {
    visibleDistricts.length=0;
    const x0 = Math.floor((left+W/2)/W), y0 = Math.floor((top+H/2)/H);
    for (let i=x0; i*W-W/2<left+width; i++) {
      for (let j=y0; j*H-H/2<top+height; j++) {
        const tile = district(i,j);
        visibleDistricts.push(tile);
        const x = i*W-left, y = j*H-top;
        ctx.drawImage(tile.image,x-W/2,y-H/2);
        pen = ctx;
        for (const f of tile.fires) {
          const u = x+f.x, v = y+f.y;
          if (u<-70 || u>width+70 || v<-70 || v>height+90) continue;
          stamp('fire'+(Math.floor(time*10+f.phase)%8),u,v);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = .77+.13*Math.sin(12*time+f.phase)+.09*Math.cos(27*time+f.phase);
          stamp('glow',u,v-6);
          ctx.restore();
          for (let k=0; k<4; k++) {
            const t = (time*.55 + f.phase + k*.27)%1;
            box(u+7*Math.sin(6*t+k*2+f.phase),v-6-34*t,1,1,t<.6 ? '#ffbd6b' : '#dd6649');
          }
        }
      }
    }
  }

  function sites() {
    return [['chapel',0,-1],['crypt',-1,0],['forge',0,1],['bell',1,0],['altar',1,-1],
      ['stone',-1,-1],['stone',-1,1],['stone',1,1]].map(([type,col,row])=>{
      const {x,y}=district(col,row).landmark;
      return {type,x,y:y+30,found:type!=='stone',used:false};
    });
  }
  function caches() {
    return sites().slice(0,4).map(({x,y})=>({x:x+(x>0?-68:68),y:y+8}));
  }
  return {init,draw,caches,sites,visibleDistricts};
})();

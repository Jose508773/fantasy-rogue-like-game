'use strict';

const screenCanvas=document.getElementById('game');
const ctx=screenCanvas.getContext('2d');
const field=document.getElementById('field');
const gfx=field.getContext('2d');
const scene=document.getElementById('scene');
const assets={};
const ink='#080711', gold='#efc17e', cream='#fff2d4', pale='#e7e0d3', dim='#aba5bd';

function loadAssets() {
  return Promise.all(['actors','icons','effects','bosses','fields','weapons','bolts','monsters'].map(name=>new Promise((ok,fail)=>{
    const img=assets[name]=new Image();
    img.onload=ok; img.onerror=fail; img.src='assets/'+name+'.png';
  })));
}
function box(c,x,y,w,h,color) {
  c.fillStyle=color; c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function line(c,x,y,X,Y,color) {
  const count=Math.max(Math.abs(X-x),Math.abs(Y-y),1);
  for(let i=0;i<=count;i++) box(c,x+(X-x)*i/count,y+(Y-y)*i/count,1,1,color);
}
function diamond(c,x,y,r,color) {
  for(let j=-r;j<=r;j++) box(c,x-r+Math.abs(j),y+j,1+2*(r-Math.abs(j)),1,color);
}
function jewel(c,x,y,r=4) {
  diamond(c,x,y,r+2,ink);
  diamond(c,x,y,r+1,gold);
  diamond(c,x,y,r,'#4e102a');
  diamond(c,x,y-1,r-1,'#cf1837');
  diamond(c,x,y-1,Math.floor(r/2),'#ff5141');
  box(c,x-1,y-r+1,2,1,cream);
}
function icon(c,id,x,y,size=24) {
  c.drawImage(assets.icons,id*24,0,24,24,Math.round(x-size/2),Math.round(y-size/2),size,size);
}
function gradient(c,y,h,...colors) {
  const grad=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
  return grad;
}
function cut(c,x,y,w,h,corner,color) {
  box(c,x,y+corner,w,h-corner*2,color);
  for(let i=0;i<corner;i++) {
    const k=corner-i;
    box(c,x+k,y+i,w-k*2,1,color); box(c,x+k,y+h-1-i,w-k*2,1,color);
  }
}

// Each row is a five-bit mask. Lowercase glyphs have their own ascenders and tails.
const letters={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,19,17,17,15],H:[17,17,17,31,17,17,17],I:[7,2,2,2,2,2,7],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 a:[0,0,14,1,15,17,15],b:[16,16,30,17,17,17,30],c:[0,0,7,8,8,8,7],
 d:[1,1,15,17,17,17,15],e:[0,0,14,17,31,16,14],f:[3,4,4,15,4,4,4],
 g:[0,0,15,17,17,15,1,14],h:[16,16,30,17,17,17,17],i:[1,0,1,1,1,1,1],
 j:[1,0,1,1,1,1,1,6],k:[8,8,9,10,12,10,9],l:[2,2,2,2,2,2,1],
 m:[0,0,26,21,21,21,17],n:[0,0,14,9,9,9,9],o:[0,0,14,17,17,17,14],
 p:[0,0,30,17,17,30,16,16],q:[0,0,15,17,17,15,1,1],r:[0,0,11,12,8,8,8],
 s:[0,0,15,16,14,1,30],t:[4,4,15,4,4,4,3],u:[0,0,9,9,9,9,7],
 v:[0,0,17,17,17,10,4],w:[0,0,17,17,21,21,10],x:[0,0,17,10,4,10,17],
 y:[0,0,17,17,17,15,1,14],z:[0,0,15,1,2,4,15],
 0:[14,17,19,21,25,17,14],1:[2,6,2,2,2,2,7],2:[14,17,1,2,4,8,31],
 3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
 9:[14,17,17,15,1,1,14],':':[0,0,1,0,0,1,0],'.':[0,0,0,0,0,0,1],
 ',':[0,0,0,0,0,0,1,2],'/':[1,1,2,4,8,16,16],'+':[0,4,4,31,4,4,0],
 '-':[0,0,0,31,0,0,0],'%':[17,1,2,4,8,16,17],'!':[1,1,1,1,1,0,1],
 '?':[14,17,1,2,4,0,4],"'":[1,1],'(':[1,2,2,2,2,2,1],')':[2,1,1,1,1,1,2],
 ' ':[0],'<':[0,1,2,4,2,1,0],'>':[0,4,2,1,2,4,0]
};
const alphabet={};
for(const [key,rows] of Object.entries(letters)) {
  const width=key===' '?3:Math.floor(Math.log2(Math.max(...rows)))+1;
  const pixels=[];
  rows.forEach((row,y)=>{
    for(let x=0;x<width;x++) if(row & (1<<(width-1-x))) pixels.push([x,y]);
  });
  alphabet[key]={width,pixels};
}
function measure(str,s=1,gap=1) {
  let w=0;
  for(const key of String(str)) w+=((alphabet[key]||alphabet['?']).width+gap)*s;
  return w-gap*s;
}
function label(c,str,x,y,color=cream,s=1,align='center',gap=1,shadow=true) {
  const width=measure(str,s,gap);
  x=Math.round(x-(align==='center'?width/2:align==='right'?width:0)); y=Math.round(y);
  for(let i=shadow?1:0;i>=0;i--) {
    c.fillStyle=i?ink:color;
    let left=x;
    for(const key of String(str)) {
      const g=alphabet[key]||alphabet['?'];
      for(const [u,v] of g.pixels) c.fillRect(left+u*s,y+v*s+i*s,s,s);
      left+=(g.width+gap)*s;
    }
  }
}
function clockText(t) {
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
}

// Chiseled title lettering. Rasterize the angular outlines once onto a pixel grid.
function forgeLogo() {
  const logo=document.createElement('canvas');
  logo.width=286; logo.height=82;
  const c=logo.getContext('2d',{willReadFrequently:true});
  const glyphs={
    D:[32,'M-8 -6 L21 0 L31 9 L31 34 L18 43 L0 51 L4 42 L4 7 Z M13 6 L13 41 L22 33 L22 12 Z'],
    U:[26,'M-1 0 H13 L10 4 V34 L15 37 L20 33 V6 L16 0 H28 L25 5 V35 L14 44 L2 37 V5 Z'],
    S:[25,'M24 -2 L23 13 L18 5 H11 L8 8 V14 L24 24 V35 L11 44 L0 41 L1 28 L6 37 L12 38 L16 34 V29 L0 19 V8 L11 0 H20 Z'],
    K:[27,'M-1 0 H13 L10 5 V20 L21 5 L18 0 H30 L15 19 L29 46 L17 40 L11 26 L10 28 V37 L13 42 H-1 L2 37 V5 Z'],
    P:[26,'M-2 0 H18 L25 7 V21 L10 30 V37 L14 42 H-1 L2 37 V5 Z M10 4 V24 L17 19 V9 Z'],
    I:[13,'M-1 0 H14 L10 5 V37 L14 42 H-1 L2 37 V5 Z'],
    R:[27,'M-1 0 H18 L25 7 V19 L17 24 L29 47 L17 40 L10 26 V37 L13 42 H-1 L2 37 V5 Z M10 4 V22 L17 18 V9 Z'],
    E:[30,'M-1 0 L36 -6 L26 10 L25 4 L11 6 V18 L25 15 L22 27 L19 22 L11 23 V36 L24 39 L30 30 L27 51 L14 44 L-1 42 L3 37 V5 Z']
  };
  let left=16;
  for(const ch of 'DUSKSPIRE') {
    const [width,path]=glyphs[ch],end=ch==='D'||ch==='E';
    c.save(); c.translate(left,end?14:18); c.scale(1.1,end?1.17:1);
    c.fill(new Path2D(path),'evenodd'); c.restore(); left+=Math.round(width*1.1)+2;
  }
  const pixels=c.getImageData(0,0,286,82).data;
  const has=(x,y)=>pixels[(x+y*286)*4+3]>127;
  c.clearRect(0,0,286,82);
  for(let y=0;y<82;y++) for(let x=0;x<286;x++) {
    let color;
    if(has(x,y)) {
      const noise=((x*13+y*29+x*y*31)%79);
      color=y<24?'#fff4d6':y<35?'#f3dcb5':y<42?'#eacda5':y<55?'#c69b78':'#b58168';
      if(noise<4) color=y<40?'#d7b894':'#936050';
      if(!has(x+1,y+1)) color='#905c4f';
      else if(!has(x+2,y+2)) color='#ad7a5e';
      if(!has(x-1,y-1)) color='#fffce3';
      else if(!has(x-2,y-2)) color='#fff0bf';
    } else if(has(x,y-1)||has(x+1,y-1)) color='#5c2e39';
    else if(has(x,y-2)||has(x,y-3)) color='#702339';
    else if(has(x,y-4)) color='#421529';
    else if(has(x+2,y)||has(x-2,y)||has(x,y+2)||has(x,y-6)) color=ink;
    if(color) box(c,x,y,1,1,color);
  }
  return logo;
}
const logo=forgeLogo();

function flourish(x,y,width,bright=true) {
  const shade=bright?'#bb845c':'#696077';
  for(let side of [-1,1]) {
    for(let i=0;i<3;i++) {
      const len=Math.floor(width*(0.5-i*0.11));
      line(ctx,x+side*(7+i*7),y+i*2,x+side*len,y+i*2,i? '#53333b':shade);
    }
    diamond(ctx,x+side*11,y,2,bright?gold:pale);
    diamond(ctx,x+side*17,y,1,shade);
    diamond(ctx,x+side*Math.floor(width/2),y,1,shade);
  }
  jewel(ctx,x,y,4);
}
function plate(x,y,w,h,lit=false,small=false) {
  x=Math.round(x);y=Math.round(y);
  const edge=lit?'#ffcc75':'#8d8395',hi=lit?'#ffffc2':'#ccbfba',lo=lit?'#8e4231':'#4d465f';
  cut(ctx,x-2,y-1,w+4,h+5,6,'#070510c0');
  cut(ctx,x-1,y-1,w+2,h+2,5,'#08060e');
  cut(ctx,x,y,w,h,5,gradient(ctx,y,h,hi,edge,lo));
  cut(ctx,x+1,y+1,w-2,h-2,4,lit?'#552131':'#151423');
  cut(ctx,x+2,y+2,w-4,h-4,4,lit?'#d75d42':'#393145');
  cut(ctx,x+3,y+3,w-6,h-6,4,lit?
    gradient(ctx,y+3,h-6,'#d13435','#a81731','#6c1026'):
    gradient(ctx,y+3,h-6,'#262335','#171524','#0e0e1b'));
  for(const u of [-1,1]) for(const v of [-1,1]) {
    const a=u===1?x:x+w-1,b=v===1?y:y+h-1;
    const put=(i,j,col)=>box(ctx,a+u*i,b+v*j,1,1,col);
    for(let i=0;i<(small?5:10);i++) {
      put(i+1,1,lo); put(1,i+1,lo);
      put(i,i<4?i:0,hi);
      if(i<=4) { put(i,0,edge); put(0,i,edge); put(i,4-i,hi); }
    }
    put(1,1,hi); put(2,2,ink);
  }
}
function panel(x,y,w,h) {
  cut(ctx,x-4,y-4,w+8,h+10,11,'#06030cd9');
  cut(ctx,x,y,w,h,9,'#b18769');
  cut(ctx,x+1,y+1,w-2,h-2,8,'#221a2b');
  cut(ctx,x+3,y+3,w-6,h-6,7,'#5f474f');
  cut(ctx,x+4,y+4,w-8,h-8,7,gradient(ctx,y,h,'#241b2f','#110f1e','#141222'));
  for(let u of [-1,1])for(let v of [-1,1]){
    const a=u===1?x:x+w-1,b=v===1?y:y+h-1;
    for(let k=0;k<3;k++) {
      line(ctx,a+u*4,b+v*(11+k*3),a+u*(11+k*3),b+v*4,k===0?gold:'#715054');
    }
    jewel(ctx,a+u*5,b+v*5,3);
  }
}
function chevron(x,y,dir) {
  for(let i=-6;i<=6;i++) {
    const end=x-Math.abs(i)*dir;
    const from=x-(Math.abs(i)+3)*dir;
    line(ctx,from,y+i,end,y+i,i<0?'#ffe598':'#cd8547');
    box(ctx,end,y+i,1,1,cream);
  }
  diamond(ctx,x-10*dir,y,2,gold);
}

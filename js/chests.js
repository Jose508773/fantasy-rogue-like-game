'use strict';

window.ChestArt = (() => {
  const clamp01 = n => Math.max(0,Math.min(1,n));
  const round = Math.round;
  const bronze = '#8f412e', brass = '#d77d36', yellow = '#ffbe4e', white = '#fff2b4';
  const palette = {
    '#':ink, m:'#482338', n:bronze, o:brass, O:yellow, Y:white, '*':'#fffff3',
    v:'#352159', V:'#7943b4', p:'#b372ea', P:'#e1baff',
    g:'#106477', G:'#0bc6bd', h:'#6ffbdb', H:'#ceffed',
    r:'#771238', R:'#cd183c', u:'#ff463d', U:'#ff9863',
    s:'#625270', S:'#a08da4', t:'#dcd0be', T:'#ffefdb'
  };
  // Original 20-pixel relics, anchored at their center.
  const patterns = {
    22:[
      '       Y',
      '   O  YhY  O',
      '  YY YhHhY YY',
      '  OoYhg#ghYoO',
      '  oYhg#v#ghYo',
      '  Yhg#vPv#ghY',
      ' YhH#vP*Pv#HhY',
      '  Yhg#vPv#ghY',
      '   Yhg#v#ghY',
      '    Yhg#ghY',
      '     YhHhY',
      '      YhY',
      '       Y',
      '       h'
    ],
    rare:[
      '    t   t',
      '   St   tS',
      '   sTt tTs',
      '  SStTTTtSS',
      ' stTppPppTts',
      ' TtPVV*VVPtT',
      ' StpVP*PVptS',
      ' sStPV*VPtSs',
      '  sStP*PtSs',
      '   sStTtSs',
      '    sStSs',
      '     st s',
      '      T'
    ],
    [NightEvents.huntRelic]:[
      '          YOOoOOY',
      'H         OhhGGoO',
      'hHhh      GgGgGgG',
      ' GhHHh    hGgvVvG',
      '  GGhHh  HGgvvpvG',
      'HhhGGhHhhGgvvPvvG',
      ' ghHHhhH*gvvPpvvG',
      '  gGGhHGgGgPpvvGg',
      '  HhhhhGGgggggGGg',
      '   gGGghHOYoOGggG',
      '     ggGhYOoOhhGgh',
      '       GhggGGGhHHhHG',
      '       gGhGGggGGGGgG',
      '       YOOOoooooOOOY'
    ],
    10:[
      '       hHHh',
      '     hH*hhHGh',
      '    h*hhGgpHHG',
      '   hHGpPVVVghHG',
      '   GHgPpv#vVgHG',
      '  GhgPV#####VgGh',
      '  GgPvhG##Gh#Vgh',
      '  Ggpv#hhGh#vVgh',
      ' gGgvvv####vvVgHG',
      ' GhgpPVv##vVPpGHH',
      ' GhgVPpVvvVPpvGhG',
      'hHGggVpPppPVvgGgGH',
      'hGvGg#vVppVvgGgvGh',
      'Gg vGgvvPPvvgGv gG',
      'G   hGgvVpvGgh   g',
      '    Hg vgVg gh',
      '    G   Gh   g',
      '        G'
    ],
    11:[
      '      R    u',
      '     uUu  uR    u',
      '   u uUONuoRu  uR',
      '  uUuoYYOonRUuoU',
      '  ROOOonmmnoOOoR',
      '   YOnRUuRrnoOOo',
      '    YORuURrROOon',
      '    tYOnrrnOOom',
      '    t**TOOOons',
      '    T**TtSSss',
      '   T**TttSs',
      '  T**TttSs',
      ' T**TtSSs',
      ' T*TtSs',
      'T*TtSs',
      'TtSs',
      'tS',
      't'
    ],
    5:[
      '        O',
      '       O*O',
      '   Y   YoO   Y',
      '   OO  OOo  OO',
      'Y  OoO oOo OoO  Y',
      'YO OnoOOROOonO OY',
      'OYOOnOnRUgnOnOOYO',
      'OOOnonRUUuRnonOOO',
      'nOOoORU*UuRRoooOn',
      ' OoOoORUuRrOoOoO',
      ' oOnOnOrrrOnOnOo',
      ' nOOOOoOOOoOOOOn',
      ' oYrrYYOOOYYrrYo',
      ' oORuOonnnoOuROo',
      ' YOOOOYYYYYOOOOY',
      ' onnnnnnnnnnnnno'
    ]
  };
  const relics = new Map();
  function legend(c,kind,x,y) {
    const rows = patterns[kind];
    if (!rows) return;
    if (!relics.has(kind)) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 20;
      const g = tile.getContext('2d');
      const left = Math.floor((20-Math.max(...rows.map(row=>row.length)))/2);
      const top = Math.floor((20-rows.length)/2);
      for (const outline of [true,false]) rows.forEach((row,j)=>{
        for (let i=0;i<row.length;i++) if (row[i]!==' ') {
          if (outline) {
            box(g,left+i-1,top+j,3,1,ink);
            box(g,left+i,top+j-1,1,3,ink);
          } else box(g,left+i,top+j,1,1,palette[row[i]]);
        }
      });
      relics.set(kind,tile);
    }
    c.drawImage(relics.get(kind),round(x)-10,round(y)-10);
  }

  function trim(c,x,y,w,h) {
    box(c,x,y,w,h,'#65242c');
    box(c,x,y,w-1,h-1,brass);
    box(c,x,y,w-1,1,white);
    box(c,x,y+1,1,h-2,yellow);
    box(c,x+2,y+1,w-4,1,yellow);
  }
  function stud(c,x,y) {
    box(c,x-1,y-1,3,3,bronze);
    box(c,x-1,y-1,2,2,yellow);
    box(c,x-1,y-1,1,1,white);
  }

  function lid(c,royal,angle) {
    // Project the front lip and curved shell around the rear hinge.
    const rise = round(18*Math.sin(angle)+5*(1-Math.cos(angle)));
    const lip = 16-rise, top = 1-round(rise*.51);
    const outer = Math.max(0,lip-top);
    const red = royal?'#e22b30':'#cf6722', deep = royal?'#670e35':'#712637';
    cut(c,-28,top-1,57,20-top,6,ink);
    cut(c,-26,top+1,53,18-top,5,brass);
    cut(c,-24,top+3,49,14-top,4,deep);
    if (outer>0) {
      box(c,-21,top+2,43,outer,red);
      box(c,-19,top+3,39,2,royal?'#ff7040':'#e79637');
      for (let y=top+6;y<lip;y+=5) box(c,-20,y,41,1,deep);
      for (const x of [-21,16]) {
        trim(c,x,top+2,6,outer+2);
        if (outer>=7) stud(c,x+3,top+5);
      }
    }
    if (rise>3) {
      box(c,-23,lip+2,47,rise-2,'#451329');
      for (let j=0;j<rise-2;j++) {
        const phase = j%8;
        for (let a=-24;a<=24;a+=8) for (const sign of [-1,1]) {
          const i = a+phase*sign;
          if (Math.abs(i)<23) box(c,i,lip+2+j,1,1,royal?'#831c37':'#66263b');
        }
      }
      for (const x of [-25,23]) trim(c,x,lip+1,3,rise);
    }
    trim(c,-27,lip,55,4);
    for (const x of [-20,-10,10,20]) stud(c,x,lip+2);
    if (royal) {
      for (let i=-2;i<=2;i++) {
        const x = i*6, y = top-8+(Math.abs(i)%2)*3;
        line(c,x-3,top+1,x,y,bronze);
        line(c,x+3,top+1,x,y,bronze);
        for (let j=0;j<=top-y;j++) {
          const span = Math.min(2,Math.floor(j/2));
          box(c,x-span,y+j,2*span+1,1,yellow);
          box(c,x-span,y+j,1,1,white);
        }
      }
      jewel(c,0,top,3);
    }
  }

  function base(c,royal,open) {
    cut(c,-28,17,57,23,3,ink);
    cut(c,-26,19,53,20,2,royal?'#690e2a':'#70212a');
    for (let i=0;i<3;i++) {
      box(c,-23,22+5*i,47,4,royal?'#ba1534':'#ae461d');
      box(c,-23,22+5*i,47,1,royal?'#f03935':'#d97728');
    }
    for (const x of [-24,19]) {
      trim(c,x,20,6,18);
      stud(c,x+3,25); stud(c,x+3,33);
    }
    trim(c,-27,18,55,4);
    trim(c,-27,36,55,4);
    for (const x of [-22,15]) {
      box(c,x,40,8,2,ink);
      box(c,x+1,40,6,1,brass);
    }
    for (const sign of [-1,1]) {
      for (let j=0;j<3;j++) line(c,sign*(7+j),35,sign*(17+j),24, j===0?yellow:bronze);
      if (royal) {
        diamond(c,sign*14,30,3,bronze);
        diamond(c,sign*14,30,2,'#ef323c');
        box(c,sign*14-1,29,1,1,white);
      }
    }
    for (let j=0;j<12;j++) {
      const half = Math.min(7,12-j);
      box(c,-half,21+j,2*half+1,1,bronze);
      if (j<10) box(c,-half+1,21+j,2*half-1,1,yellow);
    }
    if (royal) jewel(c,0,24,4);
    else {
      diamond(c,0,24,2,'#3b1223');
      box(c,-1,25,3,3,'#3b1223');
    }
    if (!open) trim(c,-5,15,11,5);
  }

  function sparkle(c,x,y,size,color) {
    const n = Math.ceil(size);
    box(c,x-n+1,y,2*n-1,1,color);
    box(c,x,y-n,1,2*n+1,color);
    box(c,x,y,1,1,white);
  }

  function draw(c,x,y,age,royal,resultIcon,kind) {
    c.save();
    c.translate(round(x),round(y));
    c.imageSmoothingEnabled = false;
    const lift = clamp01((age-.21)/.38);
    const reveal = clamp01((age-.38)/.49);
    const spring = Math.sin(Math.PI*lift);
    const angle = 1.92*(1-(1-lift)**3)+.13*spring;
    const wobble = age<.25?round(1.5*Math.sin(age*73)):0;
    const flash = Math.sin(Math.PI*reveal);
    const glow = royal?'#ff4333':'#ffb524';
    cut(c,-35,37,71,7,3,'#060311b5');
    c.translate(wobble,-round(spring*3));
    lid(c,royal,angle);
    if (lift>0) {
      const flare = c.createRadialGradient(0,6,0,0,6,51);
      flare.addColorStop(0,'#fffaaada');
      flare.addColorStop(.4,glow+'72');
      flare.addColorStop(1,glow+'00');
      c.globalAlpha = Math.min(1,lift*1.4);
      box(c,-54,-45,108,83,flare);
      for (let i=-10;i<=10;i++) {
        const k = Math.abs(i);
        const strength = .75+.25*Math.sin(age*4+i*7);
        const length = (55-2*k)*strength*Math.min(1,lift*2);
        c.globalAlpha = (.14+.4*flash)*strength;
        for (let j=0;j<length;j++) {
          const w = 1+Math.floor(j*.09);
          box(c,i*(.8+j*.15)-w/2,17-j,w,1,i%2?yellow:white);
        }
      }
      c.globalAlpha = 1;
      trim(c,-24,12,49,6);
      box(c,-22,13,45,5,white);
      box(c,-20,14,41,3,'#ffffff');
    }
    if (reveal>0) {
      const pop = 1-(1-reveal)**3+0.18*Math.sin(reveal*Math.PI);
      const yy = round(14-pop*34+Math.sin(age*4)*1.5);
      const both = kind && resultIcon!=null;
      const dx = both ? round(pop*19) : 0;
      c.globalAlpha = Math.min(1,reveal*4);
      if (resultIcon!=null) icon(c,resultIcon,-dx,yy,round(35*pop));
      if (kind) {
        c.save();
        c.translate(dx,yy);
        c.scale(1.45*pop,1.45*pop);
        legend(c,kind,0,0);
        c.restore();
      }
      if (resultIcon==null && !kind) jewel(c,0,yy,round(11*pop));
      c.globalAlpha = 1;
    }
    base(c,royal,lift>0.08);
    for (let i=0;i<28;i++) {
      const t = (age*.84+i*.618)%1;
      const side = i%2?1:-1;
      const reach = (15+Math.sin(i*7)*7)+(i*13%48)*t;
      const a = Math.sin(Math.PI*t);
      c.globalAlpha = a*(lift?.93:.35);
      sparkle(c,side*reach,15-t*(34+i%6*5),a*(i%4?1:3),i%2?yellow:cream);
    }
    c.restore();
  }
  return {draw,legend};
})();

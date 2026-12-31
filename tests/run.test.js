'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Run, gear, weapons } = require('../js/run.js');
const Bosses = require('../js/bosses.js');
const NightEvents = require('../js/events.js');

// Use a repeatable stream without replacing the global random number generator.
function seededRun(seed = 1, mode='standard') {
  return new Run(undefined, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }, mode);
}

function arena() {
  const run = seededRun();
  run.enemies.length = 0;
  run.critChance = 0;
  return run;
}

function openChest(run) {
  const chest = run.drop(run.player, 13);
  chest.boss = true;
  run.collect(0.2);
  assert.equal(run.state, 'reward');
  return chest;
}

// Exercise every evolution through its actual unlock, including the required relic.
function equipped(id, evolved = false) {
  const run = arena();
  run.items.fill(0);
  run.items[id] = evolved ? 5 : 1;
  if (evolved) {
    const partners = { 0:6, 1:10, 2:9, 3:8, 4:11, 5:7, 12:7, 13:9, 14:11, 15:10 };
    assert.equal(run.canEvolve(id), false);
    run.offer();
    const partner = run.options.indexOf(partners[id]);
    assert.ok(partner >= 0);
    run.choose(partner);
    run.cool[id] = 2;
    openChest(run);
    assert.deepEqual(run.reward, { id, kind: 'evolution', victory: false });
    assert.equal(run.items[partners[id]], 1);
    assert.equal(run.cool[id], 0);
    assert.equal(run.canEvolve(id), false);
    run.acceptReward();
  }
  return run;
}

function fly(run, frames = 75) {
  for (let i = 0; i < frames; i++) run.advanceShots(1 / 60);
}

test('crystal values carry over through consecutive level-ups, one choice at a time', () => {
  const run = arena();
  for (const gem of [14, 15, 16, 16]) run.drop(run.player, gem);
  run.collect(0.01);
  assert.equal(run.xp, 0);
  run.collect(0.15);
  assert.equal(run.state, 'draft');
  assert.equal(run.level, 2);
  assert.equal(run.xp, 18 - 5);
  assert.equal(run.drops.length, 0);
  assert.ok(run.options.includes(0));
  run.choose(run.options.indexOf(0));
  assert.equal(run.items[0], 2);
  run.collect(0.01);
  assert.equal(run.level, 3);
  assert.equal(run.xp, 18 - 5 - 7);
  assert.equal(run.state, 'draft');
});

test('drafts skip maxed items, include an upgrade and respect the reroll budget', () => {
  const run = arena();
  run.items[0] = 5;
  run.items[2] = 1;
  run.offer();
  for (let remaining = run.rerolls; remaining >= 0; remaining--) {
    assert.equal(run.rerolls, remaining);
    assert.equal(new Set(run.options).size, 3);
    assert.ok(!run.options.includes(0));
    assert.ok(run.options.includes(2));
    const previous = [...run.options];
    run.reroll();
    if (!remaining) assert.deepEqual(run.options, previous);
  }
  run.choose(99);
  assert.equal(run.state, 'draft');
  run.cool[2] = 1;
  run.choose(run.options.indexOf(2));
  assert.equal(run.cool[2], 0);
  assert.equal(run.items[2], 2);
  run.choose(0);
  assert.equal(run.items[2], 2);
});

test('maxed inventory automatically heals on level-ups and treasure without a draft', () => {
  const run = arena();
  run.items.fill(5);
  run.items[6] = 4;
  run.player.max = 196;
  run.player.hp = 176;
  run.offer();
  assert.deepEqual(run.options, [6]);
  run.choose(0);
  assert.equal(run.player.max, 220);
  assert.equal(run.player.hp, 200);
  run.drop(run.player, 16);
  run.collect(0.2);
  assert.equal(run.level, 2);
  assert.equal(run.state, 'play');
  assert.equal(run.player.hp, 218);
  run.player.hp = 40;
  run.drop(run.player, 13);
  run.collect(0.2);
  assert.equal(run.state, 'play');
  assert.equal(run.player.hp, 58);
  assert.equal(run.items.length, 16);
  assert.equal(weapons.length, 10);
});

test('rerolls always change an item and cost nothing when every choice is already visible', () => {
  const run = new Run(undefined, () => 0);
  run.items.fill(5);
  run.items.fill(4, 0, 4);
  run.offer();
  const old = run.options.slice();
  run.reroll();
  assert.ok(run.options.some(id => !old.includes(id)));
  assert.equal(run.rerolls, 2);
  run.choose(0);
  run.offer();
  run.reroll();
  assert.equal(run.rerolls, 2);
});

test('each warden drops one sealed reward, followed by its separate crystal level-up', () => {
  const run = arena();
  const elite = run.spawn(3, -15, 0, true);
  run.hit(elite, elite.hp);
  run.hit(elite, 1);
  assert.equal(run.kills, 1);
  assert.deepEqual(run.drops.map(d => d.id), [16, 13, 17]);
  const chest = run.drops[1];
  run.collect(0.2);
  assert.equal(run.gold, 10);
  assert.equal(run.state, 'reward');
  assert.deepEqual(run.reward, { id: 0, kind: 'rank', victory: false });
  assert.equal(run.canReroll, false);
  run.reroll();
  run.choose(0);
  assert.equal(run.state, 'reward');
  assert.equal(run.level, 1);
  run.acceptReward();
  assert.equal(run.state, 'play');
  assert.equal(run.reward, null);
  assert.ok(run.player.inv > 0);
  run.openBossChest(chest);
  assert.equal(run.items[0], 2);
  run.collect(0.2);
  assert.equal(run.state, 'draft');
  assert.equal(run.level, 2);
  assert.equal(run.chest, false);
});

test('a chest randomly ranks just one owned non-maxed item, applying its effects', () => {
  for (const [roll, id] of [[0, 6], [0.999, 12]]) {
    const run = arena();
    run.items[0] = 0;
    run.items[1] = 5;
    run.items[6] = run.items[12] = 1;
    run.player.hp = 48;
    run.player.max = 124;
    run.cool[12] = 2;
    run.random = () => roll;
    const expected = run.items.slice();
    expected[id]++;
    openChest(run);
    assert.equal(run.reward.kind, 'rank');
    assert.deepEqual(run.items, expected);
    assert.equal(run.player.hp, id === 6 ? 72 : 48);
    assert.equal(run.player.max, id === 6 ? 148 : 124);
    assert.equal(run.cool[12], id === 12 ? 0 : 2);
  }
});

test('each boss chest chooses only one eligible evolution and keeps a shared relic', () => {
  for (const [roll, first] of [[0, 2], [0.99, 13]]) {
    const run = arena();
    run.items[2] = run.items[13] = 5;
    run.items[9] = 1;
    run.random = () => roll;
    const original = run.items.slice();
    openChest(run);
    assert.equal(run.reward.id, first);
    assert.equal(run.evolved.filter(Boolean).length, 1);
    run.acceptReward();
    openChest(run);
    assert.equal(run.reward.id, first === 2 ? 13 : 2);
    assert.ok(run.evolved[2] && run.evolved[13]);
    assert.deepEqual(run.items, original);
  }
});

test('road chests retain their free choice when a boss evolution is ready', () => {
  const run = arena();
  run.items[0] = 5;
  run.items[6] = 1;
  run.drop(run.player, 13);
  run.collect(0.2);
  assert.equal(run.state, 'draft');
  assert.equal(run.chest, true);
  assert.equal(run.level, 1);
  assert.equal(run.options.length, 3);
  assert.ok(run.canEvolve(0));
});

test('mastery strengthens the lone maxed weapon without granting new gear', () => {
  const run = arena();
  run.items[0] = 5;
  openChest(run);
  assert.deepEqual(run.reward, { id: 0, kind: 'mastery', victory: false });
  run.acceptReward();
  assert.equal(run.items[0], 5);
  assert.equal(run.items.filter(Boolean).length, 1);
  const target = run.spawn(3, 30, 0);
  run.attack(1 / 60);
  assert.equal(target.max - target.hp, Math.round(58 * 1.15));
});

test('Lodestar expands range and Soul harvest pulls only distant crystals', () => {
  const run = arena();
  run.drop({ x: 60, y: 0 }, 14);
  run.collect(0.2);
  assert.equal(run.xp, 0);
  run.items[11] = 1;
  run.collect(0.2);
  assert.equal(run.xp, 1);
  const far = { x: 350, y: 0 };
  run.drop(far, 12);
  run.drop(far, 15);
  run.drop(run.player, 11);
  run.collect(0.12);
  assert.deepEqual(run.drops.map(d => d.pull), [false, true]);
  for (let i = 0; i < 60; i++) run.collect(1 / 60);
  assert.equal(run.xp, 4);
  assert.equal(run.drops.length, 1);
  run.player.x = far.x;
  run.player.hp = 33;
  run.collect(0.2);
  assert.equal(run.player.hp, 51);
});

test('armor reflects contact damage once during immunity and lethal damage ends play', () => {
  const run = arena();
  const foe = run.spawn(3, 0, 0);
  run.items[7] = 2;
  run.hurt(25, foe);
  run.hurt(25, foe);
  assert.equal(run.player.hp, 79);
  assert.equal(foe.hp, foe.max - 40);
  run.player.inv = 0;
  run.hurt(200, foe);
  assert.equal(run.player.hp, 0);
  assert.equal(run.state, 'dead');
});

test('diagonal movement is normalized and haste shortens dash recovery', () => {
  const run = arena();
  run.items[8] = 2;
  run.update(0.1, 1, -1);
  const p = run.player;
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 11.52) < 1e-6);
  run.items[10] = 5;
  run.dash(1, 0);
  assert.equal(p.recovery, 1.5);
  assert.ok(p.inv >= p.dash && p.dash > 0);
  run.update(0.1, 0, 1);
  run.dash(-1, 0);
  assert.equal(p.dir, 0);
  for (let i = 0; i < 90; i++) run.update(1 / 60);
  run.dash(-1, 0);
  assert.equal(p.dir, Math.PI);
});

test('dash does not shorten existing post-hit protection', () => {
  const run = arena();
  run.hurt(5);
  const immunity = run.player.inv;
  run.dash(1, 0);
  assert.ok(run.player.dash > 0);
  assert.ok(run.player.inv >= immunity);
});

test('a lethal projectile ends the collision pass before the opposite side can also win', () => {
  for (const playerFirst of [false, true]) {
    const run = arena();
    run.player.hp = 1;
    const boss = Bosses.spawn(run, 5);
    boss.intro = run.player.inv = 0;
    const hostile = () => run.projectile(run.player, 0, 0, 2, 10);
    const friendly = () => run.projectile(boss, 0, 0, 0, boss.max);
    for (const fire of playerFirst ? [friendly, hostile] : [hostile, friendly]) fire();
    run.advanceShots(1 / 60);
    if(playerFirst) {
      assert.equal(run.state, 'slain');
      run.update(1.5);
    }
    assert.equal(run.state, playerFirst ? 'won' : 'dead');
    assert.equal(run.player.hp, playerFirst ? 1 : 0);
    assert.equal(run.crowns, playerFirst ? 1 : 0);
  }
});

test('sword targets the nearest enemy, sweeps a forward arc and waits for cooldown', () => {
  const run = arena();
  const target = run.spawn(3, 30, 0);
  const side = run.spawn(3, 20, 42);
  const behind = run.spawn(3, -50, 0);
  run.items[9] = 1;
  run.attack(1 / 60);
  assert.equal(target.hp, target.max - 30);
  assert.equal(side.hp, target.hp);
  assert.equal(behind.hp, behind.max);
  run.attack(0.1);
  assert.equal(target.hp, target.max - 30);
  run.attack(run.cool[0] + 0.01);
  assert.equal(target.hp, target.max - 60);
});

test('frost projectiles slow and hit each target once, then expire after piercing', () => {
  const run = arena();
  run.items[1] = 1;
  const line = [100, 130, 160, 190].map(x => run.spawn(3, x, 0));
  run.attack(1 / 60);
  assert.equal(run.shots.length, 1);
  for (let i = 0; i < 45; i++) run.advanceShots(1 / 60);
  assert.equal(run.shots.length, 0);
  assert.deepEqual(line.map(e => e.max - e.hp), [26, 26, 26, 0]);
  assert.deepEqual(line.map(e => e.slow > 0), [true, true, true, false]);
});

test('a ranged weapon retargets if a sword swing already killed the nearest enemy', () => {
  const run = arena();
  run.items[1] = 1;
  const skeleton = run.spawn(0, 32, 0);
  run.spawn(3, 0, 120);
  run.attack(1/60);
  assert.ok(skeleton.hp <= 0);
  assert.equal(run.shots.length, 1);
  assert.ok(Math.abs(run.shots[0].vx) < 0.01 && run.shots[0].vy > 0);
});

test('Cinder orb explodes once on impact and damages nearby enemies off its path', () => {
  const run = arena();
  run.items[2] = 1;
  const group = [0, 30, 70].map(y => run.spawn(3, 120, y));
  run.attack(1 / 60);
  for (let i = 0; i < 45; i++) run.advanceShots(1 / 60);
  assert.equal(run.shots.length, 0);
  assert.equal(run.fx.filter(f => f.row === 1).length, 1);
  assert.deepEqual(group.map(e => e.hp < e.max), [true, true, false]);
});

test('Storm call chains to additional targets while Blight mist hits a local radius', () => {
  const run = arena();
  run.items[0] = 0;
  run.items[4] = 1;
  const group = [200, -40, 90, 50].map(x => run.spawn(3, x, 0));
  run.attack(1 / 60);
  assert.deepEqual(group.map(e => e.hp < e.max), [false, true, false, true]);
  run.items[4] = 2;
  run.cool[4] = 0;
  run.attack(1 / 60);
  assert.deepEqual(group.map(e => e.hp < e.max), [false, true, true, true]);
  const hp = group.map(e => e.hp);
  run.items[5] = 1;
  run.attack(1 / 60);
  assert.deepEqual(group.map((e, i) => e.hp < hp[i]), [false, true, false, true]);
});

test('two orbiting scythes hit opposite sides without damaging the same foe every tick', () => {
  const run = arena();
  run.items[0] = 0;
  run.items[3] = 2;
  const targets = [64, -64].map(x => run.spawn(3, x, 0));
  run.attack(1 / 60);
  assert.ok(targets.every(e => e.hp < e.max));
  const hp = targets.map(e => e.hp);
  run.advanceEnemies(1 / 60);
  run.attack(1 / 60);
  assert.deepEqual(targets.map(e => e.hp), hp);
});

test('Blood cleaver cuts behind the player and drains one life per two seconds', () => {
  const run = equipped(0, true);
  run.player.hp = 50;
  for (const [time, hp] of [[0, 51], [0.5, 51], [1, 51], [2, 52]]) {
    run.time = time;
    for (const x of [45, -92]) run.spawn(0, x, 0);
    run.attack(0.5);
    assert.ok(run.enemies.every(e => e.hp <= 0));
    assert.equal(run.player.hp, hp);
  }
});

for(const [id,spread] of [[1,0.39],[2,0.56]]) {
  test(gear[id][0]+' adds one shot at ranks three and five before evolving',()=>{
    const run=arena();
    run.items.fill(0);
    run.spawn(9,200,0);
    for(const [i,count] of [1,1,2,2,3].entries()) {
      run.rankUp(id);
      const rank=i+1;
      assert.ok(gear[id][2](rank).startsWith(count+' shot'));
      let firstSide;
      for(let cast=0;cast<2;cast++) {
        run.attack(run.cool[id]+1/60);
        const angles=run.shots.map(s=>s.a);
        assert.equal(angles.length,count);
        assert.ok(angles.includes(0));
        assert.equal(new Set(angles).size,count);
        if(count===2) {
          assert.equal(Math.abs(angles[1]),spread);
          if(cast===0) firstSide=angles[1];
          else assert.equal(angles[1],-firstSide);
        }
        if(count===3) assert.deepEqual(angles,[-spread,0,spread]);
        assert.ok(run.shots.every(s=>s.rank===rank&&!s.evolved&&s.fuse===undefined));
        run.attack(1/60);
        assert.equal(run.shots.length,count);
        run.shots=[];
      }
    }
    // Each base shot can hit its own target. Lingering fields require evolution.
    for(const a of [-spread,spread]) run.spawn(9,210*Math.cos(a),210*Math.sin(a));
    run.attack(run.cool[id]+1/60);
    fly(run);
    assert.ok(run.enemies.every(e=>e.hp<e.max));
    assert.equal(run.fields.length,0);
  });
}

test('Frost lance and Cinder orb alternate their extra shots independently',()=>{
  const run=arena();
  run.items.fill(0);
  run.items[1]=run.items[2]=3;
  run.spawn(9,0,150);
  run.attack(1/60);
  assert.deepEqual(run.shots.map(s=>s.a),[Math.PI/2,Math.PI/2-0.39,Math.PI/2,Math.PI/2+0.56]);
  run.shots=[];
  run.attack(run.cool[1]+1/60);
  assert.deepEqual(run.shots.map(s=>s.a),[Math.PI/2,Math.PI/2+0.39]);
  run.shots=[];
  run.attack(run.cool[2]+1/60);
  assert.deepEqual(run.shots.map(s=>s.a),[Math.PI/2,Math.PI/2-0.56]);
});

test('Winter crown and Hellstorm each fire three shots that burst on impact', () => {
  for (const [id, spread, row] of [[1, 0.39, 10], [2, 0.56, 1]]) {
    const run = equipped(id, true);
    for (const a of [0, spread, -spread]) run.spawn(9, 200 * Math.cos(a), 200 * Math.sin(a));
    const splash = run.spawn(0, 206, 30);
    run.attack(1 / 60);
    assert.equal(run.shots.length, 3);
    fly(run);
    assert.equal(run.fx.filter(f => f.row === row).length, 3);
    assert.ok(run.enemies.every(e => e.hp < e.max));
    if (id === 1) assert.ok(splash.slow > 0);
  }
});

test('Death halo damages foes on both counter-rotating rings', () => {
  const run = equipped(3, true);
  const targets = [64, 95].map(x => run.spawn(9, x, 0));
  run.attack(1 / 60);
  const blades = run.blades();
  assert.equal(blades.length, 10);
  assert.ok(blades[0].y > 0 && blades[5].y < 0);
  assert.ok(targets.every(e => e.hp < e.max));
});

test('Skybreaker chains from six initial targets to six distinct extra foes', () => {
  const run = equipped(4, true);
  for (let i = 0; i < 13; i++) run.spawn(9, 30 + i * 8, 0);
  run.attack(1 / 60);
  const damage = run.enemies.map(e => e.max - e.hp);
  assert.deepEqual(damage, [...Array(6).fill(100), ...Array(6).fill(90), 0]);
});

test('Plague bloom leaves three damaging pulses where the knight originally stood', () => {
  const run = equipped(5, true);
  const target = run.spawn(9, 50, 0);
  run.attack(1 / 60);
  run.player.x = 300;
  for (const total of [33, 48, 63, 78]) {
    assert.equal(target.max - target.hp, total);
    run.advanceBlasts(0.41);
  }
  assert.equal(run.pending.length, 0);
});

for (const evolved of [false, true]) {
  test(evolved ? 'Thorn volley pierces and slows' : 'Briar bow arrows stop at one enemy', () => {
    const run = equipped(12, evolved);
    const line = [135, 165, 195, 225, 255].map(x => run.spawn(0, x, 0));
    run.attack(1 / 60);
    assert.equal(run.shots.length, evolved ? 7 : 2);
    fly(run);
    assert.equal(line.filter(e => e.hp < e.max).length, evolved ? 4 : 1);
    assert.equal(line.filter(e => e.slow > 0).length, evolved ? 4 : 0);
  });

  test(evolved ? 'Titan maul hits twice at two locations' : 'Rune axe lands one delayed blow', () => {
    const run = equipped(13, evolved);
    const foes = [100, -120].map(x => run.spawn(9, x, 0, true));
    run.attack(1 / 60);
    run.advanceBlasts(0.2);
    assert.ok(foes.every(e => e.hp === e.max));
    run.advanceBlasts(0.1);
    assert.ok(foes[0].hp < foes[0].max && foes[1].hp === foes[1].max);
    run.advanceBlasts(0.5);
    const damage = foes.map(e => e.max - e.hp);
    assert.deepEqual(damage, evolved ? [164, 164] : [46, 0]);
    assert.equal(run.pending.length, 0);
  });

  test(evolved ? 'Eclipse blasts twice on return' : 'Moon disc damages once per pass', () => {
    const run = equipped(14, evolved);
    const foes = [100, -120].map(x => run.spawn(9, x, 0));
    run.attack(1 / 60);
    const near = run.spawn(9, 0, 36);
    fly(run);
    assert.equal(run.shots.length, 0);
    assert.deepEqual(foes.map(e => e.max-e.hp), evolved ? [90, 90] : [42, 0]);
    assert.equal(near.max - near.hp, evolved ? 90 : 0);
  });

  test(evolved ? 'Dawn choir emits three widening waves' : 'Sun bell repels nearby foes', () => {
    const run = equipped(15, evolved);
    const foes = [40, 130, 150].map(x => run.spawn(9, x, 0, true));
    run.attack(1 / 60);
    assert.ok(foes[0].kx > 0);
    run.advanceBlasts(0.38);
    run.advanceBlasts(0.38);
    assert.deepEqual(foes.map(e => e.max - e.hp), evolved ? [130, 82, 41] : [20, 0, 0]);
  });
}

test('menus freeze the simulation and reject dashes', () => {
  const run = seededRun();
  run.update(0.05, 1, 0);
  for (const state of ['draft', 'reward', 'event', 'pause', 'won', 'dead']) {
    run.state = state;
    const before = JSON.stringify(run);
    run.dash(1, 0);
    run.update(1 / 60, -1, 0);
    assert.equal(JSON.stringify(run), before);
  }
});

test('the wolf commits to its pounce and the Void eye fires a three-shot fan', () => {
  const run = arena();
  const wolf = run.spawn(6, 100, 0);
  wolf.next = 0;
  run.advanceEnemies(1 / 60);
  assert.ok(wolf.wind > 0);
  run.player.y = 100;
  run.advanceEnemies(wolf.wind);
  const x = wolf.x;
  run.advanceEnemies(0.1);
  assert.ok(x - wolf.x > 20 && Math.abs(wolf.y) < 0.01);
  const eye = run.spawn(8, 150, 100);
  eye.next = 0;
  run.advanceEnemies(1 / 60);
  assert.equal(run.shots.length, 3);
  assert.ok(run.shots.every(s => s.type === 2 && s.vx < 0));
  assert.ok(run.shots[0].vy * run.shots[2].vy < 0);
});

test('orbiting blades can strike a boss again after their contact cooldown', () => {
  const run = equipped(3);
  const b = Bosses.spawn(run, 10);
  b.x = 64; b.y = 0;
  run.attack(0);
  assert.equal(b.hp, b.max);
  b.intro = 0;
  run.attack(0);
  run.attack(0);
  assert.equal(b.hp, b.max-15);
  run.advanceEnemies(0.22);
  run.attack(0);
  assert.equal(b.hp, b.max-30);
});

test('the Grave Lich locks targets before summoning guards and firing its volley', () => {
  const run = arena();
  const lich = Bosses.spawn(run, 10);
  run.hit(lich, lich.max);
  assert.equal(lich.hp, lich.max);
  lich.intro = lich.next = run.player.inv = 0;
  run.advanceEnemies(1 / 60);
  assert.equal(lich.spell, 'Grave pact');
  assert.ok(lich.cast > 0 && Bosses.inside(lich.marks[0], run.player));
  assert.equal(run.enemies.length, 1);
  run.player.y = 120;
  assert.ok(lich.marks.every(m => !Bosses.inside(m, run.player)));
  Bosses.move(run, lich, lich.cast);
  assert.equal(run.enemies.length, 4);
  assert.equal(run.player.hp, run.player.max);
  run.player.y = 0;
  Bosses.move(run, lich, lich.next);
  assert.equal(lich.spell, 'Soul volley');
  const angles = lich.marks.map(mark => mark.angle);
  Bosses.move(run, lich, lich.cast);
  assert.equal(angles.length, 10);
  assert.deepEqual(run.shots.map(shot => shot.a), angles);
});

for(const kind of [10, 11, 5]) {
  test(Bosses.list[kind].name+' changes phase at 65% and enrages strictly below 30%', () => {
    const run = arena();
    const b = Bosses.spawn(run, kind);
    b.intro = b.next = 0;
    Bosses.move(run, b, 1 / 60);
    const windup = b.cast;
    assert.ok(b.marks.length && windup > 0);
    run.hit(b, b.max * 0.35);
    assert.equal(b.phase, 2);
    assert.equal(b.marks.length, 0);
    run.hit(b, b.max);
    assert.ok(b.hp > 0);
    Bosses.move(run, b, b.guard);
    run.hit(b, b.max * 0.35);
    assert.equal(b.phase, 2);
    run.hit(b, 1);
    assert.equal(b.phase, 3);
    Bosses.move(run, b, b.guard);
    Bosses.move(run, b, b.next);
    assert.ok(b.cast > 0 && b.cast < windup);
    assert.ok(b.marks.length >= 5);
  });
}

test('Wyrm fire hits inside the marked lane only when the windup ends', () => {
  const run = arena();
  const b = Bosses.spawn(run, 11);
  b.intro = b.next = run.player.inv = 0;
  Bosses.move(run, b, 1 / 60);
  assert.equal(b.marks.length, 3);
  assert.equal(run.player.hp, 100);
  assert.ok(Bosses.inside(b.marks[1], run.player));
  assert.ok(!Bosses.inside(b.marks[1], {x: b.x+10, y: b.y}));
  Bosses.move(run, b, b.cast);
  assert.equal(run.player.hp, 80);
});

test('the Veil recharges and Wyrm fang grants golden criticals and brief hit-stop', () => {
  const run = arena();
  Bosses.award(run, 10);
  run.hurt(40);
  assert.equal(run.player.hp, 100);
  assert.equal(run.ward, 24);
  run.player.inv = 0;
  run.hurt(40);
  assert.equal(run.player.hp, 60);
  run.decay(24);
  run.player.inv = 0;
  run.hurt(40);
  assert.equal(run.player.hp, 60);
  Bosses.award(run, 11);
  run.random = () => 0.14;
  const e = run.spawn(3, 0, 0);
  run.hit(e, 40);
  assert.equal(e.hp, e.max-70);
  assert.ok(run.texts.at(-1).critical);
  assert.ok(run.stop > 0 && run.shake > 0);
  for(let i=0;i<5;i++) run.update(1 / 60, 1, 0);
  assert.ok(run.player.x > 0);
});

test('the King attacks, drops one victory chest and returns stronger in endless play', () => {
  const run = arena();
  run.time = run.nextBoss;
  run.nextElite = run.nextRush = Infinity;
  run.waves(1 / 60);
  const boss = run.boss;
  assert.ok(boss && boss.kind === 5);
  boss.next = boss.intro = 0;
  run.advanceEnemies(1 / 60);
  assert.ok(boss.cast > 0);
  assert.equal(boss.marks[0].length, 196);
  assert.equal(run.shots.length, 0);
  run.advanceEnemies(boss.cast);
  assert.ok(boss.charge > 0);
  run.hit(boss, boss.max);
  assert.equal(run.state, 'slain');
  run.update(1.5);
  assert.equal(run.state, 'won');
  assert.equal(run.crowns, 1);
  assert.equal(run.boss, null);
  const chest = run.kingChest;
  assert.ok(run.drops.includes(chest));
  run.openBossChest(chest);
  assert.equal(run.state, 'reward');
  assert.deepEqual(run.reward, { id: 0, kind: 'rank', victory: true, legend: 5 });
  assert.equal(run.power, 1.25);
  assert.equal(run.revives, 1);
  assert.equal(run.kingChest, null);
  assert.ok(!run.drops.includes(chest));
  run.acceptReward();
  assert.equal(run.state, 'won');
  run.openBossChest(chest);
  assert.equal(run.items[0], 2);
  run.state = 'play';
  run.player.inv = 0;
  run.hurt(999);
  assert.equal(run.revives, 0);
  assert.equal(run.player.hp, 50);
  run.waves(1 / 60);
  assert.equal(run.boss, null);
  run.time = run.nextBoss;
  run.waves(1 / 60);
  assert.ok(run.boss.max > boss.max);
});

for(const mode of ['standard', 'quick']) test('a fully equipped knight survives a complete '+mode+' run', () => {
  const run = seededRun(1, mode);
  run.items.fill(5);
  run.player.max = run.player.hp = 220;
  const encounters = new Map();
  for (let i = 0; i < (run.duration + 100) * 30; i++) {
    if (run.state === 'reward') run.acceptReward();
    if (run.state === 'event') NightEvents.choose(run, run.event.choices.length-1);
    if (run.state === 'won' || run.state === 'dead') break;
    if (run.boss) run.update(1 / 30);
    else run.update(1 / 30, Math.sin(run.time), Math.cos(run.time));
    if (run.boss && !encounters.has(run.boss.kind)) encounters.set(run.boss.kind, Math.round(run.time));
    if (i % 30 === 0) {
      for (const obj of [run.player, ...run.enemies, ...run.shots, ...run.drops]) {
        assert.ok(Number.isFinite(obj.x) && Number.isFinite(obj.y));
      }
    }
  }
  assert.deepEqual([...encounters], mode==='quick' ? [[10,90],[11,210],[5,300]] : [[10,240],[11,540],[5,900]]);
  assert.ok(run.kills > 500 && run.level > 10);
  assert.equal(run.state, 'won');
  assert.equal(run.crowns, 1);
  assert.ok(run.player.hp > 0);
});

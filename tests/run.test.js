'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Run } = require('../js/run.js');

// Use a repeatable stream without replacing the global random number generator.
function seededRun(seed = 1) {
  return new Run(undefined, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
}

function arena() {
  const run = seededRun();
  run.enemies.length = 0;
  return run;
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
  assert.equal(run.player.hp, 208);
  run.drop(run.player, 16);
  run.collect(0.2);
  assert.equal(run.level, 2);
  assert.equal(run.state, 'play');
  assert.equal(run.player.hp, run.player.max);
  run.player.hp = 40;
  run.drop(run.player, 13);
  run.collect(0.2);
  assert.equal(run.state, 'play');
  assert.equal(run.player.hp, 80);
  assert.equal(run.items.length, 12);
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

test('each kill counts once and elite treasure grants a free draft', () => {
  const run = arena();
  const elite = run.spawn(3, -15, 0, true);
  run.hit(elite, elite.hp);
  run.hit(elite, 1);
  assert.equal(run.kills, 1);
  assert.deepEqual(run.drops.map(d => d.id), [16, 13]);
  run.collect(0.2);
  assert.equal(run.state, 'draft');
  assert.equal(run.chest, true);
  assert.equal(run.level, 1);
  run.choose(0);
  run.collect(0.2);
  assert.equal(run.level, 2);
  assert.equal(run.chest, false);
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
  assert.equal(run.player.hp, 58);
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
    const boss = run.boss = run.spawn(5, 130, 0);
    const hostile = () => run.projectile(run.player, 0, 0, 2, 10);
    const friendly = () => run.projectile(boss, 0, 0, 0, boss.max);
    for (const fire of playerFirst ? [friendly, hostile] : [hostile, friendly]) fire();
    run.advanceShots(1 / 60);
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

test('draft, pause, victory and death freeze the simulation and reject dashes', () => {
  const run = seededRun();
  run.update(0.05, 1, 0);
  for (const state of ['draft', 'pause', 'won', 'dead']) {
    run.state = state;
    const before = JSON.stringify(run);
    run.dash(1, 0);
    run.update(1 / 60, -1, 0);
    assert.equal(JSON.stringify(run), before);
  }
});

test('boss winds up, fires a ring and returns stronger in endless play', () => {
  const run = arena();
  run.time = run.nextBoss;
  run.nextElite = run.nextRush = Infinity;
  run.waves(1 / 60);
  const boss = run.boss;
  assert.ok(boss && boss.kind === 5);
  boss.next = 0;
  run.advanceEnemies(1 / 60);
  assert.ok(boss.wind > 0);
  assert.equal(run.shots.length, 0);
  run.advanceEnemies(boss.wind);
  assert.ok(boss.charge > 0);
  assert.equal(run.shots.length, 14);
  run.hit(boss, boss.max);
  assert.equal(run.state, 'won');
  assert.equal(run.crowns, 1);
  assert.equal(run.boss, null);
  run.state = 'play';
  run.waves(1 / 60);
  assert.equal(run.boss, null);
  run.time = run.nextBoss;
  run.waves(1 / 60);
  assert.ok(run.boss.max > boss.max);
});

test('a fully equipped knight can survive a complete run at 30 ticks per second', () => {
  const run = seededRun();
  run.items.fill(5);
  run.player.max = run.player.hp = 220;
  let sawBoss = false;
  for (let i = 0; i < 360 * 30; i++) {
    if (run.state !== 'play') break;
    if (run.boss) run.update(1 / 30);
    else run.update(1 / 30, Math.sin(run.time), Math.cos(run.time));
    sawBoss ||= Boolean(run.boss);
    if (i % 30 === 0) {
      for (const obj of [run.player, ...run.enemies, ...run.shots, ...run.drops]) {
        assert.ok(Number.isFinite(obj.x) && Number.isFinite(obj.y));
      }
    }
  }
  assert.ok(sawBoss);
  assert.ok(run.kills > 500 && run.level > 10);
  assert.equal(run.state, 'won');
  assert.equal(run.crowns, 1);
  assert.ok(run.player.hp > 0);
});

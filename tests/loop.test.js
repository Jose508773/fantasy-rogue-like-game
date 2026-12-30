'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {Run} = require('../js/run.js');
const NightEvents = require('../js/events.js');

// Use the game's real frame scheduler, keyboard routing and menu transitions.
// Only browser surfaces, sound and drawing are replaced for this test.
async function gameLoop() {
  const noop = () => {};
  const surface = {addEventListener: noop, style: {}};
  let frame, ms = 0;
  const game = vm.createContext({
    Run, NightEvents, innerWidth: 1280, innerHeight: 720,
    document: {...surface, getElementById: () => ({})}, window: surface,
    screenCanvas: surface, field: {}, scene: {}, ctx: {clearRect: noop}, gfx: {},
    matchMedia: () => ({matches: false}), performance: {now: () => ms},
    requestAnimationFrame: callback => {frame = callback;},
    AudioFX: {play: noop, mute: noop, restart: noop, music: noop, unlock: noop, follow: noop},
    World: {init: noop, caches: () => []}, loadAssets: async () => {},
    title: noop, drawField: noop, drawHud: noop, drawReward: noop, drawDraft: noop,
    pauseMenu: noop, drawEvent: noop, finish: noop, console
  });
  vm.runInContext(fs.readFileSync(require.resolve('../js/game.js'), 'utf8'), game);
  await new Promise(resolve => setImmediate(resolve));
  const read = source => vm.runInContext(source, game);
  const tick = count => {
    for(let i=0; i<count; i++) frame(ms += 1000 / 60);
  };
  const key = code => game.key({code, preventDefault: noop});
  return {game, read, tick, key};
}

for(const mode of ['standard','quick']) {
  test(mode+' keeps ticking through a boss death, loot and the next wave', async () => {
    const {game,read,tick,key} = await gameLoop();
    game.startRun(mode);
    const r = read('run');
    r.enemies.length = 0;
    r.nextEvent = r.nextRush = r.nextElite = r.nextBand = r.spawnDelay = Infinity;
    // Either crystal roll (3 or 7 XP) must open the level-up after the chest.
    r.xp = 2;
    r.time = r.schedule[0][0];
    tick(2);
    const boss = r.boss;
    assert.equal(boss.kind, 10);
    // A regular sword strike kills the boss during a frame.
    Object.assign(boss, {intro:0, hp:1, x:50, y:0});
    r.cool[0] = 0;
    tick(2);
    assert.equal(r.state, 'slain');
    assert.equal(read('view'), 'play');
    key('KeyD');
    tick(24);
    const age = r.dying.age;
    assert.ok(age > 0.3);
    key('Escape');
    tick(60);
    assert.equal(r.dying.age, age);
    key('Escape');
    tick(70);
    assert.equal(r.dying, null);
    assert.ok(r.player.x > 0);
    const menus = [];
    for(let i=0; i<60; i++) {
      tick(1);
      const view = read('view');
      if(view === 'draft') game.pick(0);
      if(view === 'reward') game.acceptReward();
      if(view !== 'play') menus.push(view);
    }
    assert.deepEqual(menus.sort(), ['draft','reward']);
    assert.equal(r.legendary[10], 1);
    assert.equal(r.level, 2);
    assert.equal(r.gold, 10);
    const {time, player:{x}} = r;
    r.nextRush = r.time;
    tick(10);
    assert.ok(r.player.x > x && r.time > time && r.enemies.length > 0);
    assert.equal(read('view'), 'play');
  });
}

test('a merchant menu stops combat and leaving resumes the same run', async () => {
  const {game,read,tick,key} = await gameLoop();
  game.startRun();
  const r = read('run');
  r.nextEvent = 0;
  r.eventQueue = ['merchant','shrine'];
  tick(30);
  assert.equal(read('view'), 'event');
  const time = r.time;
  tick(30);
  assert.equal(r.time, time);
  key('Escape');
  tick(10);
  assert.equal(read('view'), 'play');
  assert.ok(r.time > time);
});

test('Escape skips the Pale Hunt and its prompt cannot interrupt the closing arena',async()=>{
  const {game,read,tick,key}=await gameLoop();
  game.startRun();
  const r=read('run');
  r.enemies=[];
  r.schedule=[];
  r.nextEvent=r.nextRush=r.nextElite=r.nextBand=r.spawnDelay=Infinity;
  r.time=779.99;
  tick(30);
  assert.equal(read('view'),'event');
  assert.equal(r.event.type,'hunt');
  const time=r.time;
  tick(60);
  assert.equal(r.time,time);
  key('Escape');
  tick(45);
  assert.equal(read('view'),'play');
  assert.equal(r.event,null);
  assert.equal(r.enemies.length,0);
  r.time=839.99;
  tick(60);
  assert.ok(r.ring.radius<330);
  key('KeyP');
  const radius=r.ring.radius;
  tick(60);
  assert.equal(r.ring.radius,radius);
  key('KeyP');
  tick(10);
  assert.ok(r.ring.radius<radius);
});

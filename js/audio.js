// Effects play independently of the five-minute score rotation.
window.AudioFX = (() => {
  'use strict';
  const score = document.querySelector('#score');
  const tracks=score?[score.getAttribute('src'),...score.dataset.tracks.split(' ')]:[];
  let minute=0,position=0,nextCheck=0;
  if (score) score.volume = 0.48;
  let ctx, master, noise;
  let muted = false, musicWanted = false;
  const next = new Map();

  // Cooldown in seconds followed by one or more layers. Each layer gives
  // source, sweep from/to (Hz), duration (s), peak gain and attack (s).
  const cues = {
    hover:   [0.07, ['triangle', 670, 390, 0.045, 0.045]],
    select:  [0.09, ['noise', 3400, 980, 0.07, 0.18],
                    ['triangle', 450, 145, 0.095, 0.105]],
    start:   [0.35, ['noise', 380, 3000, 0.42, 0.26, 0.085],
                    ['sine', 175, 42, 0.44, 0.22]],
    dash:    [0.12, ['noise', 3200, 170, 0.30, 0.30, 0.035],
                    ['triangle', 170, 51, 0.16, 0.09]],
    slash:   [0.11, ['noise', 1400, 5300, 0.14, 0.15, 0.023],
                    ['noise', 730, 180, 0.18, 0.21]],
    hurt:    [0.19, ['sawtooth', 158, 49, 0.19, 0.095],
                    ['noise', 1040, 140, 0.22, 0.26]],
    gem:     [0.09, ['sine', 1030, 1830, 0.10, 0.055]],
    chest:   [0.32, ['triangle', 320, 76, 0.21, 0.17],
                    ['noise', 5400, 2800, 0.40, 0.14, 0.065]],
    zap:     [0.14, ['sawtooth', 1580, 105, 0.11, 0.045],
                    ['noise', 6100, 1040, 0.17, 0.15]],
    ice:     [0.17, ['noise', 6800, 2350, 0.25, 0.15],
                    ['triangle', 2310, 1760, 0.17, 0.036]],
    boom:    [0.20, ['sine', 138, 35, 0.43, 0.22],
                    ['noise', 1380, 95, 0.42, 0.32]],
    pulse:   [0.22, ['sine', 82, 348, 0.35, 0.15, 0.04],
                    ['noise', 580, 1870, 0.34, 0.18, 0.06]],
    level:   [0.32, ['triangle', 362, 1670, 0.43, 0.09, 0.07],
                    ['noise', 760, 6200, 0.54, 0.17, 0.11]],
    boss:    [1.00, ['sawtooth', 108, 33, 1.20, 0.135, 0.16],
                    ['noise', 430, 94, 1.40, 0.48, 0.18]],
    death:   [1.00, ['triangle', 305, 30, 0.93, 0.19, 0.03],
                    ['noise', 1240, 143, 1.10, 0.25]],
    victory: [1.00, ['noise', 290, 5500, 1.18, 0.34, 0.32],
                    ['sine', 118, 42, 0.83, 0.25]],
  };

  function syncScore() {
    if (!score) return;
    if (muted || !musicWanted) score.pause();
    else if (score.paused) {
      if(Math.abs(position-score.currentTime)>0.25) score.currentTime=position;
      score.play().catch(() => {}); // Retry on next gesture.
    }
  }

  function follow(time) {
    if(!score) return;
    const current=Math.floor((time+1e-7)/60);
    position=Math.max(0,time-current*60);
    if(current!==minute) {
      minute=current;
      // Reuse the audio element unlocked by the player's first gesture.
      score.src=tracks[current%tracks.length];
      score.playbackRate=1;
      nextCheck=time+1;
      syncScore();
    } else if(!score.paused&&time>=nextCheck) {
      // Short hit stops slow live time slightly. Ease out drift between beats.
      nextCheck=time+0.5;
      const drift=score.currentTime-position;
      if(Math.abs(drift)>1.5) score.currentTime=position;
      score.playbackRate=Math.abs(drift)<0.1?1:Math.min(1.04,Math.max(0.92,1-drift*0.2));
    }
  }

  function unlock() {
    syncScore();
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!ctx) {
      ctx = new Context();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function layer(now, type, from, to, length, peak, attack = 0.004) {
    const end = now + length;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(peak, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(master);
    let source, sweep;
    if (type === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      sweep = filter.frequency;
      source.connect(filter);
      filter.connect(envelope);
    } else {
      source = ctx.createOscillator();
      source.type = type;
      sweep = source.frequency;
      source.connect(envelope);
    }
    sweep.setValueAtTime(from, now);
    sweep.exponentialRampToValueAtTime(to, end);
    source.start(now);
    source.stop(end);
  }

  function play(name) {
    if (muted || !ctx || !Array.isArray(cues[name])) return;
    const now = ctx.currentTime;
    if (now < next.get(name)) return;
    const [cooldown, ...layers] = cues[name];
    next.set(name, now + cooldown);
    for (const voice of layers) layer(now, ...voice);
  }

  function mute(value) {
    muted = Boolean(value);
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.008);
    syncScore();
  }

  function music(value) {
    musicWanted = Boolean(value);
    syncScore();
  }

  function restart() {
    follow(0);
    nextCheck=0;
    if(score) {score.currentTime=0;score.playbackRate=1;}
    music(true);
  }

  return { unlock, play, mute, music, restart, follow };
})();

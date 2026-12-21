/* Dialed In: background music and sound effects, made live in the browser with the Web Audio API.
   No audio files, nothing to license. Original loop, written for this game.
   Moods: "lobby" (bouncy), "guess" (quieter, tense). Stings: bullseye, good, miss, win.
   Browsers only allow sound after a tap, so it starts on the first tap on the page.
   The mute choice is remembered on each phone. */
(function () {
  "use strict";
  const KEY = "dialedin.music", VKEY = "dialedin.audio";
  // Loudest each part can go. The Music and Effects sliders in Settings scale these (0 to 100%).
  const MUSIC_MAX = 0.35;       // background music
  const STING_MAX = 0.26;       // reveal sounds (follow the Effects slider)
  const SFX_MAX = 0.2;          // button, dial and other game sounds
  const DEFAULTS = { music: 0.7, sfx: 0.8 };
  const BPM = 112;
  const STEP = 60 / BPM / 2;    // eighth notes

  const AC = window.AudioContext || window.webkitAudioContext;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === "off"; } catch (e) {}
  let vol = { ...DEFAULTS };
  try { const v = JSON.parse(localStorage.getItem(VKEY) || "null"); if (v) for (const k of ["music", "sfx"]) if (typeof v[k] === "number") vol[k] = Math.min(1, Math.max(0, v[k])); } catch (e) {}
  let ctx = null, master = null, musicBus = null, fxBus = null, sfxBus = null;
  let mood = "lobby", step = 0, nextTime = 0, timer = null, started = false;
  const listeners = [];

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  // Chords as MIDI note lists. Lobby: bright and bouncy. Guess: minor and suspended, slower feel.
  const SONGS = {
    lobby: {
      sections: [
        [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]],
        [[65, 69, 72, 76], [64, 67, 71, 74], [62, 65, 69, 72], [67, 71, 74, 77]]
      ],
      bass: [36, 33, 38, 31, 41, 40, 38, 43],
      lead: true, drums: "swing"
    },
    guess: {
      sections: [
        [[57, 60, 64], [57, 60, 65], [56, 60, 64], [56, 59, 64]],
        [[53, 57, 60], [55, 59, 62], [57, 60, 64], [52, 56, 59]]
      ],
      bass: [33, 33, 32, 32, 29, 31, 33, 28],
      lead: false, drums: "tick"
    }
  };

  function ensure() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_MAX * vol.music; musicBus.connect(master);
    fxBus = ctx.createGain(); fxBus.gain.value = STING_MAX * vol.sfx; fxBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_MAX * vol.sfx; sfxBus.connect(master);
    return true;
  }

  function tone(freq, t, dur, { type = "triangle", gain = 0.3, bus = musicBus, attack = 0.01, glideTo = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }

  let noiseBuf = null;
  function noise(t, dur, gain, hp) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = hp;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t); s.stop(t + dur + 0.02);
  }

  // One eighth-note step of the current mood.
  function playStep(t) {
    const song = SONGS[mood] || SONGS.lobby;
    const bar = Math.floor(step / 8), beat = step % 8;
    const section = song.sections[Math.floor(bar / 4) % song.sections.length];
    const chord = section[bar % 4];
    const bassNote = song.bass[bar % song.bass.length];

    if (mood === "lobby") {
      if (beat % 2 === 0) tone(midi(bassNote + (beat === 4 ? 7 : 0)), t, STEP * 1.6, { type: "sine", gain: 0.5 });
      if (beat === 2 || beat === 6) chord.forEach(n => tone(midi(n), t, STEP * 1.2, { type: "square", gain: 0.035 }));
      if (song.lead && bar % 4 !== 3) {
        // a little arpeggio that changes every bar so it doesn't repeat exactly
        const pattern = [[0, 2, 1, 3], [3, 1, 2, 0], [0, 1, 2, 3, 2], [2, 0, 3, 1]][(bar + Math.floor(bar / 8)) % 4];
        if (beat % 2 === 1 || beat === 0) {
          const n = chord[pattern[(beat >> 1) % pattern.length]] + 12;
          tone(midi(n), t, STEP * 0.9, { type: "triangle", gain: 0.12 });
        }
      }
      if (beat === 0 || beat === 4) tone(midi(36), t, 0.12, { type: "sine", gain: 0.5, glideTo: midi(24) }); // kick
      if (beat === 2 || beat === 6) noise(t, 0.12, 0.25, 1800);                                          // snare
      if (beat % 2 === 1) noise(t, 0.04, 0.12, 7000);                                                    // hat
    } else {
      if (beat === 0) tone(midi(bassNote), t, STEP * 7, { type: "sine", gain: 0.45, attack: 0.2 });
      if (beat === 0) chord.forEach(n => tone(midi(n), t, STEP * 7.5, { type: "sine", gain: 0.06, attack: 0.6 }));
      if (beat % 2 === 0) noise(t, 0.03, 0.1, 8000);                                                     // clock tick
      if (beat === 7 && bar % 2 === 1) tone(midi(chord[chord.length - 1] + 12), t, STEP, { type: "triangle", gain: 0.07 });
    }
  }

  function scheduler() {
    while (nextTime < ctx.currentTime + 0.15) {
      playStep(nextTime);
      nextTime += STEP; step++;
    }
  }

  function begin() {
    if (started || muted || !ensure()) return;
    started = true;
    if (ctx.state === "suspended") ctx.resume();
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(scheduler, 25);
  }
  function halt() { started = false; clearInterval(timer); timer = null; }

  function setMood(m) {
    if (m === mood) return;
    mood = m; step = 0; // start the new mood from the top of its loop
  }

  // Short sounds for the reveal and the end of the game.
  function sting(kind) {
    if (muted || !ensure()) return;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime + 0.02;
    const play = (notes, gap, opts) => notes.forEach((n, i) => tone(midi(n), t + i * gap, opts.dur || 0.25, { bus: fxBus, ...opts }));
    if (kind === "bullseye") { play([72, 76, 79, 84], 0.09, { type: "square", gain: 0.25, dur: 0.3 }); play([84, 88], 0.12, { type: "triangle", gain: 0.3, dur: 0.6 }); }
    else if (kind === "good") play([67, 72, 76], 0.1, { type: "triangle", gain: 0.3, dur: 0.3 });
    else if (kind === "miss") play([64, 63, 62, 58], 0.16, { type: "sawtooth", gain: 0.12, dur: 0.3 });
    else if (kind === "win") { play([60, 64, 67, 72, 67, 72, 76, 79, 84], 0.11, { type: "square", gain: 0.2, dur: 0.35 }); }
  }

  // Short sounds for buttons and game events. Each has its own character but they share
  // the same bright game-show palette (square "buzzer" tones, triangle chimes, little sweeps).
  const SFX = {
    start:      [[72, 0, .09, "square", .25], [79, 0.07, .16, "square", .25]],               // two-note "let's go"
    join:       [[67, 0, .08, "triangle", .35], [74, 0.06, .14, "triangle", .35]],
    send:       [[60, 0, .14, "sine", .4, 84]],                                               // whoosh up
    lock:       [[55, 0, .05, "square", .3], [67, 0.045, .09, "square", .3]],                 // clunk-click
    unlock:     [[67, 0, .05, "square", .22], [55, 0.045, .08, "square", .22]],
    reveal:     [[48, 0, .35, "sawtooth", .16, 72], [84, 0.3, .12, "triangle", .3]],         // drum-roll-ish rise + ding
    next:       [[64, 0, .07, "triangle", .3], [69, 0.06, .07, "triangle", .3], [76, 0.12, .12, "triangle", .3]],
    leave:      [[67, 0, .1, "triangle", .3], [60, 0.08, .16, "triangle", .3]],               // falling bye
    invite:     [[79, 0, .06, "sine", .35], [86, 0.05, .1, "sine", .35]],                     // sparkle
    unmute:     [[72, 0, .06, "sine", .35], [79, 0.05, .1, "sine", .35]],
    tick:       [[96, 0, .025, "square", .08]],                                               // dial notch
    playerJoin: [[76, 0, .08, "triangle", .3], [81, 0.07, .08, "triangle", .3], [88, 0.14, .14, "triangle", .3]],
    otherLock:  [[67, 0, .06, "square", .3], [74, 0.05, .06, "square", .3], [79, 0.1, .12, "triangle", .35]],  // "ding-ding" someone locked in
    // The clue is in: a loud game-show "ding-ding-DING" that's hard to miss. Played on the louder
    // reveal channel, and the music dips for a moment underneath it.
    clueIn:     [[79, 0, .16, "square", .45], [79, 0, .3, "triangle", .6], [84, 0.17, .16, "square", .45], [84, 0.17, .3, "triangle", .6],
                 [91, 0.34, .5, "square", .5], [91, 0.34, .7, "triangle", .7], [67, 0.34, .5, "sine", .6], [103, 0.34, .4, "sine", .25]],
    shuffle:    [[64, 0, .04, "square", .2], [67, 0.04, .04, "square", .2], [71, 0.08, .04, "square", .2], [76, 0.12, .08, "square", .22]], // card riffle
    pop:        [[88, 0, .05, "sine", .3, 100]],
    buzzer:     [[40, 0, .7, "sawtooth", .45], [41, 0, .7, "square", .3], [28, 0, .7, "sine", .5]],      // time's up
    click:      [[70, 0, .05, "square", .2]]
  };
  const LOUD = { clueIn: true, buzzer: true };   // these use the louder reveal channel and dip the music
  const sfxLog = [];
  function sfx(kind) {
    const notes = SFX[kind] || SFX.click;
    if (muted || !ensure()) return;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime + 0.005;
    const bus = LOUD[kind] ? fxBus : sfxBus;
    if (LOUD[kind]) {
      const full = MUSIC_MAX * vol.music;
      musicBus.gain.setTargetAtTime(full * 0.25, t, 0.03);
      musicBus.gain.setTargetAtTime(full, t + 1.0, 0.25);
    }
    for (const [n, at, dur, type, gain, glide] of notes)
      tone(midi(n), t + at, dur, { type, gain, bus, attack: 0.004, glideTo: glide ? midi(glide) : null });
    sfxLog.push(kind); if (sfxLog.length > 200) sfxLog.shift();
  }

  // Reaction sounds: Boo, poop and goat. They play on every phone, so they're rate-limited.
  let lastReact = 0;
  function voice(freq, t, dur, { type = "sawtooth", gain = 0.3, glideTo = null, wobble = 0, wobbleHz = 0, attack = 0.03 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    if (wobble) {                                   // vibrato, for the goat's "meh-eh-eh"
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = wobbleHz; lg.gain.value = wobble; l.connect(lg); lg.connect(o.frequency);
      l.start(t); l.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function reactSound(kind) {
    if (muted || !ensure()) return false;
    const nowMs = Date.now(); if (nowMs - lastReact < 220) return false;   // never a wall of sound
    lastReact = nowMs;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime + 0.01;
    if (kind === "boo") {                           // a little crowd going "booo": low voices sliding down
      [110, 116, 123, 98, 131].forEach((f, i) => voice(f, t + i * 0.03, 1.0, { type: i % 2 ? "sawtooth" : "triangle", gain: 0.12, glideTo: f * 0.78, wobble: 3, wobbleHz: 5 + i, attack: 0.12 }));
    } else if (kind === "poop") {                   // a cartoon squelch
      voice(140, t, 0.32, { type: "square", gain: 0.22, glideTo: 55, wobble: 25, wobbleHz: 32, attack: 0.01 });
      voice(70, t + 0.05, 0.28, { type: "sawtooth", gain: 0.18, glideTo: 40, wobble: 12, wobbleHz: 24, attack: 0.01 });
    } else if (kind === "goat") {                   // "meh-eh-eh"
      voice(540, t, 0.55, { type: "sawtooth", gain: 0.16, glideTo: 470, wobble: 45, wobbleHz: 17, attack: 0.02 });
      voice(810, t, 0.55, { type: "triangle", gain: 0.08, glideTo: 700, wobble: 60, wobbleHz: 17, attack: 0.02 });
    } else return false;
    sfxLog.push("react:" + kind); if (sfxLog.length > 200) sfxLog.shift();
    return true;
  }

  function setVolume(kind, v) {
    if (!(kind in vol)) return;
    vol[kind] = Math.min(1, Math.max(0, Number(v) || 0));
    try { localStorage.setItem(VKEY, JSON.stringify(vol)); } catch (e) {}
    if (!ctx) return;
    const t = ctx.currentTime;
    if (kind === "music") musicBus.gain.setTargetAtTime(MUSIC_MAX * vol.music, t, 0.03);
    else { fxBus.gain.setTargetAtTime(STING_MAX * vol.sfx, t, 0.03); sfxBus.gain.setTargetAtTime(SFX_MAX * vol.sfx, t, 0.03); }
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(KEY, m ? "off" : "on"); } catch (e) {}
    if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
    if (!m) begin(); else halt();
    listeners.forEach(f => f(muted));
  }

  // Start on the first tap anywhere (browsers block sound before that).
  function firstTap() { begin(); }
  ["pointerdown", "keydown", "touchend"].forEach(ev => window.addEventListener(ev, firstTap, { once: true, passive: true }));

  window.DialedMusic = {
    supported: !!AC,
    isMuted: () => muted,
    toggle() { setMuted(!muted); if (!muted) { begin(); sfx("unmute"); } },
    onChange(f) { listeners.push(f); f(muted); },
    setMood, sting, sfx, setVolume, reactSound,
    getVolumes: () => ({ ...vol }),
    _gains: () => ctx ? { music: musicBus.gain.value, sfx: sfxBus.gain.value, sting: fxBus.gain.value } : null,
    _sfxLog: sfxLog
  };
})();

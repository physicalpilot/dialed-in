/* Dialed In: background music and sound effects, made live in the browser with the Web Audio API.
   No audio files, nothing to license. Original loop, written for this game.
   Moods: "lobby" (bouncy), "guess" (quieter, tense). Stings: bullseye, good, miss, win.
   Browsers only allow sound after a tap, so it starts on the first tap on the page.
   The mute choice is remembered on each phone. */
(function () {
  "use strict";
  const KEY = "dialedin.music";
  const VOLUME = 0.10;          // overall loudness of the music (0 to 1)
  const STING_VOLUME = 0.18;    // loudness of the reveal sounds
  const BPM = 112;
  const STEP = 60 / BPM / 2;    // eighth notes

  const AC = window.AudioContext || window.webkitAudioContext;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === "off"; } catch (e) {}
  let ctx = null, master = null, musicBus = null, fxBus = null;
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
    musicBus = ctx.createGain(); musicBus.gain.value = VOLUME; musicBus.connect(master);
    fxBus = ctx.createGain(); fxBus.gain.value = STING_VOLUME; fxBus.connect(master);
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
    toggle() { setMuted(!muted); if (!muted) begin(); },
    onChange(f) { listeners.push(f); f(muted); },
    setMood, sting
  };
})();

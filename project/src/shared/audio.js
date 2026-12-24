// All sources are synthesized locally. Create the audio graph on the first gesture.
let engine;
let enabled = false;

export function setSound(on) {
  enabled = !!on;
  if (enabled && !engine && typeof window !== 'undefined') {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    let context;
    try {
      context = new Audio();
      engine = makeStudio(context);
    } catch {
      context?.close?.().catch(() => {});
      return;
    }
    document.addEventListener('visibilitychange', syncAudio);
    window.addEventListener('pagehide', () => engine.mute(true));
    window.addEventListener('pageshow', syncAudio);
  }
  syncAudio();
}

function syncAudio() {
  if (!engine) return;
  if (enabled && !document.hidden) engine.wake();
  else engine.mute(document.hidden);
}

export function play(name) {
  if (enabled && engine && !document.hidden) engine.cue(name);
}

function makeStudio(ctx) {
  const gain = (amount, output) => {
    const g = ctx.createGain();
    g.gain.value = amount;
    g.connect(output);
    return g;
  };
  const filter = (type, hz, q, out) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(out);
    return f;
  };
  const master = gain(0, ctx.destination);
  const desk = gain(1, master);
  // Two faint early reflections make the key clicks sit in the empty room.
  for (const [time, level] of [
    [0.041, 0.12],
    [0.084, 0.055],
  ]) {
    const delay = ctx.createDelay(0.1);
    delay.delayTime.value = time;
    desk.connect(delay);
    delay.connect(filter('lowpass', 2000, 0.6, gain(level, master)));
  }

  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 3.7), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const hiss = () => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    return source;
  };
  const oscillator = (type, hz) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = hz;
    return osc;
  };

  // Duct air with a slowly varying level, plus the mains hum of the lights.
  const vent = gain(0.048, master);
  const wind = hiss();
  wind.loop = true;
  wind.connect(filter('highpass', 86, 0.6, filter('lowpass', 525, 0.75, vent)));
  wind.connect(filter('bandpass', 1820, 1.1, gain(0.008, master)));
  wind.start();
  for (const [hz, level, out] of [
    [0.125, 0.006, vent.gain],
    [119.98, 0.0045, master],
    [240.1, 0.0016, master],
  ]) {
    const osc = oscillator('sine', hz);
    osc.connect(gain(level, out));
    osc.start();
  }

  const active = new Set();
  function burst(source, pitch, t, duration, volume, endHz, attack) {
    const env = gain(0, desk);
    const end = t + duration;
    pitch.frequency.exponentialRampToValueAtTime(endHz, end);
    pitch.connect(env);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, end);
    active.add(source);
    source.onended = () => active.delete(source);
    if (source.buffer) source.start(t, Math.random() * 2);
    else source.start(t);
    source.stop(end + 0.005);
  }

  let awake = false,
    timer,
    lastHover = -1,
    lastKey = -1;
  const fade = (volume, duration) => {
    const now = ctx.currentTime;
    const p = master.gain;
    const current = p.value;
    p.cancelScheduledValues(now);
    p.setValueAtTime(current, now);
    p.linearRampToValueAtTime(volume, now + duration);
  };
  function silence() {
    clearTimeout(timer);
    for (const src of active) src.stop();
    active.clear();
    lastHover = lastKey = -1;
    if (ctx.state !== 'closed') ctx.suspend().catch(() => {});
  }
  function mute(immediate) {
    if (immediate) {
      fade(0, 0);
      silence();
    } else if (awake) {
      fade(0, 0.035);
      timer = setTimeout(silence, 50);
    }
    awake = false;
  }
  function wake() {
    clearTimeout(timer);
    // Resume even if a preceding suspend() is still pending during a quick toggle.
    if ((!awake || ctx.state !== 'running') && ctx.state !== 'closed') {
      ctx.resume().catch(() => {});
    }
    if (!awake) fade(0.8, 0.025);
    awake = true;
  }

  function cue(name) {
    if (!awake || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const note = (delay, hz, duration, level, end = hz, wave = 'sine') => {
      const osc = oscillator(wave, hz);
      osc.frequency.setValueAtTime(hz, now + delay);
      burst(osc, osc, now + delay, duration, level, end, 0.004);
    };
    const rustle = (delay, hz, duration, level, end = hz, attack = 0.001) => {
      const src = hiss();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.25;
      bp.frequency.setValueAtTime(hz, now + delay);
      src.connect(bp);
      burst(src, bp, now + delay, duration, level, end, attack);
    };
    const click = (delay, v = 1) => {
      const r = 0.92 + Math.random() * 0.16;
      rustle(delay, 3100 * r, 0.024, 0.27 * v, 1500);
      note(delay + 0.004, 380 * r, 0.062, 0.085 * v, 155, 'triangle');
      rustle(delay + 0.039, 1650 * r, 0.036, 0.105 * v, 900);
    };
    switch (name) {
      case 'pencils':
        for (const [i, hz] of [730, 960, 610, 820].entries()) {
          const delay = [0, 0.048, 0.14, 0.235][i];
          rustle(delay, 2500, 0.038, 0.075 / (i + 1), 820);
          note(delay, hz, 0.055, 0.042 / (i + 1), hz * 0.91, 'triangle');
        }
        break;
      case 'rubber':
        rustle(0, 950, 0.11, 0.07, 390);
        note(0.1, 134, 0.06, 0.044, 72, 'triangle');
        break;
      case 'weave':
        rustle(0, 2300, 0.14, 0.075, 1300, 0.04);
        rustle(0.15, 1300, 0.15, 0.055, 2200, 0.04);
        break;
      case 'boot':
        rustle(0, 340, 0.48, 0.07, 1700, 0.065);
        note(0.015, 92, 0.7, 0.045, 138.6);
        [277.18, 415.3, 622.25, 554.37].forEach((hz, i) => {
          const t = 0.11 + i * 0.126;
          note(t, hz, 1.1, 0.045);
          note(t, hz * 2.002, 0.37, 0.011, hz * 2, 'triangle');
        });
        break;
      case 'folder':
        // Lift the card, brush the next sheet, then let the stiff edge land.
        rustle(0, 1300, 0.16, 0.085, 3400, 0.028);
        rustle(0.04, 3500, 0.26, 0.098, 740, 0.073);
        rustle(0.128, 5300, 0.089, 0.042, 2900, 0.009);
        rustle(0.184, 1100, 0.12, 0.16, 360);
        note(0.188, 226, 0.091, 0.03, 118, 'triangle');
        break;
      case 'dance': {
        // Four bars at 130 BPM. Schedule the swung sixteenths on the audio
        // clock so the same active-source set handles both playback and mute.
        const at = (step) => (step + (step % 2 ? 0.075 : 0)) * (15 / 130);
        const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12);
        const bass = [
          [40, 47, 52, 50, 40, 43, 44],
          [45, 52, 55, 57, 52, 43, 39],
          [40, 47, 50, 52, 47, 43, 44],
          [45, 52, 55, 57, 47, 40],
        ];
        bass.forEach((line, bar) => {
          const beat = (i) => at(bar * 16 + i);
          const last = bar === 3;
          for (const i of [0, 6, 10, 12]) {
            note(beat(i), 84, 0.35, 0.1, 39);
            note(beat(i), 155, 0.072, 0.045, 52);
          }
          for (const i of last ? [4, 9, 11] : [4, 12]) {
            rustle(beat(i), 2450, 0.18, 0.145, 970);
            note(beat(i), 203, 0.17, 0.043, 135, 'triangle');
          }
          for (let i = 0; i < (last ? 13 : 16); i += 2) {
            rustle(beat(i), 7100, i === 14 ? 0.21 : 0.075, i % 4 ? 0.054 : 0.026, 4700);
          }
          line.forEach((midi, j) => {
            const i = [0, 3, 6, 7, 10, 12, 15][j];
            const hz = pitch(midi);
            note(beat(i), hz, last && i === 12 ? 0.85 : 0.49, 0.082, hz, 'triangle');
            note(beat(i), hz * 2, 0.24, 0.028);
          });
          for (const i of last ? [2, 5, 8, 12] : [2, 5, 11, 14]) {
            const resolve = last && i === 12;
            const chord = bar % 2 && !resolve ? [55, 61, 66] : [55, 62, 66];
            for (const midi of chord) {
              const hz = pitch(midi);
              note(beat(i), hz, resolve ? 0.82 : 0.28, 0.025, hz, 'triangle');
            }
          }
        });
        break;
      }
      case 'reward':
        [329.63, 415.3, 493.88, 659.26, 493.88, 739.99, 830.61, 987.77, 1318.51].forEach((hz, i) => {
          const t = i * 0.135;
          note(t, hz, i === 8 ? 0.49 : 0.31, 0.017, hz, 'square');
          note(t, hz / 2, 0.4, 0.032, hz / 2, 'triangle');
        });
        break;
      case 'key':
        if (now - lastKey < 0.04) return;
        lastKey = now;
        click(0, 0.75);
        break;
      case 'lamp':
        click(0);
        click(0.068, 0.42);
        break;
      case 'enter':
        click(0);
        rustle(0.035, 290, 0.61, 0.16, 3600, 0.07);
        note(0.04, 73, 0.48, 0.092, 119);
        note(0.14, 815, 0.47, 0.032, 1175);
        break;
      case 'exit':
        note(0, 700, 0.25, 0.052, 105);
        click(0.14, 0.6);
        break;
      case 'hover':
        if (now - lastHover < 0.15) return;
        lastHover = now;
        note(0, 622, 0.085, 0.027, 660);
        break;
      case 'select':
        click(0, 0.45);
        note(0.02, 415, 0.14, 0.06);
        note(0.085, 622, 0.19, 0.045);
        break;
      case 'error':
        note(0, 233, 0.19, 0.085, 219, 'triangle');
        note(0.123, 175, 0.22, 0.09, 160, 'triangle');
        break;
      case 'submit':
        rustle(0, 1650, 0.42, 0.14, 180, 0.084);
        click(0.255, 0.7);
        note(0.26, 190, 0.15, 0.1, 86);
        note(0.31, 554, 0.34, 0.046);
        break;
      case 'complete':
        [277, 415, 554, 698, 831].forEach((hz, i) => {
          const t = i * 0.137;
          note(t, hz, 1.36, 0.067);
          note(t, hz * 2.007, 0.43, 0.013);
        });
        break;
    }
  }
  return { wake, mute, cue };
}

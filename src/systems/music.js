// Jingle Bells. Each bar holds eight eighth notes, with lowercase letters one octave down.
const chorus = ['E-E-E---', 'E-E-E---', 'E-G-C--D', 'E-------', 'F-F-F--F', 'F-E-E-EE'];
const verse = ['g-E-D-C-', 'g-------', 'g-E-D-C-', 'a-------', 'a-F-E-D-'];
const melody = [
  ...chorus, 'E-D-D-E-', 'D---G---',
  ...chorus, 'G-G-F-D-', 'C-------',
  ...verse, 'b-------', 'G-G-F-D-', 'E-------',
  ...verse, 'G-G-G-G-', 'A-G-F-D-', 'C---g---',
];
const chords = 'CCCCFCGGCCCCFCGCCCCFFGGCCCCFFGGC';
const pitches = { g: 55, a: 57, b: 59, C: 60, D: 62, E: 64, F: 65, G: 67, A: 69 };
const harmony = { C: [36, 60, 64, 67], F: [41, 60, 65, 69], G: [43, 59, 62, 65] };
const rate = 24000;
const step = Math.round(rate * 30 / 134);

// Render once so the beat stays steady even when a factory collapse slows rendering.
export function renderCarol() {
  const track = new Float32Array(melody.length * 8 * step);
  const cache = new Map();
  function play(at, midi, voice, gain) {
    const key = voice + midi;
    let sample = cache.get(key);
    if (!sample) {
      const decay = { bell: 0.29, piano: 0.14, bass: 0.12, sleigh: 0.045 }[voice];
      sample = new Float32Array(Math.round(rate * decay * 7));
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      for (let i = 0; i < sample.length; i++) {
        const t = i / rate;
        const p = 2 * Math.PI * frequency * t;
        let tone = Math.sin(p) + 0.25 * Math.sin(2 * p);
        if (voice === 'bell') tone += 0.42 * Math.sin(2.01 * p) + 0.28 * Math.sin(4.16 * p) * Math.exp(-14 * t);
        if (voice === 'piano') tone += 0.4 * Math.sin(3 * p) * Math.exp(-10 * t);
        if (voice === 'sleigh') tone = Math.sin(p) + Math.sin(1.43 * p) + Math.sin(1.86 * p);
        sample[i] = tone * Math.min(1, t * 250) * Math.exp(-t / decay);
      }
      cache.set(key, sample);
    }
    const start = Math.round(at * step);
    for (let i = 0; i < sample.length; i++) track[(start + i) % track.length] += gain * sample[i];
  }
  melody.forEach((bar, index) => {
    const [root, ...triad] = harmony[chords[index]];
    const start = index * 8;
    play(start, root, 'bass', 0.16);
    play(start + 4, root + 7, 'bass', 0.13);
    for (const note of triad) {
      play(start + 2, note, 'piano', 0.045);
      play(start + 6, note, 'piano', 0.045);
    }
    for (let i = 0; i < 8; i++) {
      const at = start + i;
      if (i % 2 || index < 16) play(at, 102, 'sleigh', i % 2 ? 0.009 : 0.016);
      if (bar[i] === '-') continue;
      const note = pitches[bar[i]];
      play(at, note + 12, 'bell', index < 16 ? 0.105 : 0.06);
      play(at, note, 'piano', index < 16 ? 0.07 : 0.13);
      play(at + 1.5, note + 12, 'bell', 0.014);
    }
  });
  return track;
}

// Short, locally synthesised impacts, metal fragments and pickup chimes.
function effectBuffer(context, heavy) {
  const buffer = context.createBuffer(1, rate * 0.65, rate);
  const samples = buffer.getChannelData(0);
  let rumble = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    rumble += (noise - rumble) * 0.13;
    const hit = Math.sin(Math.PI * 2 * ((heavy ? 48 : 93) * t + 3 * (1 - Math.exp(-42 * t))));
    const crack = 0.3 * noise * Math.exp(-42 * t);
    const body = (0.42 * hit + 0.58 * rumble) * Math.exp(-(heavy ? 9 : 16) * t);
    let chime = 0;
    for (const [start, hz] of [[0.12, 988], [0.19, 1319]]) {
      const u = t - start;
      if (u > 0) chime += Math.sin(2 * Math.PI * hz * u) * Math.min(1, u * 240) * Math.exp(-14 * u);
    }
    samples[i] = crack + body + 0.14 * chime;
  }
  return buffer;
}

export function createMusic(settings) {
  let context, output, loop, sfx, sounds;
  let nextImpact = 0;
  let tempo = 1;
  let active = false;
  function sync() {
    if (!active || document.hidden || (!settings.volume && !settings.sfxVolume)) {
      context?.suspend().catch(() => {});
      return;
    }
    if (!window.AudioContext) return;
    if (!context) {
      try {
        context = new AudioContext();
        const samples = renderCarol();
        const buffer = context.createBuffer(1, samples.length, rate);
        buffer.copyToChannel(samples, 0);
        loop = context.createBufferSource();
        loop.playbackRate.value = tempo;
        loop.buffer = buffer;
        loop.loop = true;
        output = context.createGain();
        sfx = context.createGain();
        sfx.connect(context.destination);
        sounds = [effectBuffer(context, false), effectBuffer(context, true)];
        loop.connect(output).connect(context.destination);
        loop.start();
      } catch (error) {
        context?.close().catch(() => {});
        context = null;
        console.warn('배경음악을 시작할 수 없습니다.', error);
        return;
      }
    }
    output.gain.value = settings.volume;
    sfx.gain.value = settings.sfxVolume;
    context.resume().catch(() => {});
  }
  document.addEventListener('visibilitychange', sync);
  // Retry if the browser blocked playback until a user gesture.
  function unlock() {
    if (active && context?.state === 'suspended') sync();
  }
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  return {
    setActive(value) { active = value; sync(); },
    setTempo(value) {
      if (value === tempo) return;
      tempo = value;
      if (context) loop.playbackRate.setTargetAtTime(value, context.currentTime, 0.12);
    },
    impact(blocks, combo) {
      if (!active || !context || !settings.sfxVolume || context.currentTime < nextImpact) return;
      // Coalesce simultaneous hits so a long chain cannot clip the output.
      nextImpact = context.currentTime + 0.105;
      const source = context.createBufferSource();
      source.buffer = sounds[blocks >= 40 ? 1 : 0];
      source.playbackRate.value = 1 + Math.min(combo, 20) * 0.012;
      source.connect(sfx);
      source.start();
    },
  };
}

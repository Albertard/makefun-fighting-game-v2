// Synthesized sound effects — WebAudio only, no audio files, no network.
// Each effect is a short envelope over an oscillator or filtered noise.
// The context is created lazily on the first user gesture (browsers block
// audio before one), and every call is a no-op until then.

export function createAudio() {
  let ctx = null;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // One second of white noise, reused by every percussive effect.
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function tone(freq, endFreq, dur, type, vol, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type = 'lowpass', when = 0) {
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    const t0 = ac.currentTime + when;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    // Call from any key / click handler so later effects are audible.
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume();
    },
    punch() {
      noise(0.09, 0.5, 900);
      tone(180, 70, 0.09, 'square', 0.22);
    },
    kick() {
      noise(0.14, 0.55, 600);
      tone(130, 45, 0.16, 'square', 0.3);
    },
    block() {
      tone(320, 240, 0.07, 'triangle', 0.25);
      noise(0.05, 0.2, 2400, 'highpass');
    },
    fireball() {
      noise(0.35, 0.35, 1400, 'bandpass');
      tone(520, 140, 0.32, 'sawtooth', 0.16);
    },
    jump() {
      tone(260, 420, 0.1, 'sine', 0.12);
    },
    ko() {
      tone(220, 40, 0.7, 'sawtooth', 0.35);
      noise(0.5, 0.5, 500);
      tone(110, 30, 0.8, 'square', 0.2, 0.05);
    },
    // A rising arpeggio: the longer the chain, the higher it climbs.
    combo(count) {
      const base = 440;
      const steps = Math.min(count, 8);
      for (let i = 0; i < steps; i++) {
        tone(base * Math.pow(1.122, i), base * Math.pow(1.122, i), 0.09, 'triangle', 0.2, i * 0.05);
      }
    },
    select() {
      tone(520, 660, 0.08, 'triangle', 0.2);
      tone(780, 780, 0.1, 'triangle', 0.18, 0.07);
    },
  };
}

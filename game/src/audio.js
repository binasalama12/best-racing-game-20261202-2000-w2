// Procedural WebAudio. One job: engine hum, skid, boost whoosh and UI beeps,
// synthesised live — no audio files. Starts only after the first user gesture.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, skidGain = null, started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 900;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
      const skidSrc = ctx.createBufferSource();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      skidSrc.buffer = buf; skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass'; skidFilter.frequency.value = 1400;
      skidGain = ctx.createGain(); skidGain.gain.value = 0;
      skidSrc.connect(skidFilter); skidFilter.connect(skidGain); skidGain.connect(ctx.destination);
      skidSrc.start();
    } catch { ctx = null; }
  }

  function beep(freq, dur = 0.12, type = 'square', vol = 0.12, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    update(speedPct, drifting, boosting) {
      if (!ctx || !engineOsc) return;
      engineOsc.frequency.value = 55 + speedPct * 165 + (boosting ? 30 : 0);
      engineGain.gain.value = 0.015 + speedPct * 0.05;
      if (skidGain) skidGain.gain.value = drifting ? 0.05 : 0;
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.3 : 0.14); },
    lapBeep() { beep(660, 0.1); beep(990, 0.16, 'square', 0.12, 0.1); },
    finishJingle() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.22, 'triangle', 0.14, i * 0.13)); },
    bump() { beep(120, 0.15, 'sawtooth', 0.16); },
  };
}

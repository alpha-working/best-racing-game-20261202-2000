// Sound made in code: engine hum, tyre skid and countdown beeps, no audio files and no network.
export function createAudioKit() {
  let ctx = null, engineOsc = null, engineGain = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = "sawtooth";
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain).connect(ctx.destination);
      engineOsc.start();
    } catch { ctx = null; }
    return ctx;
  }
  return {
    engineHum(speedFrac, racing) {
      if (!ensure()) return;
      engineOsc.frequency.value = 55 + speedFrac * 165;
      engineGain.gain.value = racing ? 0.035 : 0;
    },
    beep(freq, seconds) {
      if (!ensure()) return;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + seconds);
    },
  };
}

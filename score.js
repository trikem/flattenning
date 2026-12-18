// The score follows film time, including after a seek. Oscillators only
// start after a user gesture and gain changes are smoothed to prevent clicks.
export function score() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  const voices = [];
  function voice(hz, pan, type = "sine") {
    const osc = context.createOscillator();
    const level = context.createGain();
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    level.gain.value = 0;
    osc.type = type;
    osc.frequency.value = hz;
    osc.connect(level).connect(stereo).connect(master);
    osc.start();
    voices.push({ osc, level });
  }
  voice(55, 0, "triangle");
  voice(82.41, -0.55);
  voice(110.4, 0.55);
  voice(164.81, -0.62);
  voice(220, 0.62);
  voice(329.63, -0.36);
  voice(440, 0.4);
  voice(659.25, 0);
  voice(41.2, 0);
  function update(t, playing) {
    const now = context.currentTime;
    const bell = (at, width) => Math.exp(-Math.pow((t - at) / width, 2));
    const rush = bell(27, 5) + bell(78, 6) + bell(106, 4);
    const danger = bell(56, 16);
    const light = bell(13, 9) + bell(131, 13);
    const pulse = Math.pow(0.5 + 0.5 * Math.cos(t * 4.2), 6);
    const levels = [
      0.14 + 0.09 * rush,
      0.12 + 0.022 * Math.sin(t),
      0.08 + 0.04 * Math.sin(t * 0.63),
      0.06 + 0.04 * light,
      0.04 + 0.035 * Math.cos(0.7 * t),
      0.06 * light,
      0.048 * bell(129, 12) + 0.04 * danger * pulse,
      0.017 * danger * pulse,
      0.23 * rush,
    ];
    voices[1].osc.frequency.setTargetAtTime(82.41 - 4.63 * danger, now, 0.18);
    voices[8].osc.frequency.setTargetAtTime(39 + 19 * rush, now, 0.16);
    voices.forEach(({ level }, i) =>
      level.gain.setTargetAtTime(levels[i], now, 0.09),
    );
    master.gain.setTargetAtTime(
      playing ? 0.61 * Math.min(1, t / 2, (150 - t) / 5) : 0,
      now,
      0.045,
    );
  }
  return { update, resume: () => context.resume() };
}

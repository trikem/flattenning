import musicUrl from "./assets/score.mp3";
import voiceUrl from "./assets/voice.mp3";

// Fetch both stems while the title is visible. Decode once after a user gesture.
const files = [musicUrl, voiceUrl].map((url) =>
  fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error("Soundtrack unavailable");
      return response.arrayBuffer();
    })
    .catch(() => null),
);

export function score(onError) {
  const context = new AudioContext();
  const master = context.createGain();
  const narrator = context.createGain();
  narrator.connect(master);
  master.connect(context.destination);
  let buffers,
    sources = [],
    origin = null;

  function start() {
    if (origin === null || !buffers) return;
    // One clock for the two audio tracks and all rendered frames. If the
    // download finished mid-scene, start both at the current film position.
    const when = context.currentTime;
    sources = buffers.map((buffer, i) => {
      const node = context.createBufferSource();
      node.buffer = buffer;
      node.connect(i ? narrator : master);
      node.start(when, Math.max(0, when - origin));
      return node;
    });
  }
  Promise.all(files.map(async (file) => context.decodeAudioData(await file)))
    .then((decoded) => {
      buffers = decoded;
      start();
    })
    .catch(onError);

  function pause() {
    for (const node of sources) node.stop();
    sources = [];
    origin = null;
  }
  function play(offset) {
    pause();
    context.resume();
    origin = context.currentTime - offset;
    start();
  }
  function mix(sound, voice) {
    master.gain.setTargetAtTime(sound ? 1 : 0, context.currentTime, 0.015);
    narrator.gain.setTargetAtTime(voice ? 1 : 0, context.currentTime, 0.015);
  }
  return { play, pause, mix, position: () => context.currentTime - origin };
}

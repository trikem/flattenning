import { film } from "./film.js";
import { score } from "./score.js";
import captions from "./captions.json";

const chapters = [
  [0, "The Sun"],
  [35, "The observation deck"],
  [57, "Escape velocity"],
  [75, "The crew"],
  [87, "Pluto"],
  [108, "The last light"],
];

const $ = (id) => document.getElementById(id);
const cinema = $("cinema"),
  seek = $("seek"),
  menu = $("menu");
const duration = Number(seek.max);
let playing = false,
  sound = true,
  voice = true,
  subtitles = true,
  time = 0;
let last, frame, idle, music;
const stamp = (t) =>
  "0" + Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const pressed = (id, active) =>
  $(id).setAttribute("aria-pressed", String(active));
const toggleMenu = (open) => {
  menu.hidden = !open;
  $("chapters").setAttribute("aria-expanded", String(open));
};
const inVideo = () => (time >= 35 && time < 45) || (time >= 75 && time < 78);
const movie = $("screen").getContext("webgl2", { antialias: true })
  ? film($("screen"), () => {
      if (!playing && inVideo()) draw();
    })
  : null;
if (!movie) {
  $("error").hidden = false;
  $("start").disabled = true;
  $("controls").hidden = true;
}

function draw() {
  movie?.draw(time, playing);
  seek.value = time;
  seek.setAttribute("aria-valuetext", stamp(time));
  $("elapsed").textContent = stamp(time);
  $("progress").style.width = (time / duration) * 100 + "%";
  const line =
    subtitles && captions.find(([start, end]) => time >= start && time <= end);
  $("caption").textContent = line ? line[2] : "";
  $("caption").style.opacity = line
    ? Math.min(1, (time - line[0]) * 2, (line[1] - time) * 2)
    : 0;
  const dip = chapters
    .slice(1)
    .reduce(
      (alpha, [start]) => Math.max(alpha, 1 - Math.abs(time - start) / 0.65),
      0,
    );
  $("fade").style.opacity = Math.max(dip, (time - 146) / 4);
  const chapter = chapters.findLastIndex(([t]) => time >= t);
  for (const button of menu.children)
    button.classList.toggle("current", button === menu.children[chapter]);
}

function wake() {
  cinema.classList.remove("idle");
  clearTimeout(idle);
  if (playing)
    idle = setTimeout(() => {
      if (menu.hidden && !$("controls").matches(":hover"))
        cinema.classList.add("idle");
    }, 2900);
}
function tick(now) {
  time = Math.min(
    duration,
    music ? music.position() : time + Math.max(0, now - last) * 0.001,
  );
  last = now;
  if (time >= duration) {
    pause();
    cinema.classList.add("poster");
    $("playLabel").textContent = "Replay film";
    movie.draw(0);
    $("fade").style.opacity = 0;
    $("caption").textContent = "";
    return;
  }
  draw();
  frame = requestAnimationFrame(tick);
}
function pause() {
  playing = false;
  cancelAnimationFrame(frame);
  pressed("toggle", false);
  $("toggle").title = "Play (Space)";
  $("toggle").setAttribute("aria-label", "Play");
  music?.pause();
  if (inVideo()) draw();
  wake();
}
function play() {
  if (!movie || playing) return;
  if (time >= duration) time = 0;
  playing = true;
  cinema.classList.remove("poster");
  toggleMenu(false);
  pressed("toggle", true);
  $("toggle").title = "Pause (Space)";
  $("toggle").setAttribute("aria-label", "Pause");
  if (window.AudioContext) {
    music ??= score(() => {
      $("error").textContent =
        "Audio could not load. You can still watch with captions.";
      $("error").hidden = false;
    });
    music.mix(sound, voice);
    music.play(time);
  }
  last = performance.now();
  tick(last);
  wake();
}
function jump(value) {
  time = Math.min(duration, Math.max(0, value));
  if (playing) music?.play(time);
  cinema.classList.remove("poster");
  last = performance.now();
  draw();
  wake();
}
function toggle() {
  playing ? pause() : play();
}
$("start").onclick = play;
$("toggle").onclick = toggle;
$("screen").onclick = () => (menu.hidden ? toggle() : toggleMenu(false));
seek.oninput = () => jump(Number(seek.value));
$("chapters").onclick = () => toggleMenu(menu.hidden);
chapters.forEach(([t, name], index) => {
  const item = document.createElement("button");
  item.innerHTML = "<small>" + stamp(t) + "</small>" + name;
  item.onclick = () => {
    toggleMenu(false);
    jump(t);
    play();
    $("chapters").focus({ preventScroll: true });
  };
  menu.appendChild(item);
  if (index) {
    const cut = document.createElement("i");
    cut.style.left = (t * 100) / duration + "%";
    $("track").appendChild(cut);
  }
});
$("audio").onclick = () => {
  sound = !sound;
  pressed("audio", sound);
  $("audio").title = sound ? "Mute (M)" : "Unmute (M)";
  music?.mix(sound, voice);
};
$("voice").onclick = () => {
  voice = !voice;
  pressed("voice", voice);
  $("voice").title = voice ? "Disable narration (N)" : "Enable narration (N)";
  music?.mix(sound, voice);
};
$("cc").onclick = () => {
  subtitles = !subtitles;
  pressed("cc", subtitles);
  if (!subtitles) $("caption").textContent = "";
  if (!cinema.classList.contains("poster")) draw();
};
$("full").hidden = !document.fullscreenEnabled;
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : cinema.requestFullscreen();
document.onfullscreenchange = () =>
  pressed("full", !!document.fullscreenElement);
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === "Space" && !menu.hidden && menu.contains(e.target)) return;
  if (e.code === "Space") {
    e.preventDefault();
    toggle();
  } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    jump(time + (e.key === "ArrowLeft" ? -5 : 5));
  } else if (e.key === "Escape") toggleMenu(false);
  else if (e.key.toLowerCase() === "m") $("audio").click();
  else if (e.key.toLowerCase() === "n") $("voice").click();
  else if (e.key.toLowerCase() === "c") $("cc").click();
  else if (e.key.toLowerCase() === "f" && document.fullscreenEnabled)
    $("full").click();
  wake();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
cinema.addEventListener("pointermove", wake);
cinema.addEventListener("pointerdown", wake);
function resize() {
  movie?.resize();
  if (cinema.classList.contains("poster")) movie?.draw(0);
  else draw();
}
window.addEventListener("resize", resize);
resize();
movie?.ready.then(resize).catch((error) => {
  console.error(error);
  $("error").textContent =
    "The character models could not load. Reload the film to try again.";
  $("error").hidden = false;
});

import { film } from "./film.js";
import { score } from "./score.js";

const chapters = [
  [0, "The Sun"],
  [35, "The observation deck"],
  [57, "Escape velocity"],
  [87, "Pluto"],
  [108, "The last light"],
];
const captions = [
  [2, 7, "We saw the Sun change first."],
  [9, 15, "A sheet of two-dimensional space had reached its surface."],
  [16, 22, "The outer layers spread across the plane."],
  [24, 30, "For a few seconds, we could see all the way to the core."],
  [36, 41, "In Jupiter’s shadow, the last transports were leaving."],
  [43, 49, "From the observation deck, we counted every launch."],
  [51, 56, "Then the horizon began to open."],
  [58, 64, "The pilots kept their engines at full thrust."],
  [66, 72, "Every second, the distance to the plane grew smaller."],
  [74, 80, "Only a ship that could reach light speed could break free."],
  [82, 86, "The last beacon went quiet."],
  [88, 94, "On Pluto, ice crystals drifted through the light."],
  [96, 102, "Two passengers boarded the only ship with a curvature drive."],
  [103, 107, "We lifted off together."],
  [109, 115, "Behind us, the Solar System was a line of fire."],
  [118, 124, "As we turned, the line opened into a sky."],
  [127, 133, "Each world left a trace in the light of its collapse."],
  [139, 145, "For a little while longer, we could still see home."],
];
const $ = (id) => document.getElementById(id);
const cinema = $("cinema"),
  seek = $("seek"),
  menu = $("menu");
const duration = Number(seek.max);
let playing = false,
  sound = true,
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
const movie = $("screen").getContext("webgl2", { antialias: true })
  ? film($("screen"))
  : null;
if (!movie) {
  $("error").hidden = false;
  $("start").disabled = true;
  $("controls").hidden = true;
}

function draw() {
  movie?.draw(time);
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
  music?.update(time, playing && sound);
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
  time = Math.min(duration, time + Math.max(0, now - last) * 0.001);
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
  music?.update(time, false);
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
  if (sound) {
    music ??= score();
    music.resume();
  }
  last = performance.now();
  tick(last);
  wake();
}
function jump(value) {
  time = Math.min(duration, Math.max(0, value));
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
  if (sound && playing) {
    music ??= score();
    music.resume();
  }
  music?.update(time, playing && sound);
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

// Fixed 120 Hz simulation shared by the three new cabinets.
const canvas = document.querySelector("#game"),
  c = canvas.getContext("2d");
const gold = "#ffb338",
  pink = "#ff517d",
  aqua = "#52f5df",
  white = "#fff2cb",
  dark = "#100d22";
const coin = new Image();
coin.src = "assets/img/logo-circle.png";
function rect(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function disc(x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function label(str, x, y, size, color = white) {
  c.fillStyle = color;
  c.textAlign = "center";
  c.font = size + "px block, sans-serif";
  c.fillText(str, x, y);
}
function token(x, y, r) {
  disc(x, y, r, gold);
  if (coin.naturalWidth) c.drawImage(coin, x - r, y - r, 2 * r, 2 * r);
}
function sky() {
  rect(0, 0, 420, 640, dark);
  for (let i = 1; i <= 130; i++)
    rect((i * 137) % 419, (i * i) % 639, 2, 2, "#544574");
}
const mute = document.querySelector("#muteBtn"),
  pause = document.querySelector("#pauseBtn");
const bestKey = "buttcoin-arcade-best-" + machine.id,
  muteKey = "buttcoin-arcade-mute";
let muted = localStorage.getItem(muteKey) === "1",
  audio,
  best = Number(localStorage.getItem(bestKey)) || 0;
function unlock() {
  if (!muted && window.AudioContext) {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  }
}
function tone(freq, duration = 0.09, type = "triangle") {
  if (muted || !audio) return;
  let o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = 0.1;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + duration);
}
function syncSound() {
  mute.textContent = muted ? "Sound off" : "Sound on";
}
syncSound();
mute.onclick = () => {
  muted = !muted;
  localStorage.setItem(muteKey, +muted);
  syncSound();
  unlock();
  tone(440);
};
let score, lives, level, mode, game;
function award(n) {
  score += n;
  if (score > best) {
    best = score;
    localStorage.setItem(bestKey, best);
  }
}
function lose() {
  tone(90, 0.4);
  if (--lives === 0) mode = "over";
}
const held = new Map(),
  down = (k) => [...held.values()].includes(k);
function restartGame() {
  held.clear();
  score = 0;
  lives = 3;
  level = 1;
  mode = "play";
  pause.textContent = "Pause";
  game.reset();
}
document.querySelector("#restart").onclick = restartGame;
function togglePause() {
  if (mode === "over") return;
  held.clear();
  mode = mode === "play" ? "paused" : "play";
  pause.textContent = mode === "paused" ? "Resume" : "Pause";
}
pause.onclick = togglePause;
window.addEventListener("blur", () => {
  if (mode === "play") togglePause();
});
function press(id, key, x) {
  unlock();
  if (mode === "paused") return;
  if (mode === "over") restartGame();
  held.set(id, key);
  game.press?.(key, x);
}
const keys = {
  ArrowLeft: "left",
  ArrowRight: "right",
  Space: "action",
  KeyA: "left",
  KeyD: "right",
};
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyP" || e.code === "Escape") {
    if (!e.repeat) togglePause();
    return;
  }
  if (!keys[e.code] || (e.target.matches("button") && e.code === "Space"))
    return;
  e.preventDefault();
  if (!e.repeat) press(e.code, keys[e.code]);
});
window.addEventListener("keyup", (e) => held.delete(e.code));
function pointer(e) {
  let b = canvas.getBoundingClientRect();
  return ((e.clientX - b.left) * 420) / b.width;
}
for (let el of [canvas, ...document.querySelectorAll("[data-key]")]) {
  el.oncontextmenu = (e) => e.preventDefault();
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    let x = el === canvas ? pointer(e) : undefined;
    press(e.pointerId, el.dataset.key || game.touch?.(x) || "action", x);
  };
  el.onlostpointercapture =
    el.onpointercancel =
    el.onpointerup =
      (e) => held.delete(e.pointerId);
}
canvas.onpointermove = (e) => {
  if (mode === "play" && (e.buttons || e.pointerType === "mouse"))
    game.move?.(pointer(e), e.buttons);
};
function boot(cabinet) {
  game = cabinet;
  restartGame();
  let last = performance.now(),
    debt = 0;
  function frame(now) {
    debt += Math.min(0.05, (now - last) / 1000);
    last = now;
    while (debt >= 1 / 120) {
      if (mode === "play") game.tick(1 / 120);
      debt -= 1 / 120;
    }
    sky();
    game.draw();
    rect(0, 0, 420, 40, "#100c1c");
    label("SCORE " + score, 65, 28, 21, gold);
    label("BEST " + best, 210, 28, 21);
    label(
      (machine.id === "pinball" ? "BALLS " : "LIVES ") + lives,
      356,
      28,
      21,
      aqua,
    );
    if (mode !== "play") {
      rect(0, 242, 420, 124, "#0e091bf5");
      label(mode === "over" ? "GAME OVER" : "PAUSED", 210, 294, 42, gold);
      label(
        mode === "over"
          ? "Tap or press Space to play again"
          : "Press P or Resume",
        210,
        334,
        24,
      );
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

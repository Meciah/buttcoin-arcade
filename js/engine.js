// Fixed 120 Hz simulation shared by the three new cabinets.
const canvas = document.querySelector("#game"),
  c = canvas.getContext("2d", { alpha: machine.id !== "pinball" });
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
let field = 420;

const still =
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion:reduce)").matches;
let particles = [],
  elapsed = 0;
function sparks(x, y, color, count = 10) {
  if (still) return;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4;
    particles.push({
      x,
      y,
      color,
      vx: Math.cos(angle) * (60 + i * 6),
      vy: Math.sin(angle) * (60 + i * 6),
      life: 0.36,
    });
  }
}
function paintFX(dt) {
  for (let p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * 210;
    p.life -= dt;
    if (p.life > 0) rect(p.x, p.y, 3, 3, p.color);
  }
  particles = particles.filter((p) => p.life > 0);
}
function gradient(y, h, colors) {
  let g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  return g;
}
function halo(x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  disc(x, y, r, g);
}
function line(x, y, X, Y, color, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function plate(x, y, w, h, r, fill, stroke) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1.5;
    c.stroke();
  }
}
function banner(title, hint, y, color) {
  const mid = field / 2;
  plate(mid - 158, y - 34, 316, 81, 13, "#0c0b20ed", color);
  label(title, mid, y, 28, color);
  label(hint, mid, y + 29, 20, white);
}
function sky() {
  const space = machine.id === "invaders",
    table = machine.id === "pinball";
  rect(
    0,
    0,
    field,
    640,
    gradient(
      0,
      640,
      space
        ? ["#090826", "#241748", "#511c66", "#120c2a"]
        : table
          ? ["#2b1131", "#110821", "#331235"]
          : ["#071528", "#122b45", "#113454", "#080f2b"],
    ),
  );
  if (table) return;
  if (space) {
    const x = field * 0.77;
    halo(x, 330, 193, "#a554bf88");
    disc(
      x,
      330,
      103,
      gradient(227, 206, ["#d989cb", "#803f92", "#281747", "#1b163b"]),
    );
    disc(
      x - 6,
      336,
      100,
      gradient(236, 200, ["#743886", "#34184f", "#231640"]),
    );
    c.beginPath();
    c.ellipse(x, 330, 154, 22, -0.38, 0, Math.PI);
    c.strokeStyle = "#ef96ce55";
    c.lineWidth = 8;
    c.stroke();
  } else {
    for (let y = 60; y < 450; y += 34) line(0, y, field, y, "#7ad9ff10");
    for (let x = 0; x < field; x += 34) line(x, 40, x, 445, "#7ad9ff10");
  }
  for (let i = 1; i < field * 0.31; i++) {
    let x = (i * 137.54) % field,
      y = (i * 83.21 + elapsed * (4 + (i % 8))) % 630;
    rect(x, y, i % 9 ? 1 : 2, i % 9 ? 1 : 2, i % 6 ? "#fff6" : "#fff");
  }
  const horizon = space ? 475 : 444;
  for (let j = 0; j < 2; j++) {
    c.beginPath();
    c.moveTo(0, horizon);
    for (let x = 0; x < field + 16; x += 16)
      c.lineTo(
        x,
        horizon -
          10 -
          (Math.sin(x * 0.021 + j * 5) + 1) * 26 -
          Math.cos(x * 0.08) * 9,
      );
    c.lineTo(field, horizon + 1);
    c.closePath();
    c.fillStyle = j ? "#110e29" : space ? "#541f66" : "#1e4c63";
    c.fill();
  }
  rect(
    0,
    horizon,
    field,
    640 - horizon,
    gradient(horizon, 196, [
      space ? "#4a1a63" : "#105570",
      "#0e0b23",
      "#0c091e",
    ]),
  );
  const grid = space ? "#cc82ff44" : "#69fff64a";
  for (let x = -field * 2; x <= field * 3; x += 72)
    line(field / 2 + (x - field / 2) * 0.13, horizon, x, 640, grid);
  for (let k = 0; k <= 12; k++)
    line(0, horizon + 1.4 * k * k, field, horizon + 1.4 * k * k, grid);
  line(0, horizon, field, horizon, space ? "#eaa6ff" : "#58e3ea", 2);
}
const mute = document.querySelector("#muteBtn"),
  pause = document.querySelector("#pauseBtn");
const muteKey = "buttcoin-arcade-mute";
let muted = ArcadeStore.getItem(muteKey) === "1",
  audio,
  best = window.ButtBoard?.personalBest() || 0;
window.addEventListener("bestchange", () => {
  best = window.ButtBoard.personalBest();
  wakeFrame();
});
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
  setControl(mute, muted ? "Sound off" : "Sound on");
}
syncSound();
mute.onclick = () => {
  muted = !muted;
  ArcadeStore.setItem(muteKey, +muted);
  syncSound();
  unlock();
  tone(440);
};
let resultLine, boardResult,
  score,
  lives,
  level,
  mode,
  game,
  inProgress = false;
let wakeFrame = () => {};

function award(n) {
  score += n;
}
function lose() {
  tone(90, 0.4);
  if (--lives === 0) {
    mode = "over";
    boardResult = window.ButtBoard?.recordRun(score);
    best = boardResult?.best ?? best;
    resultLine = window.ButtBoard?.quip(boardResult?.improved, score > 0) || "Game over";
  }
}
const held = new Map(),
  down = (k) => [...held.values()].includes(k);
function restartGame() {
  inProgress = false;
  best = window.ButtBoard?.personalBest() || 0;
  cabinetPrompt();
  wakeFrame();

  particles = [];
  held.clear();
  score = 0;
  lives = 3;
  level = 1;
  mode = "play";
  setControl(pause, "Pause");
  game.reset();
}
document.querySelector("#restart").onclick = () =>
  confirmRestart(inProgress && mode !== "over", restartGame);
function togglePause() {
  if (mode === "over") return;
  held.clear();
  game.pause?.();
  mode = mode === "play" ? "paused" : "play";
  setControl(pause, mode === "paused" ? "Resume" : "Pause");
  cabinetPrompt(mode === "paused" ? "Resume" : "", togglePause);
  wakeFrame();
}
pause.onclick = togglePause;
window.addEventListener("blur", () => {
  if (mode === "play") togglePause();
});
function press(id, key, x) {
  unlock();
  if (mode === "paused") return;
  if (mode === "over") restartGame();
  if (key === "action" || machine.id === "invaders") inProgress = true;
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
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "play") togglePause();
});
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyP" || e.code === "Escape") {
    if (!e.repeat) togglePause();
    return;
  }
  if (!keys[e.code] || (e.target.matches("button,a") && e.code === "Space"))
    return;
  e.preventDefault();
  if (!e.repeat) press(e.code, keys[e.code]);
});
window.addEventListener("keyup", (e) => held.delete(e.code));
function pointer(e) {
  let b = canvas.getBoundingClientRect();
  return ((e.clientX - b.left) * field) / b.width;
}
for (let el of [canvas, ...document.querySelectorAll("[data-key]")]) {
  if (el !== canvas) {
    // Focused controls must support holding a key as well as a pointer.
    const id = "button-" + el.dataset.key;
    el.onkeydown = (e) => {
      if (e.code !== "Enter" && e.code !== "Space") return;
      e.preventDefault();
      if (!e.repeat) press(id, el.dataset.key);
    };
    el.onkeyup = (e) => {
      if (e.code === "Enter" || e.code === "Space") held.delete(id);
    };
    el.onblur = () => held.delete(id);
    el.onclick = (e) => {
      if (e.detail === 0) {
        press(id, el.dataset.key);
        held.delete(id);
      }
    };
  }
  el.oncontextmenu = (e) => e.preventDefault();
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add("held");
    let x = el === canvas ? pointer(e) : undefined;
    press(e.pointerId, el.dataset.key || game.touch?.(x) || "action", x);
  };
  el.onlostpointercapture =
    el.onpointercancel =
    el.onpointerup =
      (e) => {
        held.delete(e.pointerId);
        el.classList.remove("held");
      };
}
canvas.onpointermove = (e) => {
  if (mode === "play" && (e.buttons || e.pointerType === "mouse"))
    game.move?.(pointer(e), e.buttons);
};
function boot(cabinet) {
  game = cabinet;
  if (typeof fitCabinet === "function")
    fitCabinet((next, old) => {
      field = next;
      if (old) game.resize?.(next / old, old);
    });
  restartGame();
  let last = performance.now(),
    debt = 0;
  let slowFrames = 0;
  let sleeping = false;
  wakeFrame = () => {
    if (!sleeping) return;
    sleeping = false;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  window.addEventListener("resize", wakeFrame);
  document.addEventListener("fullscreenchange", wakeFrame);
  function frame(now) {
    // Catch up after slower frames, with a cap for backgrounded tabs.
    const dt = Math.max(
      0,
      Math.min(game.maxDelta ?? 0.05, (now - last) / 1000),
    );
    debt += dt;
    if (!still && mode === "play") elapsed += dt;
    last = now;
    while (debt >= 1 / 120) {
      if (mode === "play") game.tick(1 / 120);
      debt -= 1 / 120;
    }
    // If compositing a full canvas is expensive, move the balls independently.
    if (game.lightFrame) {
      if (dt > 0.029) slowFrames++;
      else slowFrames = Math.max(0, slowFrames - 0.25);
      if (slowFrames >= 8) game.light = true;
      if (game.light && game.lightFrame(debt * 120) && mode === "play") {
        requestAnimationFrame(frame);
        return;
      }
    }
    if (game.background !== false) sky();
    game.draw(debt * 120);
    paintFX(mode === "play" ? dt : 0);
    rect(0, 0, field, 40, "#0a0819");
    line(0, 40, field, 40, "#ffffff33");
    const size = field < 410 ? 17 : 21;
    label("SCORE  " + score, field * 0.165, 27, size, gold);
    label("BEST  " + best, field / 2, 27, size);
    label(
      (machine.id === "pinball" ? "BALLS  " : "LIVES  ") + lives,
      field * 0.84,
      27,
      size,
      aqua,
    );
    if (mode !== "play") {
      rect(0, 40, field, 600, "#0a061b88");
      banner(
        mode === "over" ? resultLine : "PAUSED",
        mode === "over"
          ? boardResult?.rank
            ? (boardResult.live ? "Best rank #" : "Saved rank #") +
              boardResult.rank +
              (touchControls.matches ? " · Tap to retry" : " · Space to retry")
            : touchControls.matches
              ? "Tap to play again"
              : "Click or press Space to replay"
          : "Your game is paused",
        270,
        gold,
      );
      if (mode === "over") cabinetPrompt("Play again", restartGame, score);
      sleeping = true;
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

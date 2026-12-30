// Common controls, local records and clock for the turn-based cabinets.
const $ = (id) => document.getElementById(id);
const board = $("board"),
  view = document.querySelector(".viewport"),
  setting = $("setting");
const moves = $("actions"),
  overlay = document.querySelector(".curtain");
const logoPath = "assets/img/logo-circle.png";
const muteKey = "buttcoin-arcade-mute";
let paused = false,
  finished = false,
  started = false,
  elapsed = 0,
  since = 0,
  muted = read(muteKey) === "1",
  audio,
  game;
function read(k) {
  try {
    return ArcadeStore.getItem(k);
  } catch {
    return null;
  }
}
function save(k, v) {
  try {
    ArcadeStore.setItem(k, v);
  } catch {}
}
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function sound(hz = 445) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = "triangle";
  osc.frequency.value = hz;
  gain.gain.value = 0.08;
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.1);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.11);
}
function syncMute() {
  setControl($("muteBtn"), muted ? "Sound off" : "Sound on");
}
$("muteBtn").onclick = () => {
  muted = !muted;
  save(muteKey, +muted);
  syncMute();
  sound();
};
syncMute();
function settingIndex() {
  return setting?.selectedIndex || 0;
}
function format(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
function duration() {
  return Math.floor(
    (elapsed +
      (started && !paused && !finished ? performance.now() - since : 0)) /
      1000,
  );
}
function clock() {
  if (!game?.untimed) $("time").textContent = format(duration());
}
function start() {
  if (!started) {
    started = true;
    since = performance.now();
  }
}
function statusLine(text) {
  $("status").textContent = text;
}
function metric(text) {
  $("metric").textContent = text;
}
function action(text, fn) {
  const btn = document.createElement("button");
  btn.textContent = text;
  const paths = {
    Undo: "M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2",
    Hint: "M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4",
    Shuffle: "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3l3-3M15 7l3-1h3m-3-3 3 3-3 3",
    Finish: "M3 12l6 6L21 5",
  };
  if (paths[text]) {
    btn.className = text.toLowerCase() + "Key";
    btn.insertAdjacentHTML("afterbegin",
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[text] + '"/></svg>');
  }
  btn.onclick = () => {
    if (!finished && !paused) fn();
  };
  moves.append(btn);
  return btn;
}
function reset() {
  paused = started = finished = false;
  elapsed = 0;
  setControl(pauseControl, "Pause");
  overlay.classList.remove("end");
  overlay.querySelectorAll(".resultBoard, .copyScore").forEach((el) => el.remove());
  overlay.hidden = true;
  document.querySelectorAll(".celebration").forEach((el) => el.remove());
  window.ButtBoard?.selectMode(machine.id, settingIndex());
  const best = window.ButtBoard?.personalBest();
  $("best").textContent = game.untimed ? "" : "Best " + (best ? format(best) : "—");
  game.reset();
  clock();
  view.scrollTo(0, 0);
}
window.addEventListener("bestchange", () => {
  const best = window.ButtBoard.personalBest();
  if (!game.untimed) $("best").textContent = "Best " + (best ? format(best) : "—");
});
function show(title, detail, button) {
  $("result").textContent = title;
  $("detail").textContent = detail;
  $("again").textContent = button;
  overlay.hidden = false;
  $("again").focus({ preventScroll: true });
}
function finish(title, win, detail = "") {
  if (finished) return;
  const seconds = Math.max(1, duration());
  const value = win ? (game.untimed ? game.rankValue() : seconds) : 0;
  const result = value && window.ButtBoard?.recordRun(value);
  if (win) {
    if (game.untimed && value)
      detail += " " + value + (value === 1 ? " turn." : " turns.");
    if (result?.rank)
      detail += (result.live ? " Best rank #" : " Saved rank #") + result.rank;
  }
  if (result?.improved && !game.untimed)
    $("best").textContent = "Best " + format(result.best);
  if (window.ButtBoard && (!game.untimed || value))
    detail += " " + window.ButtBoard.quip(result?.improved, win);
  if (!game.untimed) $("time").textContent = format(seconds);
  overlay.classList.add("end");
  window.ButtBoard?.addLink($("again").parentElement, value);
  finished = true;
  sound(win ? 880 : 130);
  show(
    title,
    (game.untimed ? "" : format(seconds) + " ") + detail,
    {
      solitaire: "Deal again",
      checkers: "Rematch",
      mahjong: "New tiles",
      minesweeper: "Sweep again",
    }[machine.id],
  );
}
function toggle() {
  if (finished) return;
  if (!paused && started) elapsed += performance.now() - since;
  paused = !paused;
  since = performance.now();
  setControl(pauseControl, paused ? "Resume" : "Pause");
  if (paused) show("Paused", "Your spot is safe, Buttcoiner.", "Resume");
  else {
    overlay.hidden = true;
    game.resume?.();
  }
}
$("again").onclick = () => (paused ? toggle() : reset());
function requestReset(next = reset) {
  confirmRestart(!finished && (started || game.hasProgress?.()), next);
}
$("restart").onclick = () => requestReset();
pauseControl.onclick = toggle;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && started && !paused && !finished) toggle();
});
document.addEventListener("keydown", (e) => {
  if (e.code === "KeyP" && !e.repeat) toggle();
});
function bootClassic(cabinet) {
  game = cabinet;
  if (setting) {
    const key = "buttcoin-" + machine.id + "-mode";
    const params = new URLSearchParams(location.search);
    const requested = params.get("mode");
    const i =
      /^[0-2]$/.test(requested) && setting.options[requested]
        ? +requested
        : +read(key);
    if (setting.options[i])
      setting.selectedIndex =
        machine.id === "checkers" && i === 3 && params.has("ranked") ? 0 : i;
    let current = settingIndex();
    setting.onchange = () => {
      const next = settingIndex();
      setting.selectedIndex = current;
      requestReset(() => {
        setting.selectedIndex = current = next;
        save(key, next);
        reset();
      });
    };
  }
  reset();
  if (!game.untimed)
    setInterval(() => {
      if (started && !paused && !finished) clock();
    }, 250);
}

// Board renders replace buttons. Preserve keyboard focus on a logical square.
board.addEventListener(
  "click",
  (event) => {
    const button = event.target.closest("button");
    if (!button || event.detail !== 0) return;
    const index = [...board.querySelectorAll("button")].indexOf(button);
    requestAnimationFrame(() => {
      if (
        finished ||
        paused ||
        button.isConnected ||
        document.activeElement !== document.body
      )
        return;
      const cells = [...board.querySelectorAll("button")];
      const next = cells
        .slice(index)
        .concat(cells.slice(0, index))
        .find((el) => !el.disabled);
      next?.focus();
    });
  },
  true,
);

// Follow visual directions, including the rotated Mahjong layout.
board.addEventListener("keydown", (event) => {
  const from = event.target.closest("button");
  if (
    !from ||
    paused ||
    finished ||
    !["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(event.key)
  )
    return;
  event.preventDefault();
  const axis = ["ArrowUp", "ArrowDown"].includes(event.key) ? "y" : "x";
  const other = axis === "x" ? "y" : "x";
  const direction = ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1;
  const origin = from.getBoundingClientRect();
  let target,
    distance = Infinity;
  for (const button of board.querySelectorAll("button:enabled")) {
    const box = button.getBoundingClientRect();
    const forward = direction * (box[axis] - origin[axis]);
    if (forward < 1) continue;
    const score = forward + Math.abs(box[other] - origin[other]) * 3;
    if (score < distance) {
      target = button;
      distance = score;
    }
  }
  target?.focus();
});

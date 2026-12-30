const machine = document.querySelector(".machine");
const touchControls = matchMedia("(pointer: coarse)");
const fullButton = document.querySelector("#full");
function syncFull() {
  setControl(
    fullButton,
    document.fullscreenElement || machine.classList.contains("wide")
      ? "Exit full"
      : "Full screen",
  );
}
fullButton.onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (machine.classList.contains("wide")) machine.classList.remove("wide");
  else
    try {
      await machine.requestFullscreen();
    } catch {
      machine.classList.add("wide");
    }
  syncFull();
};
document.addEventListener("fullscreenchange", syncFull);
document.addEventListener("click", (e) => {
  if (e.detail) e.target.closest("button")?.blur();
});

const icons = {
  pauseBtn: ["M8 5v14M16 5v14", "M6 4l13 8-13 8z"],
  restart: ["M4 4v6h6 M4 10a8.5 8.5 0 1 1 1 7"],
  muteBtn: [
    "M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q6 7 0 14",
    "M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6",
  ],
  full: [
    "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
    "M9 3v6H3M15 3v6h6M15 21v-6h6M9 21v-6H3",
  ],
  winsBtn: [
    "M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5M12 15v5M7 21h10",
  ],
  help: [
    "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3l-1 2M12 17v.2",
  ],
};
function setControl(button, text) {
  const path =
    icons[button.id][
      ["Resume", "Sound off", "Exit full"].includes(text) ? 1 : 0
    ];
  button.title = text;
  button.setAttribute("aria-label", text);
  button.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
    path +
    '"/></svg><span>' +
    text +
    "</span>";
}
for (const button of document.querySelectorAll(".toolbar button"))
  setControl(button, button.textContent.trim());
const guide = machine.querySelector("dialog");
// Start with the instructions instead of jumping to the name field or close button.
const heading = guide.querySelector("h2");
heading.tabIndex = -1;
heading.autofocus = true;
const pauseControl = machine.querySelector("#pauseBtn");
let unpause = false;
machine.querySelector("#help").onclick = () => {
  if (pauseControl?.textContent === "Pause") {
    pauseControl.click();
    unpause = pauseControl.textContent === "Resume";
  }
  guide.showModal();
  guide.scrollTop = 0;
};
guide.onclose = () => {
  if (unpause && !document.hidden) pauseControl.click();
  unpause = false;
  if (machine.querySelector(".screen")) document.activeElement.blur();
  else machine.querySelector("#help").focus({ preventScroll: true });
};
window.addEventListener(
  "keydown",
  (e) => {
    if (machine.querySelector("dialog[open]")) e.stopImmediatePropagation();
  },
  true,
);

// Keep world coordinates independent of the high-DPI drawing buffer.
function fitCabinet(resize) {
  const frame = machine.querySelector(".screen"),
    surface = frame.querySelector("canvas");
  const pad = frame.querySelector(".pad");
  let last = 0;
  function fit() {
    const dock =
      pad && getComputedStyle(pad).position !== "fixed" && pad.offsetHeight;
    const side =
      dock &&
      matchMedia("(orientation:landscape) and (max-height:540px)").matches;
    const w = frame.clientWidth - (side ? pad.offsetWidth : 0),
      h = frame.clientHeight - (dock && !side ? pad.offsetHeight : 0);
    if (w <= 0 || h <= 0) return;
    const world =
      machine.id === "pinball"
        ? 420
        : Math.round(Math.max(330, Math.min(1280, (640 * w) / h)));
    const scale = Math.min(w / world, h / 640);
    const pixels = Math.min(
      machine.id === "pinball" ? 1.75 : machine.id === "flappy" ? 2 : 3,
      scale * devicePixelRatio,
    );
    surface.style.width = world * scale + "px";
    surface.style.height = 640 * scale + "px";
    // Assigning even the same canvas dimensions erases a cached frame.
    const width = Math.round(world * pixels);
    const height = Math.round(640 * pixels);
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    surface
      .getContext("2d")
      .setTransform(surface.width / world, 0, 0, surface.height / 640, 0, 0);
    if (last !== world) resize(world, last);
    last = world;
  }
  fit();
  touchControls.addEventListener("change", fit);
  new ResizeObserver(fit).observe(frame);
  window.addEventListener("resize", fit);
}

try {
  const back = machine.querySelector(".toolbar a");
  const last = JSON.parse(sessionStorage.getItem("arcade-return"));
  if (
    last?.path === location.pathname &&
    ["#games", "#arcade", "#classics", "#casino"].includes(last.category)
  ) {
    back.hash = last.category;
    if (last.category === "#games") {
      back.querySelector("span").textContent = "All games";
      back.title = "Back to all games";
      back.setAttribute("aria-label", back.title);
    }
  }
} catch {}

// Pause while confirming and restore the prior state when the player cancels.
function confirmRestart(active, reset) {
  if (!active) return reset();
  const dialog = document.createElement("dialog");
  dialog.className = "restartPrompt";
  dialog.setAttribute("aria-labelledby", "restartTitle");
  dialog.innerHTML =
    '<h2 id="restartTitle">Start fresh?</h2><p>This ends your current game. Your saved best stays put.</p><form method="dialog"><button value="stay" autofocus>Keep playing</button><button value="restart">Start over</button></form>';
  const resume = pauseControl.textContent === "Pause";
  if (resume) pauseControl.click();
  machine.append(dialog);
  dialog.onclose = () => {
    dialog.remove();
    if (dialog.returnValue === "restart") reset();
    else if (
      resume &&
      pauseControl.textContent === "Resume" &&
      !document.hidden
    )
      pauseControl.click();
  };
  dialog.showModal();
}

// A small painted sign shared by the arcade start, pause and replay screens.
function drawArcadeSign(ctx, mid, top, title, lines, accent = "#ffcb65") {
  const height = 55 + lines.length * 26;
  function box(x, y, w, h, color, radius) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  ctx.save();
  box(mid - 160, top - 2, 320, height + 7, "#211512", 10);
  box(mid - 158, top, 316, height, "#fff0d3", 9);
  box(mid - 153, top + 5, 306, 41, "#ae3023", 5);
  for (const x of [mid - 140, mid + 140])
    box(x - 3, top + 22, 6, 6, accent, 3);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff4db";
  ctx.font = "26px block, sans-serif";
  ctx.fillText(title, mid, top + 34, 258);
  ctx.fillStyle = "#241814";
  ctx.font = "20px block, sans-serif";
  lines.forEach((line, i) => ctx.fillText(line, mid, top + 70 + i * 26, 298));
  ctx.restore();
}

// An accessible counterpart to the canvas status, also usable by touch.
function cabinetPrompt(label, action, score) {
  machine.querySelector(".resultActions")?.remove();
  let button = machine.querySelector(".cabinetPrompt");
  if (!label) {
    button?.remove();
    return;
  }
  if (!button) {
    button = document.createElement("button");
    button.className = "cabinetPrompt";
    machine.querySelector(".screen").append(button);
  }
  if (label === "Play again") {
    const actions = document.createElement("div");
    actions.className = "resultActions";
    button.replaceWith(actions);
    actions.append(button);
    window.ButtBoard?.addLink(actions, score);
  }
  const replay = {
    flappy: "Flap again",
    breaker: "Serve again",
    pinball: "Relaunch",
    invaders: "Fight again",
  };
  button.textContent = label === "Play again" ? replay[machine.id] : label;
  button.onclick = () => {
    cabinetPrompt();
    action();
  };
}

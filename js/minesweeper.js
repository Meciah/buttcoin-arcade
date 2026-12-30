const levels = [
  [9, 9, 10],
  [16, 16, 40],
  [30, 16, 99],
];
let cols, rows, count, field, flags, opened, flagging, zoom;
const flag = action("⚑ Flag", () => {
  flagging = !flagging;
  draw();
});
flag.className = "touchOnly";
// Never leave the board in flag mode after its touch toggle disappears.
touchControls.addEventListener("change", () => {
  flagging = false;
  draw();
});
const face = action("", () => requestReset());
face.setAttribute("aria-label", "New game");
face.className = "face";
action("−", () => scale(-5)).setAttribute("aria-label", "Zoom out");
action("+", () => scale(5)).setAttribute("aria-label", "Zoom in");
let adjusted = false;
function fit() {
  if (adjusted) return;
  zoom = Math.max(
    settingIndex() ? 34 : 24,
    Math.min(
      64,
      Math.floor((view.clientWidth - 18) / cols),
      Math.floor((view.clientHeight - 18) / rows),
    ),
  );
  scale(0);
}
if (typeof ResizeObserver !== "undefined")
  new ResizeObserver(fit).observe(view);
function scale(delta) {
  if (delta) adjusted = true;
  zoom = Math.min(64, Math.max(23, zoom + delta));
  board.style.setProperty("--cell", zoom + "px");
}
function resetMines() {
  [cols, rows, count] = levels[settingIndex()];
  flags = opened = 0;
  flagging = false;
  board.style.gridTemplateColumns = "repeat(" + cols + ",var(--cell))";
  field = Array.from({ length: cols * rows }, (_, i) => {
    const el = document.createElement("button");
    el.dataset.i = i;
    return { el, open: false, flag: false, bomb: false, n: 0 };
  });
  board.replaceChildren(...field.map((c) => c.el));
  adjusted = false;
  fit();
  draw();
}
function around(i) {
  const cells = [];
  for (
    let y = Math.max(0, Math.floor(i / cols) - 1);
    y <= Math.min(rows - 1, Math.floor(i / cols) + 1);
    y++
  )
    for (
      let x = Math.max(0, (i % cols) - 1);
      x <= Math.min(cols - 1, (i % cols) + 1);
      x++
    )
      if (y * cols + x !== i) cells.push(y * cols + x);
  return cells;
}
function plant(first) {
  const safe = new Set([first, ...around(first)]);
  const choices = shuffle(field.map((_, i) => i).filter((i) => !safe.has(i)));
  for (let i of choices.slice(0, count)) {
    field[i].bomb = true;
    for (let j of around(i)) field[j].n++;
  }
}
function draw() {
  flag.setAttribute("aria-pressed", flagging);
  metric(count - flags + " mines");
  field.forEach((cell, i) => {
    const { el, open, bomb, n, flag } = cell;
    el.className = cell.hit ? "hit" : open ? "open" : flag ? "marked" : "";
    const symbol = flag ? "⚑" : open ? (bomb ? "" : n || "") : "";
    el.textContent = symbol;
    el.style.color = [
      "",
      "#1346b4",
      "#156a2c",
      "#c41e2c",
      "#41228e",
      "#731722",
      "#006875",
      "#111",
      "#555",
    ][open ? n : 0];
    if (bomb && open) el.classList.add("bomb");
    if (cell.wrong) el.textContent = "×";
    el.setAttribute(
      "aria-label",
      "Row " +
        (Math.floor(i / cols) + 1) +
        ", column " +
        ((i % cols) + 1) +
        ", " +
        (open ? (bomb ? "mine" : n + " nearby") : flag ? "flagged" : "covered"),
    );
  });
  statusLine(
    flagging
      ? "Flag mode • Tap a square to mark it. Tap Flag again to uncover."
      : started
        ? "Select a number to clear its neighbors when the flags match."
        : touchControls.matches
          ? "Dodge the rugs. Your first square is safe."
          : "Dodge the rugs. First move is safe. Right-click or press F to flag.",
  );
}
function uncover(i, mark) {
  if (finished || paused) return;
  const cell = field[i];
  if (mark) {
    if (cell.open) return;
    cell.flag = !cell.flag;
    flags += cell.flag ? 1 : -1;
    sound(295);
    draw();
    return;
  }
  if (cell.flag) return;
  if (!started) {
    plant(i);
    start();
  }
  const near = around(i);
  if (cell.open && near.filter((j) => field[j].flag).length !== cell.n) return;
  const queue = cell.open ? near : [i];
  while (queue.length) {
    const j = queue.pop(),
      next = field[j];
    if (next.open || next.flag) continue;
    if (next.bomb) {
      next.hit = true;
      field.forEach((c) => {
        if (c.bomb && !c.flag) c.open = true;
        if (!c.bomb && c.flag) c.wrong = true;
      });
      draw();
      finish("Rug pulled!", false, opened + " safe squares cleared.");
      return;
    }
    next.open = true;
    opened++;
    if (next.n === 0) queue.push(...around(j));
  }
  sound(535);
  if (opened === field.length - count) {
    field.forEach((c) => (c.flag = c.bomb));
    flags = count;
    draw();
    finish("Rug pull dodged!", true);
    return;
  }
  draw();
}
board.onkeydown = (e) => {
  if (
    e.code === "KeyF" &&
    !e.repeat &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    e.target.dataset.i != null
  ) {
    e.preventDefault();
    uncover(+e.target.dataset.i, true);
  }
};
board.onclick = (e) => {
  if (e.target.dataset.i != null) uncover(+e.target.dataset.i, flagging);
};
board.oncontextmenu = (e) => {
  e.preventDefault();
  if (e.target.dataset.i != null) uncover(+e.target.dataset.i, true);
};
bootClassic({ reset: resetMines, hasProgress: () => flags > 0 });

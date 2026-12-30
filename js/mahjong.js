// Coordinates use half a tile so the offset ends and cap overlap correctly.
const turtle = [];
function row(n, y, z, x = 15 - n) {
  for (let i = 0; i < n; i++) turtle.push({ x: x + i * 2, y, z });
}
[12, 8, 10, 12, 12, 10, 8, 12].forEach((n, i) => row(n, i * 2, 0));
row(1, 7, 0, 1);
row(2, 7, 0, 27);
for (let z = 1; z <= 3; z++)
  for (let y = z; y < 8 - z; y++) row(8 - 2 * z, 2 * y, z);
row(1, 7, 4);
const tiles = turtle.map((p, i) => {
  const above = [],
    left = [],
    right = [];
  turtle.forEach((q, j) => {
    if (Math.abs(p.y - q.y) >= 2) return;
    if (q.z > p.z && Math.abs(p.x - q.x) < 2) above.push(j);
    if (q.z === p.z && q.x === p.x - 2) left.push(j);
    if (q.z === p.z && q.x === p.x + 2) right.push(j);
  });
  return { ...p, i, above, left, right };
});
const all = tiles.map((t) => t.i);
function free(i, live) {
  const { above, left, right } = tiles[i];
  return (
    !above.some((j) => live.has(j)) &&
    (!left.some((j) => live.has(j)) || !right.some((j) => live.has(j)))
  );
}
function plan(indices) {
  // First remove pairs that are simultaneously reachable, then assign faces.
  for (let attempt = 0; attempt < 18; attempt++) {
    const live = new Set(indices),
      order = [];
    while (live.size) {
      const available = shuffle([...live].filter((i) => free(i, live)));
      if (available.length < 2) break;
      if (attempt > 2) available.sort((a, b) => tiles[b].z - tiles[a].z);
      const pair = available.slice(0, 2);
      order.push(pair);
      for (let i of pair) live.delete(i);
    }
    if (!live.size) return order;
  }
  return null;
}
let faces, chosen, hints, historyStack, solution;
const colors = ["#be3036", "#135f4e", "#3349a4", "#852688"];
const suitNames = ["Coins", "Diamonds", "Stars", "Flowers"];
const undo = action("Undo", () => {
  if (!historyStack.length) return;
  faces = historyStack.pop();
  chosen = null;
  hints = [];
  draw();
});
action("Hint", () => {
  const pairs = findPairs();
  if (!pairs.length) {
    statusLine("No open pair. Shuffle the remaining tiles.");
    return;
  }
  start();
  chosen = null;
  hints =
    solution.find((pair) =>
      pairs.some((p) => p.includes(pair[0]) && p.includes(pair[1])),
    ) || pairs[0];
  draw();
  sound(640);
});
action("Shuffle", () => {
  start();
  historyStack.push(faces.slice());
  const values = faces
    .filter((v) => v != null)
    .sort((a, b) => a - b)
    .filter((_, i) => i % 2 === 0);
  deal(active(), values);
  statusLine("Remaining tiles shuffled into a solvable layout.");
});
const sizeButton = action("Zoom", () => {
  const zoom = board.classList.toggle("zoom");
  sizeButton.textContent = zoom ? "Fit" : "Zoom";
  sizeButton.setAttribute("aria-pressed", String(zoom));
  if (zoom) {
    // Keep the selected tile in view, or center the enlarged board.
    const target = board.querySelector(".selected, .hint") || board;
    target.scrollIntoView({ block: "center", inline: "center" });
  }
});
function active() {
  return all.filter((i) => faces[i] != null);
}
function deal(indices, values) {
  solution = plan(indices);
  // A player can leave a vertical stack with no legal pair. Rebuild a
  // removable subset of the turtle if the current shape cannot be dealt.
  if (!solution) solution = plan(all).slice(-values.length);
  shuffle(values);
  faces = Array(144).fill(null);
  solution.forEach(([a, b], k) => (faces[a] = faces[b] = values[k]));
  chosen = null;
  hints = [];
  draw();
}
function newTurtle() {
  historyStack = [];
  deal(
    all,
    Array.from({ length: 72 }, (_, i) => i % 36),
  );
}
function findPairs() {
  const live = new Set(active()),
    pairs = [];
  for (let a of live)
    if (free(a, live))
      for (let b of live)
        if (b > a && faces[b] === faces[a] && free(b, live)) pairs.push([a, b]);
  return pairs;
}
function pick(i) {
  const live = new Set(active());
  if (!live.has(i) || !free(i, live) || paused || finished) return;
  hints = [];
  if (chosen === i) chosen = null;
  else if (chosen !== null && faces[i] === faces[chosen]) {
    historyStack.push(faces.slice());
    faces[i] = faces[chosen] = null;
    chosen = null;
    sound(720);
  } else {
    chosen = i;
    sound(350);
  }
  start();
  draw();
  if (!active().length) finish("Turtle cleared", true);
}
function draw() {
  const live = new Set(active());
  const nodes = [];
  for (const i of live) {
    const t = tiles[i],
      value = faces[i],
      suit = Math.floor(value / 9),
      rank = (value % 9) + 1;
    const el = document.createElement("button");
    const open = free(i, live);
    el.disabled = !open;
    el.className =
      (chosen === i ? "selected " : "") + (hints.includes(i) ? "hint" : "");
    el.dataset.layer = t.z;
    el.style.cssText =
      "--x:" + t.x + ";--y:" + t.y + ";--z:" + t.z + ";--color:" + colors[suit];
    el.setAttribute("aria-label", suitNames[suit] + " " + rank);
    el.dataset.tile = i;
    el.innerHTML =
      "<span>" +
      rank +
      "</span>" +
      (suit === 0
        ? '<img src="' + logoPath + '" alt="">'
        : "<b>" + ["", "◆", "✦", "✿"][suit] + "</b>");
    el.onclick = () => pick(i);
    nodes.push(el);
  }
  board.replaceChildren(...nodes);
  undo.disabled = !historyStack.length;
  metric(live.size + " tiles");
  statusLine(
    findPairs().length
      ? "Match bright tiles by number and symbol."
      : "No pairs left. Try Undo or Shuffle.",
  );
}
bootClassic({ reset: newTurtle });

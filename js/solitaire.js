const suits = ["♠", "♥", "♣", "♦"],
  ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const suit = (c) => Math.floor(c / 13),
  rank = (c) => c % 13;
const nameOf = (c) => ranks[rank(c)] + suits[suit(c)];
let stock, piles, hidden, selected, historyStack, drag, steps;
const undo = action("Undo", () => {
  if (!historyStack.length) return;
  ({ stock, piles, hidden, steps } = historyStack.pop());
  selected = null;
  draw();
  sound(240);
});
const auto = action("Finish", () => {
  if (!canFinish()) return;
  for (let n = 0; n < 52; n++) {
    const i = piles
      .slice(0, 7)
      .findIndex(
        (p) => p.length && rank(p.at(-1)) === piles[suit(p.at(-1)) + 8].length,
      );
    if (i === -1) break;
    const card = piles[i].pop();
    piles[8 + suit(card)].push(card);
    steps++;
  }
  draw();
  checkWin();
});
function deal() {
  cancelDrag();
  stock = shuffle(Array.from({ length: 52 }, (_, i) => i));
  piles = Array.from({ length: 12 }, (_, i) =>
    i < 7 ? stock.splice(0, i + 1) : [],
  );
  hidden = [0, 1, 2, 3, 4, 5, 6];
  steps = 0;
  selected = null;
  historyStack = [];
  draw();
}
function remember() {
  start();
  historyStack.push({
    stock: stock.slice(),
    piles: piles.map((p) => p.slice()),
    hidden: hidden.slice(),
    steps,
  });
  if (historyStack.length > 300) historyStack.shift();
  steps++;
}
function drawStock() {
  if (!stock.length && !piles[7].length) return;
  remember();
  if (!stock.length) {
    stock = piles[7].reverse();
    piles[7] = [];
  } else
    for (let i = 0; i < (settingIndex() ? 3 : 1) && stock.length; i++)
      piles[7].push(stock.pop());
  selected = null;
  draw();
  sound(380);
}
function validRun(seq) {
  return seq.every(
    (c, i) =>
      !i ||
      (rank(seq[i - 1]) === rank(c) + 1 &&
        suit(seq[i - 1]) % 2 !== suit(c) % 2),
  );
}
function canMove(src, dest) {
  if (!src || src.i === dest || dest === 7) return false;
  const { i, j } = src;
  if (j < (hidden[i] || 0) || (i >= 7 && j !== piles[i].length - 1))
    return false;
  const seq = piles[i].slice(j),
    card = seq[0],
    top = piles[dest].at(-1);
  if (!seq.length || !validRun(seq)) return false;
  if (dest >= 8)
    return (
      seq.length === 1 &&
      dest === 8 + suit(card) &&
      rank(card) === piles[dest].length
    );
  return top == null ? rank(card) === 12 : validRun([top, card]);
}
function move(src, dest) {
  if (!canMove(src, dest)) return false;
  remember();
  piles[dest].push(...piles[src.i].splice(src.j));
  if (src.i < 7 && hidden[src.i] && hidden[src.i] === piles[src.i].length)
    hidden[src.i]--;
  selected = null;
  draw();
  sound(dest >= 8 ? 750 : 440);
  checkWin();
  return true;
}
function canFinish() {
  return !stock.length && !piles[7].length && hidden.every((n) => n === 0);
}
function checkWin() {
  if (piles.slice(8).some((p) => p.length < 13)) return;
  finish("Peach perfect!", true, "Four suits in " + steps + " moves.");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 36; i++) {
    const el = document.createElement("span");
    el.className = "celebration";
    el.textContent = nameOf(i);
    el.style.cssText =
      "left:" +
      ((i * 37) % 94) +
      "%;animation-delay:" +
      i * 0.045 +
      "s;color:" +
      (suit(i) % 2 ? "#c72236" : "#12223a");
    el.onanimationend = () => el.remove();
    machine.append(el);
  }
}
function playable(i, j) {
  return (
    j >= 0 && j >= (hidden[i] || 0) && (i < 7 || j === piles[i].length - 1)
  );
}
function choose(i, j) {
  if (move(selected, i)) return;
  if (!playable(i, j)) {
    selected = null;
    draw();
    return;
  }
  if (selected?.i === i && selected.j === j) {
    if (move(selected, 8 + suit(piles[i][j]))) return;
    selected = null;
  } else selected = { i, j };
  draw();
}
function cardNode(i, j, back = false) {
  const el = document.createElement("button"),
    card = piles[i]?.[j];
  el.className = "card";
  el.dataset.pile = i;
  el.dataset.index = j;
  if (back) {
    el.classList.add("back");
    el.disabled = true;
    el.setAttribute("aria-label", "Face down");
  } else if (card == null) {
    el.classList.add("empty");
    el.textContent = i < 7 ? "K" : suits[i - 8] || "";
    el.setAttribute(
      "aria-label",
      i < 7 ? "Empty column" : "Foundation " + el.textContent,
    );
  } else {
    el.classList.toggle("red", suit(card) % 2 === 1);
    el.setAttribute("aria-label", nameOf(card));
    el.innerHTML =
      "<span>" + nameOf(card) + "</span><b>" + suits[suit(card)] + "</b>";
  }
  if (selected?.i === i && j >= selected.j) el.classList.add("selected");
  if (canMove(selected, i) && j === piles[i].length - 1)
    el.classList.add("target");
  el.onclick = (e) => {
    if (e.detail === 0) choose(i, j);
  };
  return el;
}
function draw() {
  const deck = document.createElement("button");
  deck.className = "card " + (stock.length ? "back" : "empty");
  deck.setAttribute(
    "aria-label",
    stock.length ? "Deal cards" : "Recycle waste",
  );
  deck.textContent = stock.length ? "" : "↻";
  deck.onclick = drawStock;
  const nodes = [deck];
  for (let i = 7; i < 12; i++) {
    let el = cardNode(i, piles[i].length - 1);
    el.style.gridColumn = i === 7 ? "2" : String(i - 4);
    nodes.push(el);
  }
  for (let i = 0; i < 7; i++) {
    const stack = document.createElement("div");
    stack.className = "stack";
    stack.dataset.pile = i;
    stack.style.gridColumn = i + 1;
    stack.style.gridRow = 2;
    if (!piles[i].length) stack.append(cardNode(i, -1));
    piles[i].forEach((_, j) => {
      const el = cardNode(i, j, j < hidden[i]);
      if (j)
        el.style.marginTop =
          j <= hidden[i]
            ? "calc(var(--down) - var(--height))"
            : "calc(var(--up) - var(--height))";
      stack.append(el);
    });
    nodes.push(stack);
  }
  board.replaceChildren(...nodes);
  undo.disabled = !historyStack.length;
  auto.disabled = !canFinish();
  metric(steps + " moves • " + stock.length + " left");
  statusLine(
    selected
      ? "Choose a highlighted destination. Select the card again to send it home."
      : "Stack red on black or black on red. Aces go up top.",
  );
}
function cancelDrag() {
  drag?.ghost?.remove();
  drag = null;
}
board.onpointerdown = (e) => {
  const el = e.target.closest("[data-pile]");
  if (!el || paused || finished || e.button !== 0 || drag) return;
  const i = +el.dataset.pile,
    j = Number(el.dataset.index ?? -1);
  if (el.disabled) return;
  const r = el.getBoundingClientRect();
  drag = {
    i,
    j,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    dx: e.clientX - r.x,
    dy: e.clientY - r.y,
    el,
  };
  board.setPointerCapture(e.pointerId);
};
board.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId || !playable(drag.i, drag.j)) return;
  if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {
    const ghost = document.createElement("div");
    ghost.className = "ghost";
    const src = drag.el.getBoundingClientRect();
    let card = drag.el;
    do {
      const clone = card.cloneNode(true);
      clone.style.cssText =
        "position:absolute;left:0;top:" +
        (card.getBoundingClientRect().top - src.top) +
        "px;width:" +
        src.width +
        "px;height:" +
        src.height +
        "px";
      ghost.append(clone);
      card = drag.i < 7 ? card.nextElementSibling : null;
    } while (card);
    // Container sizing makes the viewport a containing block for fixed descendants.
    const area = view.getBoundingClientRect();
    ghost.style.width = src.width + "px";
    drag.originX = area.left - view.scrollLeft;
    drag.originY = area.top - view.scrollTop;
    board.append(ghost);
    drag.ghost = ghost;
  }
  if (drag.ghost) {
    drag.ghost.style.left = e.clientX - drag.dx - drag.originX + "px";
    drag.ghost.style.top = e.clientY - drag.dy - drag.originY + "px";
  }
};
board.onpointerup = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const { i, j, ghost } = drag;
  cancelDrag();
  if (paused || finished) return;
  if (!ghost) {
    choose(i, j);
    return;
  }
  const dest = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest("[data-pile]");
  if (dest) move({ i, j }, +dest.dataset.pile);
};
board.onpointercancel = cancelDrag;
board.onlostpointercapture = cancelDrag;
bootClassic({ reset: deal });

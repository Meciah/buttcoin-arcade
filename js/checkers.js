// Positive pieces are gold, negative pieces are silver. Kings have magnitude 2.
const sideName = (s) => (s === 1 ? "Gold" : "Silver");
function initial() {
  return Array.from({ length: 64 }, (_, i) => {
    const r = i >> 3;
    return (r + i) % 2 === 0 || r === 3 || r === 4 ? 0 : r < 3 ? -1 : 1;
  });
}
function steps(pos, from, jumps) {
  const p = pos[from],
    s = Math.sign(p),
    out = [];
  if (!s) return out;
  const r = from >> 3,
    col = from % 8;
  for (const dy of Math.abs(p) === 2 ? [-1, 1] : [-s])
    for (const dx of [-1, 1]) {
      const d = jumps ? 2 : 1,
        y = r + dy * d,
        x = col + dx * d;
      if (y < 0 || y >= 8 || x < 0 || x >= 8 || pos[y * 8 + x]) continue;
      const mid = from + dy * 8 + dx;
      if (jumps && Math.sign(pos[mid]) !== -s) continue;
      out.push({
        from,
        to: y * 8 + x,
        take: jumps ? mid : null,
        crown: Math.abs(p) === 1 && (y === 0 || y === 7),
      });
    }
  return out;
}
function legal(pos, s, forced = null) {
  if (forced !== null) return steps(pos, forced, true);
  let jumps = [],
    plain = [];
  pos.forEach((p, i) => {
    if (Math.sign(p) !== s) return;
    jumps.push(...steps(pos, i, true));
    if (!jumps.length) plain.push(...steps(pos, i, false));
  });
  return jumps.length ? jumps : plain;
}
function apply(pos, m) {
  const next = pos.slice();
  next[m.to] = pos[m.from] * (m.crown ? 2 : 1);
  next[m.from] = 0;
  if (m.take !== null) next[m.take] = 0;
  return next;
}
function continuation(pos, m) {
  return m.take !== null && !m.crown && steps(pos, m.to, true).length
    ? m.to
    : null;
}
function evaluate(pos) {
  return pos.reduce((v, p, i) => {
    if (!p) return v;
    const advance = p < 0 ? i >> 3 : 7 - (i >> 3);
    return v - Math.sign(p) * (Math.abs(p) === 2 ? 174 : 100 + 3 * advance);
  }, 0);
}
// Alpha-beta search counts a multi-jump sequence as one turn.
function search(pos, s, forced, depth, low, high) {
  const options = legal(pos, s, forced);
  if (!options.length) return s * (10000 + depth);
  if (depth === 0 && forced === null) return evaluate(pos);
  let value = s === -1 ? -Infinity : Infinity;
  for (const m of options) {
    const next = apply(pos, m),
      again = continuation(next, m);
    const score = search(
      next,
      again === null ? -s : s,
      again,
      depth - (again === null ? 1 : 0),
      low,
      high,
    );
    if (s === -1) {
      value = Math.max(score, value);
      low = Math.max(low, value);
    } else {
      value = Math.min(score, value);
      high = Math.min(high, value);
    }
    if (high <= low) break;
  }
  return value;
}
function computerMove(pos, options, mode) {
  const list = shuffle(options.slice());
  if (mode === 0) return list[0];
  let best = -Infinity,
    pick;
  for (const m of list) {
    const next = apply(pos, m),
      again = continuation(next, m);
    const v = search(
      next,
      again === null ? 1 : -1,
      again,
      mode === 1 ? 1 : 4,
      best,
      Infinity,
    );
    if (v > best) {
      pick = m;
      best = v;
    }
  }
  return pick;
}
let position, turn, forced, chosen, options, timer, last, quiet, seen;
function cpu() {
  return turn === -1 && settingIndex() !== 3;
}
let humanTurns = 0;
function begin() {
  humanTurns = 0;
  clearTimeout(timer);
  position = initial();
  turn = 1;
  last = chosen = forced = null;
  seen = new Map([["1|" + position.join(), 1]]);
  quiet = 0;
  options = legal(position, turn);
  draw();
}
function schedule() {
  clearTimeout(timer);
  if (cpu() && !paused && !finished)
    timer = setTimeout(() => {
      if (!paused && !finished && cpu())
        play(computerMove(position, options, settingIndex()));
    }, 400);
}
function play(m) {
  if (turn === 1 && forced === null) humanTurns++;
  start();
  position = apply(position, m);
  last = m;
  quiet = m.take !== null || m.crown ? 0 : quiet + 1;
  sound(m.crown ? 875 : m.take === null ? 290 : 520);
  forced = continuation(position, m);
  chosen = forced;
  if (forced === null) turn = -turn;
  options = legal(position, turn, forced);
  draw();
  if (!options.length) {
    finish(
      sideName(-turn) + " wins",
      cpu() || settingIndex() === 3,
      "No legal moves for " + sideName(turn) + ".",
    );
    return;
  }
  if (forced === null) {
    const key = turn + "|" + position.join();
    seen.set(key, (seen.get(key) || 0) + 1);
    if (seen.get(key) >= 3 || quiet >= 80) {
      finish("Draw", false, "Start a new match to play again.");
      return;
    }
  }
  schedule();
}
function pick(i) {
  if (paused || finished || cpu()) return;
  const move = options.find((m) => m.from === chosen && m.to === i);
  if (move) {
    play(move);
    return;
  }
  if (options.some((m) => m.from === i)) {
    chosen = chosen === i && forced === null ? null : i;
    draw();
  }
}
function draw() {
  const nodes = position.map((p, i) => {
    const sq = document.createElement("button"),
      r = i >> 3;
    sq.className =
      ((r + i) % 2 ? "dark " : "light ") +
      (chosen === i ? "picked " : "") +
      (last && (last.from === i || last.to === i) ? "last " : "");
    if (!cpu() && options.some((m) => m.from === chosen && m.to === i))
      sq.classList.add("landing");
    if (!cpu() && options.some((m) => m.from === i))
      sq.classList.add("movable");
    sq.dataset.square = i;
    sq.setAttribute(
      "aria-label",
      String.fromCharCode(65 + (i % 8)) +
        (8 - r) +
        " " +
        (p
          ? sideName(Math.sign(p)) + (Math.abs(p) === 2 ? " king" : " piece")
          : "empty"),
    );
    if (p)
      sq.innerHTML =
        '<span class="disc ' +
        (p < 0 ? "silver" : "gold") +
        '">' +
        (Math.abs(p) === 2 ? "♛" : "") +
        "</span>";
    sq.onclick = () => pick(i);
    return sq;
  });
  board.replaceChildren(...nodes);
  metric(
    "Gold " +
      position.filter((p) => p > 0).length +
      "   •   Silver " +
      position.filter((p) => p < 0).length,
  );
  statusLine(
    cpu()
      ? "Silver is thinking…"
      : sideName(turn) +
          (forced !== null
            ? " • Continue jumping with this piece."
            : options[0]?.take != null
              ? " • Capture required."
              : " to move • Choose a highlighted piece."),
  );
}
bootClassic({
  reset: begin,
  resume: schedule,
  untimed: true,
  rankValue: () => (settingIndex() === 3 ? 0 : humanTurns),
});

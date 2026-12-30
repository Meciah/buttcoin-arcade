let stake,
  stack = [],
  mode = "Straight";
const types = ["Straight", "Split", "Street", "Corner", "Six line"];
const angle = (n) => (R.wheel.indexOf(n) * 360) / 37;
function wheel(n) {
  const pockets = R.wheel
    .map(
      (k) =>
        '<g transform="rotate(' +
        angle(k) +
        ')"><path d="M-15 -176 L15 -176 L10 -117 L-10 -117Z" fill="' +
        { red: "#b81c32", green: "#007956", black: "#191621" }[R.color(k)] +
        '" stroke="#edbe6b"/><text y="-151">' +
        k +
        '</text><path d="M-10 -118 L10 -118 L12 -144 L-12 -144Z" fill="#130e1f55" stroke="#efbd63"/></g>',
    )
    .join("");
  return (
    '<div class="wheel"><svg class="rotor" viewBox="-180 -180 360 360"><circle r="179" fill="#e8ac49"/>' +
    pockets +
    '<circle r="115" fill="#8e4925" stroke="#ffe29a" stroke-width="5"/><circle r="104" fill="#36192a" stroke="#e7aa52" stroke-width="2"/>' +
    [0, 45, 90, 135]
      .map(
        (a) =>
          '<path transform="rotate(' +
          a +
          ')" d="M-99 0 H99" stroke="#ffca70" stroke-width="5"/>',
      )
      .join("") +
    '</svg><img src="' +
    coinImage +
    '" alt="Buttcoin"><div class="ball" style="transform:rotate(' +
    angle(n) +
    'deg)"></div></div>'
  );
}
function sum() {
  return stack.reduce((a, b) => a + b.amount, 0);
}
function render() {
  if (!stake) {
    try {
      stake = Number(sessionStorage.getItem("roulette-chip"));
    } catch {}
    if (!R.denominations.includes(stake))
      stake = round?.wagers.at(-1)?.amount || 5;
  }
  const bet = sum(),
    n = round?.n ?? 0;
  const amounts = {};
  for (const w of stack) amounts[w.key] = (amounts[w.key] || 0) + w.amount;
  function spot(key) {
    const { label, type, numbers } = R.bets[key];
    const cls =
      type === "Straight"
        ? R.color(numbers[0])
        : key === "red" || key === "black"
          ? key
          : "felt";
    const money = amounts[key];
    const title = type === "Column" ? "Column " + (Number(key[1]) + 1) : label;
    return button(
      "place",
      title + (money ? "<i>" + amount(money) + "</i>" : ""),
      false,
      cls + (money ? " placed" : ""),
      key,
    );
  }
  const previous =
    stage.querySelector(".selected")?.dataset.value === mode
      ? stage.querySelector(".inside").scrollTop
      : 0;
  stage.innerHTML =
    '<div class="track">' +
    wheel(n) +
    '<div class="past"><div class="eyebrow">Last spins</div><div class="history">' +
    (round?.history
      .map((k) => '<span class="' + R.color(k) + '">' + k + "</span>")
      .join("") || "—") +
    "</div></div></div>" +
    '<div class="layout"><div class="modes">' +
    types
      .map((type) =>
        button("mode", type, false, type === mode ? "selected" : "", type),
      )
      .join("") +
    "</div>" +
    '<div class="inside ' +
    (mode === "Straight" ? "straight" : "groups") +
    '">' +
    Object.values(R.bets)
      .filter((s) => s.type === mode)
      .map((s) => spot(s.id))
      .join("") +
    "</div>" +
    '<div class="outside">' +
    [
      "c0",
      "c1",
      "c2",
      "d0",
      "d1",
      "d2",
      "low",
      "even",
      "red",
      "black",
      "odd",
      "high",
    ]
      .map(spot)
      .join("") +
    "</div></div>";
  stage.querySelector(".inside").scrollTop = previous;
  panel.innerHTML =
    chips(stake) +
    '<div class="actions">' +
    wager(bet) +
    button("undo", "Undo", !bet) +
    button("clear", "Clear", !bet) +
    button("repeat", "Repeat", !round || round.bet > account.chips) +
    button("deal", "Spin", !bet || bet > account.chips, "primary") +
    "</div>";
  if (bet) {
    const last = R.bets[stack.at(-1).key];
    message(
      stack.length +
        (stack.length === 1 ? " bet" : " bets") +
        " · Last added " +
        last.type +
        " " +
        (last.type === "Column" ? Number(last.id[1]) + 1 : last.label),
    );
  } else if (round)
    message(
      n +
        " " +
        R.color(n) +
        " · Bet " +
        amount(round.bet) +
        " · " +
        resultText(round),
      !!round.paid,
    );
  else message("Pick a chip, then a spot on the felt.");
}
async function spin(next) {
  message("Ruglette rolling · Bets closed");
  if (!reduced.matches) {
    const rotate = (selector, start, end) =>
      stage
        .querySelector(selector)
        .animate(
          [
            { transform: "rotate(" + start + "deg)" },
            { transform: "rotate(" + end + "deg)" },
          ],
          {
            duration: 3150,
            easing: "cubic-bezier(.12,.48,.21,1)",
            fill: "forwards",
          },
        ).finished;
    let period = 35,
      done = false;
    function tick() {
      if (done) return;
      sound(580, 0.04, "square");
      period *= 1.08;
      setTimeout(tick, period);
    }
    tick();
    try {
      await Promise.all([
        rotate(".rotor", 0, 1080),
        rotate(".ball", angle(round?.n ?? 0), angle(next.n) - 1800),
      ]);
    } finally {
      done = true;
    }
  }
  stack = [];
}
bootCasino({
  render,
  click(action, value) {
    switch (action) {
      case "chip":
        stake = Number(value);
        try {
          sessionStorage.setItem("roulette-chip", value);
        } catch {}
        break;
      case "mode":
        mode = value;
        break;
      case "place":
        if (sum() + stake > account.chips)
          return message("Lower your bet or refill your chips.");
        stack.push({ key: value, amount: stake });
        break;
      case "undo":
        stack.pop();
        break;
      case "clear":
        stack = [];
        break;
      case "repeat":
        stack = round.wagers.slice();
        break;
      case "deal":
        return transact(action, stack, spin);
    }
    render();
  },
});

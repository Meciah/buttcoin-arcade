let unit;
const streets = { 0: "Pre-flop", 3: "Flop", 4: "Turn", 5: "River" };
function cards(codes, winning = []) {
  return (
    '<div class="hand">' +
    codes
      .map(
        (c) =>
          '<div class="' +
          (winning.includes(c) ? "bestFive" : "") +
          '">' +
          card(c) +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function render() {
  const r = round,
    board = r?.board || [],
    active = r?.active;
  unit ??= r?.unit ?? 1;
  const blinds = unit + " / " + 2 * unit;
  const player = r?.cards || [null, null],
    opponent = r?.show ? r.cpu : [null, null];
  const hand = board.length ? R.best([...player, ...board]) : null;
  const other = r?.show ? R.best([...opponent, ...board]) : null;
  const win = r?.show ? (r.paid >= r.bet ? hand : other).cards : [];
  const pot = r ? r.bet + r.cpuBet : 0;
  function seat(name, hole, buttonSide, detail) {
    return (
      '<div class="pokerSeat"><div class="playerName">' +
      name +
      (buttonSide ? '<i title="Dealer button">D</i>' : "") +
      "</div>" +
      cards(hole, win) +
      '<div class="handName">' +
      detail +
      "</div></div>"
    );
  }
  stage.innerHTML =
    '<div class="pokerFelt">' +
    seat(
      "Butt Bot",
      opponent,
      r && !r.button,
      other?.name || (r?.active ? r.last : "Heads-up"),
    ) +
    '<div class="board"><div class="pot"><span>' +
    (r?.show ? "Showdown" : r ? streets[board.length] : "Texas HODL’em") +
    '</span><img alt="" src="' +
    coinImage +
    '"> Pot ' +
    amount(pot) +
    "</div>" +
    cards([...board, ...Array(5 - board.length).fill(null)], win) +
    "</div>" +
    seat(
      "You",
      player,
      r?.button,
      hand?.name || (r ? "In pot · " + amount(r.bet) : "Blinds " + blinds),
    ) +
    "</div>";
  if (active) {
    const options = R.moves(r, account.chips);
    panel.innerHTML =
      '<div class="actions">' +
      Object.entries(options)
        .map(([move, cost]) =>
          button(
            move,
            move[0].toUpperCase() + move.slice(1) + (cost ? " " + cost : ""),
            false,
            ["check", "call"].includes(move) ? "primary" : "",
          ),
        )
        .join("") +
      "</div>";
    message(
      "You put in " +
        amount(r.bet) +
        " · Butt Bot " +
        amount(r.cpuBet) +
        (options.call != null
          ? " · " + options.call + " to call"
          : " · Your turn"),
    );
  } else {
    panel.innerHTML =
      chips(unit) +
      '<div class="actions"><div class="wager"><span>Blinds</span>' +
      blinds +
      "</div>" +
      button(
        "deal",
        r ? "Next hand" : "Deal",
        account.chips < 2 * unit,
        "primary",
      ) +
      "</div>";
    if (account.chips < 2 * unit)
      message("Choose smaller blinds or refill your chips.");
    else if (!r) message("Face the Butt Bot. Pick your small blind.");
    else
      message(
        r.result.replace("Computer", "Butt Bot") +
          " · " +
          (r.paid === r.bet
            ? "Bet returned"
            : (r.paid > r.bet ? "+" : "−") +
              amount(Math.abs(r.paid - r.bet)) +
              " chips"),
        r.paid > r.bet,
      );
  }
}
bootCasino({
  render,
  async click(action, value) {
    if (action === "chip") {
      if (!round?.active) {
        unit = Number(value);
        render();
      }
      return;
    }
    const before = round?.board.length || 0;
    await transact(action, unit);
    const targets =
      action === "deal"
        ? ".pokerSeat .playing"
        : ".board .hand > div:nth-child(n+" +
          (before + 1) +
          ") .playing:not(.back)" +
          (round?.show ? ",.pokerSeat:first-child .playing" : "");
    stage.querySelectorAll(targets).forEach((el, i) => {
      el.style.animationDelay = i * 70 + "ms";
      el.classList.add("newCard");
    });
  },
});

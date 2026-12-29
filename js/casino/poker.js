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
      "Computer",
      opponent,
      r && !r.button,
      other?.name || (r?.active ? r.last : "Heads-up"),
    ) +
    '<div class="board"><div class="pot"><span>' +
    (r?.show ? "Showdown" : r ? streets[board.length] : "Texas Hold’em") +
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
      hand?.name || (r ? "In pot · " + amount(r.bet) : "Blinds 1 / 2"),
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
        " · Computer " +
        amount(r.cpuBet) +
        (options.call != null
          ? " · " + options.call + " to call"
          : " · Your turn"),
    );
  } else {
    panel.innerHTML = button(
      "deal",
      r ? "Next hand" : "Deal",
      account.chips < 2,
      "primary",
    );
    if (account.chips < 2) message("Refill your chips to deal again.");
    else if (!r)
      message("Play heads-up against the computer. You post 1 chip.");
    else
      message(
        r.result +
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
  async click(action) {
    const before = round?.board.length || 0;
    await transact(action);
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

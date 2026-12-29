let stake = 0,
  lastBet = 0;
function seat(name, cards, detail = "", current = false) {
  const total = R.total(cards.filter((c) => c != null));
  return (
    '<div class="seat ' +
    (current ? "turn" : "") +
    '"><div class="seatTitle">' +
    name +
    (total ? " <span>" + total + "</span>" : "") +
    detail +
    "</div>" +
    cardRow(cards) +
    "</div>"
  );
}
function render() {
  const r = round,
    playing = r?.active,
    hands = r?.hands || [{ cards: [null, null] }];
  if (r) lastBet = r.initialBet;
  stage.innerHTML =
    seat("Dealer", playing ? [r.dealer[0], null] : r?.dealer || [null, null]) +
    '<div class="feltText"><img src="' +
    coinImage +
    '" alt="">Blackjack pays 3 to 2<img src="' +
    coinImage +
    '" alt=""></div>' +
    '<div class="players">' +
    hands
      .map((h, i) =>
        seat(
          hands.length === 1 ? "You" : "Hand " + (i + 1),
          h.cards,
          (hands.length > 1 ? " · " + amount(h.bet) + " chips" : "") +
            (h.result ? " · " + h.result : ""),
          playing && r.turn === i,
        ),
      )
      .join("") +
    "</div>";
  if (playing) {
    message(
      (hands.length > 1 ? "Hand " + (r.turn + 1) : "Your turn") +
        " · Choose your move",
    );
    panel.innerHTML =
      wager(r.bet) +
      '<div class="actions">' +
      ["Hit", "Stand", "Double", "Split"]
        .map((label) =>
          button(
            label.toLowerCase(),
            label,
            !R.allowed(r, label.toLowerCase(), account.chips),
            label === "Hit" ? "primary" : "",
          ),
        )
        .join("") +
      "</div>";
  } else {
    if (stake) message("Add chips or deal your hand.");
    else if (r)
      message(
        (hands.length === 1 ? hands[0].result : "Split hands") +
          " · Bet " +
          amount(r.bet) +
          " · " +
          resultText(r),
        r.paid > r.bet,
      );
    else message("Select chips to place your bet.");
    panel.innerHTML =
      chips(null, true) +
      '<div class="actions">' +
      wager(stake) +
      button("clear", "Clear", !stake) +
      button("repeat", "Rebet", !lastBet || lastBet > account.chips) +
      button("deal", "Deal", !stake || stake > account.chips, "primary") +
      "</div>";
  }
}
bootCasino({
  render,
  async click(action, value) {
    if (action === "chip" || action === "clear" || action === "repeat") {
      const next =
        action === "clear"
          ? 0
          : action === "repeat"
            ? lastBet
            : stake + Number(value);
      if (next > account.chips)
        return message("Lower your bet or refill your chips.");
      stake = next;
      render();
      return;
    }
    const bet = stake;
    stake = 0;
    await transact(action, bet);
    const dealt =
      action === "deal"
        ? ".playing"
        : ".turn .playing:last-child, .seat:not(.turn) .playing.back";
    stage.querySelectorAll(dealt).forEach((el, i) => {
      el.classList.add("newCard");
      el.style.animationDelay = i * 40 + "ms";
    });
  },
});

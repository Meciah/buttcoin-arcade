let stake;
function render() {
  const active = round?.active,
    row = round?.row;
  if (active || !stake) stake = round?.bet || 1;
  const columns = [1, 2, 3, 4, 5];
  const highlight = row >= 0 && stake === round.bet;
  stage.innerHTML =
    '<div class="eyebrow">9/6 Jacks or Better</div><table><thead><tr><th>Bet</th>' +
    columns.map((n) => "<th>" + n + "</th>").join("") +
    "</tr></thead><tbody>" +
    R.pokerPays
      .map(
        ([name], i) =>
          '<tr class="' +
          (highlight && i === row ? "prize" : "") +
          '"><th>' +
          name +
          "</th>" +
          columns
            .map((n) => "<td>" + amount(R.pokerPay(i, n)) + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>" +
    '<div class="draw">' +
    (round?.cards || Array(5).fill(null))
      .map((code, i) => {
        const held = active && round.held[i];
        return (
          '<button data-action="hold" data-value="' +
          i +
          '" aria-pressed="' +
          !!held +
          '" ' +
          (!active ? "disabled" : "") +
          ">" +
          card(code) +
          "<span>" +
          (held ? "Held" : active ? "Hold" : "") +
          "</span></button>"
        );
      })
      .join("") +
    "</div>";
  stage
    .querySelectorAll("tr > :nth-child(" + (stake + 1) + ")")
    .forEach((cell) => cell.classList.add("chosen"));
  panel.innerHTML =
    wager(stake) +
    '<div class="actions">' +
    button("one", "Bet +1", active) +
    button("max", "Max bet", active) +
    button(
      active ? "draw" : "deal",
      active ? "Draw" : "Deal",
      !active && stake > account.chips,
      "primary",
    ) +
    "</div>";
  if (active) message("Tap cards to hold, then draw once.");
  else if (stake > account.chips)
    message("Lower your bet or refill your chips.");
  else if (highlight)
    message(R.pokerPays[row][0] + " · " + resultText(round), true);
  else
    message(
      round && stake === round.bet
        ? "No win · Deal again to play."
        : "Choose a bet and deal five cards.",
    );
}
bootCasino({
  render,
  async click(action, value) {
    if (action === "one" || action === "max") {
      stake = action === "max" ? 5 : (stake % 5) + 1;
      render();
      return;
    }
    const held = action === "draw" ? round.held : [];
    await transact(action, action === "hold" ? Number(value) : stake);
    if (action !== "hold")
      stage.querySelectorAll(".draw button").forEach((el, i) => {
        if (!held[i]) {
          el.classList.add("dealt");
          el.firstChild.style.animationDelay = i * 40 + "ms";
        }
      });
  },
});

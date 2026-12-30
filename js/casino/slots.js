let stake;
const art = [
  '<path d="M23 69Q57 39 53 9Q58 29 73 61" fill="none" stroke="#28572b" stroke-width="6"/><path d="M53 14Q30 3 12 34Q41 36 53 14" fill="#63b741"/><circle cx="28" cy="69" r="22" fill="url(#fruit)"/><circle cx="72" cy="62" r="22" fill="url(#fruit)"/>',
  '<path d="M9 77Q10 20 75 16Q82 6 93 18Q86 84 29 83Q20 97 9 77" fill="url(#lemon)"/><path d="M27 53Q40 30 62 32" fill="none" stroke="#fffbc5" stroke-width="7"/>',
  '<circle cx="50" cy="13" r="8" fill="none" stroke-width="6"/><circle cx="50" cy="78" r="13" fill="#e36120"/><path d="M9 79C31 59 10 18 50 18S69 59 91 79Z" fill="url(#brass)"/><rect x="8" y="71" width="84" height="10" rx="5" fill="#ffdf58"/>',
  '<rect x="3" y="22" width="94" height="56" rx="8" fill="#191827"/><text x="50" y="68" text-anchor="middle" font-family="block" font-size="53" fill="white" stroke="none">BAR</text>',
  '<path d="M11 12H89V31Q63 59 61 89H28Q36 57 61 35H31V44H11Z" fill="url(#fruit)" stroke-width="5"/><path d="M18 20H82" stroke="#ffb185" stroke-width="4"/>',
];
function symbol(i) {
  if (i === 5) return '<img src="' + coinImage + '" alt="Buttcoin">';
  return (
    '<svg role="img" aria-label="' +
    R.symbols[i] +
    '" viewBox="0 0 100 100" stroke="#45192b" stroke-width="3.5" stroke-linejoin="round">' +
    art[i] +
    "</svg>"
  );
}
const defs =
  '<svg width="0" height="0" style="position:absolute"><defs><radialGradient id="fruit" cx=".32" cy=".28" r=".72"><stop stop-color="#fff6c3"/><stop offset=".24" stop-color="#ff3937"/><stop offset="1" stop-color="#ba0529"/></radialGradient><linearGradient id="brass"><stop stop-color="#a64a0d"/><stop offset=".4" stop-color="#fff491"/><stop offset=".8" stop-color="#ee851d"/><stop offset="1" stop-color="#ffcf41"/></linearGradient><linearGradient id="lemon" x2=".4" y2="1"><stop stop-color="#fff787"/><stop offset=".58" stop-color="#ffde00"/><stop offset="1" stop-color="#ef8f01"/></linearGradient></defs></svg>';
function band(stop, count = 3) {
  return Array.from(
    { length: count },
    (_, i) => "<div>" + symbol(R.strip[(stop + i + 19) % 20]) + "</div>",
  ).join("");
}
const before = () => round?.stops || [0, 15, 9];
function render() {
  stake ??= round?.bet || 5;
  const short = stake > account.chips;
  stage.innerHTML =
    defs +
    '<div class="marquee">★ &nbsp; Buttcoin &nbsp; ★</div><div class="cabinet"><div class="reels">' +
    before()
      .map(
        (n) =>
          '<div class="window"><div class="band">' + band(n) + "</div></div>",
      )
      .join("") +
    '<div class="line"></div></div>' +
    button("deal", "<i></i><span>Pull</span>", short, "lever") +
    "</div>" +
    '<div class="prizes"><div class="eyebrow">Payouts</div>' +
    [5, 4, 3, 2, 1, 0, -1, -2]
      .map(
        (i) =>
          '<div class="pay ' +
          (round?.paid &&
          round.paid / round.bet === (R.triples[i] || (i === -1 ? 3 : 2))
            ? "lit"
            : "") +
          '">' +
          (i === -1
            ? symbol(0).repeat(2) + "<span>Pair</span>"
            : i === -2
              ? "<span class=otherPair>Left pair / 77</span>"
              : symbol(i).repeat(3)) +
          "<em>×" +
          (R.triples[i] || (i === -1 ? 3 : 2)) +
          "</em></div>",
      )
      .join("") +
    "</div>";
  panel.innerHTML =
    chips(stake) +
    '<div class="actions">' +
    wager(stake) +
    button("deal", "Spin", short, "primary") +
    "</div>";
  if (short) message("Lower your bet or refill your chips.");
  else if (round?.paid) {
    const match = round.line.find(
      (value, i, line) => line.indexOf(value) !== i,
    );
    const name = ["cherries", "lemons", "bells", "BARs", "sevens", "Buttcoins"][
      match
    ];
    const label = round.line.every((value) => value === match)
      ? "Three " + name
      : "Pair of " + name;
    message(label + " · " + resultText(round), true);
  } else if (round) message("No match. The cheeks got away.");
  else message("Three Buttcoins pay 500× on the middle row");
}
async function spin(next) {
  if (reduced.matches) return;
  message("Cheeks in motion…");
  stage.classList.add("spinning");
  sound(142, 0.22, "sawtooth");
  const tick = setInterval(() => sound(510, 0.04, "square"), 95);
  try {
    await Promise.all(
      Array.from(stage.querySelectorAll(".band"), async (el, i) => {
        const start = before()[i],
          steps = 20 + ((next.stops[i] - start + 20) % 20);
        el.innerHTML = band(start, steps + 3);
        const y = steps * el.firstChild.getBoundingClientRect().height;
        const move = el.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(-" + (y + 6) + "px)", offset: 0.965 },
            { transform: "translateY(-" + y + "px)" },
          ],
          {
            duration: 990 + i * 400,
            easing: "cubic-bezier(.24,.04,.24,1)",
            fill: "forwards",
          },
        );
        await move.finished;
        sound(170 + i * 70, 0.16, "square");
      }),
    );
  } finally {
    clearInterval(tick);
    stage.classList.remove("spinning");
  }
}
bootCasino({
  render,
  click(action, value) {
    if (action === "chip") {
      stake = Number(value);
      render();
    } else transact(action, stake, spin);
  },
});

// A downward drag works as well as a tap on the handle.
let pullStart;
stage.addEventListener("pointerdown", (e) => {
  const lever = e.target.closest(".lever:enabled");
  if (!lever || busy) return;
  lever.setPointerCapture(e.pointerId);
  pullStart = { y: e.clientY, id: e.pointerId };
});
stage.addEventListener("pointercancel", () => {
  pullStart = null;
});
stage.addEventListener("pointerup", (e) => {
  if (e.pointerId !== pullStart?.id) return;
  const distance = e.clientY - pullStart.y;
  pullStart = null;
  if (distance > 20) {
    // Pointer capture can also dispatch a synthetic click for this drag.
    e.target
      .closest(".lever")
      ?.addEventListener("click", (event) => event.stopPropagation(), {
        once: true,
      });
    transact("deal", stake, spin);
  }
});

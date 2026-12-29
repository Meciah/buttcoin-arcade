const R = CasinoRules,
  $ = (id) => document.getElementById(id);
const id = machine.id,
  stage = $("stage"),
  panel = $("panel"),
  notice = $("notice");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const amount = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

const coinImage = "assets/img/logo-circle.png";
const muteKey = "buttcoin-arcade-mute";
let account = Wallet.fresh(),
  round,
  table,
  busy = false,
  muted = false,
  audio;
function message(text, win = false) {
  notice.textContent = text;
  notice.classList.toggle("win", win);
}
function resultText(r) {
  if (r.paid === 0) return "No win";
  if (r.paid === r.bet) return "Bet returned";
  return "Returned " + amount(r.paid) + " chips";
}
function sound(frequency = 360, duration = 0.065, type = "triangle") {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(
    frequency * 0.58,
    audio.currentTime + duration,
  );
  gain.gain.value = 0.075;
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}
function syncMute() {
  setControl($("muteBtn"), muted ? "Sound off" : "Sound on");
}
$("muteBtn").onclick = () => {
  muted = !muted;
  syncMute();
  try {
    ArcadeStore.setItem(muteKey, +muted);
  } catch {}
  sound();
};
function button(action, text, disabled = false, css = "", value = "") {
  return (
    '<button type="button" data-action="' +
    action +
    '" data-value="' +
    value +
    '" class="' +
    css +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    text +
    "</button>"
  );
}
function chips(selected, adding = false) {
  return (
    '<div class="denoms" aria-label="Chip values">' +
    R.denominations
      .map(
        (n, i) =>
          '<button data-action="chip" data-value="' +
          n +
          '" aria-label="' +
          (adding ? "Add " : "Select ") +
          n +
          ' chips" class="chip chip' +
          i +
          '" ' +
          (!adding ? 'aria-pressed="' + (selected === n) + '"' : "") +
          "><span>" +
          n +
          "</span></button>",
      )
      .join("") +
    "</div>"
  );
}
function wager(n) {
  return '<div class="wager"><span>Bet</span> ' + amount(n) + "</div>";
}
const suitSymbols = ["♠", "♥", "♣", "♦"],
  suitNames = ["spades", "hearts", "clubs", "diamonds"];
function card(code) {
  if (code == null)
    return (
      '<div class="playing back" aria-label="Face down"><img alt="" src="' +
      coinImage +
      '"></div>'
    );
  const r = R.rank(code),
    s = R.suit(code),
    symbol = suitSymbols[s],
    rank = ["", "A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"][r];
  const corner = "<span>" + rank + "<i>" + symbol + "</i></span>";
  const center =
    r >= 11
      ? '<div class="court"><svg viewBox="0 0 64 36" aria-hidden="true"><path d="M8 31L2 6L18 15L32 2L46 15L62 6L56 31Z" fill="#e6ad48" stroke="#884812" stroke-width="2"/><path d="M9 25H55" stroke="#fff0aa" stroke-width="3"/></svg><img alt="" src="' +
        coinImage +
        '"></div>'
      : "<b>" + symbol + "</b>";
  return (
    '<div class="playing ' +
    (s % 2 ? "ruby" : "") +
    '" aria-label="' +
    rank +
    " of " +
    suitNames[s] +
    '">' +
    corner +
    center +
    corner +
    "</div>"
  );
}
function cardRow(cards) {
  return (
    '<div class="hand" style="--n:' +
    cards.length +
    '">' +
    cards.map(card).join("") +
    "</div>"
  );
}
function updateAccount(state) {
  account = state;
  round = account.rounds[id];
  $("chips").textContent = amount(account.chips);
  if (ArcadeStore.temporary)
    machine.querySelector(".cash small").textContent =
      "Temporary chips · No cash value";
  $("refill").disabled = account.chips >= 1000 || busy;
}
function refresh() {
  updateAccount(Wallet.read());
  table.render();
}
async function transact(action, value, animate) {
  if (busy) return;
  busy = true;
  machine.classList.add("busy");
  $("refill").disabled = true;
  $("winsBtn").disabled = true;
  let error;
  try {
    const state = await Wallet.update(id, round?.version || 0, action, value);
    const next = state.rounds[id];
    if (animate) await animate(next);
    updateAccount(state);
    if (next && !next.active && next.paid > next.bet && action !== "refill") {
      sound(940, 0.22);
      window.ButtBoard?.shareWin();
    }
  } catch (e) {
    error = e.message;
  } finally {
    busy = false;
    $("winsBtn").disabled = false;
    machine.classList.remove("busy");
    try {
      refresh();
    } catch {
      message("Browser storage is unavailable. Enable it to play.");
      return;
    }
    if (error) message(error);
    else if (action === "refill") message("Refilled to 1,000 free chips.");
  }
}
function bootCasino(game) {
  table = game;
  try {
    muted = ArcadeStore.getItem(muteKey) === "1";
    syncMute();
    refresh();
  } catch (e) {
    if (e.name !== "SecurityError") throw e;
    message("Enable browser storage to use free chips.");
  }
  $("refill").onclick = () => transact("refill");
  machine.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el || el.disabled || busy) return;
    sound();
    const keyboard = e.detail === 0;
    await table.click(el.dataset.action, el.dataset.value);
    if (keyboard) {
      const match = Array.from(
        machine.querySelectorAll("[data-action]:enabled"),
      ).find(
        (btn) =>
          btn.dataset.action === el.dataset.action &&
          btn.dataset.value === el.dataset.value,
      );
      const target = match || machine.querySelector(".actions button:enabled");
      target?.focus({ preventScroll: true });
    }
  });
  window.addEventListener("storage", (e) => {
    if (!busy && e.key === Wallet.key) refresh();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && !busy) refresh();
  });
}

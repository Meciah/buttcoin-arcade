// Pure game rules. Payouts are total returns including the stake.
const CasinoRules = (() => {
  const denominations = [1, 5, 10, 25, 100];
  const random = (n) => Math.floor(Math.random() * n);
  function deck(count = 1) {
    const cards = Array.from({ length: 52 * count }, (_, i) => i % 52);
    for (let i = cards.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }
  const rank = (card) => (card % 13) + 1,
    suit = (card) => Math.floor(card / 13);
  function total(cards) {
    const low = cards.reduce((n, c) => n + Math.min(rank(c), 10), 0);
    return low + (low <= 11 && cards.some((c) => rank(c) === 1) ? 10 : 0);
  }
  function handResult(cards, dealer, split) {
    const a = total(cards),
      b = total(dealer);
    if (a > 21) return ["Bust", 0];
    const natural = !split && a === 21 && cards.length === 2;
    if (b === 21 && dealer.length === 2)
      return natural ? ["Push", 1] : ["Dealer blackjack", 0];
    if (natural) return ["Blackjack", 2.5];
    if (b > 21 || a > b) return ["Won", 2];
    return a === b ? ["Push", 1] : ["Lost", 0];
  }
  function settleBJ(round) {
    if (!round.active) return;
    const { dealer, hands, shoe } = round;
    if (
      hands.some((h) => total(h.cards) <= 21) &&
      !(
        hands.length === 1 &&
        hands[0].cards.length === 2 &&
        total(hands[0].cards) === 21
      )
    ) {
      while (total(dealer) < 17) dealer.push(shoe.pop());
    }
    round.paid = 0;
    for (const hand of hands) {
      const [label, multiple] = handResult(
        hand.cards,
        dealer,
        hands.length > 1,
      );
      hand.result = label;
      hand.paid = hand.bet * multiple;
      round.paid += hand.paid;
    }
    round.active = false;
  }
  function advance(round) {
    while (round.turn < round.hands.length) {
      const h = round.hands[round.turn];
      if (!h.stand && total(h.cards) < 21) return;
      round.turn++;
    }
    settleBJ(round);
  }
  function blackjack(bet, shoe = deck(6)) {
    const player = [shoe.pop()],
      dealer = [shoe.pop()];
    player.push(shoe.pop());
    dealer.push(shoe.pop());
    const state = {
      active: true,
      bet,
      initialBet: bet,
      shoe,
      dealer,
      turn: 0,
      hands: [{ cards: player, bet }],
    };
    if (total(dealer) === 21 || total(player) === 21) settleBJ(state);
    return state;
  }
  function allowed(r, action, credit) {
    if (!r?.active) return false;
    const h = r.hands[r.turn];
    if (action === "hit" || action === "stand") return true;
    if (h.cards.length !== 2 || h.bet > credit) return false;
    if (action === "double") return true;
    return (
      action === "split" &&
      r.hands.length === 1 &&
      rank(h.cards[0]) === rank(h.cards[1])
    );
  }
  function playBJ(r, action, credit) {
    if (!allowed(r, action, credit)) throw Error("That move is unavailable.");
    const hand = r.hands[r.turn];
    const cost = action === "split" || action === "double" ? hand.bet : 0;
    r.bet += cost;
    if (action === "split") {
      r.hands = hand.cards.map((c) => ({
        cards: [c, r.shoe.pop()],
        bet: cost,
        stand: rank(c) === 1,
      }));
    } else {
      if (action !== "stand") hand.cards.push(r.shoe.pop());
      if (action === "double") {
        hand.bet *= 2;
      }
      if (action !== "hit") hand.stand = true;
    }
    advance(r);
    return cost;
  }
  const pokerPays = [
    ["Royal flush", 250],
    ["Straight flush", 50],
    ["Four of a kind", 25],
    ["Full house", 9],
    ["Flush", 6],
    ["Straight", 4],
    ["Three of a kind", 3],
    ["Two pair", 2],
    ["Jacks or better", 1],
  ];
  function pokerRank(cards) {
    const ranks = cards.map(rank).sort((a, b) => a - b);
    const flush = cards.every((c) => suit(c) === suit(cards[0]));
    const groups = new Map();
    for (const v of ranks) groups.set(v, (groups.get(v) || 0) + 1);
    const sizes = [...groups.values()];
    const royal = ranks.join() === "1,10,11,12,13";
    const straight = royal || (groups.size === 5 && ranks[4] - ranks[0] === 4);
    if (flush && royal) return 0;
    if (flush && straight) return 1;
    if (sizes.includes(4)) return 2;
    if (sizes.includes(3) && sizes.includes(2)) return 3;
    if (flush) return 4;
    if (straight) return 5;
    if (sizes.includes(3)) return 6;
    if (sizes.filter((n) => n === 2).length === 2) return 7;
    if ([...groups].some(([v, n]) => n === 2 && (v === 1 || v >= 11))) return 8;
    return -1;
  }
  function pokerPay(row, bet) {
    return row < 0
      ? 0
      : row === 0 && bet === 5
        ? 4000
        : pokerPays[row][1] * bet;
  }
  function poker(bet) {
    const shoe = deck();
    return {
      active: true,
      bet,
      shoe,
      cards: shoe.splice(-5),
      held: Array(5).fill(false),
    };
  }
  function draw(r) {
    if (!r.active) throw Error("This hand is complete.");
    r.cards = r.cards.map((c, i) => (r.held[i] ? c : r.shoe.pop()));
    r.row = pokerRank(r.cards);
    r.paid = pokerPay(r.row, r.bet);
    r.active = false;
  }
  // All three reels have 20 equiprobable stops. Each column spins independently.
  const strip = [0, 2, 1, 3, 0, 4, 2, 1, 0, 5, 1, 2, 0, 3, 1, 4, 0, 2, 1, 0];
  const symbols = ["Cherries", "Lemon", "Bell", "BAR", "Seven", "Buttcoin"];
  const triples = [6, 10, 20, 40, 80, 500];
  function slotPay([a, b, c]) {
    if (a === b && b === c) return triples[a];
    return a === 0 && b === 0 ? 3 : 0;
  }
  function slots(bet) {
    const stops = Array.from({ length: 3 }, () => random(strip.length));
    const line = stops.map((i) => strip[i]);
    return { stops, line, bet, paid: bet * slotPay(line) };
  }
  const wheel = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5,
    24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ];
  function color(n) {
    return n === 0 ? "green" : wheel.indexOf(n) % 2 ? "red" : "black";
  }
  const bets = {};
  function add(id, label, numbers, type) {
    bets[id] = { id, label, numbers, type, returnRate: 36 / numbers.length };
  }
  const numbers = Array.from({ length: 36 }, (_, i) => i + 1);
  for (const n of [0, ...numbers]) add("n" + n, String(n), [n], "Straight");
  function group(type, ns) {
    add("g" + ns.join("-"), ns.join("·"), ns, type);
  }
  for (const n of [1, 2, 3]) group("Split", [0, n]);
  for (const n of numbers) {
    if (n % 3) group("Split", [n, n + 1]);
    if (n <= 33) group("Split", [n, n + 3]);
    if (n <= 33 && n % 3) group("Corner", [n, n + 1, n + 3, n + 4]);
    if (n % 3 === 1) {
      group("Street", [n, n + 1, n + 2]);
      if (n <= 33) group("Six line", numbers.slice(n - 1, n + 5));
    }
  }
  group("Street", [0, 1, 2]);
  group("Street", [0, 2, 3]);
  group("Corner", [0, 1, 2, 3]);
  for (let k = 0; k < 3; k++) {
    add(
      "d" + k,
      ["1–12", "13–24", "25–36"][k],
      numbers.slice(12 * k, 12 * k + 12),
      "Dozen",
    );
    add(
      "c" + k,
      "2:1",
      numbers.filter((n) => (n - 1) % 3 === k),
      "Column",
    );
  }
  for (const [key, label, test] of [
    ["low", "1–18", (n) => n <= 18],
    ["even", "Even", (n) => n % 2 === 0],
    ["red", "Red", (n) => color(n) === "red"],
    ["black", "Black", (n) => color(n) === "black"],
    ["odd", "Odd", (n) => n % 2],
    ["high", "19–36", (n) => n >= 19],
  ]) {
    add(key, label, numbers.filter(test), "Outside");
  }
  function roulette(wagers, previous = [], n = random(37)) {
    let bet = 0,
      paid = 0;
    for (const { key, amount } of wagers) {
      const spot = bets[key];
      if (!spot || !denominations.includes(amount)) throw Error("Invalid bet.");
      bet += amount;
      if (spot.numbers.includes(n)) paid += amount * spot.returnRate;
    }
    return { bet, paid, n, wagers, history: [n, ...previous.slice(0, 9)] };
  }
  return {
    deck,
    rank,
    suit,
    total,
    handResult,
    blackjack,
    allowed,
    playBJ,
    poker,
    pokerRank,
    pokerPay,
    pokerPays,
    draw,
    strip,
    symbols,
    triples,
    slots,
    slotPay,
    wheel,
    color,
    bets,
    roulette,
    denominations,
  };
})();

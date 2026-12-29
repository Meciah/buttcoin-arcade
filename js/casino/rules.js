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
  // Five-card values compare lexicographically, category first, then kickers.
  const pokerNames = [
    "High card",
    "One pair",
    "Two pair",
    "Three of a kind",
    "Straight",
    "Flush",
    "Full house",
    "Four of a kind",
    "Straight flush",
    "Royal flush",
  ];
  const high = (c) => (rank(c) === 1 ? 14 : rank(c));
  function five(cards) {
    const values = cards.map(high).sort((a, b) => b - a);
    const flush = cards.every((c) => suit(c) === suit(cards[0]));
    const groups = [...new Set(values)]
      .map((v) => [values.filter((x) => x === v).length, v])
      .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    const straight =
      groups.length === 5 &&
      (values[0] - values[4] === 4
        ? values[0]
        : values.join() === "14,5,4,3,2"
          ? 5
          : 0);
    if (straight) return [flush ? (straight === 14 ? 9 : 8) : 4, straight];
    const [a, b] = groups;
    const category =
      a[0] === 4
        ? 7
        : a[0] === 3 && b[0] === 2
          ? 6
          : flush
            ? 5
            : a[0] === 3
              ? 3
              : a[0] === 2
                ? b[0] === 2
                  ? 2
                  : 1
                : 0;
    return [category, ...groups.map((g) => g[1])];
  }
  function best(cards) {
    let winner;
    function choose(start, hand) {
      if (hand.length === 5) {
        const ranked = five(hand);
        const score =
          ranked.reduce((v, n) => v * 15 + n, 0) * 15 ** (6 - ranked.length);
        if (!winner || winner.score < score)
          winner = {
            score,
            cards: hand,
            name: pokerNames[ranked[0]],
            category: ranked[0],
          };
        return;
      }
      for (let i = start; i <= cards.length + hand.length - 5; i++)
        choose(i + 1, [...hand, cards[i]]);
    }
    choose(0, []);
    return winner;
  }

  // Heads-up fixed limit. The button posts the small blind and acts first
  // before the flop. One raise per street keeps the controls predictable.
  function limit(r) {
    return (r.unit ?? 1) * (r.board.length < 4 ? 2 : 4);
  }
  function moves(r, credit) {
    if (!r.active) return {};
    const due = Math.max(0, r.cpuBet - r.bet);
    const step = limit(r);
    const options = due
      ? { fold: 0, call: Math.min(due, Math.floor(credit)) }
      : { check: 0 };
    if (!r.raised && credit >= due + step)
      options[r.open ? "raise" : "bet"] = due + step;
    return options;
  }
  function showdown(r) {
    while (r.board.length < 5) r.board.push(r.shoe.pop());
    const mine = best([...r.cards, ...r.board]),
      theirs = best([...r.cpu, ...r.board]);
    r.result =
      mine.score === theirs.score
        ? "Split pot"
        : mine.score > theirs.score
          ? "You win"
          : "Computer wins";
    r.paid =
      mine.score === theirs.score
        ? r.bet
        : mine.score > theirs.score
          ? r.bet * 2
          : 0;
    r.show = true;
    r.active = false;
  }
  function street(r, credit, random) {
    if (r.board.length === 5 || credit < 1) return showdown(r);
    r.board.push(...r.shoe.splice(r.board.length ? -1 : -3));
    r.acted = false;
    r.open = false;
    r.raised = false;
    if (r.button) computer(r, credit, random);
  }
  // Only the opponent's hole cards and exposed board inform its decision.
  function computer(r, credit, random) {
    const due = r.bet - r.cpuBet;
    const [a, b] = r.cpu.map(high);
    const strength = r.board.length
      ? best([...r.cpu, ...r.board]).category
      : a === b
        ? 2
        : Math.max(a, b) >= 11
          ? 1
          : 0;
    const roll = random();
    const step = limit(r);
    if (
      due &&
      r.acted &&
      roll < (strength === 0 ? 0.34 : strength === 1 ? 0.09 : 0.02)
    ) {
      r.result = "Computer folds";
      r.active = false;
      r.paid = r.bet + r.cpuBet;
      return;
    }
    r.cpuBet = r.bet;
    if (
      !r.raised &&
      credit >= step &&
      roll > (strength >= 2 ? 0.38 : strength === 1 ? 0.68 : 0.89)
    ) {
      r.cpuBet += step;
      r.last = r.open ? "Raises" : "Bets";
      r.raised = r.open;
      r.open = true;
      r.acted = true;
    } else {
      r.last = due ? "Calls" : "Checks";
      if (r.acted) street(r, credit, random);
      else r.acted = true;
    }
  }
  function poker(
    button = true,
    credit = 1000,
    shoe = deck(),
    random = Math.random,
    unit = 1,
  ) {
    if (!denominations.includes(unit) || credit < 2 * unit)
      throw Error("Choose smaller blinds or refill your chips.");
    const r = {
      active: true,
      button,
      unit,
      bet: button ? unit : 2 * unit,
      cpuBet: button ? 2 * unit : unit,
      shoe,
      cards: shoe.splice(-2),
      cpu: shoe.splice(-2),
      board: [],
      open: true,
      raised: false,
      acted: false,
      last: "Big blind",
    };
    if (!button) computer(r, credit - r.bet, random);
    return r;
  }
  function playPoker(r, action, credit, random = Math.random) {
    const options = moves(r, credit);
    if (!Object.hasOwn(options, action))
      throw Error("That move is unavailable.");
    const cost = options[action];
    r.bet += cost;
    if (action === "fold") {
      r.result = "You fold";
      r.paid = 0;
      r.active = false;
    } else if (action === "call" && r.bet < r.cpuBet) {
      // A different table may have spent part of the remaining balance.
      r.cpuBet = r.bet;
      showdown(r);
    } else if (r.acted && (action === "check" || action === "call")) {
      street(r, credit - cost, random);
    } else {
      if (action === "raise") r.raised = true;
      if (action === "bet") r.open = true;
      r.acted = true;
      computer(r, credit - cost, random);
    }
    return cost;
  }
  // All three reels have 20 equiprobable stops. Each column spins independently.
  const strip = [0, 2, 1, 3, 0, 4, 2, 1, 0, 5, 1, 2, 0, 3, 1, 4, 0, 2, 1, 0];
  const symbols = ["Cherries", "Lemon", "Bell", "BAR", "Seven", "Buttcoin"];
  const triples = [6, 10, 20, 40, 80, 500];
  function slotPay([a, b, c]) {
    if (a === b && b === c) return triples[a];
    if ([a, b, c].filter((symbol) => symbol === 0).length === 2) return 3;
    // Sevens also pay on the right. Other non-cherry pairs start on the left.
    return a === b || (b === 4 && c === 4) ? 2 : 0;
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
    best,
    moves,
    playPoker,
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

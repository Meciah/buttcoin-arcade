const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const source = ["rules", "wallet"]
  .map((file) =>
    readFileSync(join(__dirname, "../js/casino/" + file + ".js"), "utf8"),
  )
  .join("\n");
const ArcadeStore = {
  getItem() {
    return JSON.stringify({
      chips: 995,
      rounds: { poker: { active: true, bet: 5, held: [] } },
    });
  },
};
const { R, W } = vm.runInNewContext(source + ";({R:CasinoRules,W:Wallet})", {
  ArcadeStore,
});
const { equal, throws } = assert;
const list = (actual, expected) =>
  assert.deepEqual(Array.from(actual), expected);
const shoe = R.deck(6);
equal(shoe.length, 312);
for (let i = 0; i < 52; i++) equal(shoe.filter((c) => c === i).length, 6);
equal(R.total([0, 13, 26, 7]), 21);
equal(R.total([0, 13, 26, 8]), 12);
const deal = (...ranks) => R.blackjack(5, ranks.map((r) => r - 1).reverse());
equal(deal(1, 9, 10, 10).paid, 12.5);
equal(deal(1, 1, 10, 13).paid, 5);
equal(deal(8, 10, 10, 1).paid, 0);
let r = deal(8, 1, 9, 6, 10);
R.playBJ(r, "stand", 0);
equal(r.paid, 5);
equal(r.dealer.length, 2);
r = deal(5, 6, 6, 10, 10, 9);
throws(() => R.playBJ(r, "double", 4));
equal(R.playBJ(r, "double", 5), 5);
equal(r.paid, 20);
equal(r.bet, 10);
throws(() => R.playBJ(r, "stand", 10));
r = deal(8, 10, 8, 9, 3, 10, 10);
throws(() => R.playBJ(r, "split", 4));
equal(R.playBJ(r, "split", 5), 5);
equal(R.allowed(r, "split", 1000), false);
R.playBJ(r, "double", 10);
equal(r.turn, 1);
R.playBJ(r, "stand", 0);
equal(r.paid, 20);
equal(r.bet, 15);
r = deal(1, 10, 1, 9, 10, 8);
R.playBJ(r, "split", 5);
equal(r.paid, 15);
equal(r.active, false);
r = deal(9, 8, 10, 10, 4);
R.playBJ(r, "hit", 5);
equal(r.paid, 0);
console.log("Blackjack passed");
const hands = [
  [0, 9, 10, 11, 12],
  [0, 1, 2, 3, 4],
  [2, 15, 28, 41, 3],
  [2, 15, 28, 3, 16],
  [0, 3, 5, 8, 12],
  [0, 22, 10, 11, 12],
  [1, 14, 27, 5, 6],
  [1, 14, 2, 15, 5],
  [10, 23, 2, 3, 6],
];
hands.forEach((cards, i) => equal(R.best(cards).category, 9 - i));
equal(R.best([0, 1, 15, 3, 4]).category, 4);
equal(R.best([0, 3, 6, 9, 15]).category, 0);
equal(R.best([0, 13, 26, 1, 14, 27, 5]).name, "Full house");
assert(R.best([0, 13, 12, 9, 6]).score > R.best([0, 13, 11, 9, 6]).score);
assert(R.best([1, 2, 3, 4, 5]).score > R.best([0, 1, 2, 3, 4]).score);
const passive = () => 0.36;
const p = R.poker();
equal(p.bet, 1);
equal(p.cpuBet, 2);
throws(() => R.playPoker(p, "check", 100));
equal(R.playPoker(p, "call", 100, passive), 1);
equal(p.board.length, 3);
equal(R.playPoker(p, "bet", 99, passive), 2);
equal(p.board.length, 4);
equal(R.playPoker(p, "bet", 97, passive), 4);
equal(p.board.length, 5);
R.playPoker(p, "check", 93, passive);
equal(p.active, false);
equal(p.cards.length, 2);
equal(new Set([...p.cards, ...p.cpu, ...p.board, ...p.shoe]).size, 52);
throws(() => R.playPoker(p, "check", 100));
const split = R.poker(false, 100, R.deck(), passive);
equal(split.cpuBet, 2);
R.playPoker(split, "check", 98, passive);
split.board = [0, 9, 10, 11, 12];
R.playPoker(split, "check", 98, passive);
equal(split.result, "Split pot");
equal(split.paid, 2);
const folded = R.poker();
R.playPoker(folded, "raise", 99, () => 0);
equal(folded.paid, 6);
equal(folded.result, "Computer folds");
const raised = R.poker();
R.playPoker(raised, "call", 99, () => 0.99);
equal(raised.cpuBet, 4);
equal(R.moves(raised, 98).raise, undefined);
R.playPoker(raised, "fold", 98);
equal(raised.paid, 0);
const short = R.poker(true, 2);
R.playPoker(short, "call", 1, passive);
equal(short.show, true);
console.log("Texas Hold’em passed");
const freq = {};
for (const a of R.strip)
  for (const b of R.strip)
    for (const c of R.strip) {
      const mult = R.slotPay([a, b, c]);
      equal(
        mult,
        a === b && b === c
          ? [6, 10, 20, 40, 80, 500][a]
          : [a, b, c].filter((x) => x === 0).length === 2
            ? 3
            : b === a || (R.symbols[b] === "Seven" && b === c)
              ? 2
              : 0,
      );
      freq[mult] = (freq[mult] || 0) + 1;
    }
assert.deepEqual(freq, {
  0: 5200,
  2: 866,
  3: 1512,
  6: 216,
  10: 125,
  20: 64,
  40: 8,
  80: 8,
  500: 1,
});
console.log("8,000 slot combinations passed");
const reds = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);
equal(new Set(R.wheel).size, 37);
equal(Object.keys(R.bets).length, 157);
const rates = {
  Straight: 36,
  Split: 18,
  Corner: 9,
  Street: 12,
  "Six line": 6,
  Column: 3,
  Dozen: 3,
  Outside: 2,
};
for (let n = 0; n <= 36; n++) {
  assert(R.wheel.includes(n));
  equal(R.color(n), !n ? "green" : reds.has(n) ? "red" : "black");
  for (const [key, b] of Object.entries(R.bets)) {
    const hit =
      {
        Outside:
          !!n &&
          {
            low: n <= 18,
            high: n > 18,
            red: reds.has(n),
            black: !reds.has(n),
            even: n % 2 === 0,
            odd: n % 2 === 1,
          }[key],
        Column: n > 0 && (n - 1) % 3 === +key[1],
        Dozen: Math.floor((n - 1) / 12) === +key[1],
      }[b.type] ?? key.slice(1).split("-").map(Number).includes(n);
    equal(
      R.roulette([{ key, amount: 5 }], [], n).paid,
      hit ? 5 * rates[b.type] : 0,
    );
  }
}
const mixed = R.roulette(
  [
    { key: "red", amount: 5 },
    { key: "n1", amount: 1 },
    { key: "low", amount: 10 },
  ],
  [0, 3],
  1,
);
equal(mixed.bet, 16);
equal(mixed.paid, 66);
list(mixed.history, [1, 0, 3]);
console.log("All roulette outcomes and bets passed");
equal(W.read().chips, 1000);
equal(W.read().rounds.poker, undefined);
let state = W.fresh();
const play = (...args) => W.commit(state, ...args);
throws(() => play("slots", 0, "deal", 1001));
throws(() => play("roulette", 0, "deal", []));
equal(state.chips, 1000);
play("poker", 0, "deal");
equal(state.chips, 999);
throws(() => play("poker", 1, "deal"));
play("poker", 1, "call");
equal(state.chips, 998);
throws(() => play("poker", 1, "call"));
state = JSON.parse(JSON.stringify(state));
while (state.rounds.poker.active) {
  const hand = state.rounds.poker;
  play("poker", hand.version, hand.cpuBet > hand.bet ? "call" : "check");
}
equal(state.chips, 1000 - state.rounds.poker.bet + state.rounds.poker.paid);
throws(() => play("poker", state.rounds.poker.version, "check"));
play("poker", state.rounds.poker.version, "deal");
equal(state.rounds.poker.button, false);
state.rounds.blackjack = { ...deal(5, 6, 6, 10, 10, 9), version: 1 };
state.chips = 10;
play("blackjack", 1, "double");
equal(state.chips, 25);
throws(() => play("blackjack", 1, "double"));
play("slots", 0, "refill");
equal(W.stack(state), 1000);
equal(state.chips, 998); // Two chips are committed to the open poker hand.
play("slots", 0, "deal", 100);
equal(state.chips, 898 + state.rounds.slots.paid);
throws(() => play("slots", 0, "deal", 100));
state.chips = 1500;
play("roulette", 0, "refill");
equal(state.chips, 1500);
console.log(
  "Shared balance, reload, refill and duplicate hand protection passed",
);

equal(state.wins.blackjack[0].score, 10);
equal(state.wins.blackjack.length, 1);
const beforeRefill = JSON.stringify(state.wins);
play("slots", 0, "refill");
equal(JSON.stringify(state.wins), beforeRefill);
state = W.fresh();
for (const table of ["slots", "roulette", "blackjack", "poker"]) {
  const original = R[table];
  for (let i = 0; i < 14; i++) {
    R[table] = () => ({ active: false, bet: 5, paid: i + 4 });
    play(table, i, "deal", 5);
    equal(state.wins?.[table]?.length || 0, Math.min(10, Math.max(0, i - 1)));
  }
  list(
    state.wins[table].map((w) => w.score),
    [12, 11, 10, 9, 8, 7, 6, 5, 4, 3],
  );
  R[table] = original;
}
console.log("Net wins, ties, losses, history limits and refills passed");

for (const unit of R.denominations) {
  const hand = R.poker(true, 10000, R.deck(), passive, unit);
  equal(hand.bet, unit);
  equal(hand.cpuBet, 2 * unit);
  equal(R.moves(hand, 10000).raise, 3 * unit);
  equal(R.playPoker(hand, "call", 10000, passive), unit);
  equal(R.playPoker(hand, "bet", 10000, passive), 2 * unit);
  equal(R.playPoker(hand, "bet", 10000, passive), 4 * unit);
  const cpu = R.poker(false, 10000, R.deck(), () => 0.99, unit);
  equal(cpu.bet, 2 * unit);
  equal(cpu.cpuBet, 4 * unit);
  throws(() => R.poker(true, unit, R.deck(), passive, unit));
}
state = W.fresh();
throws(() => play("poker", 0, "deal", 3));
play("poker", 0, "deal", 100);
equal(state.chips, 900);
play("slots", 0, "refill");
equal(state.chips, 900);
equal(state.peaks, undefined);
const originalSlots = R.slots;
R.slots = (bet) => ({ bet, paid: bet * 3 });
play("slots", 0, "deal", 25);
equal(state.peaks[0].score, 1050);
equal(state.peaks[0].table, "slots");
play("poker", 1, "fold");
equal(state.chips, 950);
play("roulette", 0, "refill");
equal(state.chips, 1000);
equal(state.peaks.length, 1);
play("slots", 1, "deal", 25);
equal(state.peaks.length, 1);
state = JSON.parse(JSON.stringify(state));
state.rounds.blackjack = { ...deal(5, 6, 6, 10, 10, 9), version: 1 };
state.chips -= 5;
play("blackjack", 1, "double");
equal(state.peaks[0].score, 1060);
equal(state.peaks[0].table, "blackjack");
equal(state.peaks[1].score, 1050);
R.slots = originalSlots;
console.log(
  "All Hold’em stakes, shared peaks, reload and open-hand refill accounting passed",
);

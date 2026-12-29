const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const source = ["rules", "wallet"]
  .map((file) =>
    readFileSync(join(__dirname, "../js/casino/" + file + ".js"), "utf8"),
  )
  .join("\n");
const { R, W } = vm.runInNewContext(source + ";({R:CasinoRules,W:Wallet})");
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
hands.forEach((cards, i) => {
  equal(R.pokerRank(cards), i);
  for (let bet = 1; bet <= 5; bet++)
    equal(
      R.pokerPay(i, bet),
      !i && bet === 5 ? 4000 : [250, 50, 25, 9, 6, 4, 3, 2, 1][i] * bet,
    );
});
equal(R.pokerRank([0, 13, 5, 7, 10]), 8);
equal(R.pokerRank([9, 22, 2, 3, 4]), -1);
equal(R.pokerRank([0, 1, 15, 3, 4]), 5);
const p = R.poker(4);
p.held[3] = true;
const initial = [...p.cards];
R.draw(p);
equal(p.cards[3], initial[3]);
equal(new Set([...initial, ...p.cards]).size, 9);
throws(() => R.draw(p));
console.log("Poker passed");
const freq = {};
for (const a of R.strip)
  for (const b of R.strip)
    for (const c of R.strip) {
      const mult = R.slotPay([a, b, c]);
      equal(
        mult,
        a === b && b === c
          ? [6, 10, 20, 40, 80, 500][a]
          : a === 0 && b === 0
            ? 3
            : 0,
      );
      freq[mult] = (freq[mult] || 0) + 1;
    }
assert.deepEqual(freq, {
  0: 7074,
  3: 504,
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
let state = W.fresh();
const play = (...args) => W.commit(state, ...args);
throws(() => play("slots", 0, "deal", 1001));
throws(() => play("roulette", 0, "deal", []));
throws(() => play("poker", 0, "deal", 6));
equal(state.chips, 1000);
play("poker", 0, "deal", 5);
equal(state.chips, 995);
play("poker", 1, "hold", 2);
throws(() => play("poker", 1, "draw"));
throws(() => play("poker", 2, "deal", 1));
state = JSON.parse(JSON.stringify(state));
play("poker", 2, "draw");
equal(state.chips, 995 + state.rounds.poker.paid);
throws(() => play("poker", 3, "draw"));
state.rounds.blackjack = { ...deal(5, 6, 6, 10, 10, 9), version: 1 };
state.chips = 10;
play("blackjack", 1, "double");
equal(state.chips, 25);
throws(() => play("blackjack", 1, "double"));
play("slots", 0, "refill");
equal(state.chips, 1000);
play("slots", 0, "deal", 100);
equal(state.chips, 900 + state.rounds.slots.paid);
throws(() => play("slots", 0, "deal", 100));
state.chips = 1500;
play("roulette", 0, "refill");
equal(state.chips, 1500);
console.log(
  "Shared balance, reload, refill and duplicate hand protection passed",
);

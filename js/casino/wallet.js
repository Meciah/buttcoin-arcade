// The balance and per-table rounds share one storage write. Interactive hands
// are saved between decisions. A stale tab cannot settle a hand twice.
const Wallet = (() => {
  const key = "buttcoin-casino-v1";
  function fresh() {
    return { chips: 1000, rounds: {} };
  }
  function commit(state, id, version, action, value) {
    if (action === "refill") {
      state.chips = Math.max(1000, state.chips);
      return;
    }
    const prev = state.rounds[id];
    if ((prev?.version || 0) !== version)
      throw Error("Table updated. Check your hand and try again.");
    const R = CasinoRules;
    let next,
      cost = 0;
    if (action === "deal") {
      if (prev?.active) throw Error("Finish the current hand first.");
      if (id === "poker") {
        next = R.poker(!prev?.button, state.chips);
        cost = next.bet;
      } else if (id === "roulette") {
        next = R.roulette(value, prev?.history);
        cost = next.bet;
      } else {
        cost = value;
        if (!Number.isSafeInteger(cost) || cost < 1 || cost > state.chips)
          throw Error("Choose an affordable bet.");
        next = { slots: R.slots, blackjack: R.blackjack }[id](cost);
      }
    } else {
      if (!prev?.active) throw Error("Deal a new hand first.");
      next = { ...prev };
      if (id === "blackjack") cost = R.playBJ(next, action, state.chips);
      else if (id === "poker") cost = R.playPoker(next, action, state.chips);
      else throw Error("Invalid move.");
    }
    if (cost > state.chips || next.bet <= 0)
      throw Error("Lower your bet or refill your chips.");
    const balance = state.chips - cost + (next.active ? 0 : next.paid);
    if (!Number.isSafeInteger(balance * 2) || balance < 0)
      throw Error("Invalid balance.");
    // History is committed with the round, even if the animation is interrupted.
    if (!next.active && next.paid > next.bet) {
      state.wins ??= {};
      const history = (state.wins[id] ??= []);
      history.unshift({ score: next.paid - next.bet, at: Date.now() });
      history.length = Math.min(10, history.length);
    }
    state.chips = balance;
    state.rounds[id] = { ...next, version: version + 1 };
  }
  function read() {
    const value = ArcadeStore.getItem(key);
    const state = value ? JSON.parse(value) : fresh();
    // Remove the retired draw game, returning only unresolved stakes.
    const old = state.rounds.poker;
    if (old?.held) {
      if (old.active) state.chips += old.bet;
      delete state.rounds.poker;
    }
    return state;
  }
  async function update(...args) {
    function write() {
      const state = read();
      commit(state, ...args);
      ArcadeStore.setItem(key, JSON.stringify(state));
      return state;
    }
    return navigator.locks ? navigator.locks.request(key, write) : write();
  }
  return { key, fresh, read, commit, update };
})();

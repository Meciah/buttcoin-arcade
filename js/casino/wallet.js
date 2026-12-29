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
      if (id === "roulette") {
        next = R.roulette(value, prev?.history);
        cost = next.bet;
      } else {
        cost = value;
        if (
          !Number.isSafeInteger(cost) ||
          cost < 1 ||
          cost > state.chips ||
          (id === "poker" && cost > 5)
        )
          throw Error("Choose an affordable bet.");
        next = { slots: R.slots, blackjack: R.blackjack, poker: R.poker }[id](
          cost,
        );
      }
    } else {
      if (!prev?.active) throw Error("Deal a new hand first.");
      next = { ...prev };
      if (id === "blackjack") cost = R.playBJ(next, action, state.chips);
      else if (id === "poker" && action === "draw") R.draw(next);
      else if (
        id === "poker" &&
        action === "hold" &&
        Number.isInteger(value) &&
        value >= 0 &&
        value < 5
      )
        next.held[value] = !next.held[value];
      else throw Error("Invalid move.");
    }
    if (cost > state.chips || next.bet <= 0)
      throw Error("Lower your bet or refill your chips.");
    const balance = state.chips - cost + (next.active ? 0 : next.paid);
    if (!Number.isSafeInteger(balance * 2) || balance < 0)
      throw Error("Invalid balance.");
    state.chips = balance;
    state.rounds[id] = { ...next, version: version + 1 };
  }
  function read() {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fresh();
  }
  async function update(...args) {
    function write() {
      const state = read();
      commit(state, ...args);
      localStorage.setItem(key, JSON.stringify(state));
      return state;
    }
    return navigator.locks ? navigator.locks.request(key, write) : write();
  }
  return { key, fresh, read, commit, update };
})();

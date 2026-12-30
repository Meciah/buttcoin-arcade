// The balance and per-table rounds share one storage write. Interactive hands
// are saved between decisions. A stale tab cannot settle a hand twice.
const Wallet = (() => {
  const key = "buttcoin-casino-v1";
  const start = 1000;
  // Stakes in open hands belong to the stack until those hands settle.
  function stack(state) {
    return Object.values(state.rounds).reduce(
      (sum, r) => sum + (r.active ? r.bet : 0),
      state.chips,
    );
  }
  function fresh() {
    return { chips: start, rounds: {} };
  }
  function commit(state, id, version, action, value) {
    if (action === "refill") {
      state.chips += Math.max(0, start - stack(state));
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
        next = R.poker(!prev?.button, state.chips, undefined, undefined, value);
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
    state.chips = balance;
    state.rounds[id] = { ...next, version: version + 1 };
    // History is committed with the round, even if the animation is interrupted.
    if (!next.active && next.paid > next.bet) {
      state.wins ??= {};
      const history = (state.wins[id] ??= []);
      const at = Date.now();
      history.unshift({ score: next.paid - next.bet, at });
      history.length = Math.min(10, history.length);
      const score = stack(state);
      if (score > (state.peaks?.[0]?.score ?? start)) {
        const peaks = (state.peaks ??= []);
        peaks.unshift({ score, at, table: id });
        peaks.length = Math.min(10, peaks.length);
      }
    }
  }
  function read() {
    const value = ArcadeStore.getItem(key);
    const state = value ? JSON.parse(value) : fresh();
    // A pre-reset peak must not block a new qualifying stack.
    if (state.peaks) state.peaks = state.peaks.filter(Rankings.eligible);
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
  return { key, start, stack, fresh, read, commit, update };
})();

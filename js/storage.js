// Keep playing with tab storage, then page memory, when persistent writes fail.
const ArcadeStore = (() => {
  const memory = new Map();
  const layers = ["localStorage", "sessionStorage"];
  let index = 0;
  function access(method, key, value) {
    while (index < layers.length) {
      try {
        const store = window[layers[index]];
        if (method === "getItem") return store.getItem(key);
        store.setItem(key, value);
        return;
      } catch {
        index++;
      }
    }
    if (method === "getItem") return memory.get(key) ?? null;
    memory.set(key, String(value));
  }
  return {
    getItem(key) {
      return access("getItem", key);
    },
    setItem(key, value) {
      access("setItem", key, value);
    },
    get temporary() {
      return index > 0;
    },
  };
})();

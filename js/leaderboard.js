(() => {
  const NAME_KEY = "buttcoin-arcade-name";
  const ID_KEY = "buttcoin-arcade-chat-id";
  const LOCAL_KEY = "buttcoin-arcade-flappy";
  const BEST_KEY = "buttcoin-arcade-best";
  const CACHE_KEY = "buttcoin-arcade-board-flappy";
  const TOPIC_PREFIX = "buttcoin-arcade/v1/board/flappy/";
  const TOPIC_WILD = TOPIC_PREFIX + "+";
  const BROKERS = [
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
  ];
  const MAX_SCORE = 9999;
  const LOCAL_LIMIT = 10;
  const BOARD_LIMIT = 20;

  const community = new Map();
  const listeners = new Set();
  let client = null;
  let brokerIndex = 0;
  let live = false;
  let statusText = "Leaderboard offline";
  let connecting = false;

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function getId() {
    const existing = localStorage.getItem(ID_KEY);
    if (existing) return existing;
    const id = `butt-${Math.random().toString(16).slice(2, 10)}`;
    localStorage.setItem(ID_KEY, id);
    return id;
  }

  function cleanName(raw) {
    const fallback = "BUTTCOINER";
    const value = String(raw || "").trim().slice(0, 16) || fallback;
    if (!window.ButtFilter) return value;
    const result = window.ButtFilter.check(value, { max: 16 });
    return result.ok ? result.value : fallback;
  }

  function getName() {
    return cleanName(localStorage.getItem(NAME_KEY) || "BUTTCOINER");
  }

  function setName(raw) {
    const name = cleanName(raw);
    localStorage.setItem(NAME_KEY, name);
    const best = personalBest();
    if (best) publishBest(best);
    emit();
    return name;
  }

  function medal(score) {
    if (score >= 100) return "PEACH";
    if (score >= 50) return "GOLD";
    if (score >= 25) return "SILVER";
    if (score >= 10) return "BRONZE";
    return "—";
  }

  function loadLocal() {
    try {
      const rows = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
      return Array.isArray(rows) ? rows.filter(validLocalRow) : [];
    } catch {
      return [];
    }
  }

  function validLocalRow(row) {
    return row && typeof row.name === "string" && Number.isInteger(row.score) && row.score > 0;
  }

  function saveLocalRun(score) {
    if (!Number.isInteger(score) || score <= 0) return loadLocal();
    const rows = loadLocal();
    rows.push({ name: getName(), score, at: Date.now() });
    rows.sort((a, b) => b.score - a.score || a.at - b.at);
    const next = rows.slice(0, LOCAL_LIMIT);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
    localStorage.setItem(BEST_KEY, String(Math.max(score, Number(localStorage.getItem(BEST_KEY) || 0), next[0]?.score || 0)));
    return next;
  }

  function personalBest() {
    const local = loadLocal()[0]?.score || 0;
    const stored = Number(localStorage.getItem(BEST_KEY) || 0);
    const mine = community.get(getId())?.score || 0;
    return Math.max(local, stored, mine);
  }

  function validScore(score) {
    return Number.isInteger(score) && score > 0 && score <= MAX_SCORE;
  }

  function validId(id) {
    return typeof id === "string" && /^[a-zA-Z0-9_-]{4,40}$/.test(id);
  }

  function normalizeEntry(raw, topicId) {
    if (!raw || typeof raw !== "object") return null;
    const id = validId(raw.id) ? raw.id : topicId;
    if (!validId(id) || (topicId && id !== topicId)) return null;
    const score = Number(raw.score);
    if (!validScore(score)) return null;
    const name = cleanName(raw.name);
    const at = Number(raw.at) || Date.now();
    return { id, name, score, at, game: "flappy" };
  }

  function better(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (b.score !== a.score) return b.score > a.score ? b : a;
    return b.at < a.at ? b : a;
  }

  function mergeEntry(entry) {
    if (!entry) return;
    community.set(entry.id, better(community.get(entry.id), entry));
  }

  function rankedCommunity() {
    return [...community.values()]
      .sort((a, b) => b.score - a.score || a.at - b.at)
      .slice(0, BOARD_LIMIT);
  }

  function cacheCommunity() {
    localStorage.setItem(CACHE_KEY, JSON.stringify(rankedCommunity()));
  }

  function loadCache() {
    try {
      const rows = JSON.parse(localStorage.getItem(CACHE_KEY) || "[]");
      if (!Array.isArray(rows)) return;
      rows.forEach((row) => mergeEntry(normalizeEntry(row)));
    } catch {
      /* ignore bad cache */
    }
  }

  function rankFor(id, rows = rankedCommunity()) {
    const index = rows.findIndex((row) => row.id === id);
    return index >= 0 ? index + 1 : 0;
  }

  function setStatus(text) {
    statusText = text;
    document.querySelectorAll("[data-board-status]").forEach((el) => {
      el.textContent = text;
    });
  }

  function emit() {
    cacheCommunity();
    const snapshot = {
      community: rankedCommunity(),
      local: loadLocal(),
      live,
      status: statusText,
      best: personalBest(),
      rank: rankFor(getId()),
      name: getName(),
    };
    listeners.forEach((fn) => fn(snapshot));
    renderAll(snapshot);
  }

  function renderList(el, rows, { empty, showMedal = true } = {}) {
    if (!el) return;
    if (!rows.length) {
      el.innerHTML = `<li class="score-empty">${escapeHtml(empty || "No scores yet. Insert a coin.")}</li>`;
      return;
    }
    el.innerHTML = rows
      .map((row, i) => {
        const mine = row.id && row.id === getId() ? " mine" : "";
        const medalText = showMedal ? `<span class="score-medal">${medal(row.score)}</span>` : "";
        return `<li class="rank-${Math.min(i + 1, 4)}${mine}"><span class="score-rank">${i + 1}</span><span class="score-name">${escapeHtml(row.name)}</span>${medalText}<span class="score-pts">${row.score}</span></li>`;
      })
      .join("");
  }

  function renderAll(snapshot = null) {
    const data = snapshot || {
      community: rankedCommunity(),
      local: loadLocal(),
      best: personalBest(),
      rank: rankFor(getId()),
    };
    document.querySelectorAll("[data-board='community']").forEach((el) => {
      renderList(el, data.community, { empty: "No community scores yet. Play a run to take the top slot." });
    });
    document.querySelectorAll("[data-board='local']").forEach((el) => {
      renderList(el, data.local, { empty: "No local runs yet. Insert a coin.", showMedal: true });
    });
    document.querySelectorAll("[data-board-best]").forEach((el) => {
      el.textContent = String(data.best || 0);
    });
    document.querySelectorAll("[data-board-rank]").forEach((el) => {
      el.textContent = data.rank ? `#${data.rank}` : "—";
    });
    document.querySelectorAll("[data-board-name]").forEach((el) => {
      if (el !== document.activeElement) el.value = getName();
    });
  }

  function publishBest(score) {
    if (!client || !live || !validScore(score)) return false;
    const previous = community.get(getId());
    const payload = {
      v: 1,
      id: getId(),
      name: getName(),
      score,
      at: previous && previous.score === score ? previous.at : Date.now(),
      game: "flappy",
    };
    mergeEntry(payload);
    client.publish(TOPIC_PREFIX + payload.id, JSON.stringify(payload), { qos: 1, retain: true });
    emit();
    return true;
  }

  function recordRun(score) {
    const local = saveLocalRun(score);
    const best = Math.max(personalBest(), score);
    const posted = publishBest(best);
    if (!posted && validScore(best)) {
      mergeEntry({
        id: getId(),
        name: getName(),
        score: best,
        at: Date.now(),
        game: "flappy",
      });
      emit();
    } else {
      emit();
    }
    return {
      local,
      best,
      posted,
      rank: rankFor(getId()),
      live,
    };
  }

  function handleMessage(topic, raw) {
    const topicId = String(topic || "").startsWith(TOPIC_PREFIX)
      ? String(topic).slice(TOPIC_PREFIX.length)
      : "";
    let data;
    try { data = JSON.parse(raw); } catch { return; }
    const entry = normalizeEntry(data, topicId);
    if (!entry) return;
    mergeEntry(entry);
    emit();
  }

  function connect() {
    if (connecting || live) return;
    if (!window.mqtt) {
      setStatus("Live board unavailable. Showing saved scores.");
      emit();
      return;
    }
    connecting = true;
    const url = BROKERS[brokerIndex % BROKERS.length];
    setStatus("Connecting leaderboard…");
    client = window.mqtt.connect(url, {
      clientId: `${getId()}-board-${Math.random().toString(16).slice(2, 6)}`,
      clean: true,
      reconnectPeriod: 4000,
      connectTimeout: 8000,
    });

    client.on("connect", () => {
      connecting = false;
      live = true;
      setStatus("Live community leaderboard");
      client.subscribe(TOPIC_WILD);
      const best = personalBest();
      if (best) publishBest(best);
      else emit();
    });

    client.on("message", (topic, payload) => handleMessage(topic, payload.toString()));

    client.on("close", () => {
      live = false;
      connecting = false;
      setStatus("Leaderboard reconnecting…");
    });

    client.on("error", () => {
      live = false;
      connecting = false;
      brokerIndex += 1;
      setStatus("Leaderboard hiccup. Trying another route…");
    });
  }

  function bindNameInputs() {
    document.querySelectorAll("[data-board-name]").forEach((input) => {
      input.value = getName();
      input.addEventListener("change", () => {
        input.value = setName(input.value);
      });
    });
  }

  loadCache();
  bindNameInputs();
  renderAll();
  if (document.querySelector("[data-board], [data-board-live], #game")) connect();

  window.ButtBoard = {
    getId,
    getName,
    setName,
    medal,
    loadLocal,
    personalBest,
    rankedCommunity,
    rankFor,
    recordRun,
    connect,
    onUpdate(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})();

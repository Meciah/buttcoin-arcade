(() => {
  const log = document.getElementById("chatLog");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const nameInput = document.getElementById("chatName");
  const statusEl = document.getElementById("chatStatus");
  const errorEl = document.getElementById("chatError");
  const onlineEl = document.getElementById("chatOnline");
  if (!log || !form || !window.ButtFilter) return;

  const NAME_KEY = "buttcoin-arcade-name";
  const ID_KEY = "buttcoin-arcade-chat-id";
  const TOPIC = "buttcoin-arcade/v1/lobby";
  const BROKERS = [
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
  ];

  const clientId = ArcadeStore.getItem(ID_KEY) || `butt-${Math.random().toString(16).slice(2, 10)}`;
  ArcadeStore.setItem(ID_KEY, clientId);

  const seen = new Set();
  let client = null;
  let brokerIndex = 0;
  let lastSent = 0;
  let live = false;

  nameInput.value = ArcadeStore.getItem(NAME_KEY) || "";

  function setStatus(text) {
    statusEl.textContent = text;
  }

  function showError(text) {
    errorEl.hidden = !text;
    errorEl.textContent = text || "";
  }

  function cleanName(raw) {
    const fallback = "BUTTCOINER";
    const value = String(raw || "").trim().slice(0, 16) || fallback;
    const result = window.ButtFilter.check(value, { max: 16 });
    return result.ok ? result.value : fallback;
  }

  function addMessage({ name, text, self = false, system = false, at = Date.now() }) {
    const row = document.createElement("article");
    row.className = `chat-msg${self ? " self" : ""}${system ? " system" : ""}`;
    const time = new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (system) {
      row.innerHTML = `<p>${escapeHtml(text)}</p>`;
    } else {
      row.innerHTML = `<header><strong>${escapeHtml(name)}</strong><span class="mono">${time}</span></header><p>${escapeHtml(text)}</p>`;
    }
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function publish(payload) {
    if (!client || !live) return false;
    client.publish(TOPIC, JSON.stringify(payload), { qos: 0 });
    return true;
  }

  function handlePayload(raw) {
    let data;
    try { data = JSON.parse(raw); } catch { return; }
    if (!data || data.id === clientId) return;
    if (data.mid) {
      if (seen.has(data.mid)) return;
      seen.add(data.mid);
    }
    if (data.type === "join") {
      addMessage({ system: true, text: `${cleanName(data.name)} joined the lobby` });
      return;
    }
    if (data.type !== "chat") return;
    const nameCheck = window.ButtFilter.check(cleanName(data.name), { max: 16 });
    const textCheck = window.ButtFilter.check(data.text, { max: 180 });
    if (!nameCheck.ok || !textCheck.ok) return;
    addMessage({ name: nameCheck.value, text: textCheck.value, at: data.at || Date.now() });
  }

  function connect() {
    if (!window.mqtt) {
      onlineEl.textContent = "Offline";
      setStatus("Offline. Messages stay on this page.");
      return;
    }
    const url = BROKERS[brokerIndex % BROKERS.length];
    setStatus("Connecting to lobby…");
    client = window.mqtt.connect(url, {
      clientId: `${clientId}-${Math.random().toString(16).slice(2, 6)}`,
      clean: true,
      reconnectPeriod: 4000,
      connectTimeout: 8000,
    });

    client.on("connect", () => {
      live = true;
      setStatus("Live lobby connected");
      onlineEl.textContent = "Live";
      client.subscribe(TOPIC);
      publish({ type: "join", id: clientId, name: cleanName(nameInput.value), at: Date.now() });
      addMessage({ system: true, text: "Connected. Keep it friendly." });
    });

    client.on("message", (_topic, payload) => handlePayload(payload.toString()));

    client.on("close", () => {
      live = false;
      onlineEl.textContent = "Offline";
      setStatus("Reconnecting…");
    });

    client.on("error", () => {
      live = false;
      brokerIndex += 1;
      setStatus("Broker hiccup. Trying another route…");
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    showError("");
    const name = cleanName(nameInput.value);
    nameInput.value = name;
    ArcadeStore.setItem(NAME_KEY, name);

    const nameCheck = window.ButtFilter.check(name, { max: 16 });
    if (!nameCheck.ok) {
      showError("Pick a cleaner display name.");
      return;
    }

    const result = window.ButtFilter.check(input.value, { max: 180 });
    if (!result.ok) {
      showError(result.reason);
      input.value = "";
      return;
    }

    const now = Date.now();
    if (now - lastSent < 1200) {
      showError("Slow down a second.");
      return;
    }
    lastSent = now;

    const payload = {
      type: "chat",
      id: clientId,
      mid: `${clientId}-${now}`,
      name,
      text: result.value,
      at: now,
    };
    addMessage({ name, text: result.value, self: true, at: now });
    if (!publish(payload)) {
      addMessage({ system: true, text: "Lobby is offline, so this message stayed on your screen only." });
    }
    input.value = "";
    input.focus();
  });

  nameInput.addEventListener("change", () => {
    nameInput.value = cleanName(nameInput.value);
    ArcadeStore.setItem(NAME_KEY, nameInput.value);
  });

  addMessage({ system: true, text: "Welcome to the Buttcoin Arcade lobby." });
  loadBroker(connect);
})();

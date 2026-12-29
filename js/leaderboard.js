(() => {
  const player = ArcadePlayer,
    { boards } = Rankings;
  const picker = document.querySelector("#ranking");
  const link = document.querySelector("[data-board-link]");
  let current,
    client,
    live = false,
    frame;
  const topic = () => "buttcoin-arcade/v1/board/" + current.board.slug + "/";
  const setStatus = (text) => {
    if (picker)
      document.querySelector("[data-board-status]").textContent = text;
  };
  function medal(score) {
    if (score >= 100) return "PEACH";
    if (score >= 50) return "GOLD";
    if (score >= 25) return "SILVER";
    if (score >= 10) return "BRONZE";
    return "—";
  }
  function list(which, rows) {
    const el = document.querySelector('[data-board="' + which + '"]');
    el.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.textContent =
        which === "community"
          ? "No scores here yet. Take the first spot!"
          : "No results on this device yet.";
      el.append(empty);
      return;
    }
    let rank;
    rows.forEach((r, i) => {
      if (r.score !== rows[i - 1]?.score) rank = i + 1;
      const li = document.createElement("li");
      const mine = which === "community" && r.id === player.id;
      const duplicate =
        which === "community" &&
        rows.some(
          (s) => s.id !== r.id && s.name.toLowerCase() === r.name.toLowerCase(),
        );
      if (mine) li.className = "mine";
      const name =
        r.name +
        (duplicate ? " · " + r.id.slice(-6) : "") +
        (mine ? " (you)" : "");
      for (const [cls, value] of [
        ["rank", "#" + rank],
        ["name", name],
        ...(current.board.slug === "flappy" ? [["medal", medal(r.score)]] : []),
        ["pts", current.format(r.score)],
      ]) {
        const span = document.createElement("span");
        span.className = "score-" + cls;
        span.textContent = value;
        li.append(span);
      }
      el.append(li);
    });
  }
  function render() {
    if (!current) return;
    current.cache();
    if (!picker) return;
    const best = current.personalBest(),
      rank = current.rankFor(player.id);
    document.querySelector("[data-board-best]").textContent = best
      ? current.format(best)
      : "—";
    document.querySelector("[data-board-rank]").textContent = rank
      ? "#" + rank
      : "—";
    list("community", current.ranked());
    list("local", current.local());
  }
  function publish() {
    const mine = current?.sync();
    if (!live || !mine) return false;
    client.publish(topic() + player.id, JSON.stringify(mine), {
      qos: 1,
      retain: true,
    });
    return true;
  }
  function subscribe() {
    if (!live || !current) return;
    client.subscribe(topic() + "+");
    publish();
  }
  function select(board) {
    if (current && current.board === board) return;
    if (live && current) client.unsubscribe(topic() + "+");
    current = board ? Rankings.open(board) : null;
    if (link) {
      link.href = board ? "leaderboard.html#" + board.slug : "leaderboard.html";
      link.textContent = board
        ? "Leaderboard ↗"
        : "Two players unranked · Scores ↗";
    }
    if (!current) return;
    if (picker) {
      picker.value = board.slug;
      const play = document.querySelector("#play-ranked");
      play.href = board.url;
      play.textContent = "Play " + board.title;
      document.querySelector("#criterion").textContent = {
        points: "Highest score · Finish a game to rank.",
        time: "Fastest win · Times in minutes and seconds.",
        turns:
          "Fewest turns to beat the computer. A multi-jump counts as one turn.",
      }[board.type];
    }
    render();
    subscribe();
  }
  function recordRun(score) {
    if (!current || !score) return;
    const improved = current.record(score);
    const posted = improved && publish();
    render();
    return {
      best: current.personalBest(),
      rank: current.rankFor(player.id),
      local: current.local(),
      live,
      posted,
    };
  }
  window.ButtBoard = {
    getId: () => player.id,
    personalBest: () => current?.personalBest() || 0,
    rankFor: (id) => current?.rankFor(id) || 0,
    recordRun,
    selectMode: (id, index) =>
      select(
        id === "checkers" && index === 3
          ? null
          : boards.find((b) => b.slug === id),
      ),
  };
  if (picker) {
    for (const b of boards) picker.add(new Option(b.title, b.slug));
    const fromHash = () =>
      select(
        boards.find(
          (b) =>
            b.slug === location.hash.slice(1) ||
            b.legacy.includes(location.hash.slice(1)),
        ) || boards[0],
      );
    picker.onchange = () => {
      location.hash = picker.value;
    };
    window.addEventListener("hashchange", fromHash);
    fromHash();
  } else {
    const cabinet = document.querySelector(".machine");
    if (!cabinet.classList.contains("classic"))
      ButtBoard.selectMode(cabinet.id, 0);
  }
  window.addEventListener("playerchange", () => {
    publish();
    render();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && current) {
      current = Rankings.open(current.board);
      publish();
      render();
    }
  });
  loadBroker(() => {
    if (!window.mqtt) {
      setStatus("Offline · Showing saved scores");
      return;
    }
    client = mqtt.connect("wss://broker.hivemq.com:8884/mqtt", {
      clean: true,
      resubscribe: false,
      reconnectPeriod: 5000,
      connectTimeout: 8000,
    });
    client.on("connect", () => {
      live = true;
      subscribe();
      setStatus("Live community scores");
    });
    client.on("message", (path, bytes) => {
      if (!current || !path.startsWith(topic()) || bytes.length > 1024) return;
      let row;
      try {
        row = JSON.parse(bytes.toString());
      } catch {
        return;
      }
      if (!current.receive(row, path.slice(topic().length))) return;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = null;
          render();
        });
    });
    function offline() {
      live = false;
      setStatus("Offline · Showing saved scores");
    }
    client.on("error", offline);
    client.on("close", offline);
  });
})();

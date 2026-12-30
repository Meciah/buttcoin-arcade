(() => {
  const player = ArcadePlayer,
    { boards, tables, stack } = Rankings;
  const casinoBoards = [stack, ...tables];
  const winsDialog = document.querySelector("#wins");
  const wins = () => current?.board.type === "wins";
  const status = document.querySelector("[data-board-status]");
  const date = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const picker = document.querySelector("#ranking");
  const link = document.querySelector("[data-board-link]");
  let current,
    client,
    live = false,
    frame;
  const topic = () => "buttcoin-arcade/v1/board/" + current.board.slug + "/";
  const setStatus = (text) => {
    if (status) status.textContent = text;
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
      empty.textContent = wins()
        ? which === "community"
          ? "No wins to show yet."
          : "No wins saved on this device yet."
        : which === "community"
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
        ...(wins() || (current.board === stack && which === "local")
          ? []
          : [["rank", "#" + rank]]),
        ["name", name],
        ...(current.board.slug === "flappy" ? [["medal", medal(r.score)]] : []),
        ["pts", current.format(r.score)],
        ...(wins() || (current.board === stack && which === "local")
          ? [["date", date.format(r.at)]]
          : []),
      ]) {
        const span = document.createElement("span");
        span.className = "score-" + cls;
        span.textContent = value;
        li.append(span);
      }
      el.append(li);
    });
  }
  function celebrate() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !Element.prototype.animate || document.hidden) return;
    const host = document.fullscreenElement || document.body;
    for (let i = 0; i < 7; i++) {
      const coin = document.createElement("img");
      coin.src = "assets/img/logo-circle.png";
      coin.alt = "";
      coin.className = "recordCoin";
      coin.style.left = (12 + i * 12) + "%";
      host.append(coin);
      const fall = coin.animate([
        { transform: "translateY(-30px) rotate(0deg)", opacity: 0 },
        { opacity: 0.9, offset: 0.25 },
        { transform: "translateY(26vh) rotate(220deg)", opacity: 0 },
      ], { duration: 880, delay: (i * 79) % 260, fill: "both" });
      fall.onfinish = fall.oncancel = () => coin.remove();
    }
  }
  function setupCopy(button, entry, score) {
    const { board } = entry;
    const value = entry.format(score);
    const summary = {
      points: value + " points", time: value, turns: value,
      wins: value + " (play chips)", stack: value + " play chips",
    }[board.type];
    const text = board.title + " · " + summary +
      " 🍑 Can you beat me? https://buttcoiners.github.io/" + board.url;
    const label = button.id ? (board.type === "wins" ? "Copy latest win" : "Copy best") : "Copy";
    button.textContent = label;
    button.title = "Copy result to share";
    button.setAttribute("aria-label", "Copy " + board.title + " result to share");
    button.setAttribute("aria-live", "polite");
    button.onclick = async function copy() {
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const field = document.createElement("textarea");
        field.value = text;
        field.style.cssText = "position:fixed;left:-9999px;top:0";
        button.parentElement.append(field);
        field.select();
        try { ok = document.execCommand("copy"); } catch {}
        field.remove();
        button.focus({ preventScroll: true });
      }
      if (button.onclick !== copy) return;
      button.textContent = ok ? "Copied!" : "Retry";
      setTimeout(() => {
        if (button.onclick === copy) button.textContent = label;
      }, 1600);
    };
  }
  function render() {
    if (!current) return;
    current.cache();
    if (postButton) {
      const best = current.personalBest();
      postButton.disabled = !best;
      if (best)
        postButton.textContent = "Post my best · " + current.format(best);
    }
    if (winsDialog) {
      list("community", current.ranked().slice(0, 5));
      list("local", current.local().slice(0, 3));
    }
    if (!picker) return;
    const best = current.personalBest(),
      rank = current.rankFor(player.id);
    const copy = document.querySelector("#copy-best");
    copy.hidden = !best;
    if (best && copy.dataset.result !== current.board.slug + ":" + best) {
      copy.dataset.result = current.board.slug + ":" + best;
      setupCopy(copy, current, best);
    }
    document.querySelector("[data-board-best]").textContent = best
      ? current.format(best)
      : "—";
    document.querySelector("[data-board-rank]").textContent = rank
      ? "#" + rank
      : "—";
    list("community", current.ranked());
    list("local", current.local());
  }
  // Keep one pending revision per game. Reload the actual best from history
  // on retry, so older submissions cannot overwrite a newer result or name.
  const allBoards = [...boards, ...casinoBoards];
  const pendingKey = (slug) => "buttcoin-pending-" + slug;
  let retryTimer, delay = 5000;
  function scheduleRetry() {
    if (retryTimer || !live) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      retryPending();
    }, delay);
    delay = Math.min(60000, delay * 2);
  }
  function retryPending(skipCurrent = false) {
    if (!live) return;
    for (const board of allBoards) {
      if (skipCurrent && (board === current?.board || (wins() && board === stack)))
        continue;
      const key = pendingKey(board.slug);
      if (!ArcadeStore.getItem(key)) continue;
      const mine = Rankings.open(board).sync();
      if (mine) send(mine);
      else ArcadeStore.setItem(key, "");
    }
  }
  function send(mine, ack) {
    if (!mine) return false;
    const key = pendingKey(mine.game);
    const payload = JSON.stringify(mine);
    ArcadeStore.setItem(key, payload);
    if (!live) return false;
    function complete(error) {
      if (ArcadeStore.getItem(key) !== payload) return;
      if (error) scheduleRetry();
      else {
        ArcadeStore.setItem(key, "");
        delay = 5000;
      }
      ack?.(error);
    }
    try {
      client.publish(
        "buttcoin-arcade/v1/board/" + mine.game + "/" + player.id,
        payload, { qos: 1, retain: true }, complete,
      );
      if (ArcadeStore.getItem(key)) scheduleRetry();
      return true;
    } catch (error) {
      complete(error);
      return false;
    }
  }
  function publish(ack) {
    return send(current?.sync(), ack);
  }
  function publishPeak() {
    if (wins()) send(Rankings.open(stack).sync());
  }
  function subscribe() {
    if (!live || !current) return;
    client.subscribe(topic() + "+");
    publishPeak();
    publish();
  }
  function select(board) {
    if (current && current.board === board) return;
    if (live && current) client.unsubscribe(topic() + "+");
    current = board ? Rankings.open(board) : null;
    if (link) {
      link.href = board ? "leaderboard.html#" + board.slug : "leaderboard.html";
      link.textContent = wins()
        ? "All recent wins ↗"
        : board
          ? "Leaderboard ↗"
          : "Two players unranked · Scores ↗";
    }
    if (postButton) {
      postButton.hidden = !board;
      postNote.textContent = !board
        ? ""
        : board.type === "points"
          ? "Finish with points to post your best automatically."
          : board.type === "turns"
            ? "Beat the computer to post your fewest turns automatically."
            : "Win to post your fastest time automatically.";
    }
    if (!current) return;
    if (picker) {
      const peak = board === stack;
      const casino = peak || wins();
      picker.replaceChildren();
      for (const b of casino ? casinoBoards : boards)
        picker.add(new Option(b.title, b.slug));
      document
        .querySelector(".board-shell")
        .classList.toggle("show-wins", wins());
      document
        .querySelector(".board-shell")
        .classList.toggle("show-stacks", peak);
      document.querySelector(".board-intro .pixel").textContent = casino
        ? "★ FREE CHIPS ★"
        : "★ HIGH SCORES ★";
      document.querySelector(".board-intro h1").innerHTML = peak
        ? 'Biggest <span class="red">stacks</span>'
        : casino
          ? 'Recent <span class="red">wins</span>'
          : 'Leader<span class="red">board</span>';
      document.querySelector("#community-heading").textContent = peak
        ? "Casino top 20"
        : casino
          ? "Community wins"
          : "Community top 20";
      document.querySelector("#local-heading").textContent = peak
        ? "Your stack records"
        : casino
          ? "Your last 10 wins"
          : "Your best 10";
      document.querySelector("#board-rule").textContent = peak
        ? "Highest stack per player across all four tables. Refills never set records."
        : casino
          ? "Latest win per player, newest first."
          : "One best per player across all modes. Ties share a rank.";
      document.querySelectorAll(".board-tabs a").forEach((a, i) => {
        if (Boolean(i) === casino) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
      picker.value = board.slug;
      const play = document.querySelector("#play-ranked");
      play.href = board.url;
      play.textContent = peak ? "Choose a casino game" : "Play " + board.title;
      document.querySelector("#criterion").textContent = {
        stack:
          "Start with 1,000 free chips. Win at any table to set a record above 1,000.",
        wins: "Free chips gained after subtracting the bet. No cash value.",
        points: "Finish with points. Your best posts automatically.",
        time: "Your fastest win posts automatically (minutes and seconds).",
        turns:
          "Fewest turns to beat the computer. A multi-jump counts as one turn.",
      }[board.type];
    }
    render();
    subscribe();
  }
  function recordRun(score) {
    if (!current || !score || wins()) return;
    const improved = current.record(score);
    const posted = improved && publish();
    if (improved) celebrate();
    render();
    return {
      improved,
      best: current.personalBest(),
      rank: current.rankFor(player.id),
      local: current.local(),
      live,
      posted,
    };
  }
  const postButton =
    link && !winsDialog ? document.createElement("button") : null;
  const postNote = document.createElement("p");
  if (postButton) {
    postNote.setAttribute("role", "status");
    postButton.textContent = "Post my best";
    postButton.className = "postBest";
    link.before(postNote, postButton);
    postButton.onclick = () => {
      const best = current?.personalBest();
      if (!best || !current) return;
      const board = current;
      const summary = player.name() + " · " + current.format(best);
      postNote.textContent = "Sending " + summary + "…";
      if (
        !publish((error) => {
          if (current === board)
            postNote.textContent = error
              ? "Saved on this device. Try again later."
              : "Posted " + summary + ".";
        })
      )
        postNote.textContent =
          "Saved on this device. Your best will post when this board reconnects.";
    };
  }
  window.ButtBoard = {
    shareWin(newPeak) {
      if (wins()) {
        if (newPeak) {
          celebrate();
          publishPeak();
        }
        publish();
        render();
      }
    },
    quip(improved, success) {
      const lines = improved
        ? ["New best! HODL tight.", "New best! To the moon!", "New best! In Butt We Trust."]
        : success
          ? ["Proof of peach.", "Diamond cheeks!", "In Butt We Trust."]
          : ["Rugged again!", "Buttcoin fixes this.", "Buy the dip. Try again."];
      return lines[Math.floor(Math.random() * lines.length)];
    },
    addLink(container, score) {
      if (!current || container.querySelector(".resultBoard")) return;
      const a = document.createElement("a");
      a.className = "resultBoard";
      a.href = "leaderboard.html#" + current.board.slug;
      a.textContent = "Leaderboard";
      container.append(a);
      if (score > 0) {
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "copyScore";
        setupCopy(copy, current, score);
        container.append(copy);
      }
    },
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
    const fromHash = () =>
      select(
        [...boards, ...casinoBoards].find(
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
    if (winsDialog) {
      select(tables.find((b) => b.slug === cabinet.id));
      winsDialog.querySelector(".winsHeader button").onclick = () =>
        winsDialog.close();
      document.querySelector("#winsBtn").onclick = () => {
        render();
        winsDialog.showModal();
        winsDialog.scrollTop = 0;
      };
    } else if (!cabinet.classList.contains("classic"))
      ButtBoard.selectMode(cabinet.id, 0);
  }
  window.addEventListener("storage", (event) => {
    if (!current) return;
    const key = wins() || current.board === stack
      ? Wallet.key : "buttcoin-arcade-" + current.board.slug;
    if (event.key !== key) return;
    current.sync();
    render();
    window.dispatchEvent(new Event("bestchange"));
  });
  window.addEventListener("playerchange", () => {
    publishPeak();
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
  let loading = false;
  function connect() {
    if (client || loading) return;
    loading = true;
    loadBroker(startBroker);
  }
  window.addEventListener("online", connect);
  connect();
  function startBroker() {
    loading = false;
    if (!window.mqtt) {
      setStatus("Offline · Showing saved results");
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
      retryPending(true);
      setStatus("Live community results");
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
      setStatus("Offline · Showing saved results");
    }
    client.on("error", offline);
    client.on("close", offline);
  }
})();

// The slug is shared by links, local history and the retained MQTT topic.
const Rankings = (() => {
  const games = [
    ["flappy", "Flappy Butt", "points"],
    ["pinball", "Butt Pinball", "points"],
    ["breaker", "Butt Breaker", "points"],
    ["invaders", "Butt Invaders", "points"],
    ["solitaire", "Butt Solitaire", "time", ["Draw one", "Draw three"]],
    [
      "minesweeper",
      "Butt Minesweeper",
      "time",
      ["Beginner", "Intermediate", "Expert"],
    ],
    ["mahjong", "Butt Mahjong", "time"],
    ["checkers", "Butt Checkers", "turns", ["Easy", "Medium", "Hard"]],
  ];
  const boards = games.flatMap(([game, title, type, modes]) =>
    (modes || [""]).map((mode, i) => ({
      game,
      type,
      title,
      slug: mode ? game + "-" + i : game,
      label: title + (mode ? " · " + mode : ""),
      url: game + ".html" + (mode ? "?mode=" + i : ""),
    })),
  );
  function read(key) {
    try {
      const rows = JSON.parse(ArcadeStore.getItem(key));
      if (Array.isArray(rows)) return rows;
    } catch {}
    return [];
  }
  function open(board) {
    const { slug, type } = board,
      player = ArcadePlayer;
    const localKey = "buttcoin-arcade-" + slug,
      cacheKey = "buttcoin-arcade-board-" + slug,
      bestKey = "buttcoin-arcade-best";
    const valid = (n) =>
      Number.isSafeInteger(n) &&
      n > 0 &&
      n <= (slug === "flappy" ? 9999 : 999999999);
    const compare = (a, b) =>
      (type === "points" ? b.score - a.score : a.score - b.score) ||
      a.at - b.at ||
      a.id.localeCompare(b.id);
    const format = (n) =>
      type === "time"
        ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0")
        : n.toLocaleString("en-US") +
          (type === "turns" ? (n === 1 ? " turn" : " turns") : "");
    const community = new Map();
    const local = () =>
      read(localKey)
        .filter((r) => valid(r?.score) && Number.isSafeInteger(r.at))
        .map((r) => ({
          id: player.id,
          score: r.score,
          at: r.at,
          name: player.clean(r.name) || player.alias(player.id),
        }))
        .sort(compare)
        .slice(0, 10);
    function personalBest() {
      const legacy =
        slug === "flappy" ? Number(ArcadeStore.getItem(bestKey)) : 0;
      const top = local()[0]?.score || 0;
      return valid(legacy) ? Math.max(legacy, top) : top;
    }
    function record(score) {
      if (!valid(score)) return false;
      const before = personalBest();
      const rows = local();
      rows.push({ name: player.name(), id: player.id, score, at: Date.now() });
      ArcadeStore.setItem(
        localKey,
        JSON.stringify(rows.sort(compare).slice(0, 10)),
      );
      if (slug === "flappy")
        ArcadeStore.setItem(bestKey, Math.max(score, before));
      return before !== personalBest();
    }
    function receive(row, id) {
      if (
        !player.validId(id) ||
        id === player.id ||
        row?.id !== id ||
        row.game !== slug ||
        !valid(row.score) ||
        !Number.isSafeInteger(row.at) ||
        row.at <= 0
      )
        return false;
      const name = player.clean(row.name) || player.alias(id);
      const next = { game: slug, id, name, score: row.score, at: row.at };
      const old = community.get(id);
      if (old && compare(next, old) > 0) return false;
      community.set(id, next);
      return true;
    }
    for (const row of read(cacheKey)) receive(row, row?.id);
    function sync() {
      const score = personalBest();
      if (!score) return;
      const at =
        local()[0]?.score === score
          ? local()[0].at
          : community.get(player.id)?.at || Date.now();
      const mine = {
        v: 1,
        id: player.id,
        name: player.name(),
        game: slug,
        score,
        at,
      };
      community.set(player.id, mine);
      return mine;
    }
    sync();
    const ranked = () =>
      Array.from(community.values()).sort(compare).slice(0, 20);
    const rankFor = (id) => {
      const score = community.get(id)?.score;
      return score ? ranked().findIndex((r) => r.score === score) + 1 : 0;
    };
    function cache() {
      ArcadeStore.setItem(cacheKey, JSON.stringify(ranked()));
    }
    return {
      board,
      format,
      local,
      personalBest,
      record,
      receive,
      sync,
      ranked,
      rankFor,
      cache,
    };
  }
  return { boards, open };
})();

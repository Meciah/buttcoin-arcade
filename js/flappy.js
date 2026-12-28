(() => {
  const canvas = document.getElementById("game");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const SCORE_KEY = "buttcoin-arcade-flappy";
  const NAME_KEY = "buttcoin-arcade-name";
  const TYPES = ["candle", "rug", "trap", "anon"];

  const sprites = {
    down: loadImage("assets/img/flappy-butt-down.png?v=9"),
    mid: loadImage("assets/img/flappy-butt-mid.png?v=9"),
    up: loadImage("assets/img/flappy-butt-up.png?v=9"),
  };

  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  const state = {
    mode: "ready",
    birdY: H * 0.42,
    birdV: 0,
    birdRot: 0,
    wingTime: 0,
    flapBoost: 0,
    obstacles: [],
    floorX: 0,
    score: 0,
    best: window.ButtBoard ? window.ButtBoard.personalBest() : bestScore(),
    spawn: 0,
    spawned: 0,
    muted: localStorage.getItem("buttcoin-arcade-mute") === "1",
    paused: false,
    last: 0,
  };

  const GRAVITY = 1450;
  const FLAP = -430;
  const GAP = 172;
  const SPEED = 168;
  const FLOOR = 78;
  const BIRD_X = 112;
  const BIRD_R = 28;

  function loadImage(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  function bestScore() {
    try {
      const rows = JSON.parse(localStorage.getItem(SCORE_KEY) || "[]");
      return rows[0]?.score || Number(localStorage.getItem("buttcoin-arcade-best") || 0);
    } catch {
      return 0;
    }
  }

  function saveScore(score) {
    if (score <= 0) return;
    let result = null;
    if (window.ButtBoard) {
      result = window.ButtBoard.recordRun(score);
      state.best = Math.max(state.best, result.best, score);
    } else {
      const name = (localStorage.getItem(NAME_KEY) || "BUTTCOINER").slice(0, 16);
      let rows = [];
      try { rows = JSON.parse(localStorage.getItem(SCORE_KEY) || "[]"); } catch { rows = []; }
      rows.push({ name, score, at: Date.now() });
      rows.sort((a, b) => b.score - a.score || a.at - b.at);
      localStorage.setItem(SCORE_KEY, JSON.stringify(rows.slice(0, 8)));
      localStorage.setItem("buttcoin-arcade-best", String(Math.max(score, bestScore())));
      state.best = Math.max(state.best, score);
    }
    const resultEl = document.getElementById("gameResult");
    if (resultEl) {
      const rank = result?.rank ? ` · Rank #${result.rank}` : "";
      const live = result?.posted ? "Posted to leaderboard" : "Saved locally";
      resultEl.textContent = `${live}${rank}`;
    }
  }

  let audioCtx;
  function beep(freq, dur, type = "square", gain = 0.04) {
    if (state.muted) return;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.stop(audioCtx.currentTime + dur);
  }

  function resetRun() {
    state.birdY = H * 0.42;
    state.birdV = 0;
    state.birdRot = 0;
    state.obstacles = [];
    state.score = 0;
    state.spawn = 0;
    state.spawned = 0;
    state.paused = false;
  }

  function flap() {
    if (state.mode === "ready") {
      if (window.ButtBoard) window.ButtBoard.setName(window.ButtBoard.getName());
      else if (!localStorage.getItem(NAME_KEY)) localStorage.setItem(NAME_KEY, "BUTTCOINER");
      const resultEl = document.getElementById("gameResult");
      if (resultEl) resultEl.textContent = "";
      state.mode = "play";
    }
    if (state.mode === "dead") {
      resetRun();
      state.mode = "ready";
      return;
    }
    if (state.mode !== "play" || state.paused) return;
    state.birdV = FLAP;
    state.flapBoost = 0.22;
    beep(520, 0.08, "square", 0.03);
  }

  function spawnObstacle() {
    const margin = 78;
    const gapY = margin + Math.random() * (H - FLOOR - GAP - margin * 2);
    const type = TYPES[state.spawned % TYPES.length];
    state.spawned += 1;
    state.obstacles.push({
      x: W + 24,
      gapY,
      type,
      w: type === "rug" ? 86 : type === "anon" ? 78 : 70,
      passed: false,
    });
  }

  function hit() {
    if (state.mode !== "play") return;
    state.mode = "dead";
    beep(140, 0.22, "sawtooth", 0.045);
    saveScore(state.score);
  }

  function medal(score) {
    if (score >= 100) return "PEACH";
    if (score >= 50) return "GOLD";
    if (score >= 25) return "SILVER";
    if (score >= 10) return "BRONZE";
    return "TRY AGAIN";
  }

  function update(dt) {
    state.floorX = (state.floorX + SPEED * dt) % 40;
    state.wingTime += dt * (state.flapBoost > 0 ? 16 : 9);
    state.flapBoost = Math.max(0, state.flapBoost - dt);

    if (state.mode === "ready") {
      state.birdY = H * 0.42 + Math.sin(performance.now() / 240) * 8;
      state.birdRot = 0;
      return;
    }

    if (state.paused) return;

    if (state.mode === "dead") {
      state.birdY = Math.min(state.birdY + 460 * dt, H - FLOOR - 20);
      state.birdRot = Math.min(state.birdRot + 3.2 * dt, 1.1);
      return;
    }

    state.birdV += GRAVITY * dt;
    state.birdY += state.birdV * dt;
    state.birdRot = Math.max(-0.45, Math.min(1.05, state.birdV / 540));

    state.spawn += dt;
    const pace = Math.max(1.2, 1.58 - state.score * 0.012);
    if (state.spawn >= pace) {
      state.spawn = 0;
      spawnObstacle();
    }

    const drift = SPEED * dt * (1 + Math.min(state.score, 40) * 0.008);
    for (const obs of state.obstacles) obs.x -= drift;
    state.obstacles = state.obstacles.filter((obs) => obs.x > -obs.w - 20);

    for (const obs of state.obstacles) {
      if (!obs.passed && obs.x + obs.w < BIRD_X) {
        obs.passed = true;
        state.score += 1;
        beep(740, 0.07, "triangle", 0.035);
      }
      if (collides(obs)) hit();
    }

    if (state.birdY + BIRD_R >= H - FLOOR || state.birdY - BIRD_R <= 0) hit();
  }

  function collides(obs) {
    const bx = BIRD_X;
    const by = state.birdY;
    const r = BIRD_R;
    const inX = bx + r > obs.x && bx - r < obs.x + obs.w;
    const pad = obs.type === "trap" ? 10 : 0;
    const hitTop = by - r < obs.gapY + pad;
    const hitBot = by + r > obs.gapY + GAP - pad;
    return inX && (hitTop || hitBot);
  }

  function drawBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#14081c");
    g.addColorStop(0.55, "#1b0d22");
    g.addColorStop(1, "#0b0610");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(249,162,69,.08)";
    for (let y = 24; y < H - FLOOR; y += 28) {
      ctx.fillRect(0, y, W, 1);
    }
    ctx.fillStyle = "rgba(255,255,255,.35)";
    for (let i = 0; i < 18; i++) {
      const x = (i * 73 + 20) % W;
      const y = (i * 47 + 18) % (H - FLOOR - 20);
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function drawObstacle(obs) {
    if (obs.type === "candle") drawCandles(obs);
    else if (obs.type === "rug") drawRugs(obs);
    else if (obs.type === "trap") drawTraps(obs);
    else drawAnons(obs);
  }

  function drawCandles(obs) {
    const x = obs.x;
    const w = obs.w;
    candle(x + 16, 0, w - 32, obs.gapY, true);
    candle(x + 16, obs.gapY + GAP, w - 32, H - FLOOR - (obs.gapY + GAP), false);
  }

  function candle(x, y, w, h, top) {
    if (h <= 0) return;
    const wick = 16;
    const bodyY = top ? y : y + wick;
    const bodyH = Math.max(8, h - wick);
    ctx.fillStyle = "#c81e3a";
    ctx.fillRect(x, bodyY, w, bodyH);
    ctx.fillStyle = "#8d1228";
    ctx.fillRect(x, bodyY, 8, bodyH);
    ctx.fillStyle = "#ff6a7c";
    ctx.fillRect(x + w - 8, bodyY, 6, bodyH);
    ctx.strokeStyle = "#2a0a10";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, bodyY, w, bodyH);
    ctx.strokeStyle = "#f0d7b0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (top) {
      ctx.moveTo(x + w / 2, bodyY + bodyH);
      ctx.lineTo(x + w / 2, bodyY + bodyH + wick);
    } else {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w / 2, y + wick);
    }
    ctx.stroke();
  }

  function drawRugs(obs) {
    rug(obs.x, 0, obs.w, obs.gapY, true);
    rug(obs.x, obs.gapY + GAP, obs.w, H - FLOOR - (obs.gapY + GAP), false);
  }

  function rug(x, y, w, h, top) {
    if (h <= 0) return;
    ctx.fillStyle = "#b1122a";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#e0b14a";
    ctx.fillRect(x + 6, y, 6, h);
    ctx.fillRect(x + w - 12, y, 6, h);
    ctx.strokeStyle = "#3a0a12";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    const fringeY = top ? y + h - 10 : y;
    ctx.fillStyle = "#f0d7b0";
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(x + 8 + i * 11, fringeY, 6, 10);
    }
  }

  function drawTraps(obs) {
    trap(obs.x, obs.gapY, obs.w, true);
    trap(obs.x, obs.gapY + GAP, obs.w, false);
    ctx.fillStyle = "#5a4638";
    ctx.fillRect(obs.x + obs.w / 2 - 4, 0, 8, Math.max(0, obs.gapY - 18));
    ctx.fillRect(obs.x + obs.w / 2 - 4, obs.gapY + GAP + 18, 8, Math.max(0, H - FLOOR - (obs.gapY + GAP + 18)));
  }

  function trap(x, gapEdge, w, top) {
    const h = 28;
    const y = top ? gapEdge - h : gapEdge;
    ctx.fillStyle = "#8d939c";
    ctx.beginPath();
    if (top) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - 8, y + h);
      ctx.lineTo(x + 8, y + h);
    } else {
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + w - 8, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1b1e22";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#d7dde4";
    for (let i = 0; i < 5; i++) {
      const tx = x + 12 + i * 11;
      ctx.beginPath();
      if (top) {
        ctx.moveTo(tx, y + h);
        ctx.lineTo(tx + 5, y + h + 10);
        ctx.lineTo(tx + 10, y + h);
      } else {
        ctx.moveTo(tx, y);
        ctx.lineTo(tx + 5, y - 10);
        ctx.lineTo(tx + 10, y);
      }
      ctx.fill();
    }
  }

  function drawAnons(obs) {
    anon(obs.x, 0, obs.w, obs.gapY, true);
    anon(obs.x, obs.gapY + GAP, obs.w, H - FLOOR - (obs.gapY + GAP), false);
  }

  function anon(x, y, w, h, top) {
    if (h <= 8) return;
    ctx.fillStyle = "#151018";
    ctx.fillRect(x + 10, y, w - 20, h);
    const headY = top ? y + h - 46 : y + 8;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, headY + 16, 20, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 8, headY + 28);
    ctx.lineTo(x + w / 2, headY - 8);
    ctx.lineTo(x + w - 8, headY + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f9a245";
    ctx.font = "16px pixel, monospace";
    ctx.textAlign = "center";
    ctx.fillText("?", x + w / 2, headY + 22);
    ctx.textAlign = "left";
  }

  function drawFloor() {
    ctx.fillStyle = "#120814";
    ctx.fillRect(0, H - FLOOR, W, FLOOR);
    ctx.fillStyle = "#f9a245";
    ctx.fillRect(0, H - FLOOR, W, 8);
    ctx.fillStyle = "#2a1830";
    for (let x = -state.floorX; x < W; x += 40) {
      ctx.fillRect(x, H - FLOOR + 22, 22, 10);
    }
    ctx.fillStyle = "#f6e8d4";
    ctx.font = "10px pixel, monospace";
    ctx.fillText("BUTTCOIN ARCADE", 14, H - 24);
  }

  function drawBird() {
    const cycle = [sprites.down, sprites.mid, sprites.up, sprites.mid];
    const frame = cycle[Math.floor(state.wingTime) % cycle.length];
    ctx.save();
    ctx.translate(BIRD_X, state.birdY);
    ctx.rotate(state.birdRot);
    if (frame.complete && frame.naturalWidth) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(frame, -62, -62, 124, 124);
    } else {
      ctx.fillStyle = "#f9a245";
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud() {
    ctx.fillStyle = "#f6e8d4";
    ctx.font = "28px pixel, monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(state.score), W / 2, 52);
    ctx.textAlign = "left";
  }

  function panel(title, lines) {
    ctx.fillStyle = "rgba(5,3,8,.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#140c1a";
    ctx.strokeStyle = "#f9a245";
    ctx.lineWidth = 4;
    ctx.fillRect(34, 430, W - 68, 150);
    ctx.strokeRect(34, 430, W - 68, 150);
    ctx.fillStyle = "#f6e8d4";
    ctx.textAlign = "center";
    ctx.font = "16px pixel, monospace";
    ctx.fillText(title, W / 2, 462);
    ctx.font = "23px block, monospace";
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 490 + i * 23));
    ctx.textAlign = "left";
  }

  function draw() {
    drawBackdrop();
    state.obstacles.forEach(drawObstacle);
    drawFloor();
    drawBird();
    if (state.mode === "play" || state.mode === "dead") drawHud();

    if (state.mode === "ready") {
      panel("FLAPPY BUTT", ["Tap or Space to flap", "Best " + state.best, "P / Esc pauses"]);
    } else if (state.mode === "dead") {
      const rank = window.ButtBoard ? window.ButtBoard.rankFor(window.ButtBoard.getId()) : 0;
      panel("REKT", ["Score " + state.score, "Best " + state.best, rank ? "Rank #" + rank : medal(state.score), "Tap or Space to retry"]);
    } else if (state.paused) {
      panel("PAUSED", ["Tap Resume or press P", "to get back in the air"]);
    }
  }

  function loop(ts) {
    const dt = Math.min(0.033, (ts - state.last) / 1000 || 0.016);
    state.last = ts;
    update(state.paused && state.mode === "play" ? 0 : dt);
    draw();
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (state.mode !== "play") return;
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  }

  function syncMute() {
    muteBtn.textContent = state.muted ? "Sound off" : "Sound on";
    localStorage.setItem("buttcoin-arcade-mute", state.muted ? "1" : "0");
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    flap();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
    if ([" ", "ArrowUp", "w", "W"].includes(e.key)) {
      e.preventDefault();
      flap();
    }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") togglePause();
  });
  muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    syncMute();
  });
  document.getElementById("restart").onclick=()=>{resetRun();state.mode="ready"; pauseBtn.textContent="Pause";flap()};
  window.addEventListener("blur",()=>{if(!state.paused) togglePause()});
  pauseBtn.addEventListener("click", togglePause);
  syncMute();
  requestAnimationFrame(loop);
})();

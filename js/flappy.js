(() => {
  const canvas = document.getElementById("game");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let W = canvas.width;
  let H = canvas.height;
  const SCORE_KEY = "buttcoin-arcade-flappy";
  const NAME_KEY = "buttcoin-arcade-name";
  const TYPES = ["candle", "rug", "trap", "anon"];

  const sprites = {
    down: loadImage("assets/img/flappy-butt-down.png?v=9"),
    mid: loadImage("assets/img/flappy-butt-mid.png?v=9"),
    up: loadImage("assets/img/flappy-butt-up.png?v=9"),
    logo: loadImage("assets/img/logo-circle.png?v=8"),
  };

  const muteBtn = document.getElementById("muteBtn");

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
  let GAP = 172;
  const SPEED = 168;
  let FLOOR = 78;
  let BIRD_X = 112;
  let BIRD_R = 18;
  const BIRD_DRAW = 82;
  const BIRD_R_BASE = 18;

  function birdScale() {
    return Math.max(0.72, Math.min(W / 420, H / 640, 1.15));
  }

  function fitCanvas() {
    const wrap = canvas.parentElement;
    const mobile = window.matchMedia("(max-width: 900px)").matches;
    const nextW = mobile ? Math.max(280, Math.floor(wrap.clientWidth)) : 420;
    const nextH = mobile ? Math.max(420, Math.floor(wrap.clientHeight)) : 640;
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    W = canvas.width;
    H = canvas.height;
    GAP = Math.round(H * 172 / 640);
    FLOOR = Math.round(H * 78 / 640);
    BIRD_X = Math.round(W * 112 / 420);
    BIRD_R = Math.max(14, Math.round(BIRD_R_BASE * birdScale()));
    state.birdY = Math.min(Math.max(state.birdY, BIRD_R + 2), H - FLOOR - BIRD_R - 2);
  }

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
      const live = result?.posted ? "On the board" : "Saved on this machine";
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
      w: type === "rug" ? 82 : type === "anon" ? 76 : type === "trap" ? 74 : 70,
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
    return "COPE";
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
      state.birdY = Math.min(state.birdY + 460 * dt, H - FLOOR - BIRD_R);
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

  function circleHitsRect(cx, cy, r, box) {
    if (!box || box.w <= 0 || box.h <= 0) return false;
    const nx = Math.max(box.x, Math.min(cx, box.x + box.w));
    const ny = Math.max(box.y, Math.min(cy, box.y + box.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  function candleBoxes(obs) {
    const boxes = [];
    const x = obs.x + 16;
    const w = obs.w - 32;
    const wick = 16;
    const addCandle = (y, h, top) => {
      if (h <= 0) return;
      const bodyY = top ? y : y + wick;
      const bodyH = Math.max(8, h - wick);
      boxes.push({ x, y: bodyY, w, h: bodyH });
      boxes.push({ x: x + w / 2 - 2, y: top ? bodyY + bodyH : y, w: 4, h: wick });
    };
    addCandle(0, obs.gapY, true);
    addCandle(obs.gapY + GAP, H - FLOOR - (obs.gapY + GAP), false);
    return boxes;
  }

  function rugBoxes(obs) {
    const boxes = [];
    const addRug = (y, h, top) => {
      if (h <= 0) return;
      boxes.push({ x: obs.x + 3, y, w: obs.w - 6, h });
      const fringeH = 12;
      boxes.push({
        x: obs.x + 6,
        y: top ? y + h - 2 : y - fringeH + 2,
        w: obs.w - 12,
        h: fringeH,
      });
    };
    addRug(0, obs.gapY, true);
    addRug(obs.gapY + GAP, H - FLOOR - (obs.gapY + GAP), false);
    return boxes;
  }

  function trapBoxes(obs) {
    const boxes = [];
    const cx = obs.x + obs.w / 2;
    const addTrap = (gapEdge, top) => {
      const jawH = 22;
      const jawY = top ? gapEdge - jawH : gapEdge;
      boxes.push({ x: obs.x + 4, y: jawY, w: obs.w - 8, h: jawH });
      boxes.push({
        x: obs.x + 10,
        y: top ? gapEdge - 2 : gapEdge - 10,
        w: obs.w - 20,
        h: 12,
      });
      boxes.push({ x: cx - 11, y: top ? jawY + 6 : jawY + 4, w: 22, h: 12 });
      const chainTop = top ? 0 : gapEdge + 20;
      const chainBot = top ? gapEdge - jawH : H - FLOOR;
      boxes.push({ x: cx - 4, y: chainTop, w: 8, h: Math.max(0, chainBot - chainTop) });
    };
    addTrap(obs.gapY, true);
    addTrap(obs.gapY + GAP, false);
    return boxes;
  }

  function anonBoxes(obs) {
    const boxes = [];
    const addAnon = (y, h, top) => {
      if (h <= 8) return;
      const cloakX = obs.x + 12;
      const cloakW = obs.w - 24;
      boxes.push({ x: cloakX, y, w: cloakW, h });
      const headY = top ? y + h - 44 : y + 6;
      boxes.push({ x: obs.x + 10, y: headY, w: obs.w - 20, h: 38 });
    };
    addAnon(0, obs.gapY, true);
    addAnon(obs.gapY + GAP, H - FLOOR - (obs.gapY + GAP), false);
    return boxes;
  }

  function obstacleBoxes(obs) {
    if (obs.type === "candle") return candleBoxes(obs);
    if (obs.type === "rug") return rugBoxes(obs);
    if (obs.type === "trap") return trapBoxes(obs);
    return anonBoxes(obs);
  }

  function collides(obs) {
    const boxes = obstacleBoxes(obs);
    return boxes.some((box) => circleHitsRect(BIRD_X, state.birdY, BIRD_R, box));
  }

  function drawBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#8a3d14");
    g.addColorStop(0.5, "#6d2e0e");
    g.addColorStop(1, "#4f210a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    if (sprites.logo.complete && sprites.logo.naturalWidth) {
      const size = Math.min(280, Math.round(W * 0.72), Math.round((H - FLOOR) * 0.55));
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sprites.logo, (W - size) / 2, (H - FLOOR - size) / 2 + 8, size, size);
      ctx.restore();
    }

    ctx.fillStyle = "rgba(255, 186, 110, 0.08)";
    for (let y = 24; y < H - FLOOR; y += 28) {
      ctx.fillRect(0, y, W, 1);
    }
    ctx.fillStyle = "rgba(255, 236, 200, 0.28)";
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
    const left = x + 3;
    const width = w - 6;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, y, width, h);
    ctx.clip();

    const cloth = ctx.createLinearGradient(left, 0, left + width, 0);
    cloth.addColorStop(0, "#6d0d1c");
    cloth.addColorStop(0.18, "#c41732");
    cloth.addColorStop(0.5, "#e23a4d");
    cloth.addColorStop(0.82, "#b1122a");
    cloth.addColorStop(1, "#5c0b18");
    ctx.fillStyle = cloth;
    ctx.fillRect(left, y, width, h);

    ctx.fillStyle = "rgba(90, 8, 20, 0.28)";
    for (let stripe = 0; stripe < width; stripe += 7) {
      ctx.fillRect(left + stripe, y, 2, h);
    }

    ctx.strokeStyle = "#f0c14d";
    ctx.lineWidth = 3;
    ctx.strokeRect(left + 5, y + 5, width - 10, Math.max(0, h - 10));
    ctx.strokeStyle = "#7a1020";
    ctx.lineWidth = 2;
    ctx.strokeRect(left + 10, y + 10, width - 20, Math.max(0, h - 20));

    ctx.fillStyle = "#f0c14d";
    for (let py = y + 22; py < y + h - 18; py += 22) {
      for (let px = left + 18; px < left + width - 14; px += 20) {
        ctx.beginPath();
        ctx.moveTo(px, py - 6);
        ctx.lineTo(px + 6, py);
        ctx.lineTo(px, py + 6);
        ctx.lineTo(px - 6, py);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#8d1228";
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f0c14d";
      }
    }
    ctx.restore();

    ctx.strokeStyle = "#3a0a12";
    ctx.lineWidth = 3;
    ctx.strokeRect(left, y, width, h);
    ctx.fillStyle = "#f0c14d";
    ctx.fillRect(left, y, width, 5);
    ctx.fillRect(left, y + h - 5, width, 5);

    const fringeY = top ? y + h - 2 : y - 10;
    for (let i = 0; i < 8; i++) {
      const fx = x + 8 + i * 9;
      ctx.fillStyle = i % 2 ? "#f6e2b8" : "#e0b14a";
      ctx.beginPath();
      ctx.moveTo(fx, fringeY);
      ctx.lineTo(fx + 6, fringeY);
      ctx.lineTo(fx + 3, fringeY + 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawTraps(obs) {
    trapChain(obs, true);
    trapChain(obs, false);
    trap(obs, true);
    trap(obs, false);
  }

  function trapChain(obs, top) {
    const cx = obs.x + obs.w / 2;
    const start = top ? 4 : obs.gapY + GAP + 22;
    const end = top ? obs.gapY - 24 : H - FLOOR - 4;
    ctx.strokeStyle = "#8b9098";
    ctx.lineWidth = 2;
    for (let y = start; y < end; y += 10) {
      ctx.beginPath();
      ctx.ellipse(cx, y + 4, 4, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#d5dbe2";
      ctx.beginPath();
      ctx.ellipse(cx - 0.6, y + 3.2, 2.2, 3.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#8b9098";
    }
  }

  function trap(obs, top) {
    const x = obs.x;
    const w = obs.w;
    const gapEdge = top ? obs.gapY : obs.gapY + GAP;
    const jawH = 22;
    const y = top ? gapEdge - jawH : gapEdge;
    const cx = x + w / 2;

    ctx.fillStyle = "#6d727a";
    ctx.beginPath();
    ctx.ellipse(x + 12, y + jawH / 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w - 12, y + jawH / 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2a2e33";
    ctx.lineWidth = 2;
    ctx.stroke();

    const jawGrad = ctx.createLinearGradient(x, y, x, y + jawH);
    jawGrad.addColorStop(0, "#e8edf2");
    jawGrad.addColorStop(0.45, "#9aa3ad");
    jawGrad.addColorStop(1, "#5c636c");
    ctx.fillStyle = jawGrad;
    ctx.beginPath();
    if (top) {
      ctx.moveTo(x + 6, y + 3);
      ctx.lineTo(x + w - 6, y + 3);
      ctx.lineTo(x + w - 10, y + jawH);
      ctx.lineTo(x + 10, y + jawH);
    } else {
      ctx.moveTo(x + 10, y);
      ctx.lineTo(x + w - 10, y);
      ctx.lineTo(x + w - 6, y + jawH - 3);
      ctx.lineTo(x + 6, y + jawH - 3);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1b1e22";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#cfd6de";
    ctx.beginPath();
    ctx.ellipse(cx, y + jawH / 2, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#3a4048";
    ctx.stroke();
    ctx.fillStyle = "#8d939c";
    ctx.beginPath();
    ctx.arc(cx, y + jawH / 2, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f4f7fa";
    ctx.strokeStyle = "#2a2e33";
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const tx = x + 12 + i * 9;
      ctx.beginPath();
      if (top) {
        ctx.moveTo(tx, gapEdge - 1);
        ctx.lineTo(tx + 4, gapEdge + 10);
        ctx.lineTo(tx + 8, gapEdge - 1);
      } else {
        ctx.moveTo(tx, gapEdge + 1);
        ctx.lineTo(tx + 4, gapEdge - 10);
        ctx.lineTo(tx + 8, gapEdge + 1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawAnons(obs) {
    anon(obs.x, 0, obs.w, obs.gapY, true);
    anon(obs.x, obs.gapY + GAP, obs.w, H - FLOOR - (obs.gapY + GAP), false);
  }

  function anon(x, y, w, h, top) {
    if (h <= 8) return;
    const cx = x + w / 2;
    const cloakX = x + 12;
    const cloakW = w - 24;

    const cloak = ctx.createLinearGradient(cloakX, 0, cloakX + cloakW, 0);
    cloak.addColorStop(0, "#09070c");
    cloak.addColorStop(0.45, "#1c1622");
    cloak.addColorStop(1, "#0b0810");
    ctx.fillStyle = cloak;
    ctx.fillRect(cloakX, y, cloakW, h);
    ctx.fillStyle = "#f9a245";
    ctx.fillRect(cloakX, y, 3, h);
    ctx.fillRect(cloakX + cloakW - 3, y, 3, h);

    ctx.fillStyle = "#120e16";
    for (let fy = y + 18; fy < y + h - 16; fy += 28) {
      ctx.beginPath();
      ctx.ellipse(cx, fy + 16, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 18, fy + 26);
      ctx.quadraticCurveTo(cx, fy - 2, cx + 18, fy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#cbb892";
      ctx.beginPath();
      ctx.ellipse(cx, fy + 16, 7, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a1218";
      ctx.fillRect(cx - 4, fy + 15, 3, 2);
      ctx.fillRect(cx + 1, fy + 15, 3, 2);
      ctx.fillStyle = "#120e16";
    }

    const headY = top ? y + h - 44 : y + 6;
    ctx.fillStyle = "#151018";
    ctx.beginPath();
    ctx.moveTo(cx - 24, headY + 30);
    ctx.quadraticCurveTo(cx - 20, headY + 4, cx, headY - 8);
    ctx.quadraticCurveTo(cx + 20, headY + 4, cx + 24, headY + 30);
    ctx.quadraticCurveTo(cx, headY + 38, cx - 24, headY + 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f9a245";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#efe4cc";
    ctx.beginPath();
    ctx.ellipse(cx, headY + 18, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1218";
    ctx.beginPath();
    ctx.ellipse(cx - 4.5, headY + 16, 2.2, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 4.5, headY + 16, 2.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1a1218";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, headY + 20, 4.5, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#f9a245";
    ctx.font = "8px 'Press Start 2P', monospace";
    ctx.textAlign = "center";
    ctx.fillText("DEV", cx, headY + 40);
    ctx.textAlign = "left";
  }

  function drawFloor() {
    ctx.fillStyle = "#3a1808";
    ctx.fillRect(0, H - FLOOR, W, FLOOR);
    ctx.fillStyle = "#f6c56a";
    ctx.fillRect(0, H - FLOOR, W, 8);
    ctx.fillStyle = "#2a1006";
    for (let x = -state.floorX; x < W; x += 40) {
      ctx.fillRect(x, H - FLOOR + 22, 22, 10);
    }
    ctx.fillStyle = "#ffe7c2";
    ctx.font = "10px 'Press Start 2P', monospace";
    ctx.fillText("BUTTCOIN ARCADE", 14, H - 24);
  }

  function drawBird() {
    const cycle = [sprites.down, sprites.mid, sprites.up, sprites.mid];
    const frame = cycle[Math.floor(state.wingTime) % cycle.length];
    ctx.save();
    ctx.translate(BIRD_X, state.birdY);
    ctx.rotate(state.birdRot);
    if (frame.complete && frame.naturalWidth) {
      const birdDraw = Math.round(BIRD_DRAW * birdScale());
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(frame, -birdDraw / 2, -birdDraw / 2, birdDraw, birdDraw);
    } else {
      ctx.fillStyle = "#f9a245";
      ctx.beginPath();
      ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud() {
    ctx.font = "28px 'Press Start 2P', monospace";
    ctx.textAlign = "center";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#2a1006";
    ctx.strokeText(String(state.score), W / 2, 52);
    ctx.fillStyle = "#fff4de";
    ctx.fillText(String(state.score), W / 2, 52);
    ctx.textAlign = "left";
  }

  function panel(title, lines) {
    ctx.fillStyle = "rgba(5,3,8,.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#140c1a";
    ctx.strokeStyle = "#f9a245";
    ctx.lineWidth = 4;
    const boxY = Math.round(H * 0.62);
    ctx.fillRect(34, boxY, W - 68, 150);
    ctx.strokeRect(34, boxY, W - 68, 150);
    ctx.fillStyle = "#f6e8d4";
    ctx.textAlign = "center";
    ctx.font = "16px 'Press Start 2P', monospace";
    ctx.fillText(title, W / 2, boxY + 32);
    ctx.font = "24px VT323, monospace";
    lines.forEach((line, i) => ctx.fillText(line, W / 2, boxY + 62 + i * 24));
    ctx.textAlign = "left";
  }

  function draw() {
    drawBackdrop();
    state.obstacles.forEach(drawObstacle);
    drawFloor();
    drawBird();
    if (state.mode === "play" || state.mode === "dead") drawHud();

    if (state.mode === "ready") {
      panel("FLAPPY BUTT", ["Tap or Space to flap", "Best " + state.best, "Try not to get rugged"]);
    } else if (state.mode === "dead") {
      const rank = window.ButtBoard ? window.ButtBoard.rankFor(window.ButtBoard.getId()) : 0;
      panel("REKT", ["Score " + state.score, "Best " + state.best, rank ? "Rank #" + rank : medal(state.score), "Tap to cope"]);
    } else if (state.paused) {
      panel("PAUSED", ["The market is closed", "Press P to resume"]);
    }
  }

  function loop(ts) {
    const dt = Math.min(0.033, (ts - state.last) / 1000 || 0.016);
    state.last = ts;
    fitCanvas();
    update(state.paused && state.mode === "play" ? 0 : dt);
    draw();
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (state.mode !== "play") return;
    state.paused = !state.paused;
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
    if (tag === "INPUT" || tag === "TEXTAREA") return;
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
  window.addEventListener("resize", fitCanvas);
  syncMute();
  fitCanvas();
  requestAnimationFrame(loop);
})();

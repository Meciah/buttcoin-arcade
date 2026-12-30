// Render the enamel, metalwork, and typography once per canvas size.
// Only the ball, moving hardware and lit inserts change during play.
let playfield;
const mint = "#5affcf",
  amber = "#ffc658",
  cream = "#fff0be",
  black = "#072329";
const metal = ["#60361b", "#e6a347", "#fff2b1", "#b97320", "#754015"];
function engrave() {
  const sheet = document.createElement("canvas");
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  const g = sheet.getContext("2d"),
    tau = 2 * Math.PI;
  g.scale(sheet.width / 420, sheet.height / 640);
  function enamel(y, h, colors) {
    const paint = g.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, i) => paint.addColorStop(i / (colors.length - 1), v));
    return paint;
  }
  function circle(x, y, r, fill) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fillStyle = fill;
    g.fill();
  }
  function stroke(points, width, color) {
    g.beginPath();
    for (let i = 0; i < points.length; i += 2)
      g.lineTo(points[i], points[i + 1]);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function type(text, x, y, size, color, font = "block") {
    g.textAlign = "center";
    g.fillStyle = color;
    g.font = size + "px " + font + ", sans-serif";
    g.fillText(text, x, y);
  }
  function rivet(x, y, r) {
    circle(x, y + 1, r + 1, "#071518");
    circle(x, y, r, enamel(y - r, r * 2, metal));
    stroke([x - r * 0.5, y + r * 0.35, x + r * 0.5, y - r * 0.35], 1, black);
  }
  g.fillStyle = "#071519";
  g.fillRect(0, 0, 420, 640);
  g.fillStyle = enamel(40, 600, [
    "#103b40",
    "#11685f",
    "#0b3839",
    "#062529",
    "#0e4850",
  ]);
  g.fillRect(9, 53, 362, 584);
  // Guilloche rays and concentric lines from a banknote.
  g.save();
  g.beginPath();
  g.rect(11, 55, 359, 535);
  g.clip();
  for (let i = 0; i < 90; i++) {
    const a = (tau * i) / 90;
    stroke(
      [190, 370, 190 + 410 * Math.cos(a), 370 + 410 * Math.sin(a)],
      i % 3 ? 1 : 4,
      "#b4ffdb12",
    );
  }
  for (let r = 50; r < 370; r += 9) {
    g.beginPath();
    g.arc(190, 370, r, 0, tau);
    g.lineWidth = 1;
    g.strokeStyle = "#8df9dd18";
    g.stroke();
  }
  for (let j = 0; j < 3; j++) {
    g.beginPath();
    for (let k = 0; k <= 480; k++) {
      const a = (k * tau) / 480,
        r = 105 + j * 5 + Math.sin(a * 18) * 7;
      g.lineTo(190 + r * Math.sin(a), 370 + r * Math.cos(a));
    }
    g.strokeStyle = "#fee29455";
    g.stroke();
  }
  g.restore();
  g.lineJoin = g.lineCap = "round";
  for (const s of sides) {
    const X = (n) => center + s * n;
    for (let i = 0; i < 3; i++) {
      stroke(
        [X(171 - i * 5), 188, X(171 - i * 5), 289, X(128 - i * 5), 358],
        1,
        "#e9c57999",
      );
      stroke(
        [X(156), 485 + i * 6, X(99), 520 + i * 6, X(19), 556 + i * 6],
        2,
        "#efb74c99",
      );
    }
    // Triangular slingshot plastics with brass posts.
    g.beginPath();
    g.moveTo(X(144), 409);
    g.lineTo(X(95), 484);
    g.lineTo(X(144), 454);
    g.closePath();
    g.fillStyle = "#ab4320";
    g.fill();
    stroke([X(134), 435, X(114), 466, X(135), 451, X(134), 435], 2, cream);
    for (let i = 0; i < 4; i++) circle(X(128), 489 + i * 1.1, 1, cream);
    for (let i = 0; i < 12; i++)
      circle(X(163), 364 + i * 9, 2, i % 3 === 0 ? cream : "#7da596");
  }
  // A toothed vault face around the central bumper.
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24;
    stroke(
      [
        190 + 36 * Math.sin(a),
        247 + 36 * Math.cos(a),
        190 + 43 * Math.sin(a),
        247 + 43 * Math.cos(a),
      ],
      6,
      "#d8a051",
    );
  }
  circle(190, 247, 39, black);
  circle(190, 247, 36, enamel(211, 72, metal));
  for (let i = 0; i < 20; i++)
    circle(
      190 + 33 * Math.sin((i * tau) / 20),
      247 + 33 * Math.cos((i * tau) / 20),
      1.6,
      black,
    );
  for (const seg of segments) {
    const { x, y, dx, dy, r, kind } = seg;
    const pts = [x, y, x + dx, y + dy];
    stroke(pts, r * 2 + 5, "#021416");
    stroke(pts, r * 2, kind === "sling" ? "#ff6330" : "#b67c36");
    stroke(pts, r, kind === "sling" ? "#ffb238" : "#ffe59e");
    stroke([x, y - 1, x + dx, y + dy - 1], 1.1, "#fffbe4");
  }
  for (const seg of segments)
    if (seg.kind !== "wall") rivet(seg.x, seg.y, seg.r);
  for (const p of bumpers) {
    const { x, y, r } = p;
    circle(x, y + 3, r + 4, "#001217af");
    circle(x, y, r + 2, enamel(y - r, r * 2, metal));
    circle(x, y, r - 1, "#04252a");
    circle(
      x,
      y,
      r - 3,
      enamel(y - r, 2 * r, ["#ffeda4", "#ff9536", "#b34413"]),
    );
    circle(x, y, r * 0.72, "#542714");
    if (coin.naturalWidth)
      g.drawImage(coin, x - r * 0.68, y - r * 0.68, r * 1.36, r * 1.36);
    else type("$", x, y + 6, 16, gold);
  }
  for (const x of stops) {
    circle(x, 105, 19, "#081d20");
    circle(x, 105, 17, "#c49453");
    circle(x, 105, 15, black);
  }
  for (let i = 0; i < 2; i++) {
    const route = ramps[i],
      points = route.samples.flatMap((p) => [p.x, p.y]);
    stroke(points, 22, "#0013168c");
    stroke(points, 18, "#b4c5b9");
    stroke(points, 15, "#263d43");
    stroke(points, 12, route.ink);
    stroke(points, 9, "#0a2730");
    for (let j = 5; j < route.samples.length - 1; j += 6) {
      const p = route.samples[j],
        q = route.samples[j + 1],
        a = Math.atan2(q.y - p.y, q.x - p.x);
      stroke(
        [
          p.x - 8 * Math.sin(a),
          p.y + 8 * Math.cos(a),
          p.x + 8 * Math.sin(a),
          p.y - 8 * Math.cos(a),
        ],
        1.5,
        "#b0cdc888",
      );
    }
    const x = route.samples[0].x;
    stroke([x - 18, 385, x + 18, 385], 22, black);
    stroke([x - 17, 385, x + 17, 385], 19, route.ink);
    type(i ? "VAULT" : "MINT", x, 391, 16, black);
  }
  // Plunger, back apron and brass trim.
  const launch = chute.samples.flatMap((p) => [p.x, p.y]);
  stroke(launch, 26, "#87512e");
  stroke(launch, 21, "#101d21");
  stroke(launch, 2, "#536a70");
  for (let i = 0; i < 24; i++)
    stroke([390, 175 + i * 14, 400, 175 + i * 14], 1.6, "#526269");
  for (let x of [6, 376, 414]) {
    stroke([x, 150, x, 640], 7, "#63381b");
    stroke([x, 150, x, 640], 3, amber);
    for (let y = 160; y < 632; y += 100) rivet(x, y, 3);
  }
  g.save();
  g.translate(190, 362);
  g.rotate(-0.085);
  type("BUTTCOIN", 0, -11, 12, cream);
  type("MINT RUSH", 1, 21, 32, "#713415");
  type("MINT RUSH", 0, 18, 32, amber);
  g.restore();
  for (let s of sides) {
    stroke(
      [
        190 + s * 184,
        510,
        190 + s * 184,
        600,
        190 + s * 39,
        600,
        190 + s * 39,
        584,
        190 + s * 118,
        548,
      ],
      4,
      "#001316",
    );
    for (let j = 0; j < 4; j++)
      stroke(
        [
          190 + s * (164 - 12 * j),
          541 + 6 * j,
          190 + s * (164 - 12 * j),
          580,
          190 + s * 80,
          580,
        ],
        2,
        "#bda568",
      );
    for (let j = 0; j < 3; j++) rivet(190 + s * (88 + j * 34), 591, 4);
  }
  g.fillStyle = enamel(600, 40, ["#193133", "#06161b", "#041315"]);
  g.fillRect(0, 600, 420, 40);
  stroke([6, 601, 414, 601], 2, amber);
  return sheet;
}
function invalidateMint() {
  playfield = null;
}
coin.addEventListener("load", invalidateMint);
document.fonts.ready.then(invalidateMint);
const boostDisplay = document.querySelector("#boost"),
  recordDisplay = document.querySelector("#record");
const actionBtn = document.querySelector("[data-key=action]");
function updateText(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function drawMint(fraction) {
  if (
    !playfield ||
    playfield.width !== canvas.width ||
    playfield.height !== canvas.height
  )
    playfield = engrave();
  c.save();
  c.resetTransform();
  c.drawImage(playfield, 0, 0);
  c.restore();
  updateText(boostDisplay, multiplier + "×");
  updateText(recordDisplay, String(best));
  updateText(
    actionBtn,
    balls.length ? "Flip both" : charging ? "Release" : "Launch",
  );
  for (let i = 0; i < 4; i++) {
    const x = stops[i],
      on = lamps & (1 << i);
    if (on) disc(x, 105, 15, amber);
    label("BUTT"[i], x, 112, 20, on ? black : cream);
  }
  for (let p of bumpers)
    if (p.lit || p.flash > 0) {
      c.strokeStyle = p.flash > 0 ? "#fff" : mint;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.stroke();
    }
  for (const route of ramps) {
    const x = route.samples[0].x;
    for (let i = 0; i < 3; i++) {
      const y = 403 + i * 10,
        ink = completed & route.bit ? cream : route.ink;
      line(x - 6, y + 4, x, y, ink, 2);
      line(x + 6, y + 4, x, y, ink, 2);
    }
    if (completed & route.bit) disc(x, 435, 5, amber);
    const pts = route.samples;
    for (let i = 0; i < 6; i++) {
      const p = pts[Math.floor(((i / 6 + elapsed * 0.36) % 1) * pts.length)];
      disc(p.x, p.y, 2, route.ink);
    }
  }
  c.lineCap = "round";
  line(163, 326, 217, 326, black, 5);
  line(173, 326, 207, 326, mint, Math.max(1, 10 * Math.abs(Math.cos(spinner))));
  plate(126, 402, 128, 31, 6, "#05161c", "#a58651");
  label(
    messageTime > 0
      ? message
      : saveTime > 0
        ? "SAVE   " + Math.ceil(saveTime) + "s"
        : multiplier + "×     " + bumpers.filter((p) => p.lit).length + " / 6",
    190,
    424,
    messageTime > 0 ? 16 : 21,
    amber,
  );
  for (let f of flippers) {
    let X = f.x + f.dx,
      Y = f.y + f.dy;
    line(f.x, f.y + 3, X, Y + 3, "#041719", 20);
    line(f.x, f.y, X, Y, "#ee6228", 18);
    line(f.x, f.y - 1, X, Y - 1, "#fff3c7", 13);
    line(f.x, f.y - 2, X, Y - 2, "#ffe086", 5);
    disc(f.x, f.y, 6, black);
    disc(f.x, f.y, 3, amber);
  }
  const plunger = 554 + charge * 27;
  for (let i = 0; i < 6; i++)
    line(
      387,
      plunger + 11 + ((585 - plunger) * i) / 6,
      403,
      plunger + 13 + ((585 - plunger) * i) / 6,
      cream,
      2,
    );
  if (!balls.length) token(395, plunger, 10);
  label(
    !balls.length
      ? charging
        ? "RELEASE FOR MINT RUSH"
        : touchControls.matches
          ? "Hold, then release for Mint Rush"
          : "Mint Rush · Hold Space, then release"
      : completed === 1
        ? "Shoot VAULT for 1,500"
        : completed === 2
          ? "Shoot MINT for 1,500"
          : "Light B U T T for multiball",
    210,
    628,
    21,
    cream,
  );
  if (game.light && mode === "play") return;
  for (let b of balls) {
    for (let i = 0; i < b.trail.length; i++)
      disc(...b.trail[i], 7 - i, "#fffeb230");
    const x = b.x + ((b.oldX ?? b.x) - b.x) * (1 - fraction),
      y = b.y + ((b.oldY ?? b.y) - b.y) * (1 - fraction);
    disc(x + 1, y + 3, 10, "#02151c88");
    disc(x, y, 10, white);
    token(x, y, R);
    disc(x - 3, y - 4, 2, "white");
  }
}

// On slower displays the playfield only changes when a switch, score,
// plunger or flipper changes. The three coins move on separate layers.
const pieces = [];
let previousPanel = "";
function movePieces(fraction) {
  const box = canvas.getBoundingClientRect();
  const origin = machine.getBoundingClientRect();
  for (let i = 0; i < balls.length; i++) {
    if (!pieces[i]) {
      const piece = document.createElement("img");
      piece.src = coin.src;
      piece.alt = "";
      piece.className = "mint-ball";
      machine.append(piece);
      pieces.push(piece);
    }
    const b = balls[i],
      x = b.x + ((b.oldX ?? b.x) - b.x) * (1 - fraction),
      y = b.y + ((b.oldY ?? b.y) - b.y) * (1 - fraction);
    const piece = pieces[i];
    piece.style.width = (box.width * 20) / 420 + "px";
    piece.style.left =
      box.left - origin.left + ((x - 10) * box.width) / 420 + "px";
    piece.style.top =
      box.top - origin.top + ((y - 10) * box.height) / 640 + "px";
  }
  pieces.forEach((el, i) => (el.hidden = i >= balls.length || mode !== "play"));
  particles.length = 0;
  const panel = [
    mode,
    score,
    lives,
    balls.length,
    lamps,
    completed,
    multiplier,
    Math.ceil(saveTime),
    messageTime > 0 ? message : "",
    charge,
    charging,
    flippers[0].angle,
    flippers[1].angle,
    canvas.width,
    canvas.height,
    Math.round(Math.cos(spinner) * 4),
    ...bumpers.map((p) => p.flash > 0),
  ].join("/");
  if (panel === previousPanel && playfield) return true;
  previousPanel = panel;
  return false;
}

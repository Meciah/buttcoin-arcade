let fireRequested,
  fleet,
  shots,
  covers,
  ship,
  saucer,
  fireDelay,
  attackDelay,
  direction,
  shield,
  started;
function wave() {
  fleet = Array.from({ length: 32 }, (_, i) => ({
    x: 42 + (i % 8) * 43,
    y: 135 + Math.floor(i / 8) * 42,
    row: Math.floor(i / 8),
  }));
  covers = [];
  for (let x of [65, 210, 355])
    for (let i = 0; i < 24; i++) {
      let col = i % 6,
        row = Math.floor(i / 6);
      if (
        (row === 0 && (col === 0 || col === 5)) ||
        (row === 3 && (col === 2 || col === 3))
      )
        continue;
      covers.push({ x: x - 30 + col * 10, y: 489 + row * 10 });
    }
  fireRequested = false;
  shots = [];
  direction = 1;
  ship = 210;
  saucer = -500;
  shield = 0;
  fireDelay = 0;
  attackDelay = 1;
  started = false;
}
function move(x, heldButton) {
  if (heldButton) ship = Math.max(22, Math.min(398, x));
}
function tick(dt) {
  if (!started) return;
  move(ship + dt * 310 * (down("right") - down("left")), true);
  shield -= dt;
  fireDelay -= dt;
  attackDelay -= dt;
  if ((fireRequested || down("action")) && fireDelay <= 0) {
    fireDelay = 0.21;
    shots.push({ x: ship, y: 550, v: -530 });
    tone(780, 0.05);
  }
  fireRequested = false;
  if (attackDelay <= 0) {
    let a = fleet[Math.floor(Math.random() * fleet.length)];
    shots.push({ x: a.x, y: a.y + 14, v: Math.min(420, 190 + level * 15) });
    attackDelay = Math.max(0.32, 1.05 - level * 0.08);
  }
  saucer += 90 * dt;
  if (saucer > 450) saucer = -700;
  let dx = direction * dt * (38 + level * 6 + 3 * (32 - fleet.length));
  if (fleet.some((a) => a.x + dx < 20 || a.x + dx > 400)) {
    direction *= -1;
    for (let a of fleet) a.y += 16;
  } else for (let a of fleet) a.x += dx;
  for (let s of shots) {
    s.y += s.v * dt;
    let wall = covers.findIndex(
      (w) => s.x >= w.x && s.x < w.x + 10 && s.y >= w.y && s.y < w.y + 10,
    );
    if (wall >= 0) {
      covers.splice(wall, 1);
      s.y = -1;
      continue;
    }
    if (s.v < 0) {
      let i = fleet.findIndex(
        (a) => Math.abs(s.x - a.x) < 17 && Math.abs(s.y - a.y) < 14,
      );
      if (i >= 0) {
        fleet.splice(i, 1);
        s.y = -1;
        award(20);
        tone(180);
      } else if (Math.abs(s.x - saucer) < 22 && Math.abs(s.y - 83) < 15) {
        award(150);
        saucer = -700;
        s.y = -1;
        tone(1100);
      }
    } else if (
      shield <= 0 &&
      Math.abs(ship - s.x) < 22 &&
      Math.abs(575 - s.y) < 19
    ) {
      lose();
      shield = 2;
      s.y = -1;
      if (!lives) return;
    }
  }
  shots = shots.filter((s) => s.y >= 42 && s.y < 645);
  if (!fleet.length) {
    award(300);
    level++;
    wave();
  } else if (fleet.some((a) => a.y > 540)) {
    lose();
    wave();
  }
}
function sprite(x, y, rows, color) {
  rows.forEach((r, i) =>
    [...r].forEach((bit, j) => {
      if (bit === "1")
        rect(
          Math.round(x - r.length * 1.5 + j * 3),
          Math.round(y - 12 + i * 3),
          3,
          3,
          color,
        );
    }),
  );
}
function draw() {
  label("WAVE " + level, 210, 64, 20);
  for (let a of fleet)
    sprite(
      a.x,
      a.y,
      [
        "01000000010",
        "00100000100",
        "01111111110",
        "11101110111",
        "11111111111",
        "10111111101",
        "10100000101",
        "00011011000",
      ],
      [pink, gold, aqua, "#b193ff"][a.row],
    );
  disc(saucer, 84, 15, pink);
  rect(saucer - 22, 82, 44, 8, gold);
  for (let w of covers) rect(w.x, w.y, 9, 9, aqua);
  for (let s of shots) rect(s.x - 2, s.y, 4, 12, s.v < 0 ? white : pink);
  if (shield > 0) disc(ship, 575, 29, "#4fdfda77");
  rect(ship - 22, 576, 44, 10, gold);
  rect(ship - 3, 552, 6, 20, white);
  token(ship, 573, 15);
  if (!started) label("Hold Fire or Space to shoot", 210, 390, 28);
  label("BUTTCOIN  •  DEFENSE", 210, 626, 19, gold);
}
boot({
  reset: wave,
  tick,
  draw,
  move,
  press(key, x) {
    started = true;
    fireRequested = key === "action";
    if (x != null) move(x, true);
  },
});

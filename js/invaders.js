let twin,
  fleetSize,
  fireRequested,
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
  twin = 0;
  const columns = 8;
  fleetSize = columns * 4;
  fleet = Array.from({ length: fleetSize }, (_, i) => {
    const row = Math.floor(i / columns);
    return {
      x: field / 2 + ((i % columns) - (columns - 1) / 2) * field * 0.1,
      y: 133 + row * 42,
      row,
      hp: row === 0 && level > 1 ? 2 : 1,
    };
  });
  covers = [];
  const forts = Math.min(4, Math.max(3, Math.round(field / 145)));
  for (let j = 0; j < forts; j++) {
    let x = (field * (j + 0.5)) / forts;
    for (let i = 0; i < 24; i++) {
      let col = i % 6,
        row = Math.floor(i / 6);
      if (
        (row === 0 && (col === 0 || col === 5)) ||
        (row === 3 && (col === 2 || col === 3))
      )
        continue;
      covers.push({
        center: (j + 0.5) / forts,
        offset: col * 10 - 30,
        x: x - 30 + col * 10,
        y: 489 + row * 10,
      });
    }
  }
  fireRequested = false;
  shots = [];
  direction = 1;
  ship = field / 2;
  saucer = -500;
  shield = 0;
  fireDelay = 0;
  attackDelay = 1;
  started = false;
}
function move(x, heldButton) {
  if (heldButton) ship = Math.max(22, Math.min(field - 22, x));
}
function tick(dt) {
  if (!started) return;
  move(
    ship + dt * Math.max(310, field * 0.75) * (down("right") - down("left")),
    true,
  );
  shield -= dt;
  twin -= dt;
  fireDelay -= dt;
  attackDelay -= dt;
  if ((fireRequested || down("action")) && fireDelay <= 0) {
    fireDelay = 0.21;
    for (let offset of twin > 0 ? [-13, 13] : [0])
      shots.push({ x: ship + offset, y: 550, v: -530 });
    tone(780, 0.05);
  }
  fireRequested = false;
  if (attackDelay <= 0) {
    let a = fleet[Math.floor(Math.random() * fleet.length)];
    shots.push({ x: a.x, y: a.y + 14, v: Math.min(420, 190 + level * 15) });
    attackDelay = Math.max(0.32, 1.05 - level * 0.08);
  }
  saucer += Math.max(90, field * 0.18) * dt;
  if (saucer > field + 30) saucer = -700;
  let dx =
    direction *
    dt *
    Math.sqrt(field / 420) *
    (38 + level * 6 + 96 * (1 - fleet.length / fleetSize));
  if (fleet.some((a) => a.x + dx < 20 || a.x + dx > field - 20)) {
    direction *= -1;
    for (let a of fleet) a.y += 16;
  } else for (let a of fleet) a.x += dx;
  for (let s of shots) {
    s.y += s.v * dt;
    let wall = covers.findIndex(
      (w) => s.x >= w.x && s.x < w.x + 10 && s.y >= w.y && s.y < w.y + 10,
    );
    if (wall >= 0) {
      sparks(s.x, s.y, aqua, 5);
      covers.splice(wall, 1);
      s.y = -1;
      continue;
    }
    if (s.v < 0) {
      let i = fleet.findIndex(
        (a) => Math.abs(s.x - a.x) < 17 && Math.abs(s.y - a.y) < 14,
      );
      if (i >= 0) {
        sparks(s.x, s.y, gold);
        if (fleet[i].hp === 2) {
          fleet[i].hp = 1;
          s.y = -1;
          tone(350);
          continue;
        }
        fleet.splice(i, 1);
        s.y = -1;
        award(20);
        tone(180);
      } else if (Math.abs(s.x - saucer) < 22 && Math.abs(s.y - 83) < 15) {
        award(150);
        twin = 10;
        sparks(s.x, s.y, pink, 20);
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
      sparks(ship, 575, pink, 18);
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

function resize(scale, previous) {
  ship *= scale;
  for (let unit of [...fleet, ...shots]) unit.x *= scale;
  for (let w of covers) w.x = w.center * field + w.offset;
  saucer *= scale;
  if (!started) wave();
  else {
    const min = Math.min(...fleet.map((a) => a.x)),
      max = Math.max(...fleet.map((a) => a.x));
    for (let unit of fleet)
      unit.x += Math.max(0, 20 - min) - Math.max(0, max - field + 20);
  }
}
const shapes = [
  [
    "001111100",
    "011111110",
    "111111111",
    "101101101",
    "111111111",
    "001101100",
    "010000010",
    "100000001",
  ],
  [
    "100000001",
    "010000010",
    "111111111",
    "110111011",
    "111111111",
    "101111101",
    "101000101",
    "010000010",
  ],
  [
    "000010000",
    "000111000",
    "001111100",
    "011111110",
    "110111011",
    "111111111",
    "001010100",
    "010101010",
  ],
  [
    "011000110",
    "111101111",
    "111111111",
    "100111001",
    "111111111",
    "011101110",
    "010000010",
    "110000011",
  ],
];
function draw() {
  let mid = field / 2;
  label("WAVE " + level + "   /   " + fleet.length + " LEFT", mid, 68, 20);
  for (let a of fleet) {
    const col = [pink, gold, aqua, "#c0a5ff"][a.row];
    if (a.hp === 2) plate(a.x - 19, a.y - 17, 38, 34, 6, "#38255499", white);
    sprite(a.x, a.y, shapes[a.row], col);
    if (Math.floor(elapsed * 3) % 2) rect(a.x - 6, a.y + 12, 12, 3, col);
  }
  disc(saucer, 84, 15, pink);
  plate(saucer - 22, 82, 44, 8, 4, gold);
  for (let w of covers) {
    rect(w.x, w.y, 9, 9, "#279caa");
    rect(w.x, w.y, 9, 4, aqua);
  }
  for (let s of shots) {
    const col = s.v < 0 ? white : pink;
    halo(s.x, s.y, 15, s.v < 0 ? "#47ddffaa" : "#ff2323dd");
    rect(s.x - 2, s.y, 4, 13, col);
  }
  if (shield > 0) disc(ship, 575, 32, "#4fdfda77");
  const flame = 7 + Math.sin(elapsed * 42) * 3;
  for (let side of [-1, 1]) {
    let x = ship + side * 16;
    rect(x - 4, 582, 8, flame, "#ff6032");
    rect(x - 2, 582, 4, flame * 0.7, gold);
    rect(x - 3, 557, 6, 23, twin > 0 ? gold : aqua);
  }
  for (let i = 0; i < 6; i++)
    rect(
      ship - 5 - i * 3,
      559 + i * 4,
      10 + 6 * i,
      4,
      i % 2 ? "#5685ce" : "#9afbff",
    );
  token(ship, 573, 14);
  if (!started)
    banner(
      "BUTT INVADERS",
      touchControls.matches
        ? "Drag to move and fire"
        : "Arrow keys to move • Space to fire",
      363,
      "#d4baff",
    );
  label(
    twin > 0
      ? "TWIN LASERS   " + Math.ceil(twin) + "s"
      : "Guard the coin • Saucer = twin lasers",
    mid,
    623,
    20,
    twin > 0 ? gold : white,
  );
}
boot({
  resize,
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

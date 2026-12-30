// Mint Rush. Measurements are in playfield units and seconds.
// The engine feeds 120 Hz ticks. Two contact steps per tick bound the
// fastest ball's travel to less than half its diameter.
const R = 9,
  center = 190,
  maxSpeed = 1080;
const sides = [-1, 1];
const stops = [97, 159, 221, 283];
const bumpers = [
  [129, 194, 24],
  [251, 194, 24],
  [190, 247, 27],
  [77, 277, 17],
  [303, 277, 17],
  [190, 152, 14],
].map(([x, y, r]) => ({ x, y, r }));
const segments = [];
function rail(coords, r = 4, kind = "wall") {
  for (let i = 2; i < coords.length; i += 2) {
    const x = coords[i - 2],
      y = coords[i - 1],
      dx = coords[i] - x,
      dy = coords[i + 1] - y;
    segments.push({ x, y, dx, dy, r, kind, len2: dx * dx + dy * dy });
  }
}
rail([
  10, 485, 10, 135, 14, 107, 27, 83, 53, 64, 82, 58, 298, 58, 327, 64, 353, 83,
  366, 107, 370, 135, 370, 485,
]);
for (const s of sides) {
  const X = (n) => center + s * n;
  rail([X(180), 480, X(176), 494, X(163), 508, X(96), 546], 5, "feed");
  rail([X(144), 409, X(95), 484, X(144), 454, X(144), 409], 5, "sling");
  rail([X(178), 340, X(151), 369], 5, "bank");
  rail([X(157), 159, X(136), 130], 4, "bank");
}
for (const x of [128, 190, 252]) rail([x, 82, x, 110], 3, "peg");
const flippers = sides.map((s) => ({
  s,
  x: center + s * 95,
  y: 546,
  r: 8,
  len2: 78 ** 2,
}));
// Cumulative distances along each cubic keep turns smooth, even as
// the ball speeds up going downhill. Artwork uses the same centerlines.
function path(points) {
  const samples = [];
  let [x, y] = points[0],
    length = 0;
  samples.push({ x, y, d: 0 });
  for (const [a, b, c, d, X, Y] of points.slice(1)) {
    for (let i = 1; i <= 48; i++) {
      const t = i / 48,
        u = 1 - t,
        prev = samples.at(-1);
      const px =
        u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * X;
      const py =
        u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * Y;
      length += Math.hypot(px - prev.x, py - prev.y);
      samples.push({ x: px, y: py, d: length });
    }
    x = X;
    y = Y;
  }
  return { samples, length };
}
const ramps = [
  {
    ...path([
      [106, 385],
      [66, 351, 27, 335, 31, 247],
      [35, 144, 34, 74, 124, 74],
      [268, 74, 340, 62, 343, 191],
      [352, 270, 319, 320, 256, 318],
    ]),
    ink: "#63ffdf",
    bit: 1,
    vx: -315,
    vy: 185,
  },
  {
    ...path([
      [274, 385],
      [339, 352, 364, 312, 352, 220],
      [346, 149, 300, 135, 288, 193],
      [270, 279, 192, 300, 85, 332],
      [32, 348, 31, 421, 39, 465],
    ]),
    ink: "#ff9259",
    bit: 2,
    vx: 35,
    vy: 245,
  },
];
const chute = path([
  [395, 554],
  [395, 360, 395, 220, 395, 144],
  [395, 70, 343, 55, 293, 55],
  [175, 55, 85, 54, 55, 97],
]);
let balls,
  lamps,
  multiplier,
  completed,
  charge,
  charging,
  saveTime,
  clock,
  message,
  messageTime,
  spinner,
  spinRate;
function setBat(f, angle, omega) {
  f.angle = angle;
  f.omega = omega;
  f.dx = -f.s * 78 * Math.cos(angle);
  f.dy = 78 * Math.sin(angle);
}
function reset() {
  balls = [];
  lamps = 0;
  multiplier = 1;
  completed = 0;
  clock = charge = saveTime = messageTime = spinner = spinRate = 0;
  charging = false;
  message = "";
  for (const p of bumpers) {
    p.lit = false;
    p.flash = 0;
  }
  for (const f of flippers) {
    f.pulse = 0;
    setBat(f, 0.4, 0);
  }
}
function flash(text, seconds = 1.4) {
  message = text;
  messageTime = seconds;
}
function ball(x, y, vx, vy) {
  const b = {
    x,
    y,
    vx,
    vy,
    ride: null,
    trail: [],
    stall: 0,
    lastSound: 0,
    spinLock: 0,
  };
  balls.push(b);
  return b;
}
function ride(b, route, speed) {
  b.ride = { route, d: 0, index: 1, speed };
  b.trail.length = 0;
}
function advance(b, dt) {
  const r = b.ride,
    route = r.route;
  r.d += r.speed * dt;
  if (route !== chute) r.speed += dt * (r.d < route.length * 0.45 ? -460 : 590);
  if (r.d >= route.length) {
    b.ride = null;
    const end = route.samples.at(-1);
    if (route === chute) {
      b.x = end.x;
      b.y = end.y;
      b.vx = 130 + (r.speed - 770) * 0.9;
      b.vy = 285;
      saveTime = 4;
    } else {
      b.x = end.x;
      b.y = end.y;
      b.vx = route.vx;
      b.vy = route.vy;
      completed |= route.bit;
      const jackpot = completed === 3;
      award(jackpot ? 1500 : 250);
      flash(
        jackpot
          ? "VAULT OPEN   +1,500"
          : route.bit === 1
            ? "MINT   +250"
            : "VAULT   +250",
      );
      if (jackpot) completed = 0;
      sparks(b.x, b.y, route.ink, 16);
      tone(jackpot ? 1040 : 620, 0.17);
    }
    return;
  }
  const pts = route.samples;
  while (pts[r.index].d < r.d) r.index++;
  const a = pts[r.index - 1],
    z = pts[r.index],
    u = (r.d - a.d) / (z.d - a.d);
  b.x = a.x + (z.x - a.x) * u;
  b.y = a.y + (z.y - a.y) * u;
}
function pressPin(key) {
  if (key === "action") {
    if (!balls.length) charging = true;
    else for (const f of flippers) f.pulse = 0.075;
  }
  if (key === "left" || key === "right") {
    const f = flippers[key === "left" ? 0 : 1];
    f.pulse = 0.075;
    tone(127, 0.055, "square");
  }
}
function moveBats(dt) {
  for (const f of flippers) {
    f.pulse -= dt;
    const raised =
      f.pulse > 0 ||
      (balls.length && down("action")) ||
      down(f.s < 0 ? "left" : "right");
    const delta = Math.max(
      -dt * 14,
      Math.min(dt * 8.5, (raised ? -0.55 : 0.4) - f.angle),
    );
    setBat(f, f.angle + delta, (-f.s * delta) / dt);
  }
}
// Reflect velocity relative to the moving surface, including the faster
// tip of a rotating flipper. Separate penetrations before applying impulse.
function contact(b, s) {
  const t = Math.max(
    0,
    Math.min(1, ((b.x - s.x) * s.dx + (b.y - s.y) * s.dy) / s.len2),
  );
  const dx = b.x - s.x - s.dx * t,
    dy = b.y - s.y - s.dy * t,
    r = s.r + R;
  if (dx * dx + dy * dy >= r * r) return;
  const d = Math.sqrt(dx * dx + dy * dy) || 0.001,
    nx = dx / d,
    ny = dy / d;
  b.x += nx * (r - d + 0.01);
  b.y += ny * (r - d + 0.01);
  const surface = s.omega ? t * s.omega * (s.dx * ny - s.dy * nx) : 0;
  const v = b.vx * nx + b.vy * ny - surface;
  if (v >= 0) return;
  let kick = -v * (s.s ? 1.36 : s.kind === "feed" ? 1.18 : 1.58);
  if (s.kind === "sling" && ny < 0 && -v > 55) {
    kick += 245;
    award(25);
    sparks(b.x, b.y, gold, 5);
  } else if (s.kind === "bank" && -v > 105) {
    award(75);
    sparks(b.x, b.y, aqua, 6);
  }
  b.vx += kick * nx;
  b.vy += kick * ny;
  if (v < -120 && clock > b.lastSound) {
    tone(s.kind === "sling" ? 303 : 96, 0.045);
    b.lastSound = clock + 0.075;
  }
}
function pop(b, p) {
  const x = b.x - p.x,
    y = b.y - p.y,
    r = R + p.r;
  if (x * x + y * y >= r * r) return;
  const len = Math.hypot(x, y) || 1;
  b.x = p.x + (x * (r + 0.1)) / len;
  b.y = p.y + (y * (r + 0.1)) / len;
  if (x * b.vx + y * b.vy > 0) return;
  b.vx = (560 * x) / len;
  b.vy = (560 * y) / len;
  p.flash = 0.12;
  p.lit = true;
  award(50 * multiplier);
  tone(p.r > 20 ? 350 : 505, 0.085);
  sparks(b.x, b.y, gold, 7);
  if (bumpers.every((p) => p.lit)) {
    multiplier = Math.min(5, multiplier + 1);
    for (const p of bumpers) p.lit = false;
    flash("BUMPER BOOST   " + multiplier + "×");
  }
}
function rollover(i) {
  const bit = 1 << i;
  if (lamps & bit) return;
  lamps |= bit;
  award(100);
  tone(620, 0.07);
  if (lamps !== 15) return;
  lamps = 0;
  award(1000);
  flash("MULTIBALL   +1,000", 2);
  if (balls.length < 3) ball(94, 82, 25, 170);
  if (balls.length < 3) ball(286, 82, -25, 170);
}
function travel(b, dt) {
  if (b.ride) {
    advance(b, dt);
    return;
  }
  b.vy += 790 * dt;
  const drag = Math.min(
    1 - 0.068 * dt,
    maxSpeed / (Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1),
  );
  b.vx *= drag;
  b.vy *= drag;
  const prev = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (prev >= 385 && b.y < 385 && b.vy < -160) {
    for (const ramp of ramps)
      if (Math.abs(b.x - ramp.samples[0].x) < 22) {
        ride(b, ramp, 630 - b.vy * 0.29);
        tone(460, 0.12);
        return;
      }
  }
  if ((prev - 103) * (b.y - 103) <= 0 && b.y !== prev) {
    for (let i = 0; i < 4; i++) if (Math.abs(b.x - stops[i]) < 26) rollover(i);
  }
  if (
    prev >= 326 &&
    b.y < 326 &&
    Math.abs(b.x - center) < 30 &&
    clock > b.spinLock
  ) {
    b.spinLock = clock + 0.35;
    spinRate = 28;
    award(125);
    tone(780, 0.08);
  }
  for (const s of segments) contact(b, s);
  for (const f of flippers) contact(b, f);
  for (const p of bumpers) pop(b, p);
  // A brief sideways nudge frees a ball balanced on a peg.
  b.stall = b.vx * b.vx + b.vy * b.vy < 40 ** 2 ? b.stall + dt : 0;
  if (b.stall > 1.25) {
    b.vx = b.x < center ? 122 : -122;
    b.vy = -210;
    b.stall = 0;
  }
}
function collideBalls(a, b) {
  if (a.ride || b.ride) return;
  const x = a.x - b.x,
    y = a.y - b.y,
    d = Math.hypot(x, y);
  if (!d || d >= 2 * R) return;
  const nx = x / d,
    ny = y / d,
    shift = (2 * R - d) / 2;
  a.x += nx * shift;
  a.y += ny * shift;
  b.x -= nx * shift;
  b.y -= ny * shift;
  const v = Math.min(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.94;
  a.vx -= nx * v;
  a.vy -= ny * v;
  b.vx += nx * v;
  b.vy += ny * v;
}
function tick(dt) {
  clock += dt;
  messageTime -= dt;
  saveTime = Math.max(0, saveTime - dt);
  spinner += spinRate * dt;
  spinRate = Math.max(0, spinRate - dt * 22);
  if (!balls.length && charging) {
    if (down("action")) charge = Math.min(1, charge + dt * 1.3);
    else {
      ride(ball(395, 554, 0, 0), chute, 770 + charge * 445);
      charge = 0;
      charging = false;
      tone(170, 0.14);
    }
  }
  for (const p of bumpers) p.flash -= dt;
  for (const b of balls) {
    b.oldX = b.x;
    b.oldY = b.y;
  }
  for (let sub = 0; sub < 2; sub++) {
    moveBats(dt / 2);
    for (const b of balls) travel(b, dt / 2);
    for (let i = 1; i < balls.length; i++)
      for (let j = 0; j < i; j++) collideBalls(balls[i], balls[j]);
  }
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (!still && Math.round(clock * 120) % 2 === 0) {
      b.trail.unshift([b.x, b.y]);
      if (b.trail.length > 5) b.trail.pop();
    }
    if (b.y < 661 && b.x > 0 && b.x < 420) continue;
    balls.splice(i, 1);
    if (balls.length) continue;
    if (saveTime > 0) {
      saveTime = 0;
      ball(97, 90, 40, 190);
      flash("BALL SAVED · HODL!");
      tone(650, 0.14);
    } else {
      lose();
      multiplier = 1;
      messageTime = 0;
      for (const p of bumpers) p.lit = false;
    }
  }
}
boot({
  reset,
  tick,
  maxDelta: 0.125,
  press: pressPin,
  draw: (fraction) => drawMint(fraction),
  touch: (x) => (!balls.length ? "action" : x < center ? "left" : "right"),
  pause: () => {
    charging = false;
    charge = 0;
    for (const f of flippers) f.pulse = 0;
  },
  background: false,
  lightFrame:fraction=>movePieces(fraction),
});

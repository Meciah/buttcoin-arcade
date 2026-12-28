const { Engine, Events, Bodies, Body, Composite } = Matter;
let multiplier,
  engine,
  rails,
  flippers,
  balls,
  lamps,
  bumpers,
  charge,
  charging,
  bonus,
  clock;

// Sample each raised wireform by arc length so the ball doesn't jump
// between tightly bent and nearly straight sections of the same track.
function track(side, segments, color) {
  const points = [{ x: 88, y: 386, d: 0 }];
  let distance = 0;
  for (const [x1, y1, x2, y2, x3, y3] of segments) {
    const start = points.at(-1);
    for (let i = 1; i <= 40; i++) {
      const t = i / 40,
        u = 1 - t;
      const x =
        u ** 3 * start.x +
        3 * u * u * t * x1 +
        3 * u * t * t * x2 +
        t ** 3 * x3;
      const y =
        u ** 3 * start.y +
        3 * u * u * t * y1 +
        3 * u * t * t * y2 +
        t ** 3 * y3;
      const prev = points.at(-1);
      distance += Math.hypot(x - prev.x, y - prev.y);
      points.push({ x, y, d: distance });
    }
  }
  if (side > 0) for (const point of points) point.x = 380 - point.x;
  function at(t) {
    const d = Math.min(t, 1) * distance;
    let i = 1;
    while (i < points.length - 1 && points[i].d < d) i++;
    const a = points[i - 1],
      b = points[i],
      f = (d - a.d) / (b.d - a.d);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }
  return { side, points, at, color, distance };
}
const tracks = [
  track(
    -1,
    [
      [59, 353, 23, 309, 30, 238],
      [36, 173, 21, 73, 116, 64],
      [265, 49, 364, 62, 352, 181],
      [347, 218, 330, 245, 304, 266],
    ],
    "#52e7ff",
  ),
  track(
    1,
    [
      [54, 349, 22, 299, 31, 229],
      [42, 163, 23, 104, 94, 88],
      [165, 72, 299, 73, 326, 140],
      [349, 197, 349, 234, 302, 266],
    ],
    "#ff89cd",
  ),
];
let orbitMask, notice, noticeTime;
function announce(str) {
  notice = str;
  noticeTime = 1.75;
}
function boardRamp(b, route) {
  b.ride = { route, t: 0, speed: Math.min(940, 650 + b.speed * 18) };
  // A raised ball passes above the playfield and other balls.
  Composite.remove(engine.world, b);
  tone(540, 0.12);
}
function rideRamp(b, dt) {
  const ride = b.ride,
    { route } = ride;
  ride.speed += dt * (ride.t < 0.42 ? -420 : 470);
  ride.t = Math.min(1, ride.t + (ride.speed * dt) / route.distance);
  Body.setPosition(b, route.at(ride.t));
  if (ride.t < 1) return;
  b.ride = null;
  add(b);
  Body.setVelocity(b, { x: route.side * 5, y: 4 });
  orbitMask |= route.side < 0 ? 1 : 2;
  const jackpot = orbitMask === 3;
  award(jackpot ? 1500 : 250);
  announce(
    jackpot ? "ORBIT  +1500" : route.side < 0 ? "LUNAR  +250" : "SOLAR  +250",
  );
  if (jackpot) orbitMask = 0;
  sparks(b.position.x, b.position.y, route.color, 16);
  tone(jackpot ? 1180 : 790, 0.22);
}
function add(body) {
  Composite.add(engine.world, body);
  return body;
}
function bar(x, y, X, Y, w, color, kind = "rail") {
  let a = Math.atan2(Y - y, X - x);
  let body = add(
    Bodies.rectangle(
      (x + X) / 2,
      (y + Y) / 2,
      Math.hypot(X - x, Y - y) + 3,
      w,
      {
        angle: a,
        isStatic: true,
        friction: 0,
        restitution: 0.45,
        chamfer: { radius: w * 0.35 },
      },
    ),
  );
  rails.push({ body, color, kind });
  return body;
}
function ball(x, y, vx, vy) {
  let b = add(
    Bodies.circle(x, y, 11, {
      frictionAir: 0.002,
      friction: 0,
      restitution: 0.48,
      density: 0.003,
    }),
  );
  Body.setVelocity(b, { x: vx, y: vy });
  balls.push(b);
}
function reset() {
  engine = Engine.create({ positionIterations: 9 });
  engine.gravity.y = 0.82;
  multiplier = 1;
  orbitMask = noticeTime = 0;
  notice = "";
  rails = [];
  balls = [];
  charge = bonus = clock = 0;
  charging = false;
  bar(6, 128, 6, 655, 10, gold);
  bar(414, 128, 414, 655, 10, gold);
  bar(375, 150, 375, 654, 9, pink);
  bar(90, 48, 330, 48, 10, gold);
  for (let side of [-1, 1]) {
    let cx = side === 1 ? 330 : 90;
    for (let i = 0; i < 10; i++) {
      let a = (i * Math.PI) / 20,
        b = a + Math.PI / 20;
      bar(
        cx + side * 84 * Math.cos(a),
        132 - 84 * Math.sin(a),
        cx + side * 84 * Math.cos(b),
        132 - 84 * Math.sin(b),
        10,
        gold,
      );
    }
  }
  for (let s of [-1, 1]) {
    const X = (x) => 190 + s * x;
    bar(X(182), 475, X(94), 548, 12, aqua);

    bar(X(127), 403, X(78), 472, 13, pink, "sling");
    bar(X(153), 305, X(127), 356, 10, gold);
  }
  flippers = [-1, 1].map((s) => ({
    s,
    x: 190 + s * 94,
    body: bar(0, 0, 75, 0, 16, white, "flip"),
    angle: 0.4,
  }));
  bumpers = [
    [132, 216, 27],
    [252, 216, 27],
    [192, 300, 27],
    [191, 175, 15],
    [103, 319, 18],
    [277, 319, 18],
  ].map(([x, y, r]) => ({
    r,
    x,
    y,
    flash: 0,
    body: add(Bodies.circle(x, y, r, { isStatic: true, restitution: 1 })),
  }));
  lamps = [105, 162, 219, 276].map((x) => ({
    x,
    on: false,
    body: add(Bodies.circle(x, 124, 21, { isSensor: true, isStatic: true })),
  }));
  Events.on(engine, "collisionStart", ({ pairs }) => {
    for (let { bodyA, bodyB } of pairs) {
      let [b, other] = balls.includes(bodyA) ? [bodyA, bodyB] : [bodyB, bodyA];
      if (!balls.includes(b)) continue;
      let lamp = lamps.find((l) => l.body === other);
      if (lamp && !lamp.on) {
        lamp.on = true;
        award(100);
        tone(680);
        if (lamps.every((l) => l.on)) {
          award(1000);
          bonus = 2;
          for (let l of lamps) l.on = false;
          if (balls.length < 3) {
            ball(160, 80, 3, 2);
            if (balls.length < 3) ball(230, 80, -3, 2);
          }
        }
      }
      let pop = bumpers.find((p) => p.body === other);
      if (pop) {
        pop.flash = 0.14;
        award((pop.r < 20 ? 75 : 50) * multiplier);
        pop.lit = true;
        sparks(pop.x, pop.y, gold, 14);
        if (bumpers.every((p) => p.lit)) {
          multiplier = Math.min(5, multiplier + 1);
          bumpers.forEach((p) => (p.lit = false));
          announce("BOOST  " + multiplier + "×");
          tone(890, 0.17);
        }
        tone(pop.r < 20 ? 410 : 290);
        let a = Math.atan2(b.position.y - pop.y, b.position.x - pop.x);
        Body.setVelocity(b, { x: 11 * Math.cos(a), y: 11 * Math.sin(a) });
      }
      let rail = rails.find((r) => r.body === other);
      if (rail?.kind === "sling" && b.speed > 1.5) {
        const side = other.position.x < 190 ? 1 : -1;
        if (
          (b.position.x - other.position.x) * side > 0 ||
          b.position.y < other.position.y
        ) {
          Body.setVelocity(b, { x: side * 6, y: -7 });
          award(15);
          sparks(b.position.x, b.position.y, pink, 5);
        }
      }
      if (rail && b.speed > 5) tone(115, 0.035);
    }
  });
  flip(0);
}
function flip(dt) {
  for (let f of flippers) {
    let pushed = down(f.s < 0 ? "left" : "right");
    let delta = Math.max(
      -dt * 13,
      Math.min(dt * 9, (pushed ? -0.48 : 0.4) - f.angle),
    );
    if (delta < 0 && f.angle === 0.4) tone(140, 0.07, "square");
    f.angle += delta;
    let a = -f.s * f.angle;
    Body.setAngle(f.body, a);
    Body.setPosition(f.body, {
      x: f.x - f.s * 37.5 * Math.cos(a),
      y: 548 - f.s * 37.5 * Math.sin(a),
    });
    // Apply the upward impulse along the swept face of each bat.
    for (let b of balls) {
      if (b.ride) continue;
      let d = (f.x - b.position.x) * f.s,
        h = b.position.y - 548 - Math.tan(f.angle) * d;
      if (delta < 0 && d >= -6 && d < 83 && h >= -24 && h <= 3) {
        Body.setVelocity(b, { x: -f.s * (2 + d * 0.056), y: -10 - d * 0.086 });
      }
    }
  }
}
function pullPlunger(key) {
  if (key === "action" && !balls.length) charging = true;
}
function tick(dt) {
  clock += dt;
  bonus -= dt;
  noticeTime -= dt;
  flip(dt);
  if (!balls.length) {
    if (down("action")) {
      charging = true;
      charge = Math.min(1, charge + dt * 1.6);
    } else if (charging) {
      ball(395, 565, 0, -16 - charge * 3);
      charge = 0;
      charging = false;
      tone(190, 0.17);
    }
  }
  for (let p of bumpers) p.flash -= dt;
  for (let b of balls) {
    if (b.ride) {
      rideRamp(b, dt);
      continue;
    }
    // Capture only shots that cross a mouth from below with upward momentum.
    if (b.velocity.y < -2 && b.positionPrev.y >= 386 && b.position.y < 386) {
      const route = tracks.find(
        (r) => Math.abs(b.position.x - r.points[0].x) < 22,
      );
      if (route) {
        boardRamp(b, route);
        continue;
      }
    }
    if (b.speed > 19) Body.setSpeed(b, 19);
    if (b.position.x > 380 && b.position.y > 580 && b.velocity.y > 0)
      Body.setVelocity(b, { x: 0, y: -18 });
    // Dislodge a ball balanced on a post.
    b.still = b.speed < 0.28 ? (b.still || 0) + dt : 0;
    if (b.still > 1.4) {
      Body.setVelocity(b, { x: 2, y: -5 });
      b.still = 0;
    }
  }
  Engine.update(engine, dt * 1000);
  for (let b of [...balls])
    if (b.position.y > 660) {
      Composite.remove(engine.world, b);
      balls.splice(balls.indexOf(b), 1);
      if (!balls.length) {
        lose();
        multiplier = 1;
        bumpers.forEach((p) => (p.lit = false));
      }
    }
}

function drawOrbit(route, index) {
  const { color, points, at } = route;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  for (let p of points) c.lineTo(p.x, p.y);
  for (const [w, ink] of [
    [24, "#040817d9"],
    [21, "#acc5e7"],
    [18, "#29324d"],
    [14, color],
    [11, "#0b152e"],
  ]) {
    c.lineWidth = w;
    c.strokeStyle = ink;
    c.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const p = at(((i + elapsed * 3) % 24) / 24);
    disc(p.x, p.y, 2, color);
  }
  const x = points[0].x;
  plate(x - 21, 373, 42, 23, 6, "#080e22", color);
  label(
    index ? "SOL" : "LUNA",
    x,
    390,
    16,
    orbitMask & (1 << index) ? gold : color,
  );
  for (let j = 0; j < 3; j++) {
    const y = 405 + j * 10,
      X = x - route.side * (12 + j * 7);
    const col = (Math.floor(elapsed * 5) + j) % 3 === 0 ? white : color;
    line(X - 5, y + 4, X, y, col, 2.5);
    line(X + 5, y + 4, X, y, col, 2.5);
  }
  c.restore();
}
const boostDisplay = document.querySelector("#boost"),
  recordDisplay = document.querySelector("#record");
function draw() {
  if (boostDisplay.textContent !== multiplier + "×")
    boostDisplay.textContent = multiplier + "×";
  if (recordDisplay.textContent !== String(best))
    recordDisplay.textContent = best;
  rect(
    0,
    40,
    420,
    600,
    gradient(40, 600, ["#060e26", "#12296a", "#24134b", "#08091f"]),
  );
  halo(222, 288, 181, "#843ac288");
  for (let i = 1; i < 160; i++)
    disc(
      11 + ((i * 83.32) % 358),
      60 + ((i * i * 39) % 520),
      i % 6 ? 0.75 : 1.4,
      i % 7 ? "#adc0ff99" : "#fff",
    );
  c.save();
  c.translate(190, 386);
  c.rotate(-0.28);
  disc(0, 0, 54, gradient(-54, 108, ["#ffa6b9", "#a53984", "#331559"]));
  c.beginPath();
  c.ellipse(0, 0, 95, 13, 0, 0, Math.PI);
  c.strokeStyle = "#ffd08085";
  c.lineWidth = 6;
  c.stroke();
  c.restore();
  for (let j = 0; j < 36; j++) {
    const angle = (j * Math.PI) / 18;
    line(
      192,
      254,
      192 + 185 * Math.cos(angle),
      254 + 185 * Math.sin(angle),
      "#ff97ca16",
      6,
    );
  }
  for (let r of [87, 94, 148, 152, 172]) {
    c.strokeStyle = "#f698b755";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(191, 252, r, 0, Math.PI * 2);
    c.stroke();
  }
  for (let i = 0; i < 41; i++) {
    const a = (i * Math.PI) / 20;
    disc(
      191 + 150 * Math.cos(a),
      252 + 150 * Math.sin(a),
      2,
      i % 5 === Math.floor(elapsed * 6) % 5 ? white : "#ff528f",
    );
  }
  for (let i = 0; i < 4; i++) {
    const l = lamps[i];
    halo(l.x, 124, 34, l.on ? "#ffb340bb" : "#ff315055");
    disc(l.x, 124, 24, l.on ? gold : "#612744");
    disc(l.x, 124, 21, l.on ? white : pink);
    disc(l.x, 124, 19, l.on ? gold : dark);
    label("BUTT"[i], l.x, 133, 26, l.on ? dark : white);
  }

  for (let p of bumpers) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.r / 34, p.r / 34);
    c.translate(-p.x, -p.y);
    const light = p.lit ? aqua : p.r < 20 ? gold : pink;
    halo(p.x, p.y, 58, p.flash > 0 ? "#ffffff" : light + "aa");
    disc(p.x, p.y + 4, 38, "#170923");
    disc(
      p.x,
      p.y,
      37,
      gradient(p.y - 37, 74, [white, light, "#412246", light]),
    );
    disc(p.x, p.y, 33, dark);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      disc(
        p.x + 30 * Math.cos(a),
        p.y + 30 * Math.sin(a),
        2,
        p.flash > 0 || i % 2 ? white : light,
      );
    }
    token(p.x, p.y, 25);
    c.restore();
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      line(
        190 + s * (60 + j * 11),
        373 + j * 6,
        190 + s * (103 + j * 6),
        362 + j * 6,
        "#df497159",
        4,
      );
    for (let j = 0; j < 5; j++) {
      const x = 190 + s * 151,
        y = 376 + j * 20;
      disc(x, y, 8, "#0a091c");
      disc(x, y, 6, j < multiplier ? gold : "#57274e");
      disc(x - 1, y - 1, 2, j < multiplier ? white : "#784464");
    }
    for (let i = 0; i < 4; i++) {
      let x = 190 + s * (49 + i * 18);
      line(x, 502 - i * 10, x + s * 8, 515 - i * 10, "#d2467a", 4);
    }
  }
  plate(383, 156, 24, 474, 10, "#140d24", "#a93f60");
  for (let y = 185; y <= 540; y += 23) line(388, y, 402, y, "#7a4465", 3);
  for (let { body, color, kind } of rails) {
    const v = body.vertices;
    c.fillStyle = color;
    c.beginPath();
    v.forEach((p) => c.lineTo(p.x, p.y));
    c.closePath();
    c.fill();
    if (kind === "flip" || body.position.y > 300) {
      const a = body.angle,
        x = body.position.x,
        y = body.position.y;
      const len =
        kind === "flip"
          ? 29
          : Math.max(...v.map((p) => Math.hypot(x - p.x, y - p.y))) - 7;
      const dx = len * Math.cos(a),
        dy = len * Math.sin(a);
      c.lineCap = "round";
      line(
        x - dx,
        y - dy,
        x + dx,
        y + dy,
        kind === "flip" ? pink : "#331735",
        kind === "flip" ? 10 : 5,
      );
      line(x - dx, y - dy - 2, x + dx, y + dy - 2, white, 1.5);
    }
  }
  for (let f of flippers) {
    disc(f.x, 548, 8, white);
    disc(f.x, 548, 5, dark);
    disc(f.x, 548, 2, gold);
  }
  c.save();
  c.translate(190, 392);
  c.rotate(-0.1);
  label(bonus > 0 ? "MULTIBALL!" : "BUTTCOIN", 0, 5, 35, "#b62756");
  label(bonus > 0 ? "MULTIBALL!" : "BUTTCOIN", 0, 0, 35, white);
  label("★  ORBIT  ★", 0, 26, 21, gold);
  c.restore();
  tracks.forEach(drawOrbit);
  plate(122, 440, 136, 34, 9, dark, aqua);
  label(
    noticeTime > 0
      ? notice
      : multiplier + "×   •   " + bumpers.filter((p) => p.lit).length + "/6",
    190,
    464,
    20,
    noticeTime > 0 ? gold : aqua,
  );

  for (let i = 0; i < 8; i++)
    rect(386, 626 - i * 5, 18, 3, i < charge * 8 ? pink : white);
  if (!balls.length) {
    token(395, 565 + charge * 22, 11);
    label(
      charging ? "RELEASE TO LAUNCH" : "Hold Space or the table to launch",
      190,
      623,
      22,
      white,
    );
  } else
    label("◀   LEFT     •     FLIP     •     RIGHT   ▶", 190, 623, 19, aqua);
  for (let b of balls) {
    let { x, y } = b.position;
    if (b.ride) {
      for (let n = 1; n < 7; n++) {
        const tail = b.ride.route.at(Math.max(0, b.ride.t - 0.009 * n));
        disc(tail.x, tail.y, 8 - n, b.ride.route.color);
      }
    }
    halo(x, y, 25, "#fffabcbb");
    disc(x, y, 12, white);
    token(x, y, 10);
  }
}
boot({
  reset,
  tick,
  draw,
  press: pullPlunger,
  touch: (x) => (!balls.length ? "action" : x < 190 ? "left" : "right"),
});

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
    bar(X(127), 403, X(78), 472, 13, pink);
    bar(X(177), 275, X(125), 175, 10, aqua, "ramp").isSensor = true;
    bar(X(153), 305, X(127), 356, 10, gold);
  }
  flippers = [-1, 1].map((s) => ({
    s,
    x: 190 + s * 94,
    body: bar(0, 0, 75, 0, 16, white, "flip"),
    angle: 0.4,
  }));
  bumpers = [
    [132, 216],
    [252, 216],
    [192, 300],
  ].map(([x, y]) => ({
    x,
    y,
    flash: 0,
    body: add(Bodies.circle(x, y, 29, { isStatic: true, restitution: 1 })),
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
        award(50 * multiplier);
        pop.lit = true;
        sparks(pop.x, pop.y, gold, 14);
        if (bumpers.every((p) => p.lit)) {
          multiplier = Math.min(5, multiplier + 1);
          bumpers.forEach((p) => (p.lit = false));
          tone(890, 0.17);
        }
        tone(290);
        let a = Math.atan2(b.position.y - pop.y, b.position.x - pop.x);
        Body.setVelocity(b, { x: 11 * Math.cos(a), y: 11 * Math.sin(a) });
      }
      let rail = rails.find((r) => r.body === other);
      if (rail?.kind === "ramp" && b.velocity.y < -1) {
        award(25);
        tone(450);
        Body.setVelocity(b, { x: b.position.x < 190 ? 5 : -5, y: -11 });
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

const boostDisplay = document.querySelector("#boost"),
  recordDisplay = document.querySelector("#record");
function draw() {
  if (boostDisplay.textContent !== multiplier + "×")
    boostDisplay.textContent = multiplier + "×";
  if (recordDisplay.textContent !== String(best))
    recordDisplay.textContent = best;
  halo(192, 260, 246, "#b1295777");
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
  label("★   MULTIBALL   ★", 191, 81, 19, gold);
  for (let p of bumpers) {
    const light = p.lit ? aqua : pink;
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
    if (kind === "flip" || kind === "ramp" || body.position.y > 300) {
      const a = body.angle,
        x = body.position.x,
        y = body.position.y;
      const len =
        kind === "flip"
          ? 29
          : kind === "ramp"
            ? 49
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
  for (let s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      let x = 190 + s * (133 + j * 15),
        y = 197 + j * 28;
      line(x - 5, y + 4, x, y - 4, white, 3);
      line(x + 5, y + 4, x, y - 4, white, 3);
    }
  c.save();
  c.translate(190, 392);
  c.rotate(-0.1);
  label(bonus > 0 ? "MULTIBALL!" : "BUTTCOIN", 0, 5, 43, "#b62756");
  label(bonus > 0 ? "MULTIBALL!" : "BUTTCOIN", 0, 0, 43, white);
  label("★  PINBALL  ★", 0, 26, 23, gold);
  c.restore();
  plate(150, 440, 80, 34, 10, dark, pink);
  label(multiplier + "×", 190, 465, 24, aqua);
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

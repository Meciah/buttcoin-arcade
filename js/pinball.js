const { Engine, Events, Bodies, Body, Composite } = Matter;
let engine,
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
            ball(230, 80, -3, 2);
          }
        }
      }
      let pop = bumpers.find((p) => p.body === other);
      if (pop) {
        pop.flash = 0.14;
        award(50);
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
      if (!balls.length) lose();
    }
}
function draw() {
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = "#53234d";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(191, 248, 106 + i * 14, 0, Math.PI * 2);
    c.stroke();
  }
  for (let l of lamps) {
    disc(l.x, 124, 21, l.on ? gold : "#652344");
    disc(l.x, 124, 18, l.on ? white : dark);
    label("BUTT"[lamps.indexOf(l)], l.x, 133, 26, l.on ? dark : gold);
  }
  for (let p of bumpers) {
    disc(p.x, p.y, 35, p.flash > 0 ? white : pink);
    disc(p.x, p.y, 30, dark);
    token(p.x, p.y, 24);
  }
  for (let { body, color } of rails) {
    let v = body.vertices;
    c.fillStyle = color;
    c.beginPath();
    v.forEach((p) => c.lineTo(p.x, p.y));
    c.closePath();
    c.fill();
  }
  for (let s of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      let x = 190 + s * (137 + row * 15),
        y = 200 + row * 28;
      label("▲", x, y, 18, white);
    }
    for (let row = 0; row < 4; row++)
      disc(190 + s * 155, 370 + row * 22, 5, row % 2 ? gold : pink);
  }
  label(bonus > 0 ? "MULTIBALL!" : "BUTTCOIN", 190, 399, 36, gold);
  label("★  PINBALL  ★", 190, 430, 22, pink);
  for (let i = 0; i < 8; i++)
    rect(386, 626 - i * 5, 18, 3, i < charge * 8 ? pink : white);
  if (!balls.length) {
    token(395, 565 + charge * 23, 11);
    label("Hold Launch or Space, then release", 190, 622, 21);
  } else label("◀    FLIP    ▶", 190, 622, 22, aqua);
  for (let b of balls) token(b.position.x, b.position.y, 11);
}
boot({
  reset,
  tick,
  draw,
  press: pullPlunger,
  touch: (x) => (!balls.length ? "action" : x < 190 ? "left" : "right"),
});

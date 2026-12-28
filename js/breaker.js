let balls, bricks, drops, paddle, wide, slow;
const width = () => (wide > 0 ? 144 : 90);
function move(x) {
  paddle = Math.max(width() / 2, Math.min(420 - width() / 2, x));
}
function serve() {
  balls = [];
  drops = [];
  wide = slow = 0;
  paddle = 210;
}
function rack() {
  serve();
  bricks = Array.from({ length: 8 * Math.min(10, 5 + level) }, (_, i) => ({
    x: 11 + (i % 8) * 50,
    y: 90 + Math.floor(i / 8) * 27,
    color: [pink, "#ff7247", gold, "#ace84b", aqua][Math.floor(i / 8) % 5],
  }));
}
function launch(key, x) {
  if (x != null) move(x);
  if (key === "action" && !balls.length) {
    balls.push({ x: paddle, y: 563, vx: 150, vy: -300 });
    tone(370);
  }
}
function tick(dt) {
  move(paddle + dt * 410 * (down("right") - down("left")));
  wide -= dt;
  slow -= dt;
  for (let d of drops) {
    d.y += 160 * dt;
    if (d.y >= 566 && d.y < 595 && Math.abs(d.x - paddle) < width() / 2 + 9) {
      if (d.kind === "W") wide = 12;
      if (d.kind === "S") slow = 10;
      if (d.kind === "M" && balls.length < 6)
        balls.push({ ...balls[0], vx: -balls[0].vx || 150 });
      d.y = 700;
      tone(950);
    }
  }
  drops = drops.filter((d) => d.y < 660);
  const speed = (slow > 0 ? 0.67 : 1) * Math.min(1.7, 1 + 0.09 * (level - 1));
  for (let b of balls) {
    let prevY = b.y;
    b.x += b.vx * dt * speed;
    b.y += b.vy * dt * speed;
    if (b.x < 10 || b.x > 410) {
      b.x = Math.max(10, Math.min(410, b.x));
      b.vx *= -1;
      tone(260);
    }
    if (b.y < 51) {
      b.vy = Math.abs(b.vy);
      b.y = 51;
    }
    if (
      b.vy > 0 &&
      b.y >= 566 &&
      prevY < 566 &&
      Math.abs(b.x - paddle) <= width() / 2 + 6
    ) {
      b.vx = (260 * (b.x - paddle)) / (width() / 2 + 6);
      b.vy = -Math.sqrt(335 ** 2 - b.vx ** 2);
      tone(460);
    }
    let i = bricks.findIndex(
      (t) =>
        b.x > t.x - 10 && b.x < t.x + 56 && b.y > t.y - 10 && b.y < t.y + 32,
    );
    if (i >= 0) {
      let [t] = bricks.splice(i, 1);
      if (prevY <= t.y - 10 || prevY >= t.y + 32) b.vy *= -1;
      else b.vx *= -1;
      award(10 * level);
      tone(550 + i * 6);
      if (Math.random() < 0.19)
        drops.push({
          x: t.x + 23,
          y: t.y,
          kind: "WSM"[Math.floor(Math.random() * 3)],
        });
      if (!bricks.length) {
        award(250);
        level++;
        rack();
        return;
      }
    }
  }
  if (balls.length) {
    balls = balls.filter((b) => b.y < 655);
    if (!balls.length) {
      lose();
      serve();
    }
  }
}
function draw() {
  label("LEVEL " + level, 210, 70, 20);
  for (let t of bricks) {
    rect(t.x, t.y, 46, 22, t.color);
    rect(t.x, t.y, 46, 4, "#fff7");
    rect(t.x, t.y + 17, 46, 5, "#250c4544");
  }
  for (let d of drops) {
    disc(d.x, d.y, 15, aqua);
    label(d.kind, d.x, d.y + 8, 22, dark);
  }
  if (!balls.length) {
    token(paddle, 564, 10);
    label("Tap or press Space to serve", 210, 470, 28);
  }
  for (let b of balls) token(b.x, b.y, 10);
  rect(paddle - width() / 2, 576, width(), 16, gold);
  rect(paddle - width() / 2, 576, width(), 4, white);
  label("W  Wide       S  Slow       M  Multiball", 210, 624, 21, aqua);
}
boot({ reset: rack, tick, draw, press: launch, move });

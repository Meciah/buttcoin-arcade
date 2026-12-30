let chain, balls, bricks, drops, paddle, wide, slow;
const width = () => (wide > 0 ? 144 : 90);
function move(x) {
  paddle = Math.max(width() / 2, Math.min(field - width() / 2, x));
}
function serve() {
  balls = [];
  drops = [];
  wide = slow = 0;
  paddle = field / 2;
  chain = 0;
}
function rack() {
  serve();

  const cols = Math.min(13, Math.max(7, Math.round((field - 20) / 50)));
  const rows = Math.min(10, 5 + level);
  bricks = [];
  for (let r = 0; r < rows; r++)
    for (let j = 0; j < cols; j++) {
      if (level % 3 === 2 && r < 3 && Math.abs(j - (cols - 1) / 2) < 3 - r)
        continue;
      if (level % 3 === 0 && (j + r) % 4 === 0) continue;
      const step = (field - 16) / cols;
      bricks.push({
        x: 10 + j * step,
        y: 86 + r * 29,
        w: step - 4,
        hp: (r + j * 2 + level) % 9 === 0 ? 2 : 1,
        color: [pink, "#ff7845", gold, "#a2ed57", aqua, "#5cbaff", "#c596ff"][
          r % 7
        ],
      });
    }
}
function resize(scale) {
  if (!balls.length && lives === 3 && score === 0) {
    rack();
    return;
  }
  paddle *= scale;
  for (const b of [...balls, ...drops]) b.x *= scale;
  for (const t of bricks) {
    t.x *= scale;
    t.w *= scale;
  }
}
function launch(key, x) {
  if (x != null) move(x);
  if (key === "action" && !balls.length) {
    balls.push({ x: paddle, y: 563, vx: 150, vy: -300 });
    tone(370);
  }
}
function tick(dt) {
  move(
    paddle + dt * Math.max(410, field * 0.8) * (down("right") - down("left")),
  );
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
    if (b.x < 10 || b.x > field - 10) {
      b.x = Math.max(10, Math.min(field - 10, b.x));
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
      chain = 0;
      tone(460);
      sparks(b.x, 570, gold, 6);
    }
    let i = bricks.findIndex(
      (t) =>
        b.x > t.x - 10 &&
        b.x < t.x + (t.w ?? 46) + 10 &&
        b.y > t.y - 10 &&
        b.y < t.y + 32,
    );
    if (i >= 0) {
      let t = bricks[i];
      if (prevY <= t.y - 10 || prevY >= t.y + 32) b.vy *= -1;
      else b.vx *= -1;
      sparks(t.x + (t.w || 46) / 2, t.y + 10, t.color);
      if (t.hp === 2) {
        if (prevY <= t.y - 10) b.y = t.y - 10;
        else if (prevY >= t.y + 32) b.y = t.y + 32;
        else b.x = b.vx > 0 ? t.x + t.w + 10 : t.x - 10;
        t.hp = 1;
        t.cracked = true;
        tone(190);
        continue;
      }
      bricks.splice(i, 1);
      chain = Math.min(5, chain + 1);
      award(10 * level * chain);
      tone(550 + i * 6);
      if (Math.random() < 0.19)
        drops.push({
          x: t.x + (t.w || 46) / 2,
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
  const mid = field / 2;
  label("LEVEL " + level + "    /    " + bricks.length + " LEFT", mid, 70, 20);
  for (let t of bricks) {
    const { x, y, w, color } = t;
    plate(x, y, w, 24, 4, "#050c1c");
    plate(x, y, w, 21, 4, gradient(y, 21, [color, color, "#192140"]), color);
    rect(x + 3, y + 2, w - 6, 3, "#fff8");
    if (w > 57 && t.hp !== 2 && !t.cracked) {
      line(x + 10, y + 15, x + 18, y + 7, "#ffffff45", 2);
      line(x + 16, y + 15, x + 24, y + 7, "#ffffff45", 2);
    }
    if (t.hp === 2) {
      plate(x + w / 2 - 7, y + 6, 14, 11, 2, dark);
      rect(x + w / 2 - 4, y + 8, 8, 2, white);
      rect(x + w / 2 - 4, y + 12, 8, 2, white);
    }
    if (t.cracked) {
      line(x + w * 0.5, y, x + w * 0.4, y + 11, dark, 2);
      line(x + w * 0.4, y + 11, x + w * 0.6, y + 21, dark, 2);
    }
  }
  for (let d of drops) {
    halo(d.x, d.y, 32, "#00fffb99");
    disc(d.x, d.y, 15, aqua);
    label(d.kind, d.x, d.y + 8, 22, dark);
  }
  if (!balls.length) {
    token(paddle, 564, 10);
    banner(
      level === 1 ? "BUTT BREAKER" : "LEVEL " + level,
      touchControls.matches
        ? "Tap to serve • Drag to aim"
        : "Launch the coin · Click or Space",
      393,
      aqua,
    );
  }
  for (let b of balls) {
    halo(b.x, b.y, 25, "#ffb141aa");
    token(b.x, b.y, 11);
  }
  const x = paddle - width() / 2;
  plate(
    x,
    576,
    width(),
    18,
    8,
    gradient(576, 18, [white, gold, "#db5030"]),
    gold,
  );
  plate(x + 11, 578, width() - 22, 13, 5, dark);
  for (let i = -2; i <= 2; i++)
    rect(paddle + i * 10 - 3, 582, 6, 5, wide > 0 ? gold : aqua);
  const active = [
    wide > 0 ? "WIDE " + Math.ceil(wide) + "s" : "",
    slow > 0 ? "SLOW " + Math.ceil(slow) + "s" : "",
    chain > 1 ? "CHAIN ×" + chain : "",
  ].filter(Boolean);
  label(
    active.join("    ") || "W  Wide       S  Slow       M  Multiball",
    mid,
    624,
    21,
    aqua,
  );
}
boot({ reset: rack, tick, draw, press: launch, move, resize });

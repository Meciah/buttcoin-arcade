// Local cabinet illustrations share a dusk skyline and the original coin.
const logo = new Image(),
  bird = new Image();
logo.src = "assets/img/logo-circle.png";
bird.src = "assets/img/flappy-butt-mid.png";
function paint(canvas) {
  const c = canvas.getContext("2d"),
    id = canvas.dataset.art;
  const [sky, horizon, light] = {
    flappy: ["#442275", "#ff6843", "#ffbd46"],
    pinball: ["#300e43", "#c11c62", "#ff7195"],
    breaker: ["#10295e", "#158cb5", "#60ffe5"],
    invaders: ["#170f40", "#813aac", "#caa1ff"],
  }[id];
  const box = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function line(x, y, u, v, w, color) {
    c.lineCap = "round";
    c.lineWidth = w;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function circle(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  function coin(x, y, r) {
    circle(x, y + 4, r + 3, "#321432");
    circle(x, y, r + 2, "#ffeb85");
    if (logo.naturalWidth) c.drawImage(logo, x - r, y - r, r * 2, r * 2);
  }
  const g = c.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, sky);
  g.addColorStop(0.83, horizon);
  g.addColorStop(1, "#220f3b");
  box(0, 0, 360, 320, g);
  for (let i = 0; i < 85; i++) {
    let x = (i * 173) % 360,
      y = (i * i * 3) % 258;
    box(x, y, 3, 3, "#ffefd988");
    if (i % 13 === 0) {
      box(x - 5, y, 13, 2, "white");
      box(x, y - 6, 2, 14, "white");
    }
  }
  for (let i = 0; i < 36; i++) {
    let h = 20 + ((i * i) % 54);
    box(i * 10, 320 - h, 12, h, "#201438");
    for (let j = 0; j < h - 7; j += 12)
      box(i * 10 + 2, 325 - h + j, 4, 4, light);
  }
  if (id === "flappy") {
    circle(180, 165, 101, "#ffcf57");
    for (let i = 0; i < 9; i++) box(74, 168 + i * 11, 212, 2 + i, "#ff8343");
    for (let x of [-14, 312]) {
      for (let y of [-110, 225]) {
        box(x, y, 62, 194, "#451834");
        box(x + 6, y, 50, 190, "#e63b4f");
        box(x + 12, y, 8, 190, "#ffa359");
        box(x - 6, y < 0 ? 57 : y, 74, 34, "#481537");
        box(x, y < 0 ? 62 : y + 5, 62, 20, "#ff6852");
      }
    }
    if (bird.naturalWidth) c.drawImage(bird, 25, -1, 310, 310);
  }
  if (id === "pinball") {
    for (let s of [-1, 1]) {
      line(180 + 165 * s, 5, 180 + 109 * s, 189, 21, "#2b0b30");
      line(180 + 165 * s, 5, 180 + 109 * s, 189, 8, "#ff89b0");
      for (let y of [0, 8, 13])
        line(
          180 + 123 * s,
          239 - y,
          180 + 25 * s,
          275 - y,
          32,
          y === 0 ? "#321335" : y === 8 ? "#ec384c" : "#ffce5b",
        );
    }
    for (let [x, y] of [
      [91, 117],
      [269, 117],
      [180, 68],
    ]) {
      circle(x, y, 49, "#5b163d");
      circle(x, y - 6, 44, "#ff6191");
      circle(x, y - 6, 37, "#ffebcb");
      circle(x, y - 6, 31, "#b81649");
      coin(x, y - 6, 24);
    }
    for (let i = 0; i < 4; i++)
      line(165 + i * 10, 201, 230 + i * 12, 125, 8, "#ffc376");
    coin(158, 202, 39);
  }
  if (id === "breaker") {
    for (let i = 0; i < 30; i++) {
      let x = (i % 6) * 56 + 14,
        y = 30 + Math.floor(i / 6) * 29;
      if ([0, 1, 6, 20, 21, 26, 27, 28].includes(i)) continue;
      box(x, y, 52, 26, "#0b203c");
      box(
        x,
        y,
        51,
        22,
        ["#ff5262", "#ff9030", "#ffd651", "#57febe", "#49baff"][
          Math.floor(i / 6)
        ],
      );
      box(x, y, 51, 5, "#fff8");
    }
    for (let i = 0; i < 8; i++)
      box(235 + i * i * 1.3, 142 + i * 5, 10, 10, light);
    line(135, 255, 207, 181, 20, "#ffffb588");
    coin(209, 181, 32);
    line(97, 272, 225, 272, 33, "#1e1638");
    line(97, 265, 225, 265, 27, "#ff8632");
    line(97, 258, 225, 258, 10, "#ffed87");
  }
  if (id === "invaders") {
    function alien(x, y, w, color) {
      [
        "010000010",
        "001111100",
        "011111110",
        "110111011",
        "111111111",
        "101111101",
        "001000100",
      ].forEach((row, i) =>
        [...row].forEach((b, j) => {
          if (b === "1") box(x + w * (j - 4.5), y + i * w, w, w, color);
        }),
      );
    }
    alien(180, 38, 13, "#ff6790");
    for (let i of [-1, 1]) {
      alien(180 + i * 118, 92, 7, "#85fff6");
      alien(180 + i * 82, 168, 6, "#ffcc58");
      line(180 + i * 118, 161, 180 + i * 118, 194, 5, "#ff5f7a");
    }
    line(180, 153, 180, 188, 7, "#ffffaa");
    for (let i = 0; i < 8; i++)
      box(168 - i * 9, 214 + i * 9, 24 + i * 18, 10, "#83fcff");
    box(165, 274, 30, 38, "#ff5d43");
    coin(180, 254, 34);
  }
}
document.querySelectorAll("[data-art]").forEach(paint);
Promise.allSettled([logo.decode(), bird.decode()]).then(() =>
  document.querySelectorAll("[data-art]").forEach(paint),
);

// Local cabinet illustrations share a dusk skyline and the original coin.
const logo = new Image(),
  bird = new Image();
logo.src = "assets/img/logo-circle.png";
bird.src = "assets/img/flappy-butt-mid.png";
function paint(canvas) {
  const c = canvas.getContext("2d"),
    id = canvas.dataset.art;
  // Keep the pixel geometry, but render curves and card faces crisply on phones.
  const density = Math.min(2, Math.ceil(window.devicePixelRatio || 1));
  canvas.width = 360 * density;
  canvas.height = 320 * density;
  c.scale(density, density);
  const [sky, horizon, light] = {
    blackjack: ["#092c32", "#0b765c", "#8bdfbe"],
    slots: ["#481630", "#d93c46", "#ff8360"],
    poker: ["#131f56", "#315ac3", "#91baff"],
    roulette: ["#311928", "#98402b", "#ffc961"],
    solitaire: ["#07393a", "#18a272", "#65eab3"],
    minesweeper: ["#492334", "#f77553", "#ffa298"],
    mahjong: ["#11224f", "#347ccb", "#88cfff"],
    checkers: ["#3e1831", "#e69233", "#f7ca6b"],
    flappy: ["#442275", "#ff6843", "#ffbd46"],
    pinball: ["#061d25", "#16846c", "#ffd784"],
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
    c.save();
    c.shadowColor = "#13081cb0";
    c.shadowBlur = 12 * density;
    c.shadowOffsetY = 5 * density;
    circle(x, y + 4, r + 3, "#321432");
    c.restore();
    circle(x, y, r + 2, "#ffeb85");
    if (logo.naturalWidth) c.drawImage(logo, x - r, y - r, r * 2, r * 2);
  }
  const g = c.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, sky);
  g.addColorStop(0.83, horizon);
  g.addColorStop(1, "#220f3b");
  box(0, 0, 360, 320, g);
  const glow = c.createRadialGradient(180, 148, 25, 180, 148, 210);
  glow.addColorStop(0, light + "43");
  glow.addColorStop(1, "#14082033");
  box(0, 0, 360, 320, glow);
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

  function glyph(text, x, y, size, color) {
    c.textAlign = "center";
    c.font = "bold " + size + "px Georgia,serif";
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  function ivory(x, y, w, h) {
    c.beginPath();
    c.roundRect(x, y + 8, w, h, 10);
    c.fillStyle = "#211126";
    c.fill();
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fillStyle = "#fff2cf";
    c.fill();
  }
  if (id === "blackjack" || id === "poker") {
    const poker = id === "poker";
    const faces = poker ? ["10", "J", "Q", "K", "A"] : ["A", "K"];
    faces.forEach((face, i) => {
      const offset = i - (faces.length - 1) / 2;
      c.save();
      c.translate(180, 265);
      c.rotate(offset * (poker ? 0.224 : 0.46));
      ivory(-70, -215, 140, 203);
      const suit = poker ? "♦" : i ? "♠" : "♥",
        ink = poker || !i ? "#b8222c" : "#25172b";
      glyph(face, -48, -171, 32, ink);
      glyph(suit, -48, -139, 32, ink);
      glyph(suit, 8, -65, 95, ink);
      c.restore();
    });
    coin(113, 229, 42);
    if (!poker) {
      circle(251, 216, 55, "#ffd893");
      circle(251, 216, 49, "#143528");
      glyph("21", 251, 235, 56, "#ffdf94");
    }
  }
  if (id === "slots") {
    box(44, 92, 276, 180, "#481930");
    box(32, 86, 290, 166, "#ffaf34");
    box(40, 94, 274, 150, "#9e183b");
    for (let j = 0; j < 3; j++) {
      const x = 51 + j * 88;
      box(x, 107, 78, 122, "#ffe2af");
      box(x, 123, 78, 89, "#fff2d7");
      glyph("7", x + 39, 201, 96, "#c92236");
    }
    for (let j = 0; j < 10; j++) {
      circle(46 + j * 29, 96, 4, "#fffecd");
      circle(46 + j * 29, 242, 4, "#fffecd");
    }
    coin(180, 76, 43);
    line(327, 188, 341, 121, 10, "#f6d7ac");
    circle(341, 114, 16, "#ff4243");
  }
  if (id === "roulette") {
    for (const [r, color] of [
      [132, "#6b2418"],
      [125, "#ffa738"],
      [118, "#321316"],
      [111, "#efbd77"],
    ])
      circle(180, 163, r, color);
    for (let j = 0; j < 37; j++) {
      c.beginPath();
      c.moveTo(180, 163);
      c.arc(
        180,
        163,
        110,
        (j * 2 * Math.PI) / 37,
        ((j + 0.93) * 2 * Math.PI) / 37,
      );
      c.fillStyle = j === 0 ? "#16844c" : j % 2 ? "#b32735" : "#211929";
      c.fill();
    }
    circle(180, 163, 74, "#ffb153");
    circle(180, 163, 66, "#7b2e1b");
    coin(180, 163, 47);
    circle(254, 107, 13, "#fffff4");
  }
  if (id === "solitaire") {
    for (let i = -1; i <= 1; i++) {
      c.save();
      c.translate(180, 259);
      c.rotate(0.39 * i);
      ivory(-69, -208, 138, 201);
      glyph("A", -44, -162, 42, i === 1 ? "#cb2940" : "#17162a");
      glyph(i === 1 ? "♥" : "♠", 0, -72, 90, i === 1 ? "#cb2940" : "#17162a");
      c.restore();
    }
    coin(115, 213, 49);
  }
  if (id === "minesweeper") {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const x = 26 + i * 77,
          y = 50 + j * 77;
        box(x, y, 77, 77, "#444259");
        box(x, y, 72, 72, "#fff");
        box(x + 7, y + 7, 65, 65, "#c8c9d0");
      }
    glyph("1", 63, 184, 56, "#1e44bb");
    glyph("2", 295, 258, 56, "#058352");
    glyph("⚑", 295, 110, 59, "#c51c30");
    for (let i = 0; i < 10; i++)
      line(
        176,
        161,
        176 + 88 * Math.sin(i * 0.628),
        161 + 88 * Math.cos(i * 0.628),
        14,
        "#191425",
      );
    circle(176, 161, 68, "#191425");
    coin(176, 161, 54);
  }
  if (id === "mahjong") {
    for (let i of [-1, 1]) {
      c.save();
      c.translate(180 + i * 71, 151);
      c.rotate(i * 0.13);
      // A matching pair of sevens from the game's Coins suit.
      for (const [y, color] of [[-78, "#101e38"], [-83, "#177069"], [-91, "#d5ad6a"]]) {
        c.beginPath();
        c.roundRect(-64, y, 128, 182, 13);
        c.fillStyle = color;
        c.fill();
      }
      ivory(-64, -96, 128, 182);
      const face = c.createLinearGradient(-60, -92, 60, 82);
      face.addColorStop(0, "#fffefa");
      face.addColorStop(1, "#f2e3bc");
      c.beginPath();
      c.roundRect(-59, -91, 118, 172, 8);
      c.fillStyle = face;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = "#dbbd81";
      c.stroke();
      glyph("7", 0, -15, 85, "#be3036");
      coin(0, 32, 36);
      c.restore();
    }
  }
  if (id === "checkers") {
    c.save();
    c.translate(180, 165);
    c.rotate(-0.18);
    for (let i = -2; i < 2; i++)
      for (let j = -2; j < 2; j++)
        box(i * 72, j * 63, 73, 64, (i + j) % 2 ? "#743322" : "#efba76");
    c.restore();
    c.save();
    c.filter = "grayscale(1)";
    coin(244, 115, 58);
    c.restore();
    coin(123, 197, 69);
    glyph("♛", 121, 154, 78, "#ffda49");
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
      line(180 + 165 * s, 5, 180 + 109 * s, 189, 8, "#ffda7d");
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
      circle(x, y, 49, "#09232b");
      circle(x, y - 6, 44, "#ef9c40");
      circle(x, y - 6, 37, "#ffebcb");
      circle(x, y - 6, 31, "#104542");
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
function filterShelves() {
  const active = ["#classics", "#arcade", "#casino"].includes(location.hash)
    ? location.hash
    : "#games";
  document.querySelectorAll(".filters a").forEach((a) => {
    if (a.hash === active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document
    .querySelectorAll("[data-category]")
    .forEach(
      (row) =>
        (row.hidden =
          active !== "#games" && active !== "#" + row.dataset.category),
    );
}
addEventListener("hashchange", filterShelves);
filterShelves();

// Save only navigation context. Every Classic still starts with a new board.
document.querySelectorAll(".cab").forEach((link) => {
  link.addEventListener("click", () => {
    try {
      sessionStorage.setItem(
        "arcade-return",
        JSON.stringify({
          path: link.pathname,
          category: location.hash || "#games",
          y: window.scrollY,
        }),
      );
    } catch {}
  });
});
window.addEventListener("pageshow", () => {
  try {
    const last = JSON.parse(sessionStorage.getItem("arcade-return"));
    if (!last || last.category !== (location.hash || "#games")) return;
    const target = [...document.querySelectorAll(".cab")].find(
      (a) => a.pathname === last.path,
    );
    if (!target) return;
    sessionStorage.removeItem("arcade-return");
    document.fonts.ready.then(() =>
      requestAnimationFrame(() => {
        window.scrollTo(0, last.y);
        target.focus({ preventScroll: true });
        const box = target.getBoundingClientRect();
        if (box.bottom < 0 || box.top >= innerHeight)
          target.scrollIntoView({ block: "center" });
      }),
    );
  } catch {}
});

// Duplicate the ribbon for a seamless loop, without repeating it to screen readers.
const ribbon = document.querySelector(".ticker-track");
const sayings = ribbon.firstElementChild.textContent.split("◆")
  .map((s) => s.trim()).filter(Boolean);
const previous = Number(ArcadeStore.getItem("arcade-lore") ?? -1);
const first = previous < 0 ? 0 :
  (previous + 1 + Math.floor(Math.random() * (sayings.length - 1))) % sayings.length;
ArcadeStore.setItem("arcade-lore", first);
ribbon.firstElementChild.textContent =
  [...sayings.slice(first), ...sayings.slice(0, first)].join(" ◆ ") + " ◆ ";
const repeat = ribbon.firstElementChild.cloneNode(true);
repeat.setAttribute("aria-hidden", "true");
ribbon.append(repeat);
const bannerButton = document.querySelector(".ticker button");
function pauseBanner(paused) {
  ribbon.style.animationPlayState = paused ? "paused" : "running";
  bannerButton
    .querySelector("path")
    .setAttribute("d", paused ? "M6 3v18l15-9z" : "M5 4h5v16H5zM14 4h5v16h-5z");
  bannerButton.title = paused ? "Play banner" : "Pause banner";
  bannerButton.setAttribute("aria-label", bannerButton.title);
}
const motion = matchMedia("(prefers-reduced-motion: reduce)");
pauseBanner(motion.matches);
motion.addEventListener("change", () => pauseBanner(motion.matches));
bannerButton.onclick = () =>
  pauseBanner(ribbon.style.animationPlayState === "running");

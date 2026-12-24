const toggle = document.getElementById("navToggle");
const links = document.getElementById("navLinks");
if (toggle && links) {
  const setOpen = (open) => {
    links.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => {
    setOpen(!links.classList.contains("open"));
  });
  links.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}

const wingFrames = [
  "assets/img/flappy-butt-down.png?v=9",
  "assets/img/flappy-butt-mid.png?v=9",
  "assets/img/flappy-butt-up.png?v=9",
  "assets/img/flappy-butt-mid.png?v=9",
];
const wingBirds = document.querySelectorAll(".hero-bird, .featured-stage img");
if (wingBirds.length) {
  let frame = 0;
  setInterval(() => {
    frame = (frame + 1) % wingFrames.length;
    wingBirds.forEach((img) => {
      img.src = wingFrames[frame];
    });
  }, 120);
}

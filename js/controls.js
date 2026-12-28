const machine = document.querySelector(".machine");
const fullButton = document.querySelector("#full");
function syncFull() {
  fullButton.textContent =
    document.fullscreenElement || machine.classList.contains("wide")
      ? "Exit full"
      : "Full screen";
}
fullButton.onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (machine.classList.contains("wide")) machine.classList.remove("wide");
  else
    try {
      await machine.requestFullscreen();
    } catch {
      machine.classList.add("wide");
    }
  syncFull();
};
document.addEventListener("fullscreenchange", syncFull);
document.addEventListener("click", (e) => {
  if (e.target.matches("button") && e.detail) e.target.blur();
});

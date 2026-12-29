// One public nickname per browser. Keep the identity used by legacy Flappy and chat.
const ArcadePlayer = (() => {
  const key = "buttcoin-arcade-name",
    idKey = "buttcoin-arcade-chat-id";
  const validId = (id) =>
    typeof id === "string" && /^[a-zA-Z0-9_-]{4,40}$/.test(id);
  let id = ArcadeStore.getItem(idKey);
  if (!validId(id)) {
    id =
      "butt-" +
      Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    ArcadeStore.setItem(idKey, id);
  }
  const alias = (id) => "buttcoiner-" + id.slice(-5).toLowerCase();
  function clean(raw) {
    if (
      typeof raw !== "string" ||
      /[\p{Cc}\p{Cf}]/u.test(raw) ||
      !/[\p{L}\p{N}\p{S}]/u.test(raw)
    )
      return "";
    const result = ButtFilter.check(raw.replace(/\s+/g, " "), { max: 16 });
    return result.ok && !/^buttcoiner$/i.test(result.value) ? result.value : "";
  }
  function display(raw, owner) {
    const value = clean(raw);
    const previous = "Peach-" + owner.slice(-6).toUpperCase();
    return !value || value === previous ? alias(owner) : value;
  }
  const name = () => display(ArcadeStore.getItem(key), id);
  function save(value) {
    const next = clean(value);
    if (!next) return false;
    if (name() !== next) {
      ArcadeStore.setItem(key, next);
      window.dispatchEvent(new Event("playerchange"));
    }
    return true;
  }
  const field = document.querySelector("[data-board-name]");
  if (field) {
    const note = document.querySelector("[data-name-note]");
    const hint = note.textContent;
    function commit() {
      const ok = save(field.value);
      note.textContent = ok
        ? ArcadeStore.temporary
          ? "Saved for this session."
          : "Name saved on this device."
        : "Choose another name (1–16 characters). Still playing as " +
          name() +
          ".";
      field.setAttribute("aria-invalid", String(!ok));
      if (ok) field.value = name();
    }
    field.value = name();
    field.addEventListener("focus", () => field.select());
    field.addEventListener("input", () => {
      note.textContent = hint;
      field.removeAttribute("aria-invalid");
    });
    field.addEventListener("change", commit);
    field.form?.addEventListener("submit", (e) => {
      e.preventDefault();
      commit();
    });
    window.addEventListener("pageshow", () => {
      field.value = name();
      note.textContent = hint;
    });
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== key) return;
    if (field && document.activeElement !== field) field.value = name();
    window.dispatchEvent(new Event("playerchange"));
  });
  return { id, validId, alias, name, clean, display, save };
})();

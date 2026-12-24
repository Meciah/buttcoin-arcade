(() => {
  // Hard-block list for hate speech and slurs. Kept in this file so the chat
  // can refuse those messages before they are sent or shown.
  const BLOCKED = [
    "nigger", "nigga", "niggas", "nigguh", "niggah", "negroes",
    "coon", "coons", "jigaboo", "jiggaboo", "porchmonkey", "mooncricket",
    "spic", "spick", "wetback", "beaner", "beaners",
    "chink", "chinks", "gook", "gooks", "zipperhead", "slant eye", "slanteye",
    "jap", "japs",
    "kike", "kikes", "hymie", "heeb", "heebs",
    "raghead", "towelhead", "sandnigger", "cameljockey",
    "paki", "pakis",
    "injun", "redskin", "redskins", "squaw",
    "gyppo", "gypo", "pikey",
    "faggot", "faggots", "fag", "fags", "fagot", "dyke", "dykes",
    "tranny", "trannies", "shemale", "heshe",
    "retard", "retards", "retarded", "tard",
    "cripple", "spaz", "spastic",
    "hitler", "heilhitler", "whitepower", "siegheil",
    "kkk", "ku klux", "gas the",
    "rapekid", "childporn", "child porn", "kiddieporn", "pedo", "paedo", "pedophile", "paedophile",
  ];

  const LEET = {
    "0": "o",
    "1": "i",
    "3": "e",
    "4": "a",
    "5": "s",
    "7": "t",
    "@": "a",
    "$": "s",
    "!": "i",
    "+": "t",
    "|": "i",
  };

  function normalize(text) {
    return String(text || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[013457@$!+|]/g, (ch) => LEET[ch] || ch)
      .replace(/(.)\1{2,}/g, "$1$1");
  }

  function tokens(text) {
    return normalize(text)
      .replace(/[^a-z]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function compact(text) {
    return normalize(text).replace(/[^a-z]/g, "");
  }

  function hasBlocked(text) {
    const words = tokens(text);
    const joined = words.join(" ");
    const packed = compact(text);

    for (const term of BLOCKED) {
      const clean = term.replace(/[^a-z\s]/g, "");
      if (!clean) continue;
      if (clean.includes(" ")) {
        if (joined.includes(clean) || packed.includes(clean.replace(/\s+/g, ""))) return true;
        continue;
      }
      if (words.includes(clean)) return true;
      // Longer unique slurs still match when letters are spaced out.
      if (clean.length >= 5 && packed.includes(clean)) return true;
    }
    return false;
  }

  function check(text, { max = 180 } = {}) {
    const value = String(text || "").trim();
    if (!value) return { ok: false, reason: "Type a message first." };
    if (value.length > max) return { ok: false, reason: `Keep it under ${max} characters.` };
    if (hasBlocked(value)) {
      return { ok: false, reason: "That message was blocked by the community filter." };
    }
    return { ok: true, value };
  }

  window.ButtFilter = { check, hasBlocked, normalize };
})();

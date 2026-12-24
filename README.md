# Buttcoin Arcade

Community arcade for [$BUTTCOIN](https://www.buttcoinworld.com/). The first cabinet is **Flappy Butt**: the peach Buttcoin logo with wings, flying past rugs, bear traps, red candles, and anonymous devs. More games can take the empty cabinets later.

This is a fan / community site. Official home: [buttcoinworld.com](https://www.buttcoinworld.com/).

## Play locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Host on GitHub Pages

The live site is `https://buttcoiners.github.io/`.

1. Push this folder to `buttcoiners/buttcoiners.github.io`.
2. In the repo: **Settings → Pages**.
3. Source: **Deploy from a branch**.
4. Branch: `main`, folder: `/ (root)`.
5. Save.

All links are relative, so the arcade also works from a project Pages URL.

## Add another mini game

1. Add a page such as `games/your-game.html`.
2. Drop a card into the games grid in `index.html`.
3. Reuse `css/site.css` for the arcade look.

## Controls for Flappy Butt

- Tap the game screen, click, or press Space / Arrow Up / W to flap
- Use the Pause button, or P / Escape on a keyboard
- The game page lists these controls under the cabinet
- Best score is saved in the browser and posted to the community leaderboard
- The arcade, chat, leaderboard, and Flappy Butt are laid out for phones and touch screens

## Leaderboard

`leaderboard.html` shows the community Flappy Butt ranks. After a run, your best score posts over the same public MQTT setup as chat. One best score is kept per player. Names use the chat filter. The board is public arcade fun, so treat ranks as unofficial.

## Community chat

`chat.html` is a live lobby that works on GitHub Pages with no custom server. Messages travel over a public MQTT broker, so treat the room as public and never paste wallets or seed phrases.

The chat filter blocks racial slurs, other hate speech, and similar abuse on send and again on receive. The blocked-term list lives in `js/filter.js`.

Not financial advice. Nothing here is serious. Everything here is extremely serious.

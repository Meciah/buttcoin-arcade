# Buttcoin Arcade

Community arcade for [$BUTTCOIN](https://www.buttcoinworld.com/). The first game is **Flappy Butt**: the peach Buttcoin logo with wings, flying past rugs, bear traps, red candles, and anonymous devs. The other arcade games are **Butt Ball**, **Butt Breaker** and **Butt Invaders**. They keep personal bests on this device. All four games share a sound setting.

This is a fan / community site. Official home: [buttcoinworld.com](https://www.buttcoinworld.com/).

## Play locally

Serve the folder so all games share the same browser storage.

```bash
python3 -m http.server 3000
```

Then visit `http://localhost:3000`.

## Publish to both repositories

Every release goes to both GitHub repositories. GitHub Pages serves [the live arcade](https://buttcoiners.github.io/) from the root of `main` in [buttcoiners/buttcoiners.github.io](https://github.com/buttcoiners/buttcoiners.github.io). Pushing only to [Meciah/buttcoin-arcade](https://github.com/Meciah/buttcoin-arcade) leaves the public site unchanged.

When cloning from Meciah/buttcoin-arcade, add the production remote once with `git remote add live https://github.com/buttcoiners/buttcoiners.github.io.git`. Check both URLs with `git remote -v`.

Fetch both branches and integrate any independent changes before testing. Push the same tested commit from local `main` to both repositories.

```bash
git fetch origin main
git fetch live main
# Reconcile any changes and run the tests before pushing.
git push origin main
git push live main
git ls-remote origin refs/heads/main
git ls-remote live refs/heads/main
```

Confirm both hashes match `git rev-parse main`. Wait for GitHub Pages to deploy that commit and verify the homepage and changed games on the public site.

## Arcade development

The homepage links to standalone game pages. The three newer arcade games share controls and a fixed-step game loop. Mint Rush pinball uses two collision steps per tick, with curved ramp tracks and cached playfield art. Font and library licenses are in `assets/vendor`.

Run `node tests/arcade.cjs` to check Flappy Butt scoring and collisions, pinball launches, ball saves, ramp shots, multiball and multipliers, brick chains and power-ups, and Invaders armor and lasers.

The game toolbar includes pause, restart, sound, fullscreen and instructions. With a mouse or trackpad, use the keyboard or click the playfield. On devices with touch as the primary input, the arcade pads appear automatically. Use the question mark for instructions and your public nickname. Playfields adapt to the viewport. Pinball preserves its table geometry on rotation.

## Classics

Use the All games, Arcade, Classics and Casino filters on the homepage. Classics share the game toolbar, sound preference and local timers. The game and leaderboard show the same personal best across ranked modes. No server, sign-in or wallet is required.

- Lone Peach (Solitaire) supports draw one and draw three, tap or drag, undo and automatic completion once the tableau is fully visible and the draw and waste piles are empty.
- Rug Sweeper (Minesweeper) has three board sizes. Flag with a right-click, F on a focused square or the Flag button on touchscreens. Use the zoom controls and scroll on large boards.
- Buttjang (Mahjong) deals 144 tiles in a turtle layout. In portrait mode the layout turns so free ends face up and down. A shuffle may rearrange the surviving tiles if their current positions cannot be paired.
- Cheekers (Checkers) follows American movement and capture rules. Choose Easy, Medium, Hard or Two players on the same device.

Run `node tests/classics.cjs` for game rules, including 100 solvable Mahjong deals. Run `node tests/arcade.cjs` for the arcade games.

## Casino

The Butt Bank starts with 1,000 free chips, shared across all four games in this browser. The available balance excludes open bets. Refill tops the stack up to 1,000 counting those bets, so switching games mid-hand cannot create extra chips. Chips have no cash value. Games play offline. Clearing site data resets the local bank.

Choose 1, 5, 10, 25 or 100 chips. Blackjack adds chips to the wager, Roulette adds the selected amount to each spot, Slots uses it per spin and Hold’em uses it for the small blind. The shared meter tracks the highest stack after a win. The first target is 2,000 and each milestone doubles. Open Biggest stacks from the meter or the Casino tab on the leaderboard. Only a new best above 1,000 qualifies. The local history lists the ten latest records and the table where each was reached.

- Crackjack uses six decks. The dealer stands on soft 17. Natural blackjack pays 3 to 2. Split equal ranks once or double a two-card hand.
- Lucky Cheeks has three reels with 20 equally likely stops each. Two cherries anywhere on the center line pay 3×. Adjacent sevens pay 2×. Other pairs pay 2× on the first two reels only. Three matches pay the listed triple prize instead. 2,800 of the 8,000 outcomes pay (35%).
- Texas HODL’em is heads-up against the computer with alternating blinds. The big blind is twice the chosen small blind. Fixed bets are two small blinds pre-flop and on the flop, then four on the turn and river. Each round allows one raise. The best five of seven cards wins, with ties splitting the pot.
- Ruglette has 37 pockets and a single zero. Select a bet type to see the exact groups of numbers. Undo, Clear and Repeat work before a spin.

Blackjack and Poker hands resume after reload. Slots and Roulette save the result and balance together before animation. Pending bets that have not been dealt or spun are never deducted. Web Locks serialize updates between tabs where available. Use one tab at a time on browsers without Web Locks.

Run `node tests/casino.cjs` to check card rules, payouts, every slot combination, every roulette bet against all 37 pockets, and balance handling.

## Controls for Flappy Butt

- Tap the game screen, click, or press Space / Arrow Up / W to flap
- Use the Pause button, or P / Escape on a keyboard
- Open the help menu for the controls
- Best score is saved in the browser and posted to the community leaderboard
- The arcade, chat, leaderboard, and Flappy Butt are laid out for phones and touch screens

## Leaderboard

Pick a public nickname on the homepage before playing, on the leaderboard or in a ranked game's help dialog. Names also appear in chat. Each browser gets a random player ID and a default nickname like `buttcoiner-3a921`. Renaming keeps the ID and best scores. Duplicate names show a short ID suffix on the board.

`leaderboard.html` lists eight boards. Flappy Butt, Pinball, Breaker and Invaders rank completed runs by points. Solitaire, Minesweeper and Mahjong rank wins by time. Checkers ranks wins against the computer by human turns, counting a multi-jump once. Each game combines all ranked modes on a single board. Local Checkers has two human players and is unranked. Casino records appear in the Casino tab.

Choose Leaderboard beside Play again. Copy puts the completed result and play link on the clipboard. The leaderboard can also copy a personal best or latest casino win. The game automatically sends eligible bests. Use Post my best in How to play to resend a saved result. Local two-player Checkers stays unranked.

Each ranked board shows the top 20 personal bests and the best 10 results from this browser. The current board's personal best syncs on connection, improvement or rename via public retained MQTT messages. Results save locally before upload. Each board keeps its latest pending result until the broker acknowledges it. Reopening any game or leaderboard retries pending results, using the current nickname. The December 29, 2026, 9 a.m. EST cutoff applies to all boards. Scores are unofficial, unverified and subject to broker retention. Use a nickname you are comfortable sharing publicly.

Casino wins are separate from rankings. The trophy on each table opens Recent wins. Choosing a table under Casino on the leaderboard shows the latest net win per player for each game, newest first, plus the last ten wins stored on this browser. Only completed rounds returning more than the total stake count. Refills, losses and pushes never count. The public feed includes nickname, player ID, game, net win and time. The separate stack board shares each player’s peak chip count and time. Neither feed sends cards or pending bets.

Run `python tests/boards.py chromium firefox webkit` with the same setup as the shared interface checks. A mock broker keeps test traffic local.

## Community chat

`chat.html` is a community chat page that works on GitHub Pages with no custom server. Messages travel over a public MQTT broker, so treat the room as public and never paste wallets or seed phrases.

The chat filter blocks racial slurs, other hate speech, and similar abuse on send and again on receive. The blocked-term list lives in `js/filter.js`.

Not financial advice. Nothing here is serious. Everything here is extremely serious.

## Shared interface checks

The homepage and control strip use Buttcoin World's paper, red and orange palette. Anton, Archivo and IBM Plex Mono are served locally. Their licenses are in `assets/vendor`.

The Arcade and Casino games can run with browser storage blocked. The shared storage helper tries persistent storage, then tab storage, then page memory. Temporary chips may disappear on navigation or reload. Classics always start fresh.

For optional browser checks, serve the site on port 3000 and use a Python environment with Playwright and its browsers installed. Run `python tests/site.py chromium firefox webkit`. To check desktop and touch layouts across screen sizes, run `python tests/desktop.py chromium firefox webkit`. Run `python tests/theme.py` to check game controls at nine viewport sizes and ensure short screens open the rules at the top. Set `CHROMIUM_PATH` if using a system Chromium. These tests block outside requests and exercise all twelve game pages, navigation, restart confirmation, keyboard play and temporary chips.

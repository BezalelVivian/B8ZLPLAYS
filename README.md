# B8ZL PLAYS - games for friends

Nine games. The secret-keeper games and Cross Out play on **one phone** or **online with a private room code**; Blind Runner is a solo game with challenge links.

1. **Blind Timer** - solo, daily challenge, or head-to-head duel
2. **Higher or Lower** - secret number, higher/lower hints
3. **Digit Code** - secret 4-digit code, "digits right / positions right" hints
4. **Letter Hunt** - hidden word, only "present / not present" (never position); wrong letters are unlimited and just counted
5. **Gem Lock** - put 3, 5 or 7 gems in the secret order; you only hear how many are in the right place
6. **Cross Out** - 5x5 number bingo: call numbers in turn, first to 5 lines wins (solo vs computer, or online; every player needs their own phone)
7. **Tic Tac Toe** - vs computer (Easy / Unbeatable), same phone, or online
8. **Sudoku** - easy / medium / hard and a daily puzzle (one unique solution each), notes and hints
9. **Blind Runner** - an offline runner: tap to jump, grab gems, and when the lights go out keep going by memory and rhythm. Daily course (same for everyone), random courses, and challenge links

Total running cost: **Rs 0**. No backend, no database, no paid API.

## Run on your computer
```bash
npm install
npm run dev        # open the URL it prints; on your phone use the Network URL
```

## Deploy free on Cloudflare Pages (no credit card)
1. Create a free GitHub account and a new repository. Upload this folder's contents
   (without `node_modules` and `dist`; `.gitignore` already skips them).
2. Cloudflare dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
3. Pick the repo. Build settings:
   - Framework preset: **Vite** (or leave none)
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Save and Deploy. You get `https://<name>.pages.dev`. Stay on the free plan; never click upgrade.

No GitHub? Run `npm run build`, then in Cloudflare choose **Direct Upload** and upload the `dist` folder.

## Before you share it publicly
- Edit `public/privacy.html` and `public/about.html`: replace `REPLACE_WITH_YOUR_EMAIL` (the date is already set). `npm run build` warns while a placeholder is left.
- Link previews: on Cloudflare Pages the preview image URL is filled in automatically. With a custom domain, set `VITE_SITE_URL` (see `.env.example`). The card image is `public/og.png`.
- Rename the game in `src/config.js` (`APP_NAME`), `index.html` (title/meta) and `public/manifest.webmanifest`.

## Where is "Create room"?
Home -> tap a game -> choose the **Online** tab -> set your name and max players -> **Create room**.
Friends tap **Join a friend's room** on the home screen (or the Join box on the Online tab) and type the 5-character code.

## Modes
- **Solo:** Blind Timer, plus Higher or Lower / Digit Code / Letter Hunt / Gem Lock against the computer (best scores saved on the device).
- **Same phone, 2-6 players:** hand-over screens hide the secret and each player's timer result.
- **Online, 2-6 players:** the host starts the game when enough friends have joined.

## How secrecy works
The player who picks the secret (the *keeper*) never sends it anywhere. Guessers take turns; the keeper's
device replies with only the hint, and the secret is sent only when the round ends. Roles rotate each round.
In same-phone mode there is a locked hand-over screen between picking the secret and guessing.
(A determined technical user could inspect their own browser, which is fine for friends and couples.)

## If a friend cannot join a room
1. The host must stay on the room screen (the app keeps the screen awake, but do not switch apps for long).
2. Check the 5-character code. Try again with the **Try again** button and send me the error code shown.
3. PeerJS shut down its free relay (TURN), so phones on strict mobile networks can fail to connect unless you add your own. See the next section.

## See who plays (anonymous analytics, no cookie banner)
Two free tools, neither stores anything that identifies a person:
1. **Cloudflare Web Analytics** (visitors, countries, devices, where they came from): Pages project -> **Metrics** -> **Enable Web Analytics**. No cookies, so no banner.
2. **Play counter** (which game, which mode, which country, per day):
   - Cloudflare -> **Storage & Databases** -> **D1** -> create a database, open its **Console** and paste `schema.sql`.
   - Pages project -> **Settings** -> **Bindings** -> add **D1 database**, variable name `DB`, pick your database.
   - Pages -> **Settings** -> **Variables and Secrets**: add a secret `STATS_KEY` (a long password only you know). Redeploy.
   - Open `https://<your-site>/stats.html`, enter the key, see the last 30 days.
   Free plan limits: 100,000 database writes a day (one per game start) and 100,000 function requests a day.
You cannot see names or emails, by design. That would need logins and a consent banner.

## Make online rooms reliable (free TURN relay)
`functions/api/turn.js` is a Cloudflare Pages Function that gives each player short-lived relay credentials from Cloudflare's TURN service (free tier). One-time setup:
1. Cloudflare dashboard -> **Realtime** -> **TURN** -> create a TURN key. Note the **Key ID** and **API token**.
2. Pages project -> **Settings** -> **Variables and Secrets**: add `CF_TURN_KEY_ID` and `CF_TURN_API_TOKEN` (as secrets). Redeploy.
3. Open `https://<your-site>/api/turn`. You should see JSON with an `iceServers` list. An empty list means the variables are missing.
No Cloudflare TURN? Put another provider's relay in `.env` (`VITE_TURN_*`) and rebuild. Without any relay the app uses STUN only.

## How online rooms work (free)
Peer-to-peer WebRTC via PeerJS. A free public service only introduces the phones; the host's
phone then relays moves to the other players. If a guest drops, the game carries on without them (they show as "(left)"; a keeper who leaves skips that round). If the host drops, the game ends. Limits: the public service is best-effort,
and on some strict networks a direct connection cannot be made (the app then shows a
friendly message suggesting same Wi-Fi or same-phone mode). Fixing that would need a paid
relay server, which this project does NOT use.

## Ads (later)
`src/components/AdSlot.jsx` is the single place ads can appear, only on Home and result screens,
never during a round. It renders nothing today. Apply for AdSense only after you have traffic;
AdSense may require your own domain (a pages.dev address may not be accepted).

## Project map
- `src/games/` - rules and screens for Higher or Lower, Digit Code, Letter Hunt, Gem Lock
- `src/games/runner/` - Blind Runner: `engine.js` (deterministic simulation, course generator), `draw.js` (canvas drawing), `Runner.jsx` (screen, input, loop), `RunnerSetup.jsx`
- `src/components/Bingo.jsx` - Cross Out (5x5 bingo)
- `src/components/TicTacToe.jsx`, `src/games/sudoku/` (`engine.js` puzzle generator and solver, `Sudoku.jsx`)
- `functions/api/hit.js`, `stats.js` and `public/stats.html` - anonymous play counter
- `src/lib/guard.js` - message size check and flood limiter for rooms
- `src/components/Match.jsx` - shared engine for the four secret games (local + online)
- `src/components/Duel.jsx` - Blind Timer head-to-head
- `src/components/Online.jsx` - create/join room screens
- `src/lib/net.js` - the free peer-to-peer connection
- `functions/api/turn.js` - relay credentials (Cloudflare Pages Function)

## Security (all free, no database)
- The site is static files, so there is no server or database to break into. The real keys are your **GitHub and Cloudflare accounts**:
  turn on 2-step login (2FA) on both, use strong unique passwords, and never commit a real `.env` file (`.gitignore` already skips it; only `.env.example` belongs in the repo).
- `public/_headers` (used by Cloudflare Pages) stops other sites embedding yours and blocks other scripts from running on it.
  If you later turn on Cloudflare Web Analytics, its script is blocked by this policy; add `https://static.cloudflareinsights.com` to `script-src`.
- Rooms: the host can **Remove** any player in the lobby; each player's messages are size-checked and rate-limited (a flooder is dropped and removed);
  the keeper's settings are validated; a crash on one screen shows a "Back to home" page instead of a blank screen.
- Online games are friends-level fair play: timings and boards are held by players' phones / the host's phone, so a determined technical player could cheat. The host recomputes each Blind Timer error itself and rejects impossible times, but real leaderboards would need a server that validates scores.
- Room codes are 5 characters from the browser's secure random source (about 33 million codes).
- Rematch / next round: guests tap "I'm ready", only the host starts the next round, so nobody loses their results screen early.
- `public/_headers` also allows embedding on Poki, CrazyGames, itch.io and GameDistribution (`frame-ancestors`), and makes `index.html` / `sw.js` always revalidate so updates roll out.

## Blind Runner notes
- **Same seed, same course.** The course comes from a text seed. The daily course uses today's date, random courses use a short random code, and a challenge link (`/?c=<course>.<score>.<metres>`) carries the course plus the friend's score. No server is involved.
- **Fair in the dark.** Spikes always sit on a beat grid. Inside a dark stretch they repeat the last two gaps the player saw, so memory and rhythm are enough. `engine.js` is plain JavaScript, so you can test it in Node: a bot with perfect timing survives every seed.
- **Tuning.** Speed, jump, dark-stretch length and gap sizes are constants at the top of `engine.js` (`speedAt`, `JUMP_V`, `growPhases`, `EASY_GAPS`, `HARD_GAPS`).
- **Offline.** `public/sw.js` saves the app on the first visit; after that the game opens with no internet.

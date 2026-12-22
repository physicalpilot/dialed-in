# Dialed In

A Wavelength-style party game for phones. One player sees a hidden spot on a dial between two opposite ideas and gives a clue. Everyone else turns their own dial to guess where it is. Bullseye is 4 points, close is 3, nearby is 2, and the clue giver gets the group's average. First to 15 wins.

Everyone plays on their own phone. The host starts a room, gets a 4-letter code and a "Send invite link" button, and friends join from the link. Nobody needs an account.

## How it's built

- A plain static site (HTML, CSS, JS). No build step. Hosted free on GitHub Pages.
- Firebase Realtime Database (free Spark plan) keeps each room in sync. Each phone signs in anonymously in the background, so the database rules can tell players apart.
- The Firebase SDK files are copied into `vendor/`, so the site loads nothing from other CDNs except Google Fonts.

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page and the look |
| `game.js` | Game rules, turns, scoring, screens and the 60 cards. `REVEAL_AFTER_SECONDS` at the top sets how long the clue giver waits before "Reveal now" shows (60) |
| `backend.js` | Room sync with Firebase (who's in the room, the shared game) |
| `cards.js` | The deck: about 340 cards in 19 categories. Add new cards at the end |
| `music.js` | Original background music and reveal sounds, made in the browser (no audio files). `MUSIC_MAX`, `SFX_MAX` and `STING_MAX` at the top set the loudest each can go |
| `firebase.js` | Starts Firebase and hands it to the game |
| `config.js` | Your Firebase settings go here |
| `database.rules.json` | Security rules to paste into Firebase |
| `test/` | Simulated-phone tests against the Firebase emulator |

Free plan limits are far above what a game night needs: about 100 phones connected at once, 1 GB stored and 10 GB of downloads a month. A 10-person game uses a tiny fraction. A room is deleted from the database as soon as its last player leaves or closes the page. As a backup, if a new room gets the same code as an empty room or one untouched for 12 hours, the old one is cleared first.

## Setup (about 15 minutes)

### 1. Create the Firebase project

1. Go to https://console.firebase.google.com and sign in with a Google account.
2. Click **Create a project** (or **Add project**). Name it `dialed-in`.
3. Google Analytics isn't needed, so you can turn it off. Finish creating the project.
4. It starts on the free **Spark** plan. Don't upgrade. No card is needed.

### 2. Turn on the Realtime Database

1. In the left menu, open **Build > Realtime Database** and click **Create Database**.
2. Pick any location (the US one is fine). Choose **Start in locked mode** and click **Enable**.
3. Open the **Rules** tab, delete what's there, paste the whole of `database.rules.json`, and click **Publish**.
4. Copy the database URL shown at the top of the **Data** tab. It looks like `https://dialed-in-xxxxx-default-rtdb.firebaseio.com` (or ends in `.firebasedatabase.app`).

### 3. Turn on anonymous sign-in

1. Open **Build > Authentication** and click **Get started**.
2. On the **Sign-in method** tab, pick **Anonymous**, switch it on and **Save**.

### 4. Get the web settings into `config.js`

1. Click the gear next to **Project Overview**, then **Project settings**.
2. Under **Your apps**, click the web icon `</>`. Give it a nickname like `dialed-in-web`. Leave "Firebase Hosting" unticked. Click **Register app**.
3. Firebase shows a `firebaseConfig` block. Copy each value into the matching line in `config.js`.
4. If the block has no `databaseURL` line, paste the URL from step 2.4.

The config values are meant to be public. The database rules are what protect the data.

### 5. Put it on GitHub Pages

GitHub Pages is free for **public** repositories. (A private repo needs a paid GitHub plan for Pages.)

With git:

```bash
cd dialed-in
git init
git add .
git commit -m "Dialed In"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/dialed-in.git
git push -u origin main
```

(Create the empty `dialed-in` repo on GitHub first. You can also drag the files into the repo on github.com with **Add file > Upload files**. Keep the `vendor` folder.)

Then in the repo on GitHub:

1. **Settings > Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, branch **main**, folder **/ (root)**, and **Save**.
3. After a minute or two the site is live at `https://YOUR_USERNAME.github.io/dialed-in/`.

### 6. Let Firebase know about the site

In Firebase: **Authentication > Settings > Authorized domains > Add domain** and add `YOUR_USERNAME.github.io`.

### 7. Play

Open the site, type your name, tap **Start a new room**, then **Send invite link**. Friends open the link, type their name and tap **Join**. Start the game once everyone's in (2 to 10 players works well).

## Updating the site

When you change any file, bump the `?v=10` number in `index.html` (five places) and in `firebase.js` (two imports), then upload. That makes phones load the new version instead of an old cached copy.

## Music

An original game-show loop plays after your first tap: bouncy in the lobby and between rounds, quieter and tense while people guess. Reveals play a bullseye fanfare, a short "close" chime or a miss sound, and the winner gets a fanfare. Every button has its own short sound, the dial ticks softly as it passes each notch, and you hear a chime when someone joins or locks in. The speaker button in the top corner mutes all of it, and each phone remembers that. The sliders button next to it sets Music and Effects volume.

## In the game

- **Reshuffle:** the clue giver can swap their card once per turn, before they send a clue. After that the button reads "Reshuffle used" until the next turn. Change `SHUFFLES_PER_TURN` in `game.js` to allow more.
- **Emoji reactions:** tap the emoji bar at the bottom any time in a room. They float up on every phone. Boo, 💩 and 🐐 also play a sound on every phone.
- **Clue timer:** the clue giver has a minute (`CLUE_SECONDS` in `game.js`). Everyone sees it count down and hears a buzzer at zero, but the clue can still be sent late. When the clue comes in, every guesser hears a loud chime.
- **Sound settings:** the sliders button in the top corner has Music and Effects volume and Mute everything. Each phone remembers them.

## Rooms and reloads

- Reloading the page mid-game puts you straight back in the room.
- Opening the site in a new tab, or coming back later, starts on the home screen. If your last game is still running, a **Rejoin** button takes you back in.
- **Leave room** (small, at the bottom during a game) or a finished game clears the saved room. Your name is remembered.

## If something's off

- **"Almost ready"**: `config.js` still has `PASTE_...` in it.
- **"One setting to turn on"**: anonymous sign-in isn't switched on (step 3).
- **"Couldn't reach the game server"**: check the `databaseURL` in `config.js` and that the rules were published.
- **Blank or stuck on "Loading"**: the site has to be opened over the web (GitHub Pages, or a local server). Opening `index.html` straight from your computer won't work.

## Local testing (optional)

See `test/README.md`. It runs up to 10 simulated phones against the Firebase emulator, and you can also open the game in your browser against the emulator at `http://localhost:8080/?emulator`.

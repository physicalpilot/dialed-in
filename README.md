# Dialed In

A Wavelength-style party game for phones. One player sees a hidden spot on a dial between two opposite ideas and gives a clue. Everyone else turns their own dial to guess where it is. Bullseye is 4 points, close is 3, nearby is 2, and the clue giver gets the group's average. First to 15 wins. With two players only the guesser scores: 4 guesses each, highest score wins.

Everyone plays on their own phone. The host starts a room, gets a 4-letter code and a "Send invite link" button, and friends join from the link. Nobody needs an account.

## How it's built

- A plain static site (HTML, CSS, JS). No build step. Hosted free on GitHub Pages.
- Firebase Realtime Database (free Spark plan) keeps each room in sync. Each phone signs in anonymously in the background, so the database rules can tell players apart.
- The Firebase SDK files are copied into `vendor/`, so the site loads nothing from anywhere else.

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page and the look |
| `game.js` | The rules, turns, scoring and joining rooms. `REVEAL_AFTER_SECONDS` at the top sets how long the clue giver waits before "Reveal now" shows (60) |
| `screens.js` | Every screen, the reveal, and turning the dial |
| `stage.js` | Draws the dial, the players on it, and the confetti |
| `faces.js` | Draws the player characters |
| `reactions.js` | The emoji bar and what floats up |
| `sound.js`, `audio/` | Plays the music and effects |
| `backend.js` | Room sync with Firebase (who's in the room, the shared game) |
| `cards.js` | The deck: about 340 cards in 19 categories. Add new cards at the end |
| `firebase.js` | Starts Firebase and hands it to the game |
| `config.js` | Your Firebase settings go here |
| `database.rules.json` | Security rules to paste into Firebase |
| `CREDITS.md` | Where the music, sounds and font come from |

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

When you change any file, change every `?v=13` to the next number (in `index.html`, `firebase.js` and `sound.js`), then upload. That makes phones load the new version instead of an old cached copy.

## Music and sound

Real recordings, listed in `CREDITS.md`. They start after your first tap, because phones don't allow sound before that. The music goes muffled while people think, stops for the reveal and comes back after it. The effects are tuned to fit it. Volumes and mute are in the menu, and each phone remembers them.

To swap a sound, replace its file in `audio/` and keep the name. A new music track also needs `LOOP_START`, `LOOP_LENGTH` and `BEAT` changed at the top of `sound.js`.

## In the game

- **New card:** the clue giver can swap their card once per turn, before they send a clue. After that the button reads "Card swapped" until the next turn. Change `SHUFFLES_PER_TURN` in `game.js` to allow more.
- **Emoji reactions:** tap the emoji bar whenever you're not busy guessing or writing a clue. They float up on every phone. Boo, 💩 and 🐐 also play a sound on every phone.
- **Clue timer:** the clue giver has a minute (`CLUE_SECONDS` in `game.js`). Everyone sees it count down and hears a buzzer at zero, but the clue can still be sent late. When the clue comes in, every guesser hears a loud chime.
- **Menu:** the button in the top corner has the room code, scores, sound, how to play and leaving.

## Rooms and reloads

- Reloading the page mid-game puts you straight back in the room.
- Opening the site in a new tab, or coming back later, starts on the home screen. If your last game is still running, a **Rejoin** button takes you back in.
- **Leave room** (in the menu) or a finished game clears the saved room. Your name is remembered.

## If something's off

- **"Almost ready"**: `config.js` still has `PASTE_...` in it.
- **"One setting to turn on"**: anonymous sign-in isn't switched on (step 3).
- **"Couldn't reach the game server"**: check the `databaseURL` in `config.js` and that the rules were published.
- **"This browser blocked the game"**: the Firebase key only accepts requests that name this site, and that browser or an extension hides it. Use Safari or Chrome, or remove the website restriction on the key in Google Cloud (**APIs & Services > Credentials**).
- **"Too many players at once"**: Firebase limits new sign-ins from one network per hour. Use mobile data or wait.
- **Blank or stuck on "Loading"**: the site has to be opened over the web (GitHub Pages, or a local server). Opening `index.html` straight from your computer won't work.

## Local testing (optional)

You can run the game against the Firebase emulator at `http://localhost:8080/?emulator`. Without `?emulator` a local copy can't reach the real database, because the key only works on the published site.

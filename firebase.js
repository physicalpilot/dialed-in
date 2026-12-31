// Starts Firebase and hands the connection to the game (game.js).
// When you change any file, bump the ?v= number here and in index.html so phones load the new version.
// The Firebase SDK files are copied into vendor/ so the site doesn't depend on another CDN.
import { initializeApp } from "./vendor/firebase-app.js";
import { getAuth, signInAnonymously, connectAuthEmulator } from "./vendor/firebase-auth.js";
import {
  getDatabase, ref, get, set, update, remove, onValue, onDisconnect, serverTimestamp,
  connectDatabaseEmulator
} from "./vendor/firebase-database.js";
import { firebaseConfig } from "./config.js?v=12";
import { createBackend } from "./backend.js?v=12";

const fb = { signInAnonymously, ref, get, set, update, remove, onValue, onDisconnect, serverTimestamp };

// Signing in happens in the background. A phone that drops off Wi-Fi for a moment gets a few more tries.
const RETRY_AFTER_MS = [1000, 2000, 4000];
const BRIEF = /network-request-failed|timeout|internal-error|unavailable/;
async function connectWithRetry(auth, db) {
  for (let i = 0; ; i++) {
    try { return await createBackend(fb, { auth, db }); }
    catch (e) {
      if (i >= RETRY_AFTER_MS.length || !BRIEF.test(String(e && e.code || ""))) throw e;
      await new Promise(r => setTimeout(r, RETRY_AFTER_MS[i]));
    }
  }
}
function problemFor(code) {
  if (/operation-not-allowed|admin-restricted/.test(code)) return "anon";
  if (/too-many-requests|quota/.test(code)) return "busy";
  // The key only accepts requests that say they come from this site. Some browsers and privacy tools hide that.
  if (/permission-denied|referer|blocked/.test(code)) return "blocked";
  return "net";
}

async function boot() {
  // Optional local testing with the Firebase emulators: open http://localhost:PORT/?emulator
  const emu = new URLSearchParams(location.search).has("emulator") && ["localhost", "127.0.0.1"].includes(location.hostname);
  const config = emu
    ? { apiKey: "demo-key", projectId: "demo-dialedin", databaseURL: "http://127.0.0.1:9000?ns=demo-dialedin-default-rtdb" }
    : firebaseConfig;
  if (!emu && Object.values(config).some(v => String(v).includes("PASTE"))) return window.DialedIn.start(null, "config");

  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getDatabase(app);
  if (emu) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectDatabaseEmulator(db, "127.0.0.1", 9000);
  }
  try {
    const backend = await connectWithRetry(auth, db);
    window.DialedIn.start(backend);
  } catch (e) {
    console.warn("Sign-in failed", e);
    window.DialedIn.start(null, problemFor(String(e && e.code || "")));
  }
}
boot();

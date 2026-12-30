// Rebuilds data/songs.json from the song library in the Setlist Stage app.
// Run by .github/workflows/sync-songs.yml; safe to run by hand: `node scripts/sync-songs.mjs`.
import { readFileSync, writeFileSync } from "node:fs";

const API = "https://bovujlijcemlkbncflkv.supabase.co/rest/v1/rpc/public_repertoire";
const KEY = "sb_publishable_QSiLy3W32RjMSKTIbJ_ZjQ_uMJII3_n"; // public key, same one the app uses
const TOKEN = process.env.REPERTOIRE_TOKEN; // the request-page token (already public on the QR code)
const FILE = new URL("../data/songs.json", import.meta.url);

const res = await fetch(API, {
  method: "POST",
  headers: { apikey: KEY, "Content-Type": "application/json" },
  body: JSON.stringify({ p_token: TOKEN }),
});
if (!res.ok) throw new Error(`Song library request failed: ${res.status} ${await res.text()}`);
const library = await res.json();
// Never wipe the site's list because of a bad answer: a real library has hundreds of songs.
if (!Array.isArray(library) || library.length < 50) {
  console.log(`Got ${Array.isArray(library) ? library.length : "no"} songs; leaving data/songs.json as it is.`);
  process.exit(0);
}

const before = readFileSync(FILE, "utf8");
const known = new Map(JSON.parse(before).songs.map((s) => [s.title.toLowerCase(), s.instrument]));
const label = (s) =>
  s.instrument === "piano" ? "Piano" : s.instrument ? "Guitar" : known.get(s.title.toLowerCase()) ?? "Piano";

const songs = library
  .map((s) => {
    const instrument = label(s);
    return { title: s.title.trim(), artist: (s.artist || "").trim() || "Misc", instrument, tags: [instrument.toLowerCase()] };
  })
  .sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }) || a.artist.localeCompare(b.artist));

const after = JSON.stringify({ songs }, null, 2) + "\n";
if (after === before) console.log(`No changes (${songs.length} songs).`);
else {
  writeFileSync(FILE, after);
  console.log(`Updated data/songs.json: ${songs.length} songs.`);
}

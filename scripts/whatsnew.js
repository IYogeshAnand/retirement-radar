// Auto-updates whatsnew.json from the site's own commit history.
// Each feature commit becomes a dated bullet; the daily data commits are skipped.
// Runs at build time; safe to run anywhere (does nothing if git history isn't available).
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "..", "whatsnew.json");
// Commits that are infrastructure or the automated data refresh, not user-facing changes.
const SKIP = /update data|data unchanged|create cname|move the daily update|run the daily update|checkedat|what'?s new|whatsnew/i;
// The public changelog starts at launch; earlier commits are pre-launch development.
const SINCE = "2026-12-20";

function clean(s) {
  s = s.trim().replace(/\s+/g, " ").replace(/\.$/, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function run() {
  const wn = JSON.parse(fs.readFileSync(FILE, "utf8"));
  wn._commits = wn._commits || [];
  wn.entries = wn.entries || [];

  let log;
  try {
    log = execSync("git log -60 --date=format:%Y-%m-%d --pretty=%h\x1f%cd\x1f%s", { encoding: "utf8" });
  } catch (e) {
    return; // no git history (e.g. shallow CI checkout) — leave the file untouched
  }

  const have = new Set(wn._commits);
  // Oldest first, so newer commits end up on top after we prepend.
  const rows = log.trim().split("\n").reverse();
  let added = 0;
  for (const row of rows) {
    const [hash, date, subject] = row.split("\x1f");
    if (!hash || have.has(hash) || date < SINCE || SKIP.test(subject)) continue;
    const lines = subject.split(/;\s+/).map(clean).filter(Boolean);
    let day = wn.entries.find((e) => e.date === date);
    if (!day) { day = { date, lines: [] }; wn.entries.unshift(day); }
    day.lines.unshift(...lines);
    wn._commits.push(hash);
    have.add(hash);
    added++;
  }

  wn.entries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  fs.writeFileSync(FILE, JSON.stringify(wn, null, 2) + "\n");
  if (added) console.log("whatsnew: added " + added + " change(s)");
}

run();

// Reads every Microsoft Learn deprecation page in sources.json, writes data.json, then builds the pages and feed.
// Run: node scripts/update.js            (fetches the live pages)
//      node scripts/update.js --from dir (reads saved HTML files dir/<key>.html instead, for testing)
//      node scripts/update.js --offline  (re-processes the saved data.json, no network)
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { parsePage } = require("./parse");
const { buildPages } = require("./build-pages");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data.json");
const SITE = process.env.SITE_URL || "https://retirementradar.dev/";
const sources = JSON.parse(fs.readFileSync(path.join(__dirname, "sources.json"), "utf8"));
const fromDir = process.argv.includes("--from") ? process.argv[process.argv.indexOf("--from") + 1] : null;

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getHtml(src) {
  if (fromDir) return fs.readFileSync(path.join(fromDir, src.key + ".html"), "utf8");
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(src.url, { headers: { "User-Agent": "retirement-radar (+" + SITE + ")" } });
      if (res.ok) return await res.text();
      throw new Error("HTTP " + res.status);
    } catch (e) {
      if (i === 3) throw e;
      await sleep(3000 * i);
    }
  }
}

function learnUpdated(html) {
  const m = /datetime="([^"]+)"[^>]*data-article-date/.exec(html);
  return m ? m[1].slice(0, 10) : null;
}


async function main() {
  const old = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, "utf8")) : { items: [], sources: [] };
  const firstSeen = new Map(old.items.map(x => [x.id, x.n]));
  const before = new Map(old.items.map(x => [x.id, x]));
  const today = new Date().toISOString().slice(0, 10);
  const items = [];
  const status = [];

  const offline = process.argv.includes("--offline"); // rebuild from the saved data.json without fetching (for testing)
  if (offline) { items.push(...old.items); status.push(...old.sources); }
  for (const src of offline ? [] : sources) {
    try {
      const html = await getHtml(src);
      const doc = new JSDOM(html).window.document;
      const found = parsePage(doc, src);
      if (!found.length) throw new Error("no items found - page layout may have changed");
      for (const x of found) x.n = firstSeen.has(x.id) ? firstSeen.get(x.id) : (old.items.length ? today : null);
      items.push(...found);
      status.push({ key: src.key, slug: src.slug, product: src.product, full: src.full, family: src.family, url: src.url, count: found.length, ok: true, learnUpdated: learnUpdated(html) });
      console.log("ok  ", String(found.length).padStart(3), src.product);
    } catch (e) {
      // Keep yesterday's items for this page so one failure doesn't empty the site.
      const kept = old.items.filter(x => x.id.startsWith(src.key + ":"));
      items.push(...kept);
      const prev = (old.sources || []).find(s => s.key === src.key) || {};
      status.push({ key: src.key, slug: src.slug, product: src.product, full: src.full, family: src.family, url: src.url, count: kept.length, ok: false, error: String(e.message || e), learnUpdated: prev.learnUpdated || null });
      console.log("FAIL", src.product, "-", e.message || e);
    }
    if (!fromDir) await sleep(1500); // be polite to learn.microsoft.com
  }

  // Same id twice on one page (rare): keep the first.
  const seen = new Set();
  const unique = items.filter(x => (seen.has(x.id) ? false : seen.add(x.id)));

  // Date-change tracking: keep each item's history and record today's change if Microsoft moved the date.
  for (const x of unique) {
    const prev = before.get(x.id);
    const h = prev && prev.h ? prev.h.slice() : [];
    if (prev && prev !== x && (prev.d || null) !== (x.d || null)) h.push({ f: prev.d || null, t: x.d || null, on: today });
    if (h.length) x.h = h;
  }

  // Short, stable web address for each item's own page (item/<l>/).
  const taken = new Map(old.items.filter(x => x.l).map(x => [x.id, x.l]));
  const used = new Set();
  for (const x of unique) {
    let l = taken.get(x.id);
    if (!l || used.has(l)) {
      const words = x.t.toLowerCase().replace(/&/g, " and ").normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const base = (words.length > 70 ? words.slice(0, 70).replace(/-[^-]*$/, "") : words || "item") + "-" + x.id.split(":")[0];
      l = base; let i = 2;
      while (used.has(l)) l = base + "-" + i++;
    }
    used.add(l); x.l = l;
  }

  const changed = JSON.stringify(unique) !== JSON.stringify(old.items) || JSON.stringify(status) !== JSON.stringify(old.sources);
  // checkedAt: exact time of this run (UTC); pages show it in each visitor's own time zone.
  const checkedAt = offline || fromDir ? old.checkedAt || null : new Date().toISOString().slice(0, 16) + "Z";
  const out = { updated: changed ? today : old.updated || today, checked: today, checkedAt, sources: status, items: unique };
  fs.writeFileSync(DATA, JSON.stringify(out, null, 0) + "\n");

  try { require("./whatsnew"); } catch (e) { /* changelog is best-effort */ }
  buildPages();

  const bad = status.filter(s => !s.ok).length;
  console.log(`\n${unique.length} items from ${sources.length - bad}/${sources.length} pages. Data ${changed ? "changed" : "unchanged"}.`);
  if (bad === sources.length) process.exit(1); // everything failed: let the workflow show red
}

main().catch(e => { console.error(e); process.exit(1); });

// Reads every Microsoft Learn deprecation page in sources.json and writes data.json and feed.xml.
// Run: node scripts/update.js            (fetches the live pages)
//      node scripts/update.js --from dir (reads saved HTML files dir/<key>.html instead, for testing)
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { parsePage } = require("./parse");
const { buildPages } = require("./build-pages");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data.json");
const FEED = path.join(ROOT, "feed.xml");
const SITE = process.env.SITE_URL || "https://iyogeshanand.github.io/retirement-radar/";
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

const xml = s => String(s).replace(/[<>&'"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));

async function main() {
  const old = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, "utf8")) : { items: [], sources: [] };
  const firstSeen = new Map(old.items.map(x => [x.id, x.n]));
  const today = new Date().toISOString().slice(0, 10);
  const items = [];
  const status = [];

  for (const src of sources) {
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

  const changed = JSON.stringify(unique) !== JSON.stringify(old.items) || JSON.stringify(status) !== JSON.stringify(old.sources);
  const out = { updated: changed ? today : old.updated || today, checked: today, sources: status, items: unique };
  fs.writeFileSync(DATA, JSON.stringify(out, null, 0) + "\n");

  // RSS: newest additions first (items first seen most recently), then by date.
  const recent = unique.filter(x => x.n).sort((a, b) => (b.n || "").localeCompare(a.n || "") || (b.d || "").localeCompare(a.d || "")).slice(0, 60);
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>Retirement Radar - Dynamics 365 and Power Platform deprecations</title>
<link>${xml(SITE)}</link>
<description>New deprecations and retirements from Microsoft Learn, checked every day.</description>
${recent.map(x => `<item><title>${xml(x.p + ": " + x.t)}</title><link>${xml(x.u)}</link><guid isPermaLink="false">${xml(x.id)}</guid><pubDate>${new Date(x.n + "T06:00:00Z").toUTCString()}</pubDate><description>${xml((x.d ? "Date: " + x.d + ". " : "") + x.s)}</description></item>`).join("\n")}
</channel></rss>
`;
  fs.writeFileSync(FEED, rss);
  buildPages();

  const bad = status.filter(s => !s.ok).length;
  console.log(`\n${unique.length} items from ${sources.length - bad}/${sources.length} pages. Data ${changed ? "changed" : "unchanged"}.`);
  if (bad === sources.length) process.exit(1); // everything failed: let the workflow show red
}

main().catch(e => { console.error(e); process.exit(1); });

// Builds the pages search engines read: one static page per product, the list baked into index.html,
// and sitemap.xml. Run after update.js (it calls this) or on its own: node scripts/build-pages.js
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SITE = process.env.SITE_URL || "https://iyogeshanand.github.io/retirement-radar/";
const DR = "https://chromewebstore.google.com/detail/dr-crm/pcennkpbmdejodinaihpcekkjbkegjec";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MON = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmt = x => (x.m ? MON : DAY).format(new Date(x.d + "T00:00:00Z"));

function card(x, today) {
  const cls = !x.d ? "" : x.d >= today ? "f" : "p";
  const when = x.d ? `<b>${x.d >= today ? "Coming" : "In effect"}</b>${esc(fmt(x))}` : "<b>No date</b>given";
  return `<article class="it ${cls}"><div class="when">${when}</div><div><h3>${esc(x.t)}</h3><p>${esc(x.s)}</p>` +
    `<div class="meta"><span class="tag">${esc(x.p)}</span><span>${esc(x.k)}${x.m ? " · month only" : ""}</span><a href="${esc(x.u)}">Microsoft Learn</a></div></div></article>`;
}

function section(title, list, today) {
  if (!list.length) return "";
  return `<h2 class="m">${esc(title)} (${list.length})</h2>` + list.map(x => card(x, today)).join("\n");
}

function productLinks(sources, items, prefix) {
  const fams = [...new Set(sources.map(s => s.family))];
  return `<h2>Deprecations by product</h2>` + fams.map(f =>
    `<h3 class="m">${esc(f)}</h3><ul>` + sources.filter(s => s.family === f).map(s => {
      const n = items.filter(x => x.p === s.product).length;
      return `<li><a href="${prefix}${s.slug}/">${esc(s.full)}</a> <span>${n} items</span></li>`;
    }).join("") + `</ul>`).join("");
}

function productPage(src, sources, items, data, today) {
  const mine = items.filter(x => x.p === src.product);
  const up = mine.filter(x => x.d && x.d >= today).sort((a, b) => a.d.localeCompare(b.d));
  const past = mine.filter(x => x.d && x.d < today).sort((a, b) => b.d.localeCompare(a.d));
  const none = mine.filter(x => !x.d);
  const url = SITE + src.slug + "/";
  const title = `${src.full} deprecations and retirement dates`;
  const next = up[0] ? ` Next: ${up[0].t} (${fmt(up[0])}).` : "";
  const desc = `${mine.length} ${src.full} deprecations, removals and retirements with dates, from Microsoft Learn. ${up.length} still ahead.${next} Updated daily.`.slice(0, 300);
  const ld = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title, url, description: desc,
    dateModified: data.updated, isPartOf: { "@type": "WebSite", name: "Retirement Radar", url: SITE },
    mainEntity: { "@type": "ItemList", numberOfItems: mine.length, itemListElement: up.concat(past).slice(0, 50).map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.t, url: x.u })) }
  };
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | Retirement Radar</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Retirement Radar">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap">
<link rel="stylesheet" href="../style.css"><script src="../theme.js"></script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head><body>
<header><div class="wrap">
  <div class="brand"><span class="dot" aria-hidden="true"></span><a href="../" style="text-decoration:none">Retirement Radar</a><span class="tools"><a class="rss" href="../rss/">RSS feed</a><button class="theme-btn" data-theme-toggle type="button">Light mode</button></span></div>
  <p class="crumb"><a href="../">All products</a> / ${esc(src.family)}</p>
  <h1>${esc(src.full)} deprecations</h1>
  <p class="lede">Every feature Microsoft has deprecated, removed or is retiring in ${esc(src.full)}, with the date. ${up.length} still ahead, ${past.length} already in effect. Checked every day against <a href="${esc(src.url)}">Microsoft Learn</a>; last change ${esc(DAY.format(new Date(data.updated + "T00:00:00Z")))}.</p>
  <a class="promo" href="${DR}"><span class="dr" aria-hidden="true">Dr</span><span><b>Work on Dynamics 365?</b> Dr. CRM is a free browser toolkit to find what uses a retiring feature: search inside flows, inspect forms, review web resources.</span><span class="go">Get it free</span></a>
</div></header>
<main><div class="wrap">
${section("Still ahead", up, today)}
${section("Already in effect", past, today)}
${section("No date given", none, today)}
${mine.length ? "" : `<div class="empty">No items found on the Microsoft page right now.</div>`}
<p class="crumb"><a href="../">See all products on the timeline, filter and search</a></p>
</div></main>
<section class="prods"><div class="wrap">${productLinks(sources, items, "../")}</div></section>
<footer><div class="wrap">
  <p>Titles, dates and summaries are taken from Microsoft Learn as written; the date shown is the latest removal or end date mentioned for each item. Always check the linked Microsoft page before planning work.</p>
  <p>Independent project, not affiliated with Microsoft. Made by the creator of <a href="${DR}">Dr. CRM</a>. <a href="https://github.com/IYogeshAnand/retirement-radar">Source on GitHub</a>.</p>
</div></footer>
</body></html>
`;
}


const xml = s => String(s ?? "").replace(/[<>&'"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));
const LAUNCH = "2026-12-18"; // feed date for items that were already listed when the site started

// What the feed carries: things Microsoft newly added (newest first), then what retires in the next 6 months.
function feedItems(items, today) {
  const soon = new Date(Date.parse(today) + 183 * 864e5).toISOString().slice(0, 10);
  const added = items.filter(x => x.n).sort((a, b) => b.n.localeCompare(a.n));
  const upcoming = items.filter(x => x.d && x.d >= today && x.d <= soon).sort((a, b) => a.d.localeCompare(b.d));
  return [...new Set([...added.slice(0, 40), ...upcoming])].slice(0, 80);
}
const whenText = (x, today) => x.d ? (x.d >= today ? "Retiring " : "In effect since ") + fmt(x) : "No date given";

function rssXml(list, data, today) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Retirement Radar - Dynamics 365 and Power Platform deprecations</title>
<link>${xml(SITE)}</link>
<atom:link href="${xml(SITE)}feed.xml" rel="self" type="application/rss+xml"/>
<description>New deprecations and retirements from Microsoft Learn, plus everything retiring in the next 6 months. Checked every day.</description>
<language>en</language>
<lastBuildDate>${new Date(data.updated + "T06:00:00Z").toUTCString()}</lastBuildDate>
${list.map(x => `<item><title>${xml(x.p + ": " + x.t)}</title><link>${xml(x.u)}</link><guid isPermaLink="false">${xml(x.id)}</guid><category>${xml(x.p)}</category><pubDate>${new Date((x.n || LAUNCH) + "T06:00:00Z").toUTCString()}</pubDate><description>${xml(whenText(x, today) + " · " + x.k + ". " + x.s)}</description></item>`).join("\n")}
</channel></rss>
`;
}

function rssPage(list, sources, items, today) {
  const feed = SITE + "feed.xml";
  const added = list.filter(x => x.n), up = list.filter(x => !x.n);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Get Dynamics 365 and Power Platform retirements by RSS, Outlook or Teams | Retirement Radar</title>
<meta name="description" content="Free RSS feed of new Dynamics 365 and Power Platform deprecations and upcoming retirement dates. Add it to Outlook, Teams, Slack, Feedly or Power Automate.">
<link rel="canonical" href="${SITE}rss/">
<link rel="alternate" type="application/rss+xml" title="Retirement Radar" href="${feed}">
<meta property="og:title" content="Retirement Radar RSS feed"><meta property="og:image" content="${SITE}og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap">
<link rel="stylesheet" href="../style.css"><script src="../theme.js"></script>
</head><body>
<header><div class="wrap">
  <div class="brand"><span class="dot" aria-hidden="true"></span><a href="../" style="text-decoration:none">Retirement Radar</a><span class="tools"><button class="theme-btn" data-theme-toggle type="button">Light mode</button></span></div>
  <p class="crumb"><a href="../">Back to the timeline</a></p>
  <h1>Get retirements in your feed</h1>
  <p class="lede">One free feed with every deprecation Microsoft newly adds for Dynamics 365 and Power Platform, plus everything retiring in the next 6 months. Updated every day, so you hear about changes without checking the site.</p>
  <div class="feedbox">
    <b>Feed address</b>
    <code id="feedurl">${feed}</code>
    <button class="btn pri" type="button" id="copy">Copy feed address</button>
    <ol>
      <li><b>Microsoft Teams:</b> on a channel, choose <i>Manage channel → Connectors</i> (or <i>Workflows</i>), add <i>RSS</i> and paste the address. Your whole team sees new retirements.</li>
      <li><b>Outlook (desktop):</b> right-click <i>RSS Subscriptions → Add a New RSS Feed</i> and paste the address.</li>
      <li><b>Power Automate:</b> start a flow with <i>When a feed item is published</i> (RSS) and send yourself an email or Teams message.</li>
      <li><b>Slack:</b> add the <i>RSS</i> app and run <code style="display:inline;padding:2px 6px;margin:0">/feed subscribe ${feed}</code></li>
      <li><b>Feedly, Inoreader or any reader:</b> add a source and paste the address.</li>
    </ol>
  </div>
</div></header>
<main><div class="wrap">
${section("Newly added by Microsoft", added, today)}
${section("Retiring in the next 6 months", up, today)}
<p class="crumb"><a href="${feed}">Open the raw feed (for feed readers)</a></p>
</div></main>
<section class="prods"><div class="wrap">${productLinks(sources, items, "../")}</div></section>
<footer><div class="wrap"><p>Independent project, not affiliated with Microsoft. Titles and summaries are Microsoft's own text from Microsoft Learn.</p></div></footer>
<script>document.getElementById("copy").onclick=function(){var b=this;navigator.clipboard.writeText(document.getElementById("feedurl").textContent.trim()).then(function(){b.textContent="Copied"})}</script>
</body></html>
`;
}

function replaceBetween(html, name, inner) {
  const re = new RegExp(`(<!--PRERENDER:${name}-->)[\\s\\S]*?(<!--/PRERENDER:${name}-->)`);
  return html.replace(re, `$1${inner}$2`);
}

function buildPages() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data.json"), "utf8"));
  const sources = JSON.parse(fs.readFileSync(path.join(__dirname, "sources.json"), "utf8"));
  const items = data.items;
  const today = data.checked;

  for (const src of sources) {
    const dir = path.join(ROOT, src.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), productPage(src, sources, items, data, today));
  }

  // Home page: bake the next 12 months and last 90 days into the HTML so search engines see content without JavaScript.
  const in90 = new Date(Date.parse(today) - 90 * 864e5).toISOString().slice(0, 10);
  const in365 = new Date(Date.parse(today) + 365 * 864e5).toISOString().slice(0, 10);
  const up = items.filter(x => x.d && x.d >= today && x.d <= in365).sort((a, b) => a.d.localeCompare(b.d));
  const recent = items.filter(x => x.d && x.d < today && x.d >= in90).sort((a, b) => b.d.localeCompare(a.d));
  let home = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  home = replaceBetween(home, "LIST", section("Coming up in the next 12 months", up, today) + section("Took effect in the last 90 days", recent, today));
  home = replaceBetween(home, "PRODS", productLinks(sources, items, ""));
  fs.writeFileSync(path.join(ROOT, "index.html"), home);

  const list = feedItems(items, today);
  fs.writeFileSync(path.join(ROOT, "feed.xml"), rssXml(list, data, today));
  fs.mkdirSync(path.join(ROOT, "rss"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "rss", "index.html"), rssPage(list, sources, items, today));

  const urls = [{ loc: SITE, lastmod: data.updated }, { loc: SITE + "rss/", lastmod: data.updated }].concat(sources.map(s => ({ loc: SITE + s.slug + "/", lastmod: data.updated })));
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>daily</changefreq></url>`).join("\n") + `\n</urlset>\n`);
  console.log(`Built ${sources.length} product pages, home page list, RSS feed and page, sitemap.xml`);
}

if (require.main === module) buildPages();
module.exports = { buildPages };

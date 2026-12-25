// Builds the pages search engines read: one static page per product, the list baked into index.html,
// and sitemap.xml. Run after update.js (it calls this) or on its own: node scripts/build-pages.js
const fs = require("fs");
const path = require("path");
const C = require("../countries.js");

const ROOT = path.join(__dirname, "..");
const SITE = process.env.SITE_URL || "https://retirementradar.dev/";
// style.css imports icons.css: give that import the icons' own version so a new icon is never served from an old copy.
{
  const iv = require("crypto").createHash("md5").update(fs.readFileSync(path.join(ROOT, "icons.css"))).digest("hex").slice(0, 8);
  const css = fs.readFileSync(path.join(ROOT, "style.css"), "utf8"), fixed = css.replace(/^@import url\(icons\.css(\?v=\w+)?\);/, `@import url(icons.css?v=${iv});`);
  if (fixed !== css) fs.writeFileSync(path.join(ROOT, "style.css"), fixed);
}
// Changes whenever the shared files change, so browsers don't keep an old copy.
const V = require("crypto").createHash("md5").update(["i18n.js", "prefs.js", "style.css", "icons.css", "range.js", "countries.js", "globe.js", "dashboard.js", "scanner.js", "converter.js", "decoder.js", "formatters.js", "fetchlint.js", "webapi.js", "jwt.js", "encdec.js", "guid.js", "tracelog.js", "throttle.js", "pastejs.js", "beautify.js", "affected.js"].map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("")).digest("hex").slice(0, 8);
const bust = html => html.replace(/(i18n\.js|prefs\.js|style\.css|range\.js|countries\.js|globe\.js|dashboard\.js|scanner\.js|converter\.js|decoder\.js|formatters\.js|fetchlint\.js|webapi\.js|jwt\.js|encdec\.js|guid\.js|tracelog\.js|throttle\.js|pastejs\.js|beautify\.js|affected\.js)(\?v=\w+)?"/g, `$1?v=${V}"`);
const DR = "https://chromewebstore.google.com/detail/dr-crm/pcennkpbmdejodinaihpcekkjbkegjec";

// The same footer on every page. status: the "Checked ..." line (home fills it in from data.json).
const LINKEDIN = "https://www.linkedin.com/in/yogesh-a-07039071/";
function footer(pre, status, extra = "") {
  return `<footer><div class="wrap">
  <div class="fgrid">
    <div class="fbrand"><div class="brand"><span class="dot" aria-hidden="true"></span>Retirement Radar</div>
      <p data-i18n="f_tag">Microsoft Dynamics 365 and Power Platform retirement dates, on one timeline. Checked every day.</p>
      ${status}${extra}</div>
    <nav aria-label="Follow updates"><h3 data-i18n="f_follow">Follow updates</h3>
      <a href="${pre}this-week/" data-fe="week" data-i18n="wk_h1">What changed this week</a><a href="${pre}dashboard/" data-fe="dashboard" data-i18n="db_h1">Dashboard</a><a href="${pre}compare/" data-fe="compare" data-i18n="cmp_h1">Compare products</a><a href="${pre}calendar/" data-fe="calendar" data-i18n="cal">Calendar</a><a href="${pre}rss/" data-fe="rss" data-i18n="rss">RSS feed</a></nav>
    <nav aria-label="Project"><h3 data-i18n="f_project">Project</h3>
      <a href="${pre}embed/" data-fe="embed" data-i18n="embed">Embed</a><a href="${pre}all.csv" download data-fe="csv" data-i18n="csv">Download CSV</a><a href="${DR}" data-fe="drcrm" data-i18n="f_dr">Dr. CRM for Dynamics 365</a><a href="${pre}legal/" data-fe="legal" data-i18n="f_legal">Legal and privacy</a><a href="${LINKEDIN}" rel="author" data-fe="hello" data-i18n="f_contact">Contact</a></nav>
  </div>
  <div class="fbase">
    <p data-i18n="f_cc_h">Item titles and summaries come from Microsoft Learn documentation, © Microsoft, used under the <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> licence; we shorten, merge and date them, and link every item to its source page.</p>
    <p>© ${new Date().getFullYear()} Retirement Radar. <span data-i18n="f_tm">Independent project, not affiliated with or endorsed by Microsoft. Microsoft, Dynamics 365 and Power Platform are trademarks of the Microsoft group of companies.</span></p>
    <p class="disc"><span aria-hidden="true">* </span><span data-i18n="f_disc">Information only, no warranty. We are not responsible for any loss or decision based on this site; always confirm on Microsoft Learn.</span> <a href="${pre}legal/" data-i18n="f_legal">Legal and privacy</a></p>
  </div>
</div></footer>`;
}
const dShort = iso => iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "-";
function statusLine(data, items, sources) {
  const v = { a: dShort(data.checked), b: dShort(data.updated), n: items.length, s: sources.length };
  const at = data.checkedAt ? `<p class="fupd" data-ic="history" data-i18n="upd_time" data-i18n-v='${esc(JSON.stringify({ t: data.checkedAt }))}'>Data last read from Microsoft Learn: ${data.checkedAt.replace("T", " ").replace("Z", " UTC")} (your local time)</p>` : "";
  return `<p class="fupd" data-i18n="upd" data-i18n-v='${esc(JSON.stringify(v))}'>Checked ${v.a}. Last change found ${v.b}. ${v.n} items from ${v.s} Microsoft Learn pages.</p>` + at;
}

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MON = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmt = x => (x.m ? MON : DAY).format(new Date(x.d + "T00:00:00Z"));

function movedTag(x) {
  const m = x.h && x.h[x.h.length - 1];
  if (!m) return "";
  const a = m.f || "-", b = m.t || "-";
  return `<span class="tag moved" data-i18n="moved" title="${esc(a)} → ${esc(b)}">Date moved</span>`;
}

function card(x, today, pre = "../") {
  const cls = !x.d ? "" : x.d >= today ? "f" : "p";
  const when = x.d ? `<b data-i18n="${x.d >= today ? "w_coming" : "w_effect"}">${x.d >= today ? "Coming" : "In effect"}</b><span data-date="${x.d}"${x.m ? " data-m" : ""}>${esc(fmt(x))}</span>` : `<b data-i18n="no_date">No date</b><span data-i18n="given">given</span>`;
  const cc = C.detect(x.t + " " + x.s);
  return `<article class="it ${cls}"${cc.length ? ` data-c="${cc.join(",")}"` : ""}><div class="when">${when}</div><div><h3>${x.l ? `<a href="${pre}item/${x.l}/">${esc(x.t)}</a>` : esc(x.t)}</h3><p>${esc(x.s)}</p>` +
    `<div class="meta">${movedTag(x)}<span class="tag">${esc(x.p)}</span>${cc.length ? `<span class="tag cc" data-cc="${cc.join(",")}">${cc.join(", ")}</span>` : ""}<span><span data-i18n="k_${x.k}">${esc(x.k)}</span>${x.m ? ` · <span data-i18n="month_only">month only</span>` : ""}</span><a href="${esc(x.u)}" data-i18n="learn">Microsoft Learn</a></div></div></article>`;
}

const EN = { s_coming12: "Coming up in the next 12 months", s_last90: "Took effect in the last 90 days", s_ahead: "Still ahead", s_effect: "Already in effect", s_nodate: "No date given", r_added: "Newly added by Microsoft", r_soon: "Retiring in the next 6 months", wk_new: "Newly announced", wk_moved: "Dates Microsoft moved", wk_now: "Took effect this week", wk_next30: "Retiring in the next 30 days" };
function section(key, list, today, pre = "../") {
  if (!list.length) return "";
  return `<h2 class="m"><span data-i18n="${key}">${EN[key]}</span> (<span class="n">${list.length}</span>)</h2>` + list.map(x => card(x, today, pre)).join("\n");
}

function productLinks(sources, items, prefix) {
  const fams = [...new Set(sources.map(s => s.family))];
  return `<h2 data-i18n="by_product">Deprecations by product</h2>` + fams.map(f =>
    `<h3 class="m">${esc(f)}</h3><ul>` + sources.filter(s => s.family === f).map(s => {
      const n = items.filter(x => x.p === s.product).length;
      return `<li><a href="${prefix}${s.slug}/">${esc(s.full)}</a> <span data-i18n="items_n" data-i18n-v='{"n":${n}}'>${n} items</span></li>`;
    }).join("") + `</ul>`).join("");
}


// Date range control for pages whose list is already in the HTML (product pages): hides cards outside the range.
const RANGE_INNER = `<label class="dt" data-ic="calendar"><span data-i18n="from">From</span><input type="date" id="dFrom"></label><label class="dt"><span data-i18n="to">To</span><input type="date" id="dTo"></label><label class="dt" data-ic="globe"><span data-i18n="region">Region</span><select id="cc" aria-label="Region"></select></label><button class="btn sm" type="button" id="dClear" data-ic="x" data-i18n="clear_dates" hidden>Clear dates</button><span class="dr-msg" id="dMsg" role="alert" hidden></span>`;
const RANGE_UI = `<div class="row range noprint">${RANGE_INNER}</div>`;
const RANGE_JS = `<script>
(function(){
  var $=function(i){return document.getElementById(i)},box=document.querySelector("main .wrap"),empty=null;
  function apply(r){
    var on=!!(r.from||r.to),shown=0;
    var cc=RR.country();
    box.querySelectorAll("article.it").forEach(function(a){var s=a.querySelector("[data-date]"),c=a.getAttribute("data-c"),ok=RRRange.has(s&&s.getAttribute("data-date"),r)&&RRCountries.fits(c?c.split(","):[],cc);a.hidden=!ok;if(ok)shown++});
    box.querySelectorAll("h2.m").forEach(function(h){var n=0,e=h.nextElementSibling;while(e&&e.tagName==="ARTICLE"){if(!e.hidden)n++;e=e.nextElementSibling}h.hidden=!n;var c=h.querySelector(".n");if(c)c.textContent=n});
    if(!empty){empty=document.createElement("div");empty.className="empty";empty.setAttribute("data-i18n","dr_none");box.insertBefore(empty,box.firstChild)}
    empty.textContent=RR.t("dr_none");empty.hidden=(!on&&!cc)||shown>0;
    var u=new URLSearchParams(location.search);r.from?u.set("from",r.from):u.delete("from");r.to?u.set("to",r.to):u.delete("to");
    history.replaceState(null,"",location.pathname+(u.toString()?"?"+u:""));
  }
  var r=RRRange.fromUrl(),R=RRRange.init({from:$("dFrom"),to:$("dTo"),clear:$("dClear"),msg:$("dMsg"),value:r,onChange:apply});
  function names(){document.querySelectorAll(".tag.cc[data-cc]").forEach(function(t){t.innerHTML=RRCountries.tag(t.getAttribute("data-cc").split(","),"../")})}
  RRCountries.fill($("cc"));$("cc").addEventListener("change",function(e){RR.setCountry(e.target.value)});
  document.addEventListener("rr-prefs",function(){RRCountries.fill($("cc"));names();apply(R.get())});
  names();apply(r);
})();
</script>`;
function productPage(src, sources, items, data, today) {
  const mine = items.filter(x => x.p === src.product);
  const up = mine.filter(x => x.d && x.d >= today).sort((a, b) => a.d.localeCompare(b.d));
  const past = mine.filter(x => x.d && x.d < today).sort((a, b) => b.d.localeCompare(a.d));
  const none = mine.filter(x => !x.d);
  const url = SITE + src.slug + "/";
  const ogImage = fs.existsSync(path.join(ROOT, "og", src.slug + ".png")) ? `og/${src.slug}.png` : "og.png"; // made by scripts/make-og.mjs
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
<meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}${ogImage}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="../apple-touch-icon.png"><link rel="manifest" href="../manifest.webmanifest"><meta name="theme-color" content="#06222e">
<link rel="stylesheet" href="../fonts/fonts.css">
<link rel="stylesheet" href="../style.css"><script src="../i18n.js"></script><script src="../range.js"></script><script src="../countries.js"></script><script src="../prefs.js"></script><script src="../globe.js" defer></script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head><body>
<header><div class="wrap">
  <div class="brand"><a class="home-btn" href="../" data-ic="house"><span class="sr" data-i18n="home">Home</span></a><span class="dot" aria-hidden="true"></span><a href="../" style="text-decoration:none">Retirement Radar</a><span class="tools"><a class="rss" href="../rss/" data-ic="rss" data-i18n="rss">RSS feed</a><button class="theme-btn" data-settings type="button" data-ic="settings" data-i18n="settings">Settings</button></span></div>
  <p class="crumb"><a href="../" data-i18n="all_products">All products</a> / ${esc(src.family)}</p>
  <h1 data-i18n="p_h1" data-i18n-v='${esc(JSON.stringify({ p: src.full }))}'>${esc(src.full)} deprecations</h1>
  <p class="lede" data-i18n="p_lede_h" data-i18n-v='${esc(JSON.stringify({ p: esc(src.full), u: up.length, x: past.length, learn: `<a href="${esc(src.url)}">Microsoft Learn</a>`, d: data.updated }))}'>Every feature Microsoft has deprecated, removed or is retiring in ${esc(src.full)}, with the date. ${up.length} still ahead, ${past.length} already in effect. Checked every day against <a href="${esc(src.url)}">Microsoft Learn</a>; last change ${esc(DAY.format(new Date(data.updated + "T00:00:00Z")))}.</p>
  <div class="row pact noprint"><button class="btn" type="button" onclick="window.print()" data-i18n="print">Print / Save as PDF</button><a class="btn cta-dl" href="items.csv" download data-ic="download" data-i18n="csv">Download CSV</a><a class="btn" href="../calendar/" data-i18n="cal">Calendar</a></div>
  ${RANGE_UI}
  <a class="promo" href="${DR}"><span class="dr" aria-hidden="true">Dr</span><span data-i18n="promo_h"><b>Work on Dynamics 365?</b> Dr. CRM is a free browser toolkit to find what uses a retiring feature: search inside flows, inspect forms, review web resources.</span><span class="go" data-i18n="promo_go">Get it free</span></a>
</div></header>
<main><div class="wrap">
${section("s_ahead", up, today)}
${section("s_effect", past, today)}
${section("s_nodate", none, today)}
${mine.length ? "" : `<div class="empty" data-i18n="p_none">No items found on the Microsoft page right now.</div>`}
<p class="crumb"><a href="../" data-i18n="see_all">See all products on the timeline, filter and search</a></p>
</div></main>
<section class="prods"><div class="wrap">${productLinks(sources, items, "../")}</div></section>
${footer("../", statusLine(data, items, sources))}
${RANGE_JS}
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

function rssPage(list, sources, items, today, data) {
  const feed = SITE + "feed.xml";
  const added = list.filter(x => x.n), up = list.filter(x => !x.n);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Get Dynamics 365 and Power Platform retirements by RSS, Outlook or Teams | Retirement Radar</title>
<meta name="description" content="Free RSS feed of new Dynamics 365 and Power Platform deprecations and upcoming retirement dates. Add it to Outlook, Teams, Slack, Feedly or Power Automate.">
<link rel="canonical" href="${SITE}rss/">
<link rel="alternate" type="application/rss+xml" title="Retirement Radar" href="${feed}">
<meta property="og:title" content="Retirement Radar RSS feed"><meta property="og:image" content="${SITE}og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="../apple-touch-icon.png"><link rel="manifest" href="../manifest.webmanifest"><meta name="theme-color" content="#06222e">
<link rel="stylesheet" href="../fonts/fonts.css">
<link rel="stylesheet" href="../style.css"><script src="../i18n.js"></script><script src="../countries.js"></script><script src="../prefs.js"></script><script src="../globe.js" defer></script>
</head><body>
<header><div class="wrap">
  <div class="brand"><a class="home-btn" href="../" data-ic="house"><span class="sr" data-i18n="home">Home</span></a><span class="dot" aria-hidden="true"></span><a href="../" style="text-decoration:none">Retirement Radar</a><span class="tools"><button class="theme-btn" data-settings type="button" data-ic="settings" data-i18n="settings">Settings</button></span></div>
  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="r_h1">Get retirements in your feed</h1>
  <p class="lede" data-i18n="r_lede">One free feed with every deprecation Microsoft newly adds for Dynamics 365 and Power Platform, plus everything retiring in the next 6 months. Updated every day, so you hear about changes without checking the site.</p>
  <div class="feedbox">
    <b data-i18n="r_addr">Feed address</b>
    <code id="feedurl">${feed}</code>
    <button class="btn pri" type="button" id="copy" data-i18n="r_copy">Copy feed address</button>
    <ol>
      <li data-i18n="r_teams_h"><b>Microsoft Teams:</b> in a channel open <i>⋯ → Workflows</i>, pick <i>Post to a channel when an RSS feed item is published</i> and paste the address.</li>
      <li data-i18n="r_outlook_h"><b>Outlook (desktop):</b> right-click <i>RSS Subscriptions → Add a New RSS Feed</i> and paste the address.</li>
      <li data-i18n="r_pa_h"><b>Power Automate:</b> start a flow with <i>When a feed item is published</i> (RSS) and send yourself an email or Teams message.</li>
      <li data-i18n="r_slack_h"><b>Slack:</b> add the <i>RSS</i> app and run <code style="display:inline;padding:2px 6px;margin:0">/feed subscribe ${feed}</code></li>
      <li data-i18n="r_reader_h"><b>Feedly, Inoreader or any reader:</b> add a source and paste the address.</li>
    </ol>
  </div>
</div></header>
<main><div class="wrap">
${section("r_added", added, today)}
${section("r_soon", up, today)}
<p class="crumb"><a href="${feed}" data-i18n="r_raw">Open the raw feed (for feed readers)</a></p>
</div></main>
<section class="prods"><div class="wrap">${productLinks(sources, items, "../")}</div></section>
${footer("../", statusLine(data, items, sources))}
<script>document.getElementById("copy").onclick=function(){var b=this;navigator.clipboard.writeText(document.getElementById("feedurl").textContent.trim()).then(function(){b.textContent=RR.t("r_copied")})}</script>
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
    fs.writeFileSync(path.join(dir, "index.html"), bust(productPage(src, sources, items, data, today)));
  }

  // Home page: bake the next 12 months and last 90 days into the HTML so search engines see content without JavaScript.
  const in90 = new Date(Date.parse(today) - 90 * 864e5).toISOString().slice(0, 10);
  const in365 = new Date(Date.parse(today) + 365 * 864e5).toISOString().slice(0, 10);
  const up = items.filter(x => x.d && x.d >= today && x.d <= in365).sort((a, b) => a.d.localeCompare(b.d));
  const recent = items.filter(x => x.d && x.d < today && x.d >= in90).sort((a, b) => b.d.localeCompare(a.d));
  let home = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  home = replaceBetween(home, "LIST", section("s_coming12", up, today, "") + section("s_last90", recent, today, ""));
  home = replaceBetween(home, "PRODS", productLinks(sources, items, ""));
  fs.writeFileSync(path.join(ROOT, "index.html"), bust(home));

  const list = feedItems(items, today);
  fs.writeFileSync(path.join(ROOT, "feed.xml"), rssXml(list, data, today));
  fs.mkdirSync(path.join(ROOT, "rss"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "rss", "index.html"), bust(rssPage(list, sources, items, today, data)));

  const extra = require("./build-extras").buildExtras({ data, sources, items, today, helpers: module.exports });
  const urls = [{ loc: SITE, lastmod: data.updated }, { loc: SITE + "rss/", lastmod: data.updated }].concat(sources.map(s => ({ loc: SITE + s.slug + "/", lastmod: data.updated })), extra.urls);
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>daily</changefreq></url>`).join("\n") + `\n</urlset>\n`);
  console.log(`Built ${sources.length} product pages, ${extra.items} item pages, home page list, RSS, calendars, CSV, sitemap.xml`);
}

if (require.main === module) buildPages();
module.exports = { buildPages, bust, RANGE_UI, RANGE_INNER, EN, esc, fmt, card, section, productLinks, movedTag, footer, statusLine, SITE, DR };

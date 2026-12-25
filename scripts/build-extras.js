// Extra outputs built from data.json: a page per item, calendar (.ics) files, CSV downloads,
// the calendar page and the embed page. Called by build-pages.js.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const REPO = "https://github.com/IYogeshAnand/retirement-radar";

const write = (rel, text) => { if (rel.endsWith(".html")) text = require("./build-pages").bust(text); const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

// ---------- calendar (.ics) ----------
const icsText = s => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold(line) { // RFC 5545: lines over 75 bytes continue on the next line, starting with a space
  const out = []; let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = " " + ch; } else cur += ch;
  }
  return out.concat(cur).join("\r\n");
}
function ics(name, list, stamp) {
  const next = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Retirement Radar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:" + icsText(name), "X-PUBLISHED-TTL:PT12H", "REFRESH-INTERVAL;VALUE=DURATION:PT12H"];
  for (const x of list) {
    lines.push("BEGIN:VEVENT", "UID:" + icsText(x.id) + "@retirement-radar", "DTSTAMP:" + stamp.replace(/-/g, "") + "T060000Z",
      "DTSTART;VALUE=DATE:" + x.d.replace(/-/g, ""), "DTEND;VALUE=DATE:" + next(x.d),
      "SUMMARY:" + icsText(x.p + ": " + x.t), "DESCRIPTION:" + icsText((x.m ? "Month only (shown on the 1st). " : "") + x.k + ". " + x.s + "\n" + x.u),
      "URL:" + x.u, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

// ---------- CSV ----------
const csvCell = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function csv(list, today, site) {
  const head = ["Product", "Title", "Date", "Month only", "Type", "Status", "Summary", "Microsoft Learn link", "Details page", "Listed since"];
  const rows = list.map(x => [x.p, x.t, x.d || "", x.m ? "Yes" : "", x.k, !x.d ? "No date" : x.d >= today ? "Upcoming" : "In effect", x.s, x.u, x.l ? site + "item/" + x.l + "/" : "", x.n || ""]);
  return "\uFEFF" + [head].concat(rows).map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n"; // BOM so Excel reads UTF-8
}

// ---------- page shell ----------
function shell(H, { pre, title, desc, url, ld, body }) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${H.esc(title)} | Retirement Radar</title>
<meta name="description" content="${H.esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Retirement Radar">
<meta property="og:title" content="${H.esc(title)}"><meta property="og:description" content="${H.esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${H.SITE}og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${pre}favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${pre}apple-touch-icon.png"><link rel="manifest" href="${pre}manifest.webmanifest"><meta name="theme-color" content="#06222e">
<link rel="stylesheet" href="${pre}fonts/fonts.css">
<link rel="stylesheet" href="${pre}style.css"><script src="${pre}i18n.js"></script><script src="${pre}range.js"></script><script src="${pre}countries.js"></script><script src="${pre}prefs.js"></script><script src="${pre}globe.js" defer></script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}
</head><body>
<header><div class="wrap">
  <div class="brand"><a class="home-btn" href="${pre}" data-ic="house"><span class="sr" data-i18n="home">Home</span></a><span class="dot" aria-hidden="true"></span><a href="${pre}" style="text-decoration:none">Retirement Radar</a><span class="tools"><a class="rss" href="${pre}rss/" data-ic="rss" data-i18n="rss">RSS feed</a><button class="theme-btn" data-settings type="button" data-ic="settings" data-i18n="settings">Settings</button></span></div>
${body}
${H.footer(pre, H.status)}
<script>document.addEventListener("click",function(e){var b=e.target.closest("[data-copy]");if(!b)return;navigator.clipboard.writeText(b.getAttribute("data-copy")).then(function(){b.textContent=RR.t("r_copied")})})</script>
</body></html>
`;
}

// ---------- item page ----------
function itemPage(H, x, src, related, today) {
  const url = H.SITE + "item/" + x.l + "/";
  const status = !x.d ? "" : x.d >= today ? "Retiring" : "In effect since";
  const title = `${x.t} - ${src.full}${x.d ? ` (${H.fmt(x)})` : ""}`;
  const desc = `${src.full}: ${x.t}. ${status ? status + " " + H.fmt(x) + ". " : ""}${x.s}`.slice(0, 300);
  const hist = (x.h || []).map(h => `<li><span data-i18n="moved_t" data-i18n-v='${H.esc(JSON.stringify({ a: h.f || "-", b: h.t || "-" }))}'>Microsoft moved the date from ${H.esc(h.f || "-")} to ${H.esc(h.t || "-")}</span> <span class="cnt">(${H.esc(h.on)})</span></li>`).join("");
  const ld = { "@context": "https://schema.org", "@type": "WebPage", name: title, url, description: desc, isPartOf: { "@type": "WebSite", name: "Retirement Radar", url: H.SITE },
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Retirement Radar", item: H.SITE }, { "@type": "ListItem", position: 2, name: src.full, item: H.SITE + src.slug + "/" }, { "@type": "ListItem", position: 3, name: x.t, item: url }] } };
  const body = `  <p class="crumb"><a href="../../" data-i18n="all_products">All products</a> / <a href="../../${src.slug}/">${H.esc(src.full)}</a></p>
  <h1 class="ih">${H.esc(x.t)}</h1>
  <div class="facts">
    <div><b class="big ${!x.d ? "" : x.d >= today ? "hot" : ""}">${x.d ? `<span data-date="${x.d}"${x.m ? " data-m" : ""}>${H.esc(H.fmt(x))}</span>` : `<span data-i18n="no_date">No date</span>`}</b><span class="cnt" id="cd" data-d="${x.d || ""}"></span></div>
    <div><span class="tag">${H.esc(src.full)}</span> <span data-i18n="k_${x.k}">${H.esc(x.k)}</span>${x.m ? ` · <span data-i18n="month_only">month only</span>` : ""} ${H.movedTag(x)}</div>
  </div>
  <p class="lede">${H.esc(x.s)}</p>
  <div class="row pact">
    <a class="btn pri" href="${H.esc(x.u)}" data-i18n="it_read">Read on Microsoft Learn</a>
    ${x.d ? `<a class="btn" href="event.ics" data-i18n="it_add">Add to calendar</a>` : ""}
  </div>
  <div class="row pact">
    <a class="btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}" target="_blank" rel="noopener" data-i18n="share_li">Share on LinkedIn</a>
    <button class="btn" type="button" data-copy="${H.esc(url)}" data-i18n="copy_link">Copy link</button>
  </div>
  ${hist ? `<h2 class="m" data-i18n="it_hist">Date history</h2><ul>${hist}</ul>` : ""}
  <p class="cnt">${x.n ? `<span data-i18n="it_seen" data-i18n-v='{"d":"${x.n}"}'>Listed here since ${H.esc(x.n)}</span>` : `<span data-i18n="it_launch">Listed since the site started</span>`}</p>
</div></header>
<main><div class="wrap">
${related.length ? `<h2 class="m" data-i18n="it_more" data-i18n-v='${H.esc(JSON.stringify({ p: src.full }))}'>More from ${H.esc(src.full)}</h2>` + related.map(r => H.card(r, today, "../../")).join("\n") : ""}
</div></main>
<section class="prods"><div class="wrap"><a class="promo" href="${H.DR}"><span class="dr" aria-hidden="true">Dr</span><span data-i18n="promo_h"><b>Work on Dynamics 365?</b> Dr. CRM is a free browser toolkit to find what uses a retiring feature: search inside flows, inspect forms, review web resources.</span><span class="go" data-i18n="promo_go">Get it free</span></a></div></section>
<script>(function(){var e=document.getElementById("cd"),d=e.getAttribute("data-d");if(!d)return;function f(){var t=new Date();t=Date.UTC(t.getFullYear(),t.getMonth(),t.getDate());var n=Math.round((Date.parse(d)-t)/864e5);e.textContent=" · "+(n>0?(n===1?RR.t("in_day"):RR.t("in_days",{n:n})):n===0?RR.t("today_w"):RR.t("days_ago",{n:-n}))}f();document.addEventListener("rr-prefs",f)})()</script>`;
  return shell(H, { pre: "../../", title, desc, url, ld, body });
}


// ---------- this week ----------
// What changed in the last 7 days: new items, moved dates, dates that just passed; plus the next 30 days.
function weekPage(H, items, today) {
  const ago = n => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10);
  const ahead = n => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
  const from = ago(7);
  const byDate = (a, b) => (a.d || "9").localeCompare(b.d || "9");
  const added = items.filter(x => x.n && x.n > from).sort(byDate);
  const moved = items.filter(x => (x.h || []).some(h => h.on > from)).sort(byDate);
  const passed = items.filter(x => x.d && x.d > from && x.d <= today).sort(byDate);
  const soon = items.filter(x => x.d && x.d > today && x.d <= ahead(30)).sort(byDate);
  const quiet = !added.length && !moved.length && !passed.length;
  const fmtD = iso => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const v = H.esc(JSON.stringify({ a: fmtD(ago(6)), b: fmtD(today) }));
  const body = `  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="wk_h1">What changed this week</h1>
  <p class="lede"><span data-i18n="wk_range" data-i18n-v='${v}'>${fmtD(ago(6))} to ${fmtD(today)}</span>. <span data-i18n="wk_lede">New Microsoft announcements, dates that moved and changes that took effect in Dynamics 365 and Power Platform.</span></p>
  <div class="k wk">
    <div><b class="hot">${added.length}</b><span data-i18n="wk_new">Newly announced</span></div>
    <div><b>${moved.length}</b><span data-i18n="wk_moved">Dates Microsoft moved</span></div>
    <div><b>${passed.length}</b><span data-i18n="wk_now">Took effect this week</span></div>
    <div><b>${soon.length}</b><span data-i18n="wk_next30">Retiring in the next 30 days</span></div>
  </div>
  <div class="row pact"><a class="btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(H.SITE + "this-week/")}" target="_blank" rel="noopener" data-i18n="share_li">Share on LinkedIn</a><a class="btn" href="../rss/" data-i18n="wk_follow">Get these in a feed reader</a></div>
</div></header>
<main><div class="wrap">
${quiet ? `<div class="empty" data-i18n="wk_quiet">No new announcements or moved dates this week.</div>` : ""}
${H.section("wk_new", added, today, "../")}
${H.section("wk_moved", moved, today, "../")}
${H.section("wk_now", passed, today, "../")}
${H.section("wk_next30", soon, today, "../")}
</div></main>`;
  return shell(H, { pre: "../", title: "What changed this week in Dynamics 365 and Power Platform deprecations", desc: `Weekly summary of Microsoft Dynamics 365 and Power Platform deprecations: ${added.length} new, ${moved.length} dates moved, ${soon.length} retiring in the next 30 days.`, url: H.SITE + "this-week/", body });
}

// ---------- legal ----------
function legalPage(H) {
  const body = `  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="f_legal">Legal and privacy</h1>
  <p class="lede" data-i18n="legal_lede">How this site uses Microsoft's content, what it does with your data (almost nothing), and the terms for using it.</p>
</div></header>
<main><div class="wrap legal" lang="en">
<h2>1. About this site</h2>
<p>Retirement Radar is a free, independent project. It lists deprecations and retirements that Microsoft publishes for Dynamics 365 and Power Platform, so people can plan ahead. It is not affiliated with, sponsored by or endorsed by Microsoft.</p>
<h2>2. Where the content comes from</h2>
<ol>
<li>Item titles and summaries are taken from Microsoft Learn documentation pages listed under "Pages we read" on the home page. That documentation is © Microsoft Corporation and is published by Microsoft under the <a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 International (CC BY 4.0)</a> licence.</li>
<li>Changes we make: we split the pages into separate items, shorten summaries, merge sub-sections into the item they belong to, and work out a single date per item. Every item links to the exact Microsoft Learn section it came from.</li>
<li>No endorsement by Microsoft is implied. Microsoft Learn remains the authoritative source; always check it before making decisions.</li>
<li>The site's own code, design and the date calculations are original. The source code is public on <a href="${REPO}">GitHub</a> under the <a href="${REPO}/blob/main/LICENSE">MIT licence</a>; that licence does not cover Microsoft's text.</li>
</ol>
<h2>3. Trademarks</h2>
<p>Microsoft, Dynamics 365, Power Platform, Power Apps, Power Automate, Power BI, Copilot, Dataverse and Business Central are trademarks of the Microsoft group of companies. They are used here only to name the products the information is about.</p>
<h2>4. No warranty</h2>
<p>The information is provided "as is", without warranty of any kind. Dates are read automatically and can be wrong, late or incomplete. This site is not legal, licensing or technical advice. To the extent the law allows, the author is not liable for any loss arising from use of the site. If you find a mistake, please confirm it on <a href="https://learn.microsoft.com/">Microsoft Learn</a> and <a href="https://www.linkedin.com/in/yogesh-a-07039071/">let me know</a>.</p>
<h2>5. Privacy</h2>
<ol>
<li>No accounts, no sign-up, no advertising and no tracking cookies.</li>
<li>Your settings (theme, colour, text size, language, region and chosen products) are saved only in your own browser's local storage (no cookies are needed). They never leave your device; clear your browser data to remove them.</li>
<li>Fonts and icons are served from this site, so your browser makes no requests to font or icon providers.</li>
<li>Visits are counted with <a href="https://www.goatcounter.com/">GoatCounter</a>, an open-source counter that uses no cookies and stores no personal data. It records only the page, the referring site, browser and screen size, and a rough country; IP addresses are not stored. Ad blockers may block it, and that is fine.</li>
<li>The site is hosted on GitHub Pages. GitHub may log technical data such as IP addresses to run and secure the service; see the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub Privacy Statement</a>.</li>
<li>Links to Microsoft Learn, LinkedIn, GitHub and the Chrome Web Store take you to those sites, which have their own privacy policies.</li>
</ol>
<h2>6. Third-party components</h2>
<ol>
<li>Inter and Space Grotesk fonts, <a href="../licenses/LICENSE-Inter.txt">SIL Open Font License 1.1</a> (<a href="../licenses/LICENSE-SpaceGrotesk.txt">Space Grotesk</a>).</li>
<li>Lucide icons, <a href="../licenses/LICENSE-Lucide.txt">ISC License</a>.</li>
<li>Footer icons: Microsoft Fluent Emoji, <a href="../licenses/LICENSE-fluentui-emoji.txt">MIT License</a>.</li>
<li>Solution Scanner reads .zip files with <a href="https://stuk.github.io/jszip/">JSZip</a>, <a href="../licenses/LICENSE-JSZip.txt">MIT License</a>.</li>
<li>Country flags from flag-icons, <a href="../licenses/LICENSE-flag-icons.txt">MIT License</a>.</li>
<li>Globe images: NASA Blue Marble and Black Marble (public domain, courtesy NASA Earth Observatory), as packaged by three-globe (MIT).</li>
<li>Globe outline from <a href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain) via world-atlas, <a href="../licenses/LICENSE-world-atlas.txt">ISC License</a>.</li>
<li>Region filter: the site reads country names and codes in Microsoft's text to tag country-specific items. This can miss or over-match; check the linked Microsoft page.</li>
</ol>
<h2>7. Contact</h2>
<p>Questions, corrections or takedown requests: get in touch <a href="https://www.linkedin.com/in/yogesh-a-07039071/">on LinkedIn</a>.</p>
<p class="cnt">Last updated 20 December 2026.</p>
</div></main>`;
  return shell(H, { pre: "../", title: "Legal and privacy - Retirement Radar", desc: "Content licence (Microsoft Learn, CC BY 4.0), trademarks, no-warranty notice and privacy for Retirement Radar.", url: H.SITE + "legal/", body });
}

// ---------- compare ----------
// Two products side by side. Runs in the browser from data.json; ?a=&b= keeps the choice in the link.
function comparePage(H, sources) {
  const opts = sources.map(s => `<option value="${H.esc(s.product)}">${H.esc(s.product)}</option>`).join("");
  const body = `  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="cmp_h1">Compare products</h1>
  <p class="lede" data-i18n="cmp_lede">Pick two products to see their retirements side by side.</p>
  <div class="row cmp-pick">
    <label><span class="lbl">A</span><select id="ca" aria-label="First product">${opts}</select></label>
    <label><span class="lbl">B</span><select id="cb" aria-label="Second product">${opts}</select></label>
    <label class="chk"><input type="checkbox" id="cpast"> <span data-i18n="cmp_past">Include changes already in effect</span></label>
  </div>
  ${H.RANGE_UI}
</div></header>
<main><div class="wrap"><div class="cmp" id="cmp"><p class="cnt" data-i18n="loading">Loading…</p></div></div></main>
<script>
(function(){
  var $=function(i){return document.getElementById(i)},D=[],today=new Date().toISOString().slice(0,10);
  var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
  var q=new URLSearchParams(location.search),R=RRRange.fromUrl();
  function col(p){
    var mine=D.filter(function(x){return x.p===p&&RRRange.has(x.d,R)&&RRCountries.fits(RRCountries.detect(x.t+" "+x.s),RR.country())}),up=mine.filter(function(x){return x.d&&x.d>=today}).sort(function(a,b){return a.d<b.d?-1:1});
    var past=mine.filter(function(x){return x.d&&x.d<today}).sort(function(a,b){return a.d>b.d?-1:1});
    var list=$("cpast").checked||((R.from||R.to)&&(R.from||"")<today)?up.concat(past):up; // a range reaching into the past shows past items too
    var rows=list.map(function(x){return '<li class="'+(x.d>=today?"f":"p")+'"><span class="d">'+esc(RR.fmtDate(x.d,!!x.m))+'</span><a href="../item/'+esc(x.l)+'/">'+esc(x.t)+'</a></li>'}).join("");
    return '<section><h2>'+esc(p)+'</h2><div class="cmp-k"><div><b class="hot">'+up.length+'</b><span>'+esc(RR.t("cmp_up"))+'</span></div><div><b>'+past.length+'</b><span>'+esc(RR.t("cmp_done"))+'</span></div><div><b>'+mine.length+'</b><span>'+esc(RR.t("cmp_all"))+'</span></div></div>'+
      (rows?'<ol>'+rows+'</ol>':'<p class="cnt">'+esc(RR.t("cmp_none"))+'</p>')+'</section>';
  }
  function draw(){
    var a=$("ca").value,b=$("cb").value;
    history.replaceState(null,"","?a="+encodeURIComponent(a)+"&b="+encodeURIComponent(b)+(R.from?"&from="+R.from:"")+(R.to?"&to="+R.to:""));
    $("cmp").innerHTML=col(a)+col(b);
  }
  fetch("../data.json").then(function(r){return r.json()}).then(function(d){
    D=d.items;var ps=[...new Set(D.map(function(x){return x.p}))];
    $("ca").value=ps.includes(q.get("a"))?q.get("a"):"Power Platform";
    $("cb").value=ps.includes(q.get("b"))?q.get("b"):"Sales";
    ["ca","cb","cpast"].forEach(function(i){$(i).addEventListener("change",draw)});
    RRRange.init({from:$("dFrom"),to:$("dTo"),clear:$("dClear"),msg:$("dMsg"),value:R,onChange:function(r){R=r;draw()}});
    RRCountries.fill($("cc"));$("cc").addEventListener("change",function(e){RR.setCountry(e.target.value)});document.addEventListener("rr-prefs",function(){RRCountries.fill($("cc"))});
    document.addEventListener("rr-prefs",draw);draw();
  });
})();
</script>`;
  return shell(H, { pre: "../", title: "Compare Dynamics 365 and Power Platform retirements", desc: "Compare the deprecations and retirement dates of two Microsoft Dynamics 365 or Power Platform products side by side.", url: H.SITE + "compare/", body });
}

// ---------- dashboard ----------
// Live charts; all drawing is in dashboard.js (reads data.json in the browser).
function dashboardPage(H) {
  const body = `  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="db_h1">Dashboard</h1>
  <p class="lede" id="dbLive" role="status" hidden></p>
  <div class="dbf noprint"><div class="row range">
    <label class="dt" data-ic="layout-dashboard"><span class="sr" data-i18n="db_product">Product</span><select id="dbProd" aria-label="Product"></select></label>
    <label class="dt" data-ic="calendar-clock"><span class="sr" data-i18n="db_quick">Quick range</span><select id="dbQuick" aria-label="Quick range"><option value="" data-i18n="db_custom">Custom dates</option><option value="n6" data-i18n="db_n6">Next 6 months</option><option value="n12" data-i18n="db_n12">Next 12 months</option><option value="l12" data-i18n="db_l12">Last 12 months</option><option value="all" data-i18n="db_all">All dates</option></select></label>
    ${H.RANGE_INNER}
  </div></div>
</div></header>
<main><div class="wrap">
  <div class="resbar"><span></span><button class="btn cta-dl" type="button" id="dbCsv" data-ic="download"><span id="dbCsvLbl">Download as CSV</span></button></div>
  <div class="k dbtiles" id="dbTiles"></div>
  <div class="dgrid">
    <section class="dcard wide"><h2 data-i18n="db_months">Changes per month</h2><div id="dbMonths"></div></section>
    <section class="dcard"><h2 data-i18n="db_products">By product</h2><div id="dbProducts"></div></section>
    <section class="dcard"><h2 data-i18n="db_kinds">By type</h2><div id="dbKinds"></div><h2 class="sp" data-i18n="db_regions">Country-specific changes</h2><div id="dbRegions"></div></section>
    <section class="dcard wide"><h2 data-i18n="db_next">Next up</h2><div id="dbNext"></div></section>
  </div>
</div></main>
<script src="../dashboard.js"></script>`;
  return shell(H, { pre: "../", title: "Dashboard: Dynamics 365 and Power Platform retirements in charts", desc: "Live charts of Microsoft Dynamics 365 and Power Platform deprecations: per month, by product, by type and by country, filtered your way.", url: H.SITE + "dashboard/", body });
}
// ---------- calendar page ----------
function calendarPage(H, sources, items) {
  const http = f => H.SITE + f;
  const row = (label, file, n) => `<li><b>${label}</b> <span class="cnt">(${n})</span><br><code>${http(file)}</code>
    <a class="btn" href="${http(file).replace(/^https:/, "webcal:")}" data-i18n="cal_open">Subscribe</a> <button class="btn" type="button" data-copy="${http(file)}" data-i18n="cal_copy">Copy link</button></li>`;
  const dated = p => items.filter(x => x.d && (!p || x.p === p)).length;
  const body = `  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="cal_h1">Add retirement dates to your calendar</h1>
  <p class="lede" data-i18n="cal_lede">Subscribe once and every Dynamics 365 and Power Platform retirement date appears in Outlook, Google or Apple Calendar. The calendar updates itself every day.</p>
  <div class="feedbox"><ol>
    <li data-i18n="cal_outlook_h"><b>Outlook:</b> Calendar → <i>Add calendar → Subscribe from web</i>, paste the link.</li>
    <li data-i18n="cal_google_h"><b>Google Calendar:</b> <i>Other calendars → + → From URL</i>, paste the link.</li>
    <li data-i18n="cal_apple_h"><b>Apple Calendar:</b> <i>File → New Calendar Subscription</i>, paste the link.</li>
  </ol></div>
</div></header>
<main><div class="wrap"><ul class="cals">
${row(`<span data-i18n="cal_all">All products</span>`, "calendar.ics", dated())}
${sources.map(s => row(H.esc(s.full), s.slug + "/calendar.ics", dated(s.product))).join("\n")}
</ul></div></main>`;
  return shell(H, { pre: "../", title: "Dynamics 365 and Power Platform retirement calendar (Outlook, Google, Apple)", desc: "Free calendar subscription with every Dynamics 365 and Power Platform deprecation and retirement date. Works in Outlook, Google Calendar and Apple Calendar. Updated daily.", url: H.SITE + "calendar/", body });
}

// ---------- embed page ----------
function embedPage(H, sources) {
  const body = `  <p class="crumb"><a href="../" data-i18n="back">Back to the timeline</a></p>
  <h1 data-i18n="emb_h1">Show upcoming retirements on your site</h1>
  <p class="lede" data-i18n="emb_lede">Free widget for blogs, intranets and SharePoint pages. It updates itself every day.</p>
  <div class="feedbox">
    <div class="row"><label><span data-i18n="emb_prod">Product</span> <select id="ep"><option value="" data-i18n="cal_all">All products</option>${sources.map(s => `<option value="${s.slug}">${H.esc(s.full)}</option>`).join("")}</select></label>
    <label><span data-i18n="emb_n">How many</span> <select id="en"><option>3</option><option selected>5</option><option>8</option><option>10</option></select></label>
    <label><span data-i18n="theme">Theme</span> <select id="et"><option value="dark" data-i18n="dark">Dark</option><option value="light" data-i18n="light">Light</option></select></label></div>
    <p><b data-i18n="emb_code">Copy this code into your page</b></p>
    <code id="ec"></code><button class="btn pri" type="button" id="ecopy" data-i18n="r_copy">Copy</button>
  </div>
  <iframe id="ef" title="Retirement Radar widget" style="width:100%;max-width:420px;height:420px;border:0;border-radius:12px"></iframe>
</div></header>
<script>(function(){var B=${JSON.stringify(H.SITE)};function u(){var p=document.getElementById("ep").value,n=document.getElementById("en").value,t=document.getElementById("et").value;var s=B+"widget.html?n="+n+"&theme="+t+(p?"&p="+p:"");document.getElementById("ef").src=s;var h=Math.round(90+n*62);document.getElementById("ef").style.height=h+"px";document.getElementById("ec").textContent='<iframe src="'+s+'" title="Upcoming Microsoft retirements" style="width:100%;max-width:420px;height:'+h+'px;border:0" loading="lazy"></iframe>'}["ep","en","et"].forEach(function(i){document.getElementById(i).onchange=u});document.getElementById("ecopy").onclick=function(){var b=this;navigator.clipboard.writeText(document.getElementById("ec").textContent).then(function(){b.textContent=RR.t("r_copied")})};u()})()</script>`;
  return shell(H, { pre: "../", title: "Free widget: upcoming Dynamics 365 and Power Platform retirements", desc: "Embed a free, self-updating list of upcoming Dynamics 365 and Power Platform retirements on your blog, intranet or SharePoint page.", url: H.SITE + "embed/", body });
}

function scannerPage(H) {
  const pre = "../";
  const body = `  <h1>Solution Scanner</h1>
  <p class="lede">Drop a Dynamics 365 solution export and find everything that uses a feature Microsoft is retiring — before it breaks.</p>
</div></header>
<main class="wrap scan-wrap">
  <p class="scan-crumb"><a href="${pre}">← Back to the timeline</a> · Tools / Solution Scanner</p>
  <div id="scanDrop" class="scan-drop" tabindex="0" role="button" aria-label="Choose a solution .zip file">
    <input id="scanInput" type="file" accept=".zip,application/zip" hidden>
    <svg class="scan-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>
    <div class="scan-t">Drop your solution .zip here</div>
    <div class="scan-s">or <span class="scan-link">choose a file</span></div>
  </div>
  <p class="scan-note"><b>Private:</b> your solution is scanned entirely in your browser and is never uploaded or stored. Checks run against Microsoft Learn deprecation data — always confirm on <a href="https://learn.microsoft.com/">Microsoft Learn</a> before acting.</p>
  <div class="scan-bar"><span id="scanStatus" class="scan-status"></span><button id="scanDl" class="btn" type="button" hidden>&#8595; Download report (CSV)</button></div>
  <div id="scanOut"></div>
  <p class="scan-tip">Export the <b>unmanaged</b> solution as a .zip from make.powerapps.com (Solutions → … → Export). The scan reads text files inside it (web resources, workflows, customizations); plugin assemblies (.dll) aren't inspected.</p>
</main>
<script src="${pre}lib/jszip.min.js"></script>
<script src="${pre}scanner.js"></script>`;
  return shell(H, { pre, title: "Solution Scanner - find retiring APIs in a Dynamics 365 solution", desc: "Free in-browser scanner: drop a Dynamics 365 solution .zip and find web resources, workflows and customizations that use a retiring API. Nothing is uploaded.", url: H.SITE + "scanner/", body });
}

function convertPage(H) {
  const pre = "../";
  const body = `  <h1>Query Converter</h1>
  <p class="lede">Convert between FetchXML and the Dataverse Web API (OData), right in your browser.</p>
</div></header>
<main class="wrap cv-wrap">
  <p class="scan-crumb"><a href="${pre}">← Back to the timeline</a> · Tools / Query Converter</p>
  <div class="cv-dir" role="radiogroup" aria-label="Conversion direction">
    <label><input type="radio" name="cvdir" value="f2o" checked> FetchXML → Web API</label>
    <label><input type="radio" name="cvdir" value="o2f"> Web API → FetchXML</label>
  </div>
  <div class="cv-panes">
    <div class="cv-pane"><div class="cv-lbl"><span id="cvInLbl">FetchXML</span><button class="cv-mini" id="cvEx" type="button">Example</button></div>
      <textarea id="cvIn" spellcheck="false" aria-label="Input" placeholder="Paste FetchXML here…"></textarea></div>
    <div class="cv-pane"><div class="cv-lbl"><span id="cvOutLbl">Web API (OData)</span><button class="cv-mini" id="cvCopy" type="button">Copy</button></div>
      <textarea id="cvOut" spellcheck="false" readonly aria-label="Result" placeholder="Result appears here…"></textarea></div>
  </div>
  <p id="cvErr" class="cv-err" role="alert"></p>
  <p class="scan-tip">Best-effort conversion for common queries. <b>Entity-set (plural) names</b>, link-entities and complex filters may need a small manual tweak — always test the result against your environment.</p>
</main>
<script src="${pre}converter.js"></script>`;
  return shell(H, { pre, title: "FetchXML to Web API (OData) converter for Dynamics 365", desc: "Free in-browser converter between FetchXML and the Dataverse Web API (OData) for Dynamics 365 and Power Platform. Nothing is uploaded.", url: H.SITE + "convert/", body });
}

function errorsPage(H) {
  const pre = "../";
  const body = `  <h1>Error Decoder</h1>
  <p class="lede">Paste a Dynamics 365 / Dataverse error code or message and get the plain-English meaning and how to fix it.</p>
</div></header>
<main class="wrap dec-wrap">
  <p class="scan-crumb"><a href="${pre}">← Back to the timeline</a> · Tools / Error Decoder</p>
  <input id="decIn" class="dec-in" type="search" autocomplete="off" placeholder="Paste an error code or message — e.g. 0x80040220 or &quot;privilege denied&quot;…" aria-label="Error code or message">
  <div id="decOut" class="dec-out"></div>
  <p class="scan-tip">A growing list of the most common errors. For anything else, open the <b>plug-in trace log</b> or use <b>Download Log File</b> on the error dialog, and note the correlation / activity id.</p>
</main>
<script src="${pre}decoder.js"></script>`;
  return shell(H, { pre, title: "Dynamics 365 error code decoder (Dataverse)", desc: "Free Dynamics 365 / Dataverse error decoder: paste an error code or message to get the meaning, common causes and the fix.", url: H.SITE + "errors/", body });
}

function buildExtras({ data, sources, items, today, helpers }) {
  const H = { ...helpers, status: helpers.statusLine(data, items, sources) };
  const urls = [];
  const yearAgo = new Date(Date.parse(today) - 365 * 864e5).toISOString().slice(0, 10);
  const calList = p => items.filter(x => x.d && x.d >= yearAgo && (!p || x.p === p)).sort((a, b) => a.d.localeCompare(b.d));

  write("calendar.ics", ics("Microsoft retirements (Retirement Radar)", calList(), data.updated));
  write("all.csv", csv(items.slice().sort((a, b) => (a.d || "9").localeCompare(b.d || "9")), today, H.SITE));
  for (const s of sources) {
    write(s.slug + "/calendar.ics", ics(s.full + " retirements (Retirement Radar)", calList(s.product), data.updated));
    write(s.slug + "/items.csv", csv(items.filter(x => x.p === s.product).sort((a, b) => (a.d || "9").localeCompare(b.d || "9")), today, H.SITE));
  }

  // One page per item. Remove pages of items Microsoft dropped.
  const keep = new Set(items.filter(x => x.l).map(x => x.l));
  const itemDir = path.join(ROOT, "item");
  if (fs.existsSync(itemDir)) for (const d of fs.readdirSync(itemDir)) if (!keep.has(d)) fs.rmSync(path.join(itemDir, d), { recursive: true, force: true });
  let n = 0;
  for (const x of items) {
    if (!x.l) continue;
    const src = sources.find(s => s.product === x.p) || { full: x.p, slug: "" };
    const same = items.filter(y => y.p === x.p && y !== x && y.d);
    const related = same.filter(y => y.d >= today).sort((a, b) => a.d.localeCompare(b.d)).concat(same.filter(y => y.d < today).sort((a, b) => b.d.localeCompare(a.d))).slice(0, 5);
    write("item/" + x.l + "/index.html", itemPage(H, x, src, related, today));
    if (x.d) write("item/" + x.l + "/event.ics", ics(x.p + ": " + x.t, [x], data.updated));
    urls.push({ loc: H.SITE + "item/" + x.l + "/", lastmod: (x.h && x.h.length ? x.h[x.h.length - 1].on : x.n) || data.updated });
    n++;
  }

  // Page for broken links: links are absolute because it is shown at any address.
  write("404.html", shell(H, { pre: H.SITE, title: "Page not found - Retirement Radar", desc: "This page doesn't exist. See every Dynamics 365 and Power Platform retirement date on Retirement Radar.", url: H.SITE + "404.html",
    body: `  <h1 data-i18n="nf_h1">Page not found</h1>
  <p class="lede" data-i18n="nf_lede">This item may have been removed by Microsoft, or the link is wrong.</p>
  <p><a class="btn pri" href="${H.SITE}" data-i18n="back">Back to the timeline</a></p>
</div></header>` }).replace("<head>", '<head><meta name="robots" content="noindex">'));
  write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${H.SITE}sitemap.xml\n`);
  write("this-week/index.html", weekPage(H, items, today));
  write("legal/index.html", legalPage(H));
  write("compare/index.html", comparePage(H, sources));
  write("dashboard/index.html", dashboardPage(H));
  write("calendar/index.html", calendarPage(H, sources, items));
  write("embed/index.html", embedPage(H, sources));
  write("scanner/index.html", scannerPage(H));
  write("convert/index.html", convertPage(H));
  write("errors/index.html", errorsPage(H));
  write("tools/index.html", toolsPage(H));
  write("affected/index.html", affectedPage(H));
  write("migrate/index.html", migrateIndexPage(H));
  MIGRATIONS.forEach(function (e) { write("migrate/" + e.slug + "/index.html", migratePage(e, H)); });
  write("json/index.html", fmtPage(H, { kind: "json", slug: "json", name: "JSON Formatter", ph: "JSON", h1: "JSON Formatter & Validator", lede: "Format, minify and validate JSON, right in your browser.", title: "JSON formatter, validator and minifier (local)", desc: "Free in-browser JSON formatter, validator and minifier. Nothing is uploaded.", tip: "Runs entirely in your browser \u2014 nothing is uploaded." }));
  write("xml/index.html", fmtPage(H, { kind: "xml", slug: "xml", name: "XML Formatter", ph: "XML", h1: "XML Formatter & Validator", lede: "Format, minify and validate XML \u2014 handy for customizations, ribbon and FetchXML.", title: "XML formatter, validator and minifier (local)", desc: "Free in-browser XML formatter, validator and minifier for Dynamics 365 customizations. Nothing is uploaded.", tip: "Runs entirely in your browser \u2014 nothing is uploaded. For FetchXML, try the dedicated FetchXML Formatter." }));
  write("javascript/index.html", fmtPage(H, { kind: "js", slug: "javascript", name: "JavaScript Beautifier", ph: "JavaScript", h1: "JavaScript Beautifier", lede: "Tidy up minified or messy JavaScript web-resource code, right in your browser.", title: "JavaScript beautifier for Dynamics 365 web resources", desc: "Free in-browser JavaScript beautifier for Dynamics 365 web resources. Nothing is uploaded.", tip: "Powered by js-beautify, running entirely in your browser. Nothing is uploaded." }));
  write("fetchxml/index.html", fetchlintPage(H));
  write("webapi/index.html", webapiPage(H));
  write("jwt/index.html", jwtPage(H));
  write("base64/index.html", encdecPage(H));
  write("guid/index.html", guidPage(H));
  write("tracelog/index.html", tracelogPage(H));
  write("throttling/index.html", throttlePage(H));
  write("jscheck/index.html", pastejsPage(H));
  const toolSlugs = ["tools", "affected", "json", "xml", "javascript", "fetchxml", "webapi", "jwt", "base64", "guid", "tracelog", "throttling", "jscheck"];
  urls.push({ loc: H.SITE + "this-week/", lastmod: data.updated }, { loc: H.SITE + "legal/", lastmod: "2026-12-20" }, { loc: H.SITE + "compare/", lastmod: data.updated }, { loc: H.SITE + "dashboard/", lastmod: data.updated }, { loc: H.SITE + "calendar/", lastmod: data.updated }, { loc: H.SITE + "embed/", lastmod: data.updated }, { loc: H.SITE + "scanner/", lastmod: data.updated }, { loc: H.SITE + "convert/", lastmod: data.updated }, { loc: H.SITE + "errors/", lastmod: data.updated });
  toolSlugs.forEach(function (s) { urls.push({ loc: H.SITE + s + "/", lastmod: data.updated }); });
  urls.push({ loc: H.SITE + "migrate/", lastmod: data.updated });
  MIGRATIONS.forEach(function (e) { urls.push({ loc: H.SITE + "migrate/" + e.slug + "/", lastmod: data.updated }); });
  return { urls, items: n };
}

// ---------- developer tools ----------
function crumb(pre, name) {
  return `<p class="scan-crumb"><a href="${pre}">\u2190 Back to the timeline</a> \u00b7 <a href="${pre}tools/">Tools</a> / ${name}</p>`;
}
function toolHead(h1, lede) {
  return `  <h1>${h1}</h1>\n  <p class="lede">${lede}</p>\n</div></header>`;
}

function fmtPage(H, o) {
  const pre = "../";
  const min = o.kind === "js" ? "" : `<button class="cv-mini" id="fmtMin" type="button">Minify</button>`;
  const beautify = o.kind === "js" ? `<script src="${pre}beautify.js"></script>` : "";
  const body = `${toolHead(o.h1, o.lede)}
<main class="wrap tool-wrap" data-fmt="${o.kind}">
  ${crumb(pre, o.name)}
  <div class="fmt-bar"><button class="btn" id="fmtFormat" type="button">Format</button>${min}<button class="cv-mini" id="fmtEx" type="button">Example</button><span class="fmt-sp"></span><button class="cv-mini" id="fmtCopy" type="button">Copy</button></div>
  <div class="cv-panes">
    <div class="cv-pane"><textarea id="fmtIn" spellcheck="false" aria-label="Input" placeholder="Paste ${o.ph} here\u2026"></textarea></div>
    <div class="cv-pane"><textarea id="fmtOut" spellcheck="false" readonly aria-label="Result" placeholder="Result appears here\u2026"></textarea></div>
  </div>
  <p id="fmtErr" class="cv-err" role="alert"></p>
  <p class="scan-tip">${o.tip}</p>
</main>
${beautify}<script src="${pre}formatters.js"></script>`;
  return shell(H, { pre, title: o.title, desc: o.desc, url: H.SITE + o.slug + "/", body });
}

function fetchlintPage(H) {
  const pre = "../";
  const body = `${toolHead("FetchXML Formatter & Linter", "Pretty-print FetchXML and flag common mistakes, right in your browser.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "FetchXML Formatter")}
  <div class="fmt-bar"><button class="btn" id="fxRun" type="button">Format & check</button><button class="cv-mini" id="fxEx" type="button">Example</button><span class="fmt-sp"></span><button class="cv-mini" id="fxCopy" type="button">Copy</button></div>
  <div class="cv-panes">
    <div class="cv-pane"><textarea id="fxIn" spellcheck="false" aria-label="FetchXML input" placeholder="Paste FetchXML here\u2026"></textarea></div>
    <div class="cv-pane"><textarea id="fxOut" spellcheck="false" readonly aria-label="Formatted FetchXML" placeholder="Formatted FetchXML appears here\u2026"></textarea></div>
  </div>
  <p id="fxErr" class="cv-err" role="alert"></p>
  <ul id="fxReport" class="lint-list"></ul>
  <p class="scan-tip">Checks are advisory and run entirely in your browser \u2014 nothing is uploaded. Always test the query against your own environment.</p>
</main>
<script src="${pre}fetchlint.js"></script>`;
  return shell(H, { pre, title: "FetchXML formatter and linter for Dynamics 365", desc: "Free in-browser FetchXML beautifier and linter: format FetchXML and catch common Dataverse query mistakes. Nothing is uploaded.", url: H.SITE + "fetchxml/", body });
}

function webapiPage(H) {
  const pre = "../";
  const f = (id, label, ph) => `<label class="wa-f"><span>${label}</span><input id="${id}" type="text" spellcheck="false" placeholder="${ph}"></label>`;
  const outBlock = (id, label) => `<div class="wa-out"><div class="wa-ol"><span>${label}</span><button class="cv-mini" data-wacopy="${id}" type="button">Copy</button></div><pre id="${id}" class="wa-pre"></pre></div>`;
  const body = `${toolHead("Web API Request Builder", "Build a Dataverse Web API (OData) request and copy ready-made snippets. Nothing is sent \u2014 it builds the request, you run it in your own signed-in session.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "Web API Request Builder")}
  <div class="wa-grid">
    ${f("waOrg", "Org URL", "https://org.crm.dynamics.com")}
    <label class="wa-f wa-ver"><span>API version</span><input id="waVer" type="text" value="v9.2"></label>
    ${f("waSet", "Entity set (plural)", "accounts")}
    ${f("waTop", "$top", "50")}
    ${f("waSelect", "$select", "name,telephone1")}
    ${f("waOrderby", "$orderby", "name asc")}
    ${f("waFilter", "$filter", "statecode eq 0")}
    ${f("waExpand", "$expand", "primarycontactid($select=fullname)")}
  </div>
  <div class="fmt-bar"><button class="cv-mini" id="waEx" type="button">Example</button></div>
  ${outBlock("waUrl", "Request URL")}
  ${outBlock("waHeaders", "Headers")}
  ${outBlock("waJs", "JavaScript (fetch)")}
  ${outBlock("waCs", "C# (HttpClient)")}
  <p class="scan-tip">A public website can't call your Dataverse directly (it needs sign-in and blocks cross-origin calls), so this builds the request for you to run in your authenticated browser tab, Postman, or code. Entity-set names are plural \u2014 check yours.</p>
</main>
<script src="${pre}webapi.js"></script>`;
  return shell(H, { pre, title: "Dataverse Web API (OData) request builder for Dynamics 365", desc: "Free in-browser builder for Dataverse Web API (OData) requests: set $select, $filter, $expand and more, then copy the URL and fetch/C# snippets.", url: H.SITE + "webapi/", body });
}

function jwtPage(H) {
  const pre = "../";
  const body = `${toolHead("JWT Decoder", "Decode a JSON Web Token (bearer token) locally. Nothing leaves your browser; the signature is not verified.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "JWT Decoder")}
  <textarea id="jwtIn" class="tool-ta" spellcheck="false" aria-label="JWT" placeholder="Paste a JWT (bearer token) here\u2026"></textarea>
  <div id="jwtOut" class="jwt-out"></div>
  <p id="jwtErr" class="cv-err" role="alert"></p>
  <p class="scan-tip">Decoding happens entirely in your browser \u2014 the token is never sent anywhere. This tool does not verify the signature; never paste a production token you don't control.</p>
</main>
<script src="${pre}jwt.js"></script>`;
  return shell(H, { pre, title: "JWT decoder for Dynamics 365 and Azure (local, no upload)", desc: "Free in-browser JWT (bearer token) decoder: read the header, payload and claims of a Dataverse or Azure AD token. Nothing is uploaded.", url: H.SITE + "jwt/", body });
}

function encdecPage(H) {
  const pre = "../";
  const r = (v, label, checked) => `<label><input type="radio" name="edmode" value="${v}"${checked ? " checked" : ""}> ${label}</label>`;
  const body = `${toolHead("Base64 & URL Encoder / Decoder", "Encode or decode Base64 and URL text, right in your browser.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "Base64 / URL")}
  <div class="cv-dir" role="radiogroup" aria-label="Mode">${r("b64e", "Base64 encode", 1)}${r("b64d", "Base64 decode")}${r("urle", "URL encode")}${r("urld", "URL decode")}</div>
  <div class="cv-panes">
    <div class="cv-pane"><textarea id="edIn" spellcheck="false" aria-label="Input" placeholder="Type or paste text\u2026"></textarea></div>
    <div class="cv-pane"><div class="cv-lbl"><span>Result</span><button class="cv-mini" id="edCopy" type="button">Copy</button></div><textarea id="edOut" spellcheck="false" readonly aria-label="Result" placeholder="Result appears here\u2026"></textarea></div>
  </div>
  <p id="edErr" class="cv-err" role="alert"></p>
  <p class="scan-tip">Runs entirely in your browser (UTF-8 safe). Nothing is uploaded.</p>
</main>
<script src="${pre}encdec.js"></script>`;
  return shell(H, { pre, title: "Base64 and URL encoder / decoder (local)", desc: "Free in-browser Base64 and URL encoder and decoder, UTF-8 safe. Nothing is uploaded.", url: H.SITE + "base64/", body });
}

function guidPage(H) {
  const pre = "../";
  const b = (m, label) => `<button class="cv-mini" data-gu="${m}" type="button">${label}</button>`;
  const body = `${toolHead("GUID Toolbox", "Validate, reformat, clean and generate GUIDs \u2014 handy for Dataverse record and solution IDs.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "GUID Toolbox")}
  <div class="fmt-bar">${b("valid", "Validate")}${b("lower", "Lowercase")}${b("upper", "Uppercase")}${b("braces", "{Braces}")}${b("nodash", "No dashes")}${b("gen", "Generate 5")}<span class="fmt-sp"></span><button class="cv-mini" id="guCopy" type="button">Copy</button></div>
  <div class="cv-panes">
    <div class="cv-pane"><textarea id="guIn" spellcheck="false" aria-label="Input GUIDs" placeholder="Paste GUIDs (any format), one or many\u2026"></textarea></div>
    <div class="cv-pane"><textarea id="guOut" spellcheck="false" readonly aria-label="Result" placeholder="Result appears here\u2026"></textarea></div>
  </div>
  <p id="guStatus" class="gu-status" role="status"></p>
  <p class="scan-tip">Generated GUIDs are random (v4) and created in your browser \u2014 good for test data. Nothing is uploaded.</p>
</main>
<script src="${pre}guid.js"></script>`;
  return shell(H, { pre, title: "GUID validator, formatter and generator for Dynamics 365", desc: "Free in-browser GUID toolbox: validate, reformat (braces, casing, no dashes), bulk-clean and generate GUIDs for Dataverse. Nothing is uploaded.", url: H.SITE + "guid/", body });
}

function tracelogPage(H) {
  const pre = "../";
  const body = `${toolHead("Plugin Trace Log Formatter", "Paste a Dynamics 365 plugin trace log and get a readable, filterable view with the exception highlighted.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "Plugin Trace Log")}
  <textarea id="tlIn" class="tool-ta" spellcheck="false" aria-label="Trace log" placeholder="Paste a plugin trace log here\u2026"></textarea>
  <div class="fmt-bar"><button class="btn" id="tlRun" type="button">Format</button><button class="cv-mini" id="tlEx" type="button">Example</button><label class="tl-opt"><input type="checkbox" id="tlHideStack"> Hide stack frames</label><input id="tlFilter" class="tl-filter" type="text" placeholder="Filter lines\u2026" aria-label="Filter lines"></div>
  <div id="tlSummary" class="tl-summary"></div>
  <div id="tlOut" class="tl-out"></div>
  <p class="scan-tip">Runs entirely in your browser \u2014 nothing is uploaded. Detected error codes link to the Error Decoder.</p>
</main>
<script src="${pre}tracelog.js"></script>`;
  return shell(H, { pre, title: "Dynamics 365 plugin trace log formatter and viewer", desc: "Free in-browser plugin trace log formatter for Dynamics 365: highlight the exception, hide stack frames and filter lines. Nothing is uploaded.", url: H.SITE + "tracelog/", body });
}

function throttlePage(H) {
  const pre = "../";
  const f = (id, label, ph) => `<label class="th-f"><span>${label}</span><input id="${id}" type="number" min="0" placeholder="${ph}"></label>`;
  const body = `${toolHead("Service Protection Limit Estimator", "Estimate whether your request volume will hit Dataverse service protection (throttling) limits.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "Throttling Estimator")}
  <div class="th-grid">${f("thReq", "Requests in 5 minutes", "6000")}${f("thMs", "Avg execution per request (ms)", "150")}${f("thConc", "Concurrent requests", "20")}<button class="cv-mini" id="thEx" type="button">Example</button></div>
  <div id="thOut" class="th-out"></div>
  <ul id="thTips" class="th-tips"></ul>
  <p class="scan-tip">Limits are per user, per Dataverse web server, over a 5-minute sliding window: 6,000 requests, 20 minutes combined execution time, and 52 concurrent requests. Plug-ins and custom workflow activities don't count. Microsoft can change these; always handle 429 responses.</p>
</main>
<script src="${pre}throttle.js"></script>`;
  return shell(H, { pre, title: "Dataverse service protection (throttling) limit estimator", desc: "Free estimator for Dataverse service protection API limits: check requests, execution time and concurrency against the 5-minute limits for Dynamics 365.", url: H.SITE + "throttling/", body });
}

function pastejsPage(H) {
  const pre = "../";
  const body = `${toolHead("JavaScript Deprecation Checker", "Paste a web resource or JavaScript snippet and find retiring Dynamics 365 client APIs.")}
<main class="wrap tool-wrap">
  ${crumb(pre, "JS Deprecation Checker")}
  <textarea id="pjIn" class="tool-ta" spellcheck="false" aria-label="JavaScript" placeholder="Paste JavaScript / web resource code here\u2026"></textarea>
  <div class="fmt-bar"><button class="cv-mini" id="pjEx" type="button">Example</button></div>
  <div id="pjOut" class="pj-out"></div>
  <p class="scan-tip">Uses the same rules as the Solution Scanner, on a single snippet. Runs entirely in your browser \u2014 nothing is uploaded.</p>
</main>
<script src="${pre}pastejs.js"></script>`;
  return shell(H, { pre, title: "Dynamics 365 JavaScript deprecation checker (paste code)", desc: "Free in-browser checker: paste a Dynamics 365 web resource or JavaScript and find deprecated client APIs like Xrm.Page, ADAL and old OData. Nothing is uploaded.", url: H.SITE + "jscheck/", body });
}

function affectedPage(H) {
  const pre = "../";
  const GROUPS = [
    { title: "Customer Engagement (CRM)", items: ["Sales", "Customer Service", "Field Service", "Project Operations", "Customer Insights - Data", "Customer Insights - Journeys", "Contact Center", "Universal Resource Scheduling", "Human Resources", "Financial Services accelerator", "Healthcare accelerator"] },
    { title: "Finance & Operations", items: ["Finance", "Finance & Operations platform", "Supply Chain Management", "Commerce"] },
    { title: "Business Central", items: ["Business Central - Platform", "Business Central - Base App"] },
    { title: "Power Platform", items: ["Power Platform", "Power Pages", "Canvas apps"] }
  ];
  const groups = GROUPS.map(function (g) {
    const chk = g.items.map(function (p) {
      return '<label class="aff-chk"><input type="checkbox" data-product="' + p.replace(/"/g, "&quot;") + '"><span>' + p + "</span></label>";
    }).join("");
    return '<fieldset class="aff-g"><legend>' + g.title + "</legend><div class=\"aff-chks\">" + chk + "</div></fieldset>";
  }).join("");
  const body = `${toolHead("Am I affected?", "Pick the Dynamics 365 and Power Platform apps you use, and see exactly what Microsoft is retiring for you \u2014 what's coming up, and what's already in effect.")}
<main class="wrap tool-wrap aff-wrap">
  ${crumb(pre, "Am I affected?")}
  <div class="aff-bar"><button class="cv-mini" data-aff-all type="button">Select all</button><button class="cv-mini" data-aff-none type="button">Clear</button></div>
  <div class="aff-groups">${groups}</div>
  <div id="affResult" class="aff-result"></div>
  <p class="scan-tip">Runs entirely in your browser from the same deprecation data this site tracks \u2014 nothing is uploaded. Matched by product; always confirm the details on Microsoft Learn.</p>
</main>
<script src="${pre}affected.js"></script>`;
  return shell(H, { pre, title: "Am I affected? Dynamics 365 & Power Platform retirements for your apps", desc: "Pick your Dynamics 365 and Power Platform apps and get a personalized list of what Microsoft is retiring \u2014 upcoming and already in effect, with dates and official links.", url: H.SITE + "affected/", body });
}

function TOOL_GROUPS() {
  return [
    { k: "g_scan", id: "scan", title: "Scan & check", items: [
      { href: "affected/", icon: "release", name: "Am I affected?", desc: "Pick your apps, see what's retiring for you" },
      { href: "scanner/", icon: "scan", name: "Solution Scanner", desc: "Drop a solution .zip, find retiring APIs" },
      { href: "jscheck/", icon: "scan", name: "JS Deprecation Checker", desc: "Paste JS, find retiring client APIs" },
      { href: "errors/", icon: "error", name: "Error Decoder", desc: "Paste a D365 error, get the fix" },
      { href: "throttling/", icon: "release", name: "Throttling Estimator", desc: "Check service protection limits" } ] },
    { k: "g_convert", id: "convert", title: "Convert & build", items: [
      { href: "convert/", icon: "convert", name: "Query Converter", desc: "FetchXML \u21c4 Web API (OData)" },
      { href: "webapi/", icon: "convert", name: "Web API Request Builder", desc: "Build a Web API URL + snippets" } ] },
    { k: "g_format", id: "format", title: "Format & validate", items: [
      { href: "json/", icon: "convert", name: "JSON Formatter", desc: "Format, minify, validate JSON" },
      { href: "xml/", icon: "convert", name: "XML Formatter", desc: "Format and validate XML" },
      { href: "javascript/", icon: "convert", name: "JavaScript Beautifier", desc: "Tidy up web resource code" },
      { href: "fetchxml/", icon: "convert", name: "FetchXML Formatter", desc: "Beautify + lint FetchXML" } ] },
    { k: "g_decode", id: "decode", title: "Decode & inspect", items: [
      { href: "jwt/", icon: "error", name: "JWT Decoder", desc: "Read a bearer token locally" },
      { href: "base64/", icon: "convert", name: "Base64 / URL", desc: "Encode and decode text" },
      { href: "tracelog/", icon: "error", name: "Plugin Trace Log", desc: "Make a trace log readable" },
      { href: "guid/", icon: "convert", name: "GUID Toolbox", desc: "Validate, format, generate GUIDs" } ] }
  ];
}

function toolsPage(H) {
  const pre = "../";
  const groups = TOOL_GROUPS().map(function (g) {
    const cards = g.items.map(function (x) {
      return `<a class="tcard" href="${pre}${x.href}"><img src="${pre}emoji/${x.icon}.svg" alt="" width="30" height="30"><span class="tcard-t">${x.name}</span><span class="tcard-d">${x.desc}</span></a>`;
    }).join("");
    return `<section class="tgroup" id="${g.id}"><h2 data-i18n="${g.k}">${g.title}</h2><div class="tcard-grid">${cards}</div></section>`;
  }).join("");
  const body = `${toolHead("Tools for Dynamics 365 & Power Platform developers", "Free tools that run entirely in your browser \u2014 nothing is uploaded. No sign-in, no ads.")}
<main class="wrap tool-wrap tools-landing">
  <p class="scan-crumb"><a href="${pre}">\u2190 Back to the timeline</a> \u00b7 Tools</p>
  <a class="tools-banner" href="${pre}migrate/"><img src="${pre}emoji/convert.svg" alt="" width="26" height="26"><span><strong>Migration guides</strong> \u2014 step-by-step help to move off deprecated features</span><span class="tb-arrow">\u2192</span></a>
  ${groups}
</main>`;
  return shell(H, { pre, title: "Free Dynamics 365 & Power Platform developer tools", desc: "A free toolbox for Dynamics 365 and Power Platform developers: solution scanner, FetchXML/Web API converter, error decoder, JWT decoder, formatters and more. All in-browser.", url: H.SITE + "tools/", body });
}

const MIGRATIONS = require("./migrations-data");

function migrateKindCls(k) { return /Retirement|Removal/i.test(k) ? "aff-k-red" : /Deprecation/i.test(k) ? "aff-k-amber" : "aff-k-neutral"; }
function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

function migratePage(e, H) {
  const pre = "../../";
  const steps = e.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
  const gotchas = e.gotchas.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
  const links = e.links.map(function (l) { return '<li><a href="' + l.u + '" target="_blank" rel="noopener">' + esc(l.t) + " \u2197</a></li>"; }).join("");
  const body = `${toolHead(esc(e.title), esc(e.summary))}
<main class="wrap tool-wrap mig-wrap">
  <p class="scan-crumb"><a href="${pre}">\u2190 Back to the timeline</a> \u00b7 <a href="${pre}migrate/">Migration guides</a> / ${esc(e.short)}</p>
  <div class="mig-meta"><span class="aff-badge ${migrateKindCls(e.kind)}">${esc(e.kind)}</span><span class="mig-area">${esc(e.area)}</span></div>

  <section class="mig-sec"><h2>What's changing</h2><p>${esc(e.status)}</p></section>
  <section class="mig-sec"><h2>What to move to</h2><p>${esc(e.moveTo)}</p>${e.moveToCode ? '<pre class="mig-code">' + esc(e.moveToCode) + "</pre>" : ""}</section>
  <section class="mig-sec"><h2>Step by step</h2><ol class="mig-steps">${steps}</ol></section>
  ${e.before ? `<section class="mig-sec"><h2>Before &amp; after</h2>
    <div class="mig-cols">
      <div><h3>Before \u2014 deprecated</h3><pre class="mig-code mig-before">${esc(e.before)}</pre></div>
      <div><h3>After \u2014 recommended</h3><pre class="mig-code mig-after">${esc(e.after)}</pre></div>
    </div>
  </section>` : ""}
  <section class="mig-sec"><h2>Gotchas</h2><ul class="mig-list">${gotchas}</ul></section>
  ${e.checkTool ? '<p class="mig-cta"><a href="' + pre + e.checkTool.href + '">' + esc(e.checkTool.t) + " \u2192</a></p>" : ""}
  <section class="mig-sec"><h2>Official references</h2><ul class="mig-links">${links}</ul></section>
  <p class="scan-tip">This guide summarises Microsoft's deprecation guidance in plain steps. Always confirm the details against the official docs for your version.</p>
</main>`;
  return shell(H, { pre, title: esc(e.title) + " \u2014 Dynamics 365 / Power Platform", desc: esc(e.summary), url: H.SITE + "migrate/" + e.slug + "/", body });
}

function migrateIndexPage(H) {
  const pre = "../";
  const cards = MIGRATIONS.map(function (e) {
    return '<a class="mig-card" href="' + pre + "migrate/" + e.slug + '/"><div class="aff-top"><span class="aff-badge ' + migrateKindCls(e.kind) + '">' + esc(e.kind) + '</span><span class="mig-area">' + esc(e.area) + '</span></div><div class="mig-ct">' + esc(e.short) + '</div><p class="mig-cs">' + esc(e.summary) + "</p></a>";
  }).join("");
  const body = `${toolHead("Migration guides", "Plain, step-by-step guides for moving off retiring Dynamics 365 and Power Platform features \u2014 what to change, with before/after code.")}
<main class="wrap tool-wrap mig-landing">
  <p class="scan-crumb"><a href="${pre}">\u2190 Back to the timeline</a> \u00b7 <a href="${pre}tools/">Tools</a> / Migration guides</p>
  <div class="mig-grid">${cards}</div>
  <p class="scan-tip">More guides are being added. Suggestions welcome.</p>
</main>`;
  return shell(H, { pre, title: "Dynamics 365 & Power Platform migration guides", desc: "Step-by-step guides for migrating off deprecated Dynamics 365 and Power Platform features, with before/after code and official links.", url: H.SITE + "migrate/", body });
}

module.exports = { buildExtras };

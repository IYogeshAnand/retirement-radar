// Dashboard: live charts from data.json. Filters (product, region, dates) scope every tile and chart.
// Data is re-read every 10 minutes while the page is open. Charts are plain SVG; every chart has a table view.
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var T = function (k, v) { return RR.t(k, v); };
  var NS = "http://www.w3.org/2000/svg";
  var D = [], DATA = null, R = RRRange.fromUrl(), PROD = new URLSearchParams(location.search).get("p") || "";
  var today = new Date().toISOString().slice(0, 10);
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function addDays(iso, n) { var d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function addMonths(iso, n) { var d = new Date(iso.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); }
  function shiftMonths(iso, n) { var d = new Date(iso + "T00:00:00Z"), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last)); return d.toISOString().slice(0, 10); } // same day, n months on (31 Jan + 1 = 28/29 Feb)
  function monthName(iso) { return new Intl.DateTimeFormat(RR.locale(), { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z")); }
  function num(n) { return n.toLocaleString(RR.locale()); }
  function el(tag, attrs, text) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---- scope ----
  function fam(p) { var s = DATA.sources.find(function (x) { return x.product === p; }); return s ? s.family : ""; }
  function inProd(x) { return !PROD || x.p === PROD || fam(x.p) === PROD; }
  function scope() {
    var cc = RR.country();
    return D.filter(function (x) { return inProd(x) && RRCountries.fits(x.cc, cc) && RRRange.has(x.d, R); });
  }

  // ---- tooltip (one, shared) ----
  var tip = h("div", "dtip"); tip.hidden = true; document.body.appendChild(tip);
  function showTip(e, lines) {
    tip.replaceChildren();
    lines.forEach(function (l, i) { var r = h("div", i ? "r" : "v", l[0]); if (l[1]) { var k = h("i", "k"); k.style.background = l[1]; r.prepend(k); } tip.appendChild(r); });
    tip.hidden = false;
    var b = e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : { left: e.clientX, top: e.clientY, width: 0 };
    var x = (e.clientX || b.left + b.width / 2) + 14, y = (e.clientY || b.top) + 14;
    tip.style.left = Math.min(x, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = Math.min(y, innerHeight - tip.offsetHeight - 8) + "px";
  }
  function hideTip() { tip.hidden = true; }
  function hover(node, lines) {
    node.setAttribute("tabindex", "0"); node.setAttribute("role", "img"); node.setAttribute("aria-label", lines.map(function (l) { return l[0]; }).join(", "));
    node.addEventListener("pointermove", function (e) { showTip(e, lines); });
    node.addEventListener("pointerleave", hideTip);
    node.addEventListener("focus", function (e) { showTip(e, lines); });
    node.addEventListener("blur", hideTip);
  }
  function col(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  // ---- table view under each chart ----
  function table(box, head, rows) {
    var d = h("details", "dtable"), s = h("summary", null, T("db_table")); d.appendChild(s);
    var t = h("table"), tr = h("tr");
    head.forEach(function (c) { tr.appendChild(h("th", null, c)); }); t.appendChild(tr);
    rows.forEach(function (r) { var row = h("tr"); r.forEach(function (c) { row.appendChild(h("td", null, String(c))); }); t.appendChild(row); });
    d.appendChild(t); box.appendChild(d);
  }
  function legend(box, items) {
    var l = h("div", "dlegend");
    items.forEach(function (i) { var s = h("span"), k = h("i"); k.style.background = i[1]; s.appendChild(k); s.appendChild(document.createTextNode(i[0])); l.appendChild(s); });
    box.appendChild(l);
  }
  function grow(rect, attr, to) { // bars grow from the baseline
    if (still) return;
    rect.animate([{ transform: attr === "h" ? "scaleY(0)" : "scaleX(0)" }, { transform: "none" }], { duration: 500, easing: "ease-out" });
  }
  function ticks(max) { var step = Math.max(1, Math.ceil(max / 4)); var nice = [1, 2, 5, 10, 20, 25, 50, 100]; step = nice.find(function (n) { return n >= step; }) || step; var out = []; for (var v = 0; v <= max + step - 1 && out.length < 6; v += step) out.push(v); return out; }

  // ---- tiles: click one to show only those changes in every chart; click it again (or the first tile) to show all ----
  var KT = new URLSearchParams(location.search).get("k") || "";
  function tileTests() {
    var t30 = addDays(today, 30), t90 = addDays(today, 90), p90 = addDays(today, -90), p30 = addDays(today, -30);
    return {
      "30": function (x) { return x.d && x.d >= today && x.d <= t30; },
      "90": function (x) { return x.d && x.d >= today && x.d <= t90; },
      "done90": function (x) { return x.d && x.d < today && x.d >= p90; },
      "moved": function (x) { return (x.h || []).some(function (m) { return m.on >= p30; }); },
      "ai": function (x) { return /copilot|\bAI\b|AI Builder|generative|\bagents?\b/i.test(x.t + " " + x.s); }
    };
  }
  function tiles(S) {
    var F = tileTests();
    var vals = [["", "db_t_scope", S.length]].concat([["30", "db_t_30"], ["90", "db_t_90"], ["done90", "db_t_done90"], ["moved", "db_t_moved"], ["ai", "db_t_ai"]].map(function (v) { return [v[0], v[1], S.filter(F[v[0]]).length]; }));
    var box = $("dbTiles"); box.replaceChildren();
    vals.forEach(function (v) {
      var b = h("button", "kt"); b.type = "button"; b.setAttribute("aria-pressed", KT === v[0]);
      b.appendChild(h("b", null, num(v[2]))); b.appendChild(h("span", null, T(v[1])));
      b.onclick = function () { KT = KT === v[0] ? "" : v[0]; render(); };
      box.appendChild(b);
    });
  }

  // ---- columns: changes per month ----
  function months(S) {
    var box = $("dbMonths"); box.replaceChildren();
    var from = (R.from || addMonths(today, -12)).slice(0, 7) + "-01", to = (R.to || addMonths(today, 12)).slice(0, 7) + "-01";
    var ms = []; for (var m = from; m <= to && ms.length < 60; m = addMonths(m, 1)) ms.push(m);
    var counts = ms.map(function (m) { var k = m.slice(0, 7); return S.filter(function (x) { return x.d && x.d.slice(0, 7) === k; }).length; });
    var d15 = addDays(today, 15), dueN = ms.map(function (m) { var k = m.slice(0, 7); return S.filter(function (x) { return x.d && x.d.slice(0, 7) === k && x.d >= today && x.d <= d15; }).length; });
    var red = col("--due-line");
    var thisM = today.slice(0, 7) + "-01", hot = col("--hot"), done = col("--done");
    var W = box.clientWidth || 600, H = 240, L = 34, B = 26, top = 16, pw = W - L - 6, ph = H - B - top;
    var max = Math.max(1, Math.max.apply(null, counts)), tk = ticks(max), ymax = tk[tk.length - 1] || 1;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": T("db_months") });
    tk.forEach(function (v) { var y = top + ph - v / ymax * ph; svg.appendChild(el("line", { x1: L, x2: W - 6, y1: y, y2: y, class: "grid" })); svg.appendChild(el("text", { x: L - 6, y: y + 4, "text-anchor": "end", class: "ax" }, num(v))); });
    var band = pw / ms.length, bw = Math.min(24, Math.max(3, band - 2)), every = Math.ceil(ms.length / Math.max(1, Math.floor(pw / 56)));
    var iMax = counts.indexOf(Math.max.apply(null, counts));
    ms.forEach(function (m, i) {
      var c = counts[i], x = L + i * band + (band - bw) / 2, hgt = c / ymax * ph, y = top + ph - hgt, fut = m >= thisM, fill = fut ? hot : done;
      if (c > 0) {
        var r = Math.min(4, hgt / 2, bw / 2);
        var p = el("path", { d: "M" + x + "," + (top + ph) + "V" + (y + r) + "Q" + x + "," + y + " " + (x + r) + "," + y + "H" + (x + bw - r) + "Q" + (x + bw) + "," + y + " " + (x + bw) + "," + (y + r) + "V" + (top + ph) + "Z", fill: fill, class: "bar" });
        p.style.transformOrigin = "0 " + (top + ph) + "px"; svg.appendChild(p); grow(p, "h");
        if (i === iMax) svg.appendChild(el("text", { x: x + bw / 2, y: y - 5, "text-anchor": "middle", class: "lbl" }, num(c)));
      }
      if (dueN[i]) { // bottom part of the bar: due in the next 15 days
        var dh = dueN[i] / ymax * ph, dr = el("rect", { x: x, y: top + ph - dh, width: bw, height: dh, fill: red, class: "bar" });
        dr.style.transformOrigin = "0 " + (top + ph) + "px"; svg.appendChild(dr); grow(dr, "h");
        if (c > dueN[i]) svg.appendChild(el("line", { x1: x, x2: x + bw, y1: top + ph - dh, y2: top + ph - dh, stroke: col("--card-solid"), "stroke-width": 2 })); // 2px gap between the two parts
        svg.appendChild(el("text", { x: x + bw / 2, y: y - (i === iMax ? 20 : 5), "text-anchor": "middle", class: "lbl due" }, "⚠ " + num(dueN[i])));
      }
      var hit = el("rect", { x: L + i * band, y: top, width: band, height: ph + 2, fill: "transparent" }); svg.appendChild(hit);
      var tl = [[num(c)], [monthName(m) + " · " + T(fut ? "db_coming" : "db_effect"), fill]];
      if (dueN[i]) tl.push([num(dueN[i]) + " " + T("due_tag").toLowerCase(), red]);
      hover(hit, tl);
      if (i % every === 0) svg.appendChild(el("text", { x: x + bw / 2, y: H - 8, "text-anchor": "middle", class: "ax" }, monthName(m)));
    });
    svg.appendChild(el("line", { x1: L, x2: W - 6, y1: top + ph, y2: top + ph, class: "base" }));
    box.appendChild(svg);
    legend(box, [[T("db_coming"), hot], [T("due_legend"), red], [T("db_effect"), done]]);
    table(box, [T("db_month"), T("db_changes"), T("due_legend")], ms.map(function (m, i) { return [monthName(m), counts[i], dueN[i]]; }));
  }

  // ---- horizontal stacked bars: by product (coming | in effect) ----
  function products(S) {
    var box = $("dbProducts"); box.replaceChildren();
    var by = {}; S.forEach(function (x) { var b = by[x.p] = by[x.p] || [0, 0, 0]; if (!x.d) b[2]++; else if (x.d >= today) b[0]++; else b[1]++; });
    var rows = Object.keys(by).map(function (p) { return [p].concat(by[p]); }).sort(function (a, b) { return (b[1] + b[2] + b[3]) - (a[1] + a[2] + a[3]); });
    if (rows.length > 10) { var o = rows.slice(9).reduce(function (a, r) { return [T("db_other"), a[1] + r[1], a[2] + r[2], a[3] + r[3]]; }, [T("db_other"), 0, 0, 0]); rows = rows.slice(0, 9).concat([o]); }
    var hot = col("--hot"), done = col("--done"), none = col("--line");
    var W = box.clientWidth || 600, rowH = 30, LBL = Math.min(190, W * 0.38), H = rows.length * rowH + 6, pw = W - LBL - 44;
    var max = Math.max(1, Math.max.apply(null, rows.map(function (r) { return r[1] + r[2] + r[3]; })));
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": T("db_products") });
    rows.forEach(function (r, i) {
      var y = i * rowH + 6, x = LBL, tot = r[1] + r[2] + r[3];
      svg.appendChild(el("text", { x: LBL - 10, y: y + 15, "text-anchor": "end", class: "ax" }, r[0].length > 26 ? r[0].slice(0, 25) + "…" : r[0]));
      [[r[1], hot, "db_coming"], [r[2], done, "db_effect"], [r[3], none, "db_nodate"]].forEach(function (s, j, all) {
        if (!s[0]) return;
        var w = s[0] / max * pw, last = all.slice(j + 1).every(function (n) { return !n[0]; }), gap = last ? 0 : 2;
        var rect = el("rect", { x: x, y: y + 2, width: Math.max(1, w - gap), height: 18, rx: last ? 4 : 0, fill: s[1], class: "bar" });
        rect.style.transformOrigin = LBL + "px 0"; svg.appendChild(rect); grow(rect, "w");
        x += w;
      });
      svg.appendChild(el("text", { x: x + 6, y: y + 15, class: "lbl" }, num(tot)));
      var hit = el("rect", { x: 0, y: y, width: W, height: rowH, fill: "transparent" }); svg.appendChild(hit);
      hover(hit, [[r[0]], [num(r[1]) + " " + T("db_coming"), hot], [num(r[2]) + " " + T("db_effect"), done], [num(r[3]) + " " + T("db_nodate"), none]]);
    });
    box.appendChild(svg);
    legend(box, [[T("db_coming"), hot], [T("db_effect"), done], [T("db_nodate"), none]]);
    table(box, [T("db_product"), T("db_coming"), T("db_effect"), T("db_nodate")], rows);
  }

  // ---- tall segmented bar: by kind ----
  var KIND_COL = { light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"], dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"] };
  function kinds(S) {
    var box = $("dbKinds"); box.replaceChildren();
    var by = {}; S.forEach(function (x) { by[x.k] = (by[x.k] || 0) + 1; });
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), tot = S.length || 1;
    var cols = KIND_COL[document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"];
    var bar = h("div", "dseg");
    ks.slice(0, 5).forEach(function (k, i) {
      var part = h("div"), pct = Math.round(by[k] / tot * 100); part.style.flex = by[k]; part.style.background = cols[i];
      hover(part, [[num(by[k]) + " (" + pct + "%)"], [T("k_" + k) || k, cols[i]]]);
      bar.appendChild(part);
    });
    box.appendChild(bar);
    legend(box, ks.slice(0, 5).map(function (k, i) { return [T("k_" + k) + " · " + num(by[k]) + " (" + Math.round(by[k] / tot * 100) + "%)", cols[i]]; }));
    table(box, [T("db_kind"), T("db_changes")], ks.map(function (k) { return [T("k_" + k), by[k]]; }));
  }

  // ---- horizontal bars: country-specific items ----
  function regions(S) {
    var box = $("dbRegions"); box.replaceChildren();
    var by = {}; S.forEach(function (x) { x.cc.forEach(function (c) { by[c] = (by[c] || 0) + 1; }); });
    var rows = Object.keys(by).map(function (c) { return [RR.countryName(c), by[c], c]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); }).slice(0, 10);
    if (!rows.length) { box.appendChild(h("p", "cnt", T("db_noregion"))); return; }
    var c1 = document.documentElement.getAttribute("data-theme") === "light" ? "#257de0" : "#338ced";
    var W = box.clientWidth || 600, rowH = 28, LBL = Math.min(180, W * 0.42), H = rows.length * rowH + 4, pw = W - LBL - 40, max = rows[0][1];
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": T("db_regions") });
    var flags = [];
    rows.forEach(function (r, i) {
      var y = i * rowH + 4, w = r[1] / max * pw;
      var nm = el("text", { x: LBL - 10, y: y + 14, "text-anchor": "end", class: "ax" }, r[0]); svg.appendChild(nm);
      var fl = el("image", { href: "../flags/" + r[2].toLowerCase() + ".svg", x: 0, y: y + 1, width: 22, height: 16.5, class: "flag", preserveAspectRatio: "xMidYMid slice" });
      fl.style.animationDelay = (i * -0.35) + "s"; flags.push([fl, nm]); svg.appendChild(fl); // waving flag before the name
      var rect = el("rect", { x: LBL, y: y + 2, width: Math.max(1, w), height: 16, rx: 4, fill: c1, class: "bar" }); rect.style.transformOrigin = LBL + "px 0";
      svg.appendChild(rect); grow(rect, "w");
      svg.appendChild(el("text", { x: LBL + w + 6, y: y + 14, class: "lbl" }, num(r[1])));
      var hit = el("rect", { x: 0, y: y, width: W, height: rowH, fill: "transparent" }); svg.appendChild(hit);
      hover(hit, [[num(r[1])], [r[0], c1]]);
    });
    box.appendChild(svg);
    flags.forEach(function (f) { var w = 0; try { w = f[1].getComputedTextLength(); } catch (e) {} f[0].setAttribute("x", LBL - 10 - w - 30); }); // place each flag just left of its name
    table(box, [T("region"), T("db_changes")], rows.map(function (r) { return [r[0], r[1]]; }));
  }

  // ---- next up ----
  function next(S) {
    var box = $("dbNext"); box.replaceChildren();
    var up = S.filter(function (x) { return x.d && x.d >= today; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 6);
    if (!up.length) { box.appendChild(h("p", "cnt", T("db_nonext"))); return; }
    var ol = h("ol", "dnext");
    up.forEach(function (x) {
      var li = h("li"), d = h("span", "d", RR.fmtDate(x.d, !!x.m)), a = h("a", null, x.t);
      a.href = "../item/" + x.l + "/"; li.appendChild(d); li.appendChild(a); li.appendChild(h("span", "p", x.p)); ol.appendChild(li);
    });
    box.appendChild(ol);
  }

  // The changes in view as a spreadsheet (UTF-8 with BOM so Excel shows accents correctly).
  function csv(S) {
    var cell = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [["Product", "Title", "Date", "Type", "Countries", "Summary", "Microsoft Learn link"]].concat(S.map(function (x) { return [x.p, x.t, x.d || "", x.k, x.cc.join(" "), x.s, x.u]; }));
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + rows.map(function (r) { return r.map(cell).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "microsoft-retirements-dashboard-" + today + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  }
  function render() {
    if (!DATA) return;
    var S = scope();
    if (KT && !tileTests()[KT]) KT = "";
    tiles(S);
    if (KT) S = S.filter(tileTests()[KT]);
    months(S); products(S); kinds(S); regions(S); next(S);
    if (!R.from && !R.to) $("dbQuick").value = "all"; else if ($("dbQuick").value === "all") $("dbQuick").value = "";
    $("dbCsvLbl").textContent = T("csv_n", { n: num(S.length) }); $("dbCsv").disabled = !S.length; $("dbCsv").onclick = function () { csv(S); };
    var u = new URLSearchParams(); if (PROD) u.set("p", PROD); if (R.from) u.set("from", R.from); if (R.to) u.set("to", R.to); if (RR.country()) u.set("cc", RR.country()); if (KT) u.set("k", KT);
    history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : ""));
  }

  // ---- filters ----
  function filters() {
    var sel = $("dbProd"), fams = [];
    DATA.sources.forEach(function (s) { if (fams.indexOf(s.family) < 0) fams.push(s.family); });
    sel.replaceChildren(new Option(T("db_allprod"), ""));
    fams.forEach(function (f) {
      var g = document.createElement("optgroup"); g.label = f; g.appendChild(new Option(T("db_allof", { f: f }), f));
      DATA.sources.filter(function (s) { return s.family === f; }).forEach(function (s) { g.appendChild(new Option(s.product, s.product)); });
      sel.appendChild(g);
    });
    sel.value = PROD;
    sel.onchange = function () { PROD = sel.value; render(); };
    var q = new URLSearchParams(location.search).get("cc"); if (q !== null && (q === "" || RRCountries.at[q])) RR.setCountry(q);
    RRCountries.fill($("cc"));
    $("cc").onchange = function (e) { RR.setCountry(e.target.value); };
    var rng = RRRange.init({ from: $("dFrom"), to: $("dTo"), clear: $("dClear"), msg: $("dMsg"), value: R, onChange: function (r) { R = r; render(); } });
    // Quick range: sets both date boxes, then goes through the same checks as typing.
    $("dbQuick").onchange = function () {
      var p = this.value, f = "", t = "";
      if (!p) return;
      if (p === "n6") { f = today; t = shiftMonths(today, 6); } else if (p === "n12") { f = today; t = shiftMonths(today, 12); } else if (p === "l12") { f = shiftMonths(today, -12); t = today; }
      $("dFrom").value = f; $("dTo").value = t; $("dFrom").dispatchEvent(new Event("change"));
    };
    ["dFrom", "dTo"].forEach(function (id) { $(id).addEventListener("input", function () { $("dbQuick").value = ""; }); });
    $("dbQuick").value = R.from || R.to ? "" : "all"; // no dates chosen: "All dates"
    return rng;
  }

  function load(first) {
    document.body.classList.add("db-loading");
    return fetch("../data.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) {
      DATA = d; D = d.items; D.forEach(function (x) { x.cc = RRCountries.detect(x.t + " " + x.s); });
      if (first) filters();
      document.body.classList.remove("db-loading"); render();
    }).catch(function (e) { console.error(e); document.body.classList.remove("db-loading"); $("dbLive").textContent = T("load_fail"); $("dbLive").hidden = false; });
  }

  load(true);
  setInterval(function () { if (!document.hidden) load(false); }, 10 * 60 * 1000); // live: re-read the daily data every 10 minutes
  document.addEventListener("rr-prefs", function () { if (DATA) { RRCountries.fill($("cc")); render(); } });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(render, 150); });
})();

/* "Am I affected?" — pick your apps, see what's retiring for you. Client-side, from data.json. */
(function () {
  "use strict";
  var root = document.getElementById("affResult");
  if (!root) return;
  var base = (function () { var h = document.querySelector(".home-btn"); return h ? h.getAttribute("href") : ""; })();
  var boxes = Array.prototype.slice.call(document.querySelectorAll("[data-product]"));
  var items = null;

  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function fmt(d) { try { return new Date(d + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); } catch (e) { return d; } }
  function kindCls(k) { return /Retirement|Removal/i.test(k) ? "aff-k-red" : /Deprecation/i.test(k) ? "aff-k-amber" : "aff-k-neutral"; }

  function selected() { return boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.getAttribute("data-product"); }); }

  function syncUrl(sel) {
    var slugs = sel.map(slug).join(",");
    try {
      var u = new URL(location.href);
      if (slugs) u.searchParams.set("p", slugs); else u.searchParams.delete("p");
      history.replaceState(null, "", u);
      localStorage.setItem("rr-aff", slugs);
    } catch (e) {}
  }

  function card(i) {
    return '<a class="aff-card" href="' + base + "item/" + i.l + '/">' +
      '<div class="aff-top"><span class="aff-badge ' + kindCls(i.k) + '">' + esc(i.k) + "</span>" +
      '<span class="aff-date">' + fmt(i.d) + "</span></div>" +
      '<div class="aff-t">' + esc(i.t) + "</div>" +
      '<div class="aff-p">' + esc(i.p) + "</div>" +
      (i.s ? '<p class="aff-s">' + esc(i.s.slice(0, 160)) + (i.s.length > 160 ? "\u2026" : "") + "</p>" : "") + "</a>";
  }

  function render() {
    var sel = selected();
    syncUrl(sel);
    if (!sel.length) { root.innerHTML = '<p class="aff-empty">' + RR.t("aff_empty") + "</p>"; return; }
    if (!items) { root.innerHTML = '<p class="aff-empty">' + RR.t("aff_loading") + "</p>"; return; }
    var set = {}; sel.forEach(function (p) { set[p] = 1; });
    var mine = items.filter(function (i) { return set[i.p]; });
    var today = new Date().toISOString().slice(0, 10);
    var up = mine.filter(function (i) { return i.d && i.d >= today; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var past = mine.filter(function (i) { return !i.d || i.d < today; }).sort(function (a, b) { return a.d > b.d ? -1 : 1; });
    var html = '<div class="aff-sum">' + RR.t("aff_sum").replace("{up}", up.length).replace("{past}", past.length) + "</div>";
    html += '<h2 class="aff-h">' + RR.t("aff_upcoming") + " (" + up.length + ")</h2>";
    html += up.length ? '<div class="aff-grid">' + up.map(card).join("") + "</div>" : '<p class="aff-none">' + RR.t("aff_noup") + "</p>";
    if (past.length) {
      html += '<details class="aff-det"><summary>' + RR.t("aff_ineffect").replace("{n}", past.length) + "</summary>" +
        '<div class="aff-grid">' + past.map(card).join("") + "</div></details>";
    }
    root.innerHTML = html;
  }

  boxes.forEach(function (b) { b.addEventListener("change", render); });
  var allB = document.querySelector("[data-aff-all]"), noneB = document.querySelector("[data-aff-none]");
  if (allB) allB.addEventListener("click", function () { boxes.forEach(function (b) { b.checked = true; }); render(); });
  if (noneB) noneB.addEventListener("click", function () { boxes.forEach(function (b) { b.checked = false; }); render(); });

  // restore from URL ?p= or localStorage
  var pre = "";
  try { pre = new URL(location.href).searchParams.get("p") || localStorage.getItem("rr-aff") || ""; } catch (e) {}
  if (pre) { var want = {}; pre.split(",").forEach(function (s) { want[s] = 1; }); boxes.forEach(function (b) { if (want[slug(b.getAttribute("data-product"))]) b.checked = true; }); }

  render();
  fetch(base + "data.json").then(function (r) { return r.json(); }).then(function (d) { items = d.items || []; render(); }).catch(function () {
    root.innerHTML = '<p class="aff-empty">' + RR.t("aff_err") + "</p>";
  });
})();

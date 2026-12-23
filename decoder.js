// Error Decoder — paste a Dynamics 365 / Dataverse error or code, get the plain-English meaning.
// Runs in the browser from a curated list (errors.json). Nothing is sent anywhere.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var base = (function () { var h = document.querySelector(".home-btn"); return h ? h.getAttribute("href") : ""; })();
  var DATA = [], NOTE = "";

  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  function score(e, q) {
    var hay = (e.code + " " + e.aka + " " + e.meaning + " " + (e.causes || []).join(" ")).toLowerCase();
    q = q.toLowerCase();
    // direct code match wins
    var codes = q.match(/0x[0-9a-f]{4,8}|\b\d{3}\b/gi) || [];
    for (var i = 0; i < codes.length; i++) if (e.code.toLowerCase() === codes[i].toLowerCase()) return 100;
    if (hay.indexOf(q) >= 0) return 50;
    var words = q.split(/\s+/).filter(function (w) { return w.length > 2; });
    var hits = words.filter(function (w) { return hay.indexOf(w) >= 0; }).length;
    return hits;
  }

  function card(e) {
    return '<div class="dec-card"><div class="dec-h"><span class="dec-code">' + esc(e.code) + "</span>" +
      (e.aka ? '<span class="dec-aka">' + esc(e.aka) + "</span>" : "") + "</div>" +
      '<p class="dec-mean">' + esc(e.meaning) + "</p>" +
      (e.causes && e.causes.length ? '<div class="dec-sub">Common causes</div><ul>' + e.causes.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>" : "") +
      '<div class="dec-sub">How to fix it</div><p class="dec-fix">' + esc(e.fix) + "</p></div>";
  }

  function render(q) {
    var out = $("decOut");
    if (!q.trim()) { out.innerHTML = '<p class="dec-hint">' + esc(NOTE) + "</p>"; return; }
    var ranked = DATA.map(function (e) { return { e: e, s: score(e, q) }; }).filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s; });
    if (!ranked.length) {
      out.innerHTML = '<div class="dec-none"><p>No match in the common list. To find the real cause:</p><ul>' +
        "<li>Open the <b>plugin trace log</b> (Settings → Plug-in Trace Log) for the inner exception.</li>" +
        "<li>In the app, use <b>Download Log File</b> on the error dialog.</li>" +
        "<li>Note the <b>correlation / activity id</b> and search Microsoft Learn for it.</li></ul>" +
        '<p><a href="' + base + '">Back to Retirement Radar</a></p></div>';
      return;
    }
    out.innerHTML = ranked.slice(0, 4).map(function (r) { return card(r.e); }).join("");
  }

  function init() {
    if (!$("decIn")) return;
    fetch(base + "errors.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
      DATA = j.errors || []; NOTE = j.note || "";
      render("");
      var go = function () { render($("decIn").value); };
      $("decIn").addEventListener("input", go);
      var pre = decodeURIComponent((location.search.match(/[?&]q=([^&]+)/) || [])[1] || "");
      if (pre) { $("decIn").value = pre; go(); }
    }).catch(function () { $("decOut").innerHTML = '<p class="dec-hint">Could not load the error list.</p>'; });
  }
  if (document.readyState !== "loading") init(); else document.addEventListener("DOMContentLoaded", init);
})();

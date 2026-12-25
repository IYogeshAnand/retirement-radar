// Visitor display settings: theme, accent colour, text size, card transparency and language.
// Saved in this browser only. Loaded in <head> (after i18n.js) so the page never flashes the wrong look.
(function () {
  var KEY = "rr-prefs";
  // Four accents: [colour, text on it, name, colour in dark mode, text on that, button fill]. Red is kept for "critical" only.
  var ACCENTS = [
    ["#f5a524", "#1a1405", "Yellow"], ["#14b8a6", "#04201c", "Teal"],
    ["#1e40af", "#fff", "Dark Blue", "#60a5fa", "#06122b"],
    ["#f5a524", "#fff", "Black & Yellow", 0, 0, "#111"]
  ];
  var V5_ACCENT = [0, 1, 0, 0, 0, 0]; // Amber, Teal kept; Sky, Violet, Rose, Emerald -> Yellow
  var OLD_ACCENT = [4, 2, 1, 5, 0, 0, 3, 4]; // saved colours from the earlier list of 8 -> nearest in this list
  var SIZES = [85, 92, 100, 112, 125]; // older saved text sizes (A-- to A++) in %
  var OPACITY = [0, 15, 30, 45];        // older saved card transparency choices in %
  var Z = [85, 130], TR = [0, 60];       // slider ranges: text size %, card transparency %
  var LOCALES = { en: "en-GB", hi: "hi-IN", ro: "ro-RO", de: "de-DE", fr: "fr-FR", ru: "ru-RU" };
  var DEF = { theme: "light", accent: 0, zs: 100, tr: 60, lang: "en", tint: 1, v: 6, cc: "" };
  var I = window.RR_I18N || { en: {} };

  function clamp(v, r) { return Math.min(r[1], Math.max(r[0], Math.round(v / 5) * 5)); }
  function load() {
    var p = {};
    try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    try { var old = localStorage.getItem("rr-theme"); if (old && !p.theme) p.theme = old; } catch (e) {}
    if (p.v === undefined) delete p.op; // saved before glass tiles became the default: take the new default once
    if (p.zs === undefined && SIZES[p.size] !== undefined) p.zs = SIZES[p.size]; // buttons -> sliders
    if (p.tr === undefined && OPACITY[p.op] !== undefined) p.tr = OPACITY[p.op];
    delete p.size; delete p.op;
    if (p.v !== 3 && p.v !== 4 && p.v !== 5 && p.v !== 6 && p.accent !== undefined) p.accent = OLD_ACCENT[p.accent] === undefined ? 0 : OLD_ACCENT[p.accent]; // from the earlier 8 colours
    if (p.v !== 6 && p.accent !== undefined) p.accent = V5_ACCENT[p.accent] === undefined ? 0 : V5_ACCENT[p.accent]; // 6 colours -> 4
    if (!ACCENTS[p.accent]) delete p.accent;
    if (p.v !== 5 && p.v !== 6) p.tr = 60; // most see-through cards became the default: take it once
    p.v = 6;
    p.zs = clamp(+p.zs || 100, Z); p.tr = clamp(p.tr === undefined ? 60 : +p.tr, TR);
    for (var k in DEF) if (p[k] === undefined) p[k] = DEF[k];
    if (!I[p.lang]) p.lang = "en";
    return p;
  }
  var P = load();

  // Living background on every page: drifting glows, a light that follows the pointer, a radar ping where you click.
  function bg() {
    if (document.querySelector(".bgfx")) return;
    var fx = document.createElement("div"), raf = 0, mx = 0, my = 0;
    fx.className = "bgfx"; fx.setAttribute("aria-hidden", "true"); fx.innerHTML = '<span class="b1"></span><span class="b2"></span>';
    document.body.insertBefore(fx, document.body.firstChild);
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    // A little glitter where the pointer is ("you are here"); nothing else follows the mouse.
    var lastSpark = 0;
    document.addEventListener("pointermove", function (e) {
      var now = Date.now(); if (now - lastSpark < 45 || e.pointerType === "touch") return; lastSpark = now;
      var s = document.createElement("span"); s.className = "spark";
      s.style.left = e.clientX + (Math.random() * 10 - 5) + "px"; s.style.top = e.clientY + (Math.random() * 10 - 5) + "px";
      fx.appendChild(s); setTimeout(function () { s.remove(); }, 750);
    }, { passive: true });
    document.addEventListener("pointerdown", function (e) {
      var p = document.createElement("span"); p.className = "ping"; p.style.left = e.clientX + "px"; p.style.top = e.clientY + "px";
      fx.appendChild(p); setTimeout(function () { p.remove(); }, 1200);
    }, { passive: true });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }

  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function t(key, vars) {
    var s = (I[P.lang] && I[P.lang][key]) || (I.en && I.en[key]) || key;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
  }
  function locale() { return LOCALES[P.lang] || "en-GB"; }
  // A UTC time shown in the visitor's own time zone, e.g. "20 Dec 2026, 07:48 IST".
  function fmtTime(iso) {
    return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(iso));
  }
  function fmtDate(iso, monthOnly) {
    var d = new Date(iso + "T00:00:00Z");
    var o = monthOnly ? { month: "long", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" };
    return new Intl.DateTimeFormat(locale(), o).format(d);
  }

  // Swap the site's own text on static parts of the page.
  function translate(root) {
    var els = (root || document).querySelectorAll("[data-i18n]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], key = el.getAttribute("data-i18n"), vars = null;
      try { vars = JSON.parse(el.getAttribute("data-i18n-v") || "null"); } catch (e) {}
      if (vars) for (var k in vars) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(vars[k])) vars[k] = fmtDate(vars[k], false);
        else if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(vars[k])) vars[k] = fmtTime(vars[k]);
        else if (!/_h$/.test(key)) vars[k] = esc(vars[k]);
      }
      if (!((I[P.lang] && I[P.lang][key]) || (I.en && I.en[key]))) continue; // unknown key: keep the page's own text
      var out = t(key, vars);
      if (el.hasAttribute("data-attr")) el.setAttribute(el.getAttribute("data-attr"), out);
      else if (/_h$/.test(key)) el.innerHTML = out;
      else el.textContent = out;
    }
    var ds = (root || document).querySelectorAll("[data-date]");
    for (var j = 0; j < ds.length; j++) ds[j].textContent = fmtDate(ds[j].getAttribute("data-date"), ds[j].hasAttribute("data-m"));
  }

  function vars() { var r = document.documentElement; r.style.setProperty("--z", P.zs / 100); r.style.setProperty("--op", (100 - P.tr) + "%"); }
  function apply() {
    var r = document.documentElement, A = ACCENTS[P.accent] || ACCENTS[0];
    var a = P.theme === "dark" && A[3] ? [A[3], A[4]] : A; // lighter variant on dark pages, so it stays readable
    r.setAttribute("data-theme", P.theme);
    // "Match accent": the page background, cards and lines take the accent's colour.
    if (P.tint !== 0) r.setAttribute("data-tint", ""); else r.removeAttribute("data-tint");
    r.setAttribute("lang", P.lang);
    r.style.setProperty("--hot", a[0]);
    r.style.setProperty("--on-hot", a[1]);
    // Button colour behind accent-coloured text: darker for white text, lighter for dark text, so it stays readable.
    if (A[5]) r.setAttribute("data-accent", "by"); else r.removeAttribute("data-accent");
    r.style.setProperty("--hot-bg", A[5] ? A[5] : a[1] === "#fff" ? "color-mix(in srgb," + a[0] + " 80%,#000)" : "color-mix(in srgb," + a[0] + " 88%,#fff)");
    vars();
    if (document.body) {
      translate();
      var ts = document.querySelectorAll("[data-theme-toggle]");
      for (var i = 0; i < ts.length; i++) ts[i].textContent = P.theme === "dark" ? t("light") : t("dark");
      var sw = document.querySelectorAll("[data-theme-switch]");
      for (var j = 0; j < sw.length; j++) { sw[j].setAttribute("aria-checked", P.theme === "dark"); sw[j].setAttribute("aria-label", t("dark")); sw[j].title = P.theme === "dark" ? t("light") : t("dark"); }
      if (panel) fill();
      document.dispatchEvent(new CustomEvent("rr-prefs"));
    }
  }

  var panel = null;
  // A slider: drag, click the line, arrow keys, or the mouse wheel. Updates the page live, saves when let go.
  function slider(key, label, r, v, left, right, hint) {
    var p = (v - r[0]) / (r[1] - r[0]) * 100, q = [r[0], r[0] + (r[1] - r[0]) / 3, r[0] + 2 * (r[1] - r[0]) / 3, r[1]].map(function (x) { return Math.round(x / 5) * 5 + "%"; });
    return '<fieldset class="sl"><legend>' + esc(t(label)) + '<span class="sv" id="sv-' + key + '">' + v + '%</span></legend>' +
      '<div class="slr">' + left + '<input type="range" data-slide="' + key + '" min="' + r[0] + '" max="' + r[1] + '" step="5" value="' + v + '" aria-label="' + esc(t(label)) + '" style="--p:' + p + '%">' + right + '</div>' +
      '<div class="ticks">' + q.map(function (x) { return "<span>" + x + "</span>"; }).join("") + '</div>' + (hint ? '<p class="cnt">' + esc(t(hint)) + '</p>' : "") + '</fieldset>';
  }
  function slid(el) {
    var k = el.getAttribute("data-slide"), v = +el.value, r = k === "zs" ? Z : TR;
    P[k] = v; el.style.setProperty("--p", (v - r[0]) / (r[1] - r[0]) * 100 + "%");
    var s = document.getElementById("sv-" + k); if (s) s.textContent = v + "%";
    if (k !== "zs") vars(); // text size zooms the whole page, so it applies when you let go (the slider would move under the pointer)
  }
  document.addEventListener("input", function (e) { if (e.target.matches && e.target.matches("[data-slide]")) slid(e.target); });
  document.addEventListener("change", function (e) { if (e.target.matches && e.target.matches("[data-slide]")) { vars(); save(); document.dispatchEvent(new CustomEvent("rr-prefs")); } });
  document.addEventListener("wheel", function (e) {
    var el = e.target.closest && e.target.closest("[data-slide]"); if (!el) return;
    e.preventDefault();
    el.value = +el.value + (e.deltaY < 0 || e.deltaX > 0 ? 5 : -5); slid(el);
    clearTimeout(el._t); el._t = setTimeout(function () { vars(); save(); document.dispatchEvent(new CustomEvent("rr-prefs")); }, 400);
  }, { passive: false });
  function fill() {
    var h = '<h2>' + esc(t("set_title")) + '</h2>' +
      '<fieldset><legend>' + esc(t("lang")) + '</legend><div class="opts">' +
      Object.keys(I).map(function (l) { return '<button type="button" class="opt" data-set="lang" data-val="' + l + '" aria-pressed="' + (P.lang === l) + '" lang="' + l + '">' + esc(I[l]._name) + '</button>'; }).join("") + '</div>' +
      '<p class="cnt">' + esc(t("lang_note")) + '</p></fieldset>' +
      '<fieldset><legend>' + esc(t("theme")) + '</legend><div class="opts">' +
      ["dark", "light"].map(function (x) { return '<button type="button" class="opt" data-set="theme" data-val="' + x + '" aria-pressed="' + (P.theme === x) + '">' + esc(t(x)) + '</button>'; }).join("") + '</div></fieldset>' +
      '<fieldset><legend>' + esc(t("accent")) + '</legend><div class="opts">' +
      ACCENTS.map(function (a, i) { return '<button type="button" class="sw" data-set="accent" data-val="' + i + '" aria-pressed="' + (P.accent === i) + '" aria-label="' + a[2] + '" title="' + a[2] + '" style="background:' + (a[5] || a[0]) + (a[5] ? ';border:3px solid ' + a[0] : '') + '"></button>'; }).join("") + '</div></fieldset>' +
      '<fieldset><legend>' + esc(t("tint")) + '</legend><div class="opts">' +
      [[1, "tint_on"], [0, "tint_off"]].map(function (o) { return '<button type="button" class="opt" data-set="tint" data-val="' + o[0] + '" aria-pressed="' + ((P.tint !== 0 ? 1 : 0) === o[0]) + '">' + esc(t(o[1])) + '</button>'; }).join("") + '</div></fieldset>' +
      slider("zs", "size", Z, P.zs, '<span class="a1">A</span>', '<span class="a2">A</span>', "sl_hint") +
      slider("tr", "cards", TR, P.tr, '<span class="a1">' + esc(t("solid")) + '</span>', '<span class="a1">' + esc(t("clear_c")) + '</span>', "") +
      '<div class="act"><button type="button" class="btn" data-set="reset">' + esc(t("reset")) + '</button><button type="button" class="btn pri" data-set="close">' + esc(t("close")) + '</button></div>';
    panel.innerHTML = h;
  }
  function open() {
    if (!panel) {
      panel = document.createElement("dialog");
      panel.className = "setp";
      panel.setAttribute("aria-label", t("set_title"));
      document.body.appendChild(panel);
      panel.addEventListener("click", function (e) { if (e.target === panel) panel.close(); });
    }
    fill();
    panel.showModal();
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-settings],[data-set],[data-theme-toggle],[data-theme-switch]") : null;
    if (!el) return;
    if (el.hasAttribute("data-settings")) return open();
    if (el.hasAttribute("data-theme-toggle") || el.hasAttribute("data-theme-switch")) { P.theme = P.theme === "dark" ? "light" : "dark"; save(); return apply(); }
    var k = el.getAttribute("data-set"), v = el.getAttribute("data-val");
    if (k === "close") return panel.close();
    if (k === "reset") P = JSON.parse(JSON.stringify(DEF));
    else if (k === "theme" || k === "lang") P[k] = v;
    else P[k] = +v;
    save(); apply();
  });

  apply();
  // On every page: a "Follow & contact" link at the top that jumps to the footer, and a "Back to top" button once you scroll.
  function nav() {
    var foot = document.querySelector("footer"), tools = document.querySelector(".brand .tools");
    if (!foot || document.querySelector(".to-foot")) return;
    foot.id = foot.id || "contact";
    var smooth = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) ? "smooth" : "auto";
    if (tools) {
      var a = document.createElement("a"); a.className = "rss to-foot"; a.href = "#" + foot.id; a.setAttribute("data-ic", "bell"); a.setAttribute("data-i18n", "follow");
      a.textContent = t("follow"); a.addEventListener("click", function (e) { e.preventDefault(); foot.scrollIntoView({ behavior: smooth }); foot.setAttribute("tabindex", "-1"); foot.focus({ preventScroll: true }); });
      // Order: Dashboard, This week, Share & subscribe / RSS, Follow & contact, theme, Settings.
      tools.insertBefore(a, tools.querySelector("[data-settings]") || null);
      // Light / dark switch, in the brand (left) where the Tools button used to sit.
      var brandEl = document.querySelector(".brand");
      if (brandEl && !document.querySelector("[data-theme-switch]")) {
        var s = document.createElement("button"); s.type = "button"; s.className = "tsw tsw-left"; s.setAttribute("role", "switch"); s.setAttribute("data-theme-switch", "");
        s.innerHTML = '<span class="tsw-i sun" aria-hidden="true"></span><span class="tsw-k" aria-hidden="true"></span><span class="tsw-i moon" aria-hidden="true"></span>';
        brandEl.insertBefore(s, brandEl.querySelector(".tools") || null);
      }
      if (!tools.querySelector(".dash") && !/\/dashboard\/?$/.test(location.pathname)) {
        var home = document.querySelector(".home-btn"), d = document.createElement("a");
        d.className = "rss hb dash"; d.href = (home ? home.getAttribute("href") : "") + "dashboard/";
        d.setAttribute("data-ic", "chart-column"); d.setAttribute("data-i18n", "db_h1"); d.textContent = t("db_h1");
        tools.insertBefore(d, tools.firstChild);
      }
    }
    // Tools menu, left of the brand (links to the tool pages).
    var brand = document.querySelector(".brand");
    if (brand && !brand.querySelector(".tmenu-wrap")) {
      var base = (function () { var h = document.querySelector(".home-btn"); return h ? h.getAttribute("href") : ""; })();
      var TOOLS = [
        { href: base + "tools/#scan", icon: "scan", name: t("g_scan"), desc: "Am I affected?, scanner, errors, throttling" },
        { href: base + "tools/#convert", icon: "convert", name: t("g_convert"), desc: "FetchXML \u21C4 Web API, request builder" },
        { href: base + "tools/#format", icon: "convert", name: t("g_format"), desc: "JSON, XML, JavaScript, FetchXML" },
        { href: base + "tools/#decode", icon: "error", name: t("g_decode"), desc: "JWT, Base64, trace log, GUID" },
        { href: base + "migrate/", icon: "convert", name: "Migration guides", desc: "Step-by-step: move off deprecated features" },
        { href: base + "tools/", icon: "release", name: t("tools_all"), desc: "Browse every tool on one page", all: 1 }
      ];
      var wrap = document.createElement("div"); wrap.className = "tmenu-wrap";
      var tbtn = document.createElement("button"); tbtn.type = "button"; tbtn.className = "tmenu-btn"; tbtn.setAttribute("aria-expanded", "false");
      tbtn.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3z"/><path d="M14.7 6.3 18 3l3 3-3.3 3.3"/></svg><span>' + t("tools") + '</span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
      var menu = document.createElement("div"); menu.className = "tmenu"; menu.hidden = true;
      menu.innerHTML = TOOLS.map(function (x) {
        var inner = '<img src="' + base + "emoji/" + x.icon + '.svg" alt="" width="22" height="22"><span class="tmi-t"><span class="tmi-n">' + x.name + '</span><span class="tmi-d">' + x.desc + "</span></span>";
        return '<a class="tmi' + (x.all ? " tmi-all" : "") + '" href="' + x.href + '">' + inner + "</a>";
      }).join("");
      wrap.appendChild(tbtn); wrap.appendChild(menu);
      wrap.classList.add("right");
      var toolsEl = brand.querySelector(".tools");
      if (toolsEl) toolsEl.insertBefore(wrap, toolsEl.querySelector("[data-settings]") || null);
      else brand.appendChild(wrap);
      var closeT = function () { menu.hidden = true; tbtn.setAttribute("aria-expanded", "false"); };
      tbtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var openIt = menu.hidden; menu.hidden = !openIt; tbtn.setAttribute("aria-expanded", String(openIt));
        if (openIt && window.innerWidth <= 640) menu.style.top = (tbtn.getBoundingClientRect().bottom + 6) + "px";
        else menu.style.top = "";
      });
      document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) closeT(); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeT(); });
    }
    var up = document.createElement("button"); up.type = "button"; up.className = "to-top"; up.setAttribute("data-ic", "arrow-up"); up.setAttribute("data-i18n", "to_top"); up.textContent = t("to_top"); up.hidden = true;
    up.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: smooth }); var h = document.querySelector("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } });
    document.body.appendChild(up);
    var on = function () { up.hidden = window.scrollY < 600; }; window.addEventListener("scroll", on, { passive: true }); on();
  }
  function reveal() {
    try {
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var els = [];
      var hw = document.querySelector("header .wrap");
      if (hw) [].push.apply(els, hw.children);
      var main = document.querySelector("main");
      if (main) [].push.apply(els, [].slice.call(main.children, 0, 5));
      els.forEach(function (e, i) {
        e.style.animationDelay = Math.min(i * 65, 650) + "ms";
        e.classList.add("rr-r");
        e.addEventListener("animationend", function () { e.classList.remove("rr-r"); e.style.animationDelay = ""; }, { once: true });
      });
      if (els.length) document.documentElement.classList.add("rr-anim");
    } catch (e) {}
  }
  if ("serviceWorker" in navigator) { try { navigator.serviceWorker.register("/sw.js").catch(function () {}); } catch (e) {} }
  document.addEventListener("DOMContentLoaded", function () { bg(); nav(); apply(); reveal(); });
  if (document.body) bg();
  window.RR = {
    country: function () { return P.cc || ""; },
    setCountry: function (cc) { P.cc = cc || ""; save(); apply(); },
    countryName: function (cc) { try { return new Intl.DisplayNames([locale()], { type: "region" }).of(cc); } catch (e) { return cc; } },
    t: t, esc: esc, locale: locale, fmtDate: fmtDate, fmtTime: fmtTime, translate: translate, lang: function () { return P.lang; } };
})();
// Visitor counter (GoatCounter: no cookies, no personal data). Skipped on local copies.
(function () {
  if (!/(^|\.)retirementradar\.dev$/.test(location.hostname)) return;
  var s = document.createElement("script");
  s.async = true; s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", "https://retirementradar.goatcounter.com/count");
  document.head.appendChild(s);
})();

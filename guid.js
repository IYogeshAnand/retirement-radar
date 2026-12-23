/* GUID Toolbox — validate, format, bulk-clean, generate */
(function () {
  "use strict";
  if (!document.getElementById("guIn")) return;
  var inEl = document.getElementById("guIn");
  var out = document.getElementById("guOut");
  var status = document.getElementById("guStatus");
  var RE = /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/gi;
  function dash(h) { h = h.replace(/[{}\s-]/g, ""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20, 32); }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = b[6] & 0x0f | 0x40; b[8] = b[8] & 0x3f | 0x80;
    var h = [].map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    return dash(h);
  }

  function act(mode) {
    var src = inEl.value;
    status.textContent = "";
    if (mode === "gen") {
      var n = 5, g = [];
      for (var i = 0; i < n; i++) g.push(uuid());
      out.value = g.join("\n"); status.textContent = RR.t("gu_gen_n").replace("{n}", n); return;
    }
    var found = src.match(RE) || [];
    if (!src.trim()) { out.value = ""; return; }
    if (mode === "valid") {
      var all = src.split(/[\s,;]+/).filter(Boolean);
      var ok = all.filter(function (x) { return /^[{(]?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}[)}]?$/i.test(x); });
      out.value = all.map(function (x) { return (/^[{(]?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}[)}]?$/i.test(x) ? "\u2713 " : "\u2717 ") + x; }).join("\n");
      status.textContent = ok.length + " / " + all.length + " " + RR.t("gu_valid"); return;
    }
    var list = found.map(function (g) {
      var d = dash(g);
      if (mode === "lower") return d.toLowerCase();
      if (mode === "upper") return d.toUpperCase();
      if (mode === "braces") return "{" + d.toLowerCase() + "}";
      if (mode === "nodash") return d.replace(/-/g, "").toLowerCase();
      return d.toLowerCase();
    });
    out.value = list.join("\n");
    status.textContent = list.length + " " + RR.t("gu_found");
  }
  document.querySelectorAll("[data-gu]").forEach(function (b) { b.addEventListener("click", function () { act(b.getAttribute("data-gu")); }); });
  var cp = document.getElementById("guCopy");
  if (cp) cp.addEventListener("click", function () { if (!out.value) return; var b = this; navigator.clipboard.writeText(out.value).then(function () { b.textContent = RR.t("r_copied"); setTimeout(function () { b.textContent = RR.t("copy"); }, 1400); }); });
})();

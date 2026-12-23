/* Base64 / URL encode-decode */
(function () {
  "use strict";
  if (!document.getElementById("edIn")) return;
  var inEl = document.getElementById("edIn");
  var out = document.getElementById("edOut");
  var err = document.getElementById("edErr");
  function sel() { var r = document.querySelector('input[name="edmode"]:checked'); return r ? r.value : "b64e"; }
  function b64e(s) { return btoa(unescape(encodeURIComponent(s))); }
  function b64d(s) { return decodeURIComponent(escape(atob(s.trim()))); }
  function run() {
    var s = inEl.value, m = sel();
    err.textContent = "";
    if (!s) { out.value = ""; return; }
    try {
      out.value = m === "b64e" ? b64e(s) : m === "b64d" ? b64d(s) : m === "urle" ? encodeURIComponent(s) : decodeURIComponent(s);
    } catch (e) { out.value = ""; err.textContent = RR.t("ed_bad") + " " + (e.message || e); }
  }
  inEl.addEventListener("input", run);
  document.querySelectorAll('input[name="edmode"]').forEach(function (r) { r.addEventListener("change", run); });
  var cp = document.getElementById("edCopy");
  if (cp) cp.addEventListener("click", function () { if (!out.value) return; var b = this; navigator.clipboard.writeText(out.value).then(function () { b.textContent = RR.t("r_copied"); setTimeout(function () { b.textContent = RR.t("copy"); }, 1400); }); });
})();

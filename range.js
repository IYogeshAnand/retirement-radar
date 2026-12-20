// Date range (From / To) used on the home, product and compare pages.
// Rules: each date must be a real calendar date between MIN and MAX; From must be on or before To;
// either side can be left empty (open-ended). An invalid choice is not applied and a short message says why.
(function () {
  var MIN = "2000-01-01", MAX = "2100-12-31";
  function valid(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
    var d = new Date(s + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === s && s >= MIN && s <= MAX; // rejects 2026-02-31
  }
  // Reads ?from=&to= from the address, keeping only a valid, correctly ordered pair.
  function fromUrl() {
    var u = new URLSearchParams(location.search), f = u.get("from"), t = u.get("to");
    f = valid(f) ? f : ""; t = valid(t) ? t : "";
    if (f && t && f > t) { f = ""; t = ""; }
    return { from: f, to: t };
  }
  // Wires the inputs. onChange({from, to}) runs only with a valid range.
  function init(o) {
    var f = o.from, t = o.to, msg = o.msg, clear = o.clear, cur = { from: o.value.from || "", to: o.value.to || "" };
    f.min = t.min = MIN; f.max = t.max = MAX;
    function bounds() { t.min = cur.from || MIN; f.max = cur.to || MAX; }
    function show(key) { msg.textContent = key ? RR.t(key) : ""; msg.hidden = !key; f.setAttribute("aria-invalid", !!key); t.setAttribute("aria-invalid", !!key); }
    function sync() { f.value = cur.from; t.value = cur.to; if (clear) clear.hidden = !cur.from && !cur.to; bounds(); }
    function change() {
      var a = f.value, b = t.value;
      // A half-typed or impossible date: the browser gives "" while the box isn't empty.
      if ((f.validity && f.validity.badInput) || (t.validity && t.validity.badInput)) return show("dr_bad");
      if ((a && !valid(a)) || (b && !valid(b))) return show("dr_bad");
      if (a && b && a > b) return show("dr_order");
      show("");
      cur = { from: a, to: b }; sync(); o.onChange(cur);
    }
    f.addEventListener("change", change); t.addEventListener("change", change);
    if (clear) clear.addEventListener("click", function () { cur = { from: "", to: "" }; show(""); sync(); o.onChange(cur); });
    sync();
    return { get: function () { return cur; } };
  }
  // In range: no range set, or the item has a date inside it (items without a date are left out).
  function has(d, r) { return (!r.from && !r.to) || (!!d && (!r.from || d >= r.from) && (!r.to || d <= r.to)); }
  window.RRRange = { valid: valid, fromUrl: fromUrl, init: init, has: has };
})();

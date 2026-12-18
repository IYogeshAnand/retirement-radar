// Dark by default; remembers the visitor's choice. Loaded in <head> so the page never flashes the wrong theme.
(function () {
  var KEY = "rr-theme";
  var get = function () { try { return localStorage.getItem(KEY) || "dark"; } catch (e) { return "dark"; } };
  var apply = function (t) {
    document.documentElement.setAttribute("data-theme", t);
    var b = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < b.length; i++) {
      b[i].textContent = t === "dark" ? "Light mode" : "Dark mode";
      b[i].setAttribute("aria-label", "Switch to " + (t === "dark" ? "light" : "dark") + " theme");
    }
  };
  apply(get());
  document.addEventListener("DOMContentLoaded", function () { apply(get()); });
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("[data-theme-toggle]")) return;
    var t = get() === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, t); } catch (err) {}
    apply(t);
  });
})();

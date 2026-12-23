/* JWT Decoder — decodes header + payload locally. No verification, nothing leaves the browser. */
(function () {
  "use strict";
  if (!document.getElementById("jwtIn")) return;
  var inEl = document.getElementById("jwtIn");
  var out = document.getElementById("jwtOut");
  var err = document.getElementById("jwtErr");

  function b64urlDecode(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return decodeURIComponent(atob(s).split("").map(function (c) { return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2); }).join(""));
  }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function when(ts) { try { return new Date(ts * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC"); } catch (e) { return ""; } }

  function run() {
    var t = inEl.value.trim();
    err.textContent = ""; out.innerHTML = "";
    if (!t) return;
    var parts = t.replace(/^Bearer\s+/i, "").split(".");
    if (parts.length < 2) { err.textContent = RR.t("jwt_bad"); return; }
    try {
      var head = JSON.parse(b64urlDecode(parts[0]));
      var body = JSON.parse(b64urlDecode(parts[1]));
      var now = Date.now() / 1000;
      var badges = [];
      if (body.exp) badges.push(body.exp < now ? '<span class="jwt-badge jwt-exp">' + RR.t("jwt_expired") + " " + when(body.exp) + "</span>" : '<span class="jwt-badge jwt-ok">' + RR.t("jwt_valid_until") + " " + when(body.exp) + "</span>");
      if (body.nbf && body.nbf > now) badges.push('<span class="jwt-badge jwt-exp">' + RR.t("jwt_notyet") + " " + when(body.nbf) + "</span>");
      var claims = "";
      ["iss", "aud", "sub", "appid", "upn", "unique_name", "scp", "roles"].forEach(function (k) {
        if (body[k] != null) claims += "<tr><td>" + k + "</td><td>" + esc(Array.isArray(body[k]) ? body[k].join(", ") : body[k]) + "</td></tr>";
      });
      ["iat", "nbf", "exp"].forEach(function (k) { if (body[k]) claims += "<tr><td>" + k + "</td><td>" + body[k] + " · " + when(body[k]) + "</td></tr>"; });
      out.innerHTML = (badges.length ? '<div class="jwt-badges">' + badges.join("") + "</div>" : "") +
        (claims ? '<table class="jwt-claims"><caption>' + RR.t("jwt_key") + "</caption>" + claims + "</table>" : "") +
        '<div class="jwt-cols"><div><h3>' + RR.t("jwt_header") + '</h3><pre>' + esc(JSON.stringify(head, null, 2)) + '</pre></div>' +
        '<div><h3>' + RR.t("jwt_payload") + '</h3><pre>' + esc(JSON.stringify(body, null, 2)) + "</pre></div></div>";
    } catch (e) { err.textContent = RR.t("jwt_bad") + " " + (e.message || e); }
  }
  inEl.addEventListener("input", run);
})();

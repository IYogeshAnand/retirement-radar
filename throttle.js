/* Throttling / Service Protection Estimator — Dataverse limits, per user per web server, 5-min window. */
(function () {
  "use strict";
  if (!document.getElementById("thReq")) return;
  var $ = function (id) { return document.getElementById(id); };
  var LIM = { req: 6000, exec: 1200000, conc: 52 }; // 6000 requests, 20 min (ms), 52 concurrent, per 300s

  function row(label, used, limit, unit) {
    var pct = Math.min(used / limit * 100, 999);
    var cls = used > limit ? "over" : pct >= 80 ? "warn" : "ok";
    var verb = used > limit ? RR.t("th_over") : pct >= 80 ? RR.t("th_near") : RR.t("th_ok");
    return '<div class="th-row th-' + cls + '"><div class="th-top"><span>' + label + '</span><span class="th-verb">' + verb + '</span></div>' +
      '<div class="th-bar"><span style="width:' + Math.min(pct, 100) + '%"></span></div>' +
      '<div class="th-num">' + used.toLocaleString() + " / " + limit.toLocaleString() + " " + unit + " (" + Math.round(pct) + "%)</div></div>";
  }

  function calc() {
    var req = +$("thReq").value || 0;
    var ms = +$("thMs").value || 0;
    var conc = +$("thConc").value || 0;
    var out = $("thOut");
    var exec = req * ms;
    out.innerHTML =
      row(RR.t("th_requests"), req, LIM.req, "req") +
      row(RR.t("th_exec"), exec, LIM.exec, "ms") +
      row(RR.t("th_conc"), conc, LIM.conc, "");
    var tips = [];
    if (req > LIM.req) tips.push(RR.t("th_tip_req"));
    if (exec > LIM.exec) tips.push(RR.t("th_tip_exec"));
    if (conc > LIM.conc) tips.push(RR.t("th_tip_conc"));
    tips.push(RR.t("th_tip_retry"));
    $("thTips").innerHTML = tips.map(function (t) { return "<li>" + t + "</li>"; }).join("");
  }
  ["thReq", "thMs", "thConc"].forEach(function (id) { $(id).addEventListener("input", calc); });
  $("thEx").addEventListener("click", function () { $("thReq").value = 8000; $("thMs").value = 120; $("thConc").value = 60; calc(); });
  calc();
})();

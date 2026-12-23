/* Paste-JS Deprecation Checker — flags retiring D365 client APIs in pasted code. Same rules as the Solution Scanner. */
(function () {
  "use strict";
  if (!document.getElementById("pjIn")) return;
  var inEl = document.getElementById("pjIn");
  var out = document.getElementById("pjOut");
  var base = (function () { var h = document.querySelector(".home-btn"); return h ? h.getAttribute("href") : ""; })();

  var RULES = [
    { label: "Legacy client API: Xrm.Page", re: /\bXrm\.Page\b/g, fix: "Replace with the form context from executionContext.getFormContext().", slug: "some-client-apis-are-deprecated-power-platform" },
    { label: "ADAL authentication library", re: /\bADAL\b|adal\.js|ActiveDirectory(Clients)?/g, fix: "Migrate from ADAL to MSAL.", slug: "azure-active-directory-authentication-library-adal-fno-platform" },
    { label: "Legacy OrganizationData (OData 2.0) endpoint", re: /XRMServices\/2011\/OrganizationData\.svc/g, fix: "Move to the Dataverse Web API (/api/data/v9.x).", slug: "dataverse-odata-v2-0-service-removal-power-platform" },
    { label: "Legacy SOAP 2011 endpoint", re: /XRMServices\/2011\/Organization\.svc/g, fix: "Move to the Dataverse Web API (/api/data/v9.x).", slug: "dataverse-odata-v2-0-service-removal-power-platform" },
    { label: "Legacy read-only grid control", re: /forceLegacyGrid|legacyGrid|ReadOnlyGrid/g, fix: "Switch to the modern (Power Apps) grid control.", slug: "the-legacy-read-only-grid-in-model-driven-apps-is-deprecated-power-platform" },
    { label: "Old Web API version (v8.x)", re: /\/api\/data\/v8\.\d/g, fix: "Call the current Web API version (/api/data/v9.x).", slug: null },
    { label: "jQuery in a web resource", re: /jquery[-.]?\d|jQuery/g, fix: "Microsoft no longer ships jQuery for model-driven apps; bundle your own or remove it.", slug: "jquery-2-1-1-was-removed-in-model-driven-apps-power-platform" },
    { label: "Dynamics 365 for Outlook reference", re: /Dynamics 365 for Outlook|CRM for Outlook/g, fix: "Use the Dynamics 365 App for Outlook instead.", slug: "dynamic-365-for-outlook-is-deprecated-power-platform" },
    { label: "Legacy Advanced Find", re: /isLegacyAdvancedFind|legacyAdvancedFind/g, fix: "The modern Advanced Find replaces the legacy experience.", slug: "deprecation-of-legacy-advanced-find-power-platform" },
    { label: "Classic web client reference", re: /main\.aspx\?|\/_root\/homepage\.aspx/g, fix: "The legacy web client is deprecated; use the Unified Interface.", slug: "legacy-web-client-is-deprecated-power-platform" }
  ];
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  function run() {
    var src = inEl.value;
    if (!src.trim()) { out.innerHTML = ""; return; }
    var hits = [];
    RULES.forEach(function (r) {
      r.re.lastIndex = 0;
      var m = src.match(r.re);
      if (m && m.length) hits.push({ r: r, n: m.length });
    });
    if (!hits.length) { out.innerHTML = '<div class="pj-ok"><span class="pj-ok-i" aria-hidden="true">\u2713</span>' + RR.t("pj_clean") + "</div>"; return; }
    out.innerHTML = '<p class="pj-count">' + RR.t("pj_found").replace("{n}", hits.length) + "</p>" + hits.map(function (h) {
      var link = h.r.slug ? base + "item/" + h.r.slug + "/" : null;
      return '<div class="pj-card"><div class="pj-h"><span class="pj-lbl">' + esc(h.r.label) + '</span><span class="pj-n">' + h.n + "\u00d7</span></div>" +
        '<p class="pj-fix">' + esc(h.r.fix) + "</p>" +
        (link ? '<a class="pj-link" href="' + link + '">' + RR.t("pj_details") + " \u2192</a>" : "") + "</div>";
    }).join("");
  }
  inEl.addEventListener("input", run);
  document.getElementById("pjEx").addEventListener("click", function () {
    inEl.value = "function onLoad(){\n  var name = Xrm.Page.getAttribute('name').getValue();\n  $.ajax({ url: '/XRMServices/2011/OrganizationData.svc/AccountSet' });\n  fetch('/api/data/v8.2/accounts');\n}";
    run();
  });
})();

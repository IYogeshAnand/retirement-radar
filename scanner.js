// Solution Scanner — reads a Dynamics 365 solution .zip in the browser and flags
// use of features Microsoft is retiring. Nothing is uploaded; all work is local.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var today = new Date().toISOString().slice(0, 10);

  // Patterns for retiring/deprecated APIs. `when` is the effect date (or null if undated).
  // `slug` links to the matching Retirement Radar item; `term` is a search fallback.
  var RULES = [
    { id: "xrmpage", label: "Legacy client API: Xrm.Page", re: /\bXrm\.Page\b/g,
      when: null, fix: "Replace with the form context from executionContext.getFormContext().",
      slug: "some-client-apis-are-deprecated-power-platform", term: "client API" },
    { id: "adal", label: "ADAL authentication library", re: /\bADAL\b|adal\.js|ActiveDirectory(Clients)?/g,
      when: null, fix: "Migrate from ADAL to MSAL.",
      slug: "azure-active-directory-authentication-library-adal-fno-platform", term: "ADAL" },
    { id: "odata2011", label: "Legacy OrganizationData (OData 2.0) endpoint", re: /XRMServices\/2011\/OrganizationData\.svc/g,
      when: null, fix: "Move to the Dataverse Web API (/api/data/v9.x).",
      slug: "dataverse-odata-v2-0-service-removal-power-platform", term: "OData" },
    { id: "soap2011", label: "Legacy SOAP 2011 endpoint", re: /XRMServices\/2011\/Organization\.svc/g,
      when: null, fix: "Move to the Dataverse Web API (/api/data/v9.x).",
      slug: "dataverse-odata-v2-0-service-removal-power-platform", term: "SOAP endpoint" },
    { id: "legacygrid", label: "Legacy read-only grid control", re: /forceLegacyGrid|legacyGrid|ReadOnlyGrid/g,
      when: null, fix: "Switch to the modern (Power Apps) grid control.",
      slug: "the-legacy-read-only-grid-in-model-driven-apps-is-deprecated-power-platform", term: "read-only grid" },
    { id: "webapiv8", label: "Old Web API version (v8.x)", re: /\/api\/data\/v8\.\d/g,
      when: null, fix: "Call the current Web API version (/api/data/v9.x).",
      slug: null, term: "Web API" },
    { id: "jquery", label: "jQuery in a web resource", re: /jquery[-.]?\d|jQuery/g,
      when: null, fix: "Microsoft no longer ships jQuery for model-driven apps; bundle your own or remove it.",
      slug: "jquery-2-1-1-was-removed-in-model-driven-apps-power-platform", term: "jQuery" },
    { id: "outlook", label: "Dynamics 365 for Outlook reference", re: /Dynamics 365 for Outlook|CRM for Outlook/g,
      when: null, fix: "Use the Dynamics 365 App for Outlook instead.",
      slug: "dynamic-365-for-outlook-is-deprecated-power-platform", term: "Outlook" },
    { id: "advfind", label: "Legacy Advanced Find", re: /isLegacyAdvancedFind|legacyAdvancedFind/g,
      when: null, fix: "The modern Advanced Find replaces the legacy experience.",
      slug: "deprecation-of-legacy-advanced-find-power-platform", term: "Advanced Find" },
    { id: "classicweb", label: "Classic web client reference", re: /main\.aspx\?|\/_root\/homepage\.aspx/g,
      when: null, fix: "The legacy web client is deprecated; use the Unified Interface.",
      slug: "legacy-web-client-is-deprecated-power-platform", term: "web client" }
  ];

  // Text file types worth scanning inside a solution export.
  var TEXT_EXT = /\.(js|json|xml|xaml|html?|css|webresource|txt|config)$/i;
  var base = (function () {
    var h = document.querySelector(".home-btn");
    return h ? h.getAttribute("href") : "";
  })();

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function linkFor(r) { return r.slug ? base + "item/" + r.slug + "/" : base + "?q=" + encodeURIComponent(r.term); }

  function setStatus(html, cls) { var s = $("scanStatus"); s.className = "scan-status" + (cls ? " " + cls : ""); s.innerHTML = html; }

  function scan(zip) {
    var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir && TEXT_EXT.test(n); });
    if (!names.length) { setStatus("No readable files found in that .zip. Export the <b>unmanaged</b> solution and try again.", "warn"); $("scanOut").innerHTML = ""; return; }
    setStatus("Scanning " + names.length + " files…");
    var findings = []; // {ruleId, label, file, count, when, fix, link}
    var filesSeen = {};
    var pending = names.map(function (n) {
      return zip.files[n].async("string").then(function (text) {
        var short = n.split("/").pop();
        filesSeen[short] = true;
        RULES.forEach(function (r) {
          r.re.lastIndex = 0;
          var m = text.match(r.re);
          if (m && m.length) findings.push({ id: r.id, label: r.label, file: short, count: m.length, fix: r.fix, link: linkFor(r), when: r.when });
        });
      }).catch(function () {});
    });
    Promise.all(pending).then(function () { render(findings, Object.keys(filesSeen).length); });
  }

  function bucket(f) {
    if (!f.when) return { key: "dep", label: "Deprecated \u2014 plan to replace", soon: false };
    var days = (new Date(f.when) - new Date(today)) / 864e5;
    if (days <= 90) return { key: "soon", label: "Due within 90 days", soon: true, hot: true };
    if (days <= 365) return { key: "year", label: "Due within a year", soon: true };
    return { key: "later", label: "Coming later", soon: true };
  }

  function render(findings, fileCount) {
    var out = $("scanOut");
    if (!findings.length) {
      setStatus("\u2713 No retiring APIs found across " + fileCount + " files. Nice and clean.", "ok");
      out.innerHTML = "";
      $("scanDl").hidden = true;
      return;
    }
    // merge identical rule+file
    var groups = {};
    findings.forEach(function (f) {
      var b = bucket(f);
      (groups[b.key] = groups[b.key] || { label: b.label, hot: b.hot, items: [] }).items.push(f);
    });
    var order = ["soon", "year", "later", "dep"];
    var total = findings.length, files = {};
    findings.forEach(function (f) { files[f.file] = 1; });
    setStatus(total + " issue" + (total > 1 ? "s" : "") + " in " + Object.keys(files).length + " file" + (Object.keys(files).length > 1 ? "s" : ""), "found");
    $("scanDl").hidden = false;

    var html = "";
    order.forEach(function (k) {
      var g = groups[k]; if (!g) return;
      html += '<div class="scan-grp' + (k === "soon" ? " urgent" : "") + '">' + (k === "soon" ? "\u26A0 " : "") + esc(g.label) + " (" + g.items.length + ")</div>";
      g.items.forEach(function (f) {
        html += '<div class="scan-f' + (k === "soon" ? " soon" : "") + '">' +
          '<div class="scan-h"><span>' + esc(f.label) + "</span>" + (f.when ? '<span class="scan-tag">Retires ' + esc(f.when) + "</span>" : '<span class="scan-tag">Deprecated</span>') + "</div>" +
          '<div class="scan-meta">Found in <span class="scan-where">' + esc(f.file) + "</span> \u00b7 " + f.count + " use" + (f.count > 1 ? "s" : "") + " \u2014 " + esc(f.fix) +
          ' <a href="' + f.link + '">View the retirement \u2192</a></div></div>';
      });
    });
    out.innerHTML = html;

    // CSV
    var rows = [["Finding", "File", "Uses", "Status", "Fix"]].concat(findings.map(function (f) {
      return [f.label, f.file, f.count, f.when ? "Retires " + f.when : "Deprecated", f.fix];
    }));
    var csv = "\uFEFF" + rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
    $("scanDl").onclick = function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "solution-scan.csv"; a.click();
    };
  }

  function handleFile(file) {
    if (!file) return;
    if (!/\.zip$/i.test(file.name)) { setStatus("Please choose a solution <b>.zip</b> export.", "warn"); return; }
    setStatus("Reading " + esc(file.name) + "…");
    $("scanOut").innerHTML = ""; $("scanDl").hidden = true;
    file.arrayBuffer().then(function (buf) { return JSZip.loadAsync(buf); })
      .then(scan)
      .catch(function () { setStatus("That file could not be read as a .zip.", "warn"); });
  }

  function init() {
    var drop = $("scanDrop"), input = $("scanInput");
    if (!drop) return;
    drop.addEventListener("click", function (e) { if (e.target.tagName !== "A") input.click(); });
    input.addEventListener("change", function () { handleFile(input.files[0]); });
    ["dragover", "dragenter"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { handleFile(e.dataTransfer.files[0]); });
  }
  if (document.readyState !== "loading") init(); else document.addEventListener("DOMContentLoaded", init);
})();

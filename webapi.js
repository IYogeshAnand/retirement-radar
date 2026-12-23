/* Web API Request Builder — builds a Dataverse Web API URL + code snippets. Runs nothing. */
(function () {
  "use strict";
  if (!document.getElementById("waSet")) return;
  var $ = function (id) { return document.getElementById(id); };
  var fields = ["waOrg", "waVer", "waSet", "waSelect", "waFilter", "waOrderby", "waTop", "waExpand"];

  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  function build() {
    var org = $("waOrg").value.trim().replace(/\/+$/, "");
    var ver = $("waVer").value.trim() || "v9.2";
    var set = $("waSet").value.trim();
    var q = [];
    if ($("waSelect").value.trim()) q.push("$select=" + $("waSelect").value.trim().replace(/\s+/g, ""));
    if ($("waExpand").value.trim()) q.push("$expand=" + $("waExpand").value.trim());
    if ($("waFilter").value.trim()) q.push("$filter=" + $("waFilter").value.trim());
    if ($("waOrderby").value.trim()) q.push("$orderby=" + $("waOrderby").value.trim());
    if ($("waTop").value.trim()) q.push("$top=" + $("waTop").value.trim());
    var path = "/api/data/" + ver + "/" + (set || "entityset") + (q.length ? "?" + q.join("&") : "");
    var full = (org || "{org-url}") + path;
    return { path: path, full: full, ver: ver };
  }

  function render() {
    var b = build();
    $("waUrl").textContent = b.full;
    var headers = "Accept: application/json\nOData-MaxVersion: 4.0\nOData-Version: 4.0\nPrefer: odata.include-annotations=\"*\"";
    $("waHeaders").textContent = headers;
    var js = "const res = await fetch(\n  \"" + b.full + "\",\n  { headers: {\n    \"Accept\": \"application/json\",\n    \"OData-MaxVersion\": \"4.0\",\n    \"OData-Version\": \"4.0\",\n    \"Prefer\": \"odata.include-annotations=\\\"*\\\"\"\n  } }\n);\nconst data = await res.json();\nconsole.log(data.value);";
    $("waJs").textContent = js;
    var cs = "var req = new HttpRequestMessage(HttpMethod.Get,\n  \"" + b.full + "\");\nreq.Headers.Add(\"OData-MaxVersion\", \"4.0\");\nreq.Headers.Add(\"OData-Version\", \"4.0\");\nreq.Headers.Add(\"Prefer\", \"odata.include-annotations=\\\"*\\\"\");\nvar res = await httpClient.SendAsync(req);\nvar json = await res.Content.ReadAsStringAsync();";
    $("waCs").textContent = cs;
  }

  fields.forEach(function (id) { $(id).addEventListener("input", render); });
  document.querySelectorAll("[data-wacopy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var t = $(btn.getAttribute("data-wacopy")).textContent;
      navigator.clipboard.writeText(t).then(function () { var o = btn.textContent; btn.textContent = RR.t("r_copied"); setTimeout(function () { btn.textContent = o; }, 1400); });
    });
  });
  $("waEx").addEventListener("click", function () {
    $("waOrg").value = "https://contoso.crm.dynamics.com";
    $("waSet").value = "accounts";
    $("waSelect").value = "name,telephone1,revenue";
    $("waFilter").value = "statecode eq 0 and contains(name,'Contoso')";
    $("waOrderby").value = "name asc";
    $("waTop").value = "50";
    $("waExpand").value = "primarycontactid($select=fullname,emailaddress1)";
    render();
  });
  render();
})();

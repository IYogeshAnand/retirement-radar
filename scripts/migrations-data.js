// Migration playbooks — curated, developer fact-checked. Each renders a static /migrate/<slug>/ page.
module.exports = [
  {
    slug: "xrm-page-to-form-context",
    title: "Migrate from Xrm.Page to form context",
    short: "Xrm.Page \u2192 form context",
    area: "Client API (JavaScript)",
    kind: "Deprecation",
    summary: "The global Xrm.Page object is deprecated. Move your form scripts to the form context you get from the execution context.",
    status: "Xrm.Page still works today for backward compatibility and isn't being removed immediately \u2014 but it's deprecated, and Microsoft recommends moving off it for any code targeting version 9.0 or later.",
    moveTo: "Get the form context from the execution context passed into your handler, and use it everywhere you used Xrm.Page:",
    moveToCode: "var formContext = executionContext.getFormContext();",
    steps: [
      "In the form properties, open your event handler (OnLoad, OnChange, OnSave\u2026) and tick \u201CPass execution context as first parameter\u201D.",
      "Add executionContext as the first parameter of your handler function.",
      "At the top of the function, get the form context: var formContext = executionContext.getFormContext();",
      "Replace every Xrm.Page reference with formContext (getAttribute, getControl, data, ui, and so on).",
      "For global context, use Xrm.Utility.getGlobalContext() instead of Xrm.Page.context.",
      "Publish and test on the form \u2014 and on an editable grid too, if the same handler runs there."
    ],
    before: "function displayName() {\n  var firstName = Xrm.Page.getAttribute(\"firstname\").getValue();\n  var lastName  = Xrm.Page.getAttribute(\"lastname\").getValue();\n  console.log(firstName + \" \" + lastName);\n}",
    after: "function displayName(executionContext) {\n  var formContext = executionContext.getFormContext();\n  var firstName = formContext.getAttribute(\"firstname\").getValue();\n  var lastName  = formContext.getAttribute(\"lastname\").getValue();\n  console.log(firstName + \" \" + lastName);\n}",
    gotchas: [
      "A form context is only valid during the event where it's passed \u2014 don't cache it in a global variable and reuse it later.",
      "In standalone HTML web resources, parent.Xrm.Page still works and is the only way to reach the form context there \u2014 leave those as-is.",
      "Ribbon / command bar actions get the context differently from form scripts \u2014 pass PrimaryControl as a CRM parameter and use it as the form context.",
      "Using form context (not Xrm.Page) lets one handler work on either a form or an editable grid."
    ],
    links: [
      { t: "Client API form context (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/model-driven-apps/clientapi/clientapi-form-context" },
      { t: "Client API Deprecations (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/model-driven-apps/clientapi/client-scripting-deprecations" }
    ],
    checkTool: { t: "Check your own code with the JS Deprecation Checker", href: "jscheck/" }
  },

  {
    slug: "odata-v2-to-web-api",
    title: "Migrate from the OData v2.0 endpoint to the Dataverse Web API",
    short: "OData v2.0 \u2192 Web API",
    area: "Server / integration",
    kind: "Removal",
    summary: "The old Organization Data Service (OData v2.0, the 2011 REST endpoint) was deprecated with v8.0 and has been removed. Move to the Dataverse Web API (OData v4.0).",
    status: "The Organization Data Service (/XRMServices/2011/OrganizationData.svc) was deprecated with Dynamics 365 Customer Engagement v8.0, and its removal date was April 30, 2023. Any code still calling it must move to the Web API.",
    moveTo: "Call the Dataverse Web API (OData v4.0) at /api/data/v9.x instead of the OrganizationData.svc endpoint:",
    moveToCode: "GET [org]/api/data/v9.2/accounts?$select=name,telephone1",
    steps: [
      "Find every call to /XRMServices/2011/OrganizationData.svc (search web resources, integrations and scripts).",
      "Re-point the base URL to /api/data/v9.x.",
      "Switch to OData v4.0 query syntax ($select, $filter, $expand, $orderby, $top) \u2014 note it differs from the old v2.0 syntax.",
      "Pluralize entity set names (account \u2192 accounts) and use logical names.",
      "Update create/update calls to Web API POST/PATCH with JSON payloads.",
      "Test reads, writes, and any $expand navigation."
    ],
    before: "GET [org]/XRMServices/2011/OrganizationData.svc/AccountSet?$select=Name",
    after: "GET [org]/api/data/v9.2/accounts?$select=name",
    gotchas: [
      "The Web API uses OData v4.0 \u2014 query options, payload shapes and lookups (@odata.bind) differ from the old v2.0 service.",
      "This is separate from the SOAP 2011 endpoint, which has its own (still-pending) timeline.",
      "Use the Power Apps Checker rule avoid-crm2011-service-odata to find offending code."
    ],
    links: [
      { t: "Do not use the OData v2.0 endpoint (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/model-driven-apps/best-practices/business-logic/do-not-use-odata-v2-endpoint" },
      { t: "Use the Dataverse Web API (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/data-platform/webapi/overview" }
    ],
    checkTool: { t: "Build your Web API request with the Request Builder", href: "webapi/" }
  },

  {
    slug: "soap-2011-endpoint-to-web-api",
    title: "Move off the Dynamics CRM 2011 SOAP endpoint",
    short: "SOAP 2011 \u2192 Web API",
    area: "Server / integration",
    kind: "Deprecation",
    summary: "The 2011 SOAP endpoint (Organization.svc) is deprecated in favour of the Web API. No removal date is announced yet, but new work should use the Web API or the current SDK.",
    status: "The CRM 2011 endpoint (/XRMServices/2011/Organization.svc), also called the SOAP endpoint, was deprecated with the 8.1.0 release. Microsoft hasn't announced a removal date, but recommends the Web API for anything new.",
    moveTo: "For client-side and cross-platform code, call the Web API. For server-side .NET, keep using the current SDK (ServiceClient), which Microsoft maintains.",
    moveToCode: "",
    steps: [
      "Inventory code that targets /XRMServices/2011/Organization.svc directly.",
      "For web resources, form scripts and non-.NET callers, move to the Web API (/api/data/v9.x).",
      "For plug-ins and custom workflow activities, keep linking to the supported SDK assemblies \u2014 those are not the 2011 endpoint and remain supported.",
      "For external .NET apps, use Microsoft.PowerPlatform.Dataverse.Client (ServiceClient) rather than hand-rolled 2011 SOAP calls.",
      "Test IOrganizationService-style operations against their Web API equivalents."
    ],
    gotchas: [
      "Plug-in and workflow assemblies that use the SDK IOrganizationService are fine \u2014 the deprecation is about directly targeting the 2011 web-service endpoint.",
      "Use the Power Apps Checker rule avoid-2011-api to spot the 2011 object model.",
      "No removal date is published, but don't start new work on this endpoint."
    ],
    links: [
      { t: "CRM 2011 endpoint deprecation (Microsoft Learn)", u: "https://learn.microsoft.com/previous-versions/dynamicscrm-2016/developers-guide/dn281891(v=crm.8)" },
      { t: "Use the Dataverse Web API (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/data-platform/webapi/overview" }
    ],
    checkTool: { t: "Convert FetchXML to Web API with the Query Converter", href: "convert/" }
  },

  {
    slug: "adal-to-msal",
    title: "Migrate authentication from ADAL to MSAL",
    short: "ADAL \u2192 MSAL",
    area: "Authentication (Azure / Entra ID)",
    kind: "Deprecation",
    summary: "ADAL is deprecated and no longer gets new features or security fixes. Move your Dataverse/Dynamics 365 authentication to MSAL.",
    status: "The Azure Active Directory Authentication Library (ADAL) is deprecated \u2014 no new features and no security fixes. Existing apps keep working, but Microsoft strongly recommends moving to MSAL. For the Dataverse .NET SDK, Microsoft support for ADAL (via CrmServiceClient) ended in December 2022.",
    moveTo: "For server-side .NET, switch from CrmServiceClient (ADAL) to ServiceClient (MSAL) in the Microsoft.PowerPlatform.Dataverse.Client package. For other stacks, use the MSAL library for your platform.",
    moveToCode: "var service = new ServiceClient(\n  \"AuthType=OAuth;Url=https://org.crm.dynamics.com;ClientId=...;...\");",
    steps: [
      "Identify apps still using ADAL (adal / adal-node / Microsoft.IdentityModel.Clients.ActiveDirectory, or CrmServiceClient).",
      "Add the Microsoft.PowerPlatform.Dataverse.Client NuGet package.",
      "Replace CrmServiceClient with ServiceClient (namespace Microsoft.PowerPlatform.Dataverse.Client).",
      "Update connection strings / auth flows to the MSAL style for your scenario (client credentials, interactive, etc.).",
      "Check for transitive ADAL dependencies pulled in by other SDKs and update those too.",
      "Test token acquisition and renewal end to end."
    ],
    gotchas: [
      "ADAL can be a transitive dependency \u2014 you may consume it without referencing it directly; check your dependency tree.",
      "The new ServiceClient targets .NET Core as well as .NET Framework, so it's also your path to cross-platform.",
      "MSAL adds token cache, throttling and token-protection benefits ADAL never had."
    ],
    links: [
      { t: "Migrate applications from ADAL to MSAL (Microsoft Learn)", u: "https://learn.microsoft.com/entra/identity-platform/msal-migration" },
      { t: "Dataverse SDK client transition (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/data-platform/sdk-client-transition" }
    ]
  },

  {
    slug: "tls-10-11-to-tls-12",
    title: "Move clients and integrations to TLS 1.2",
    short: "TLS 1.0/1.1 \u2192 TLS 1.2",
    area: "Security / integration",
    kind: "Removal",
    summary: "Dataverse and Dynamics 365 online require TLS 1.2 or higher. Any client or integration still negotiating TLS 1.0 or 1.1 will fail to connect.",
    status: "Microsoft online services, including Dataverse / Dynamics 365, require TLS 1.2 or higher. TLS 1.0 and 1.1 are no longer accepted, so older clients that can't negotiate TLS 1.2 stop connecting.",
    moveTo: "Make sure every client negotiates TLS 1.2. In .NET Framework apps, target 4.7+ (which defaults to the OS protocols) or set the protocol explicitly before connecting:",
    moveToCode: "System.Net.ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;",
    steps: [
      "Inventory integrations, plug-ins' outbound calls, scripts and services that connect to Dynamics 365 / Dataverse.",
      "For .NET Framework, retarget to 4.7 or later so the OS chooses TLS 1.2, or set ServicePointManager.SecurityProtocol to include Tls12.",
      "Ensure the OS and .NET have strong-crypto / TLS 1.2 enabled on the servers running your code.",
      "Update any old libraries or runtimes that hard-code TLS 1.0/1.1.",
      "Test the connection from each environment that talks to Dataverse."
    ],
    gotchas: [
      "Prefer retargeting the framework over hard-coding the protocol \u2014 hard-coding can block future TLS versions.",
      "Browsers and the platform already use TLS 1.2+; this mostly affects older server-side or desktop integrations.",
      "Check scheduled tasks and service accounts \u2014 they're easy to miss."
    ],
    links: [
      { t: "Transport Layer Security (TLS) best practices with .NET (Microsoft Learn)", u: "https://learn.microsoft.com/dotnet/framework/network-programming/tls" }
    ]
  },

  {
    slug: "legacy-grid-to-power-apps-grid",
    title: "Move subgrids and views to the Power Apps grid control",
    short: "Legacy grid \u2192 Power Apps grid",
    area: "Model-driven apps (maker)",
    kind: "Deprecation",
    summary: "The legacy read-only grid, the Power Apps Read-Only Grid and the Editable Grid controls are deprecated. Use the single Power Apps grid control for both read-only and editable grids.",
    status: "The Editable Grid control and the Power Apps Read-Only Grid control were deprecated in March 2026 (the older legacy read-only grid is deprecated too). They keep working with critical security fixes only \u2014 no new features. The Power Apps grid control replaces all of them.",
    moveTo: "Switch the grid control for your tables, views and subgrids to the Power Apps grid control, which can be configured read-only or editable per grid.",
    moveToCode: "",
    steps: [
      "Identify apps, views and subgrids using the Editable Grid or Power Apps Read-Only Grid controls.",
      "On the table (or the subgrid on the form), open the Controls tab.",
      "Add the Power Apps grid control and set it as the control for the clients you need.",
      "For grids that must stay read-only, configure the Power Apps grid control's read-only property instead of using the old read-only control.",
      "Save and publish, then test sorting, filtering, the jump bar and (if used) in-line editing."
    ],
    gotchas: [
      "The Power Apps grid control does both read-only and editable in one control \u2014 you no longer need separate controls.",
      "Existing apps keep working for now, but only get security fixes \u2014 plan the move rather than waiting for removal.",
      "Check client API grid events (OnChange, OnRecordSelect, OnSave) still behave as expected after switching."
    ],
    links: [
      { t: "The Power Apps grid control (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/maker/model-driven-apps/the-power-apps-grid-control" },
      { t: "Important changes coming in Power Platform (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/important-changes-coming" }
    ]
  },

  {
    slug: "jquery-211-removed",
    title: "Remove the dependency on jQuery 2.1.1 in model-driven apps",
    short: "jQuery 2.1.1 removed",
    area: "Model-driven apps (web resources)",
    kind: "Removal",
    summary: "As a security update, Microsoft removed the built-in jQuery 2.1.1 from model-driven apps. Update hardcoded links or bundle your own jQuery.",
    status: "Microsoft removed the system jQuery 2.1.1 (/_static/_common/scripts/jquery-2.1.1.min.js) from model-driven apps as a security update, upgrading the platform to a newer version. Web resources that hardcoded the 2.1.1 path break.",
    moveTo: "Stop relying on the platform's jQuery file. Either update hardcoded references to the newer version, or (best) bundle your own jQuery as a web resource.",
    moveToCode: "",
    steps: [
      "Search your web resources for hardcoded references to jquery-2.1.1.min.js.",
      "Preferably, upload your own jQuery as a script web resource and reference that \u2014 so you control the version.",
      "If you must use the platform file, point to the current version path instead of 2.1.1.",
      "Re-test any scripts or HTML web resources that used jQuery selectors/plugins.",
      "Remove jQuery entirely where plain DOM / modern JS will do."
    ],
    before: "<script src=\"/_static/_common/scripts/jquery-2.1.1.min.js\"></script>",
    after: "<script src=\"../WebResources/new_jquery_3_6_0\"></script>",
    gotchas: [
      "Relying on an undocumented platform file was never supported \u2014 bundling your own jQuery avoids this class of break for good.",
      "Microsoft temporarily restored 2.1.1 once before removing it \u2014 don't count on another reprieve.",
      "Watch for plugins that assume an old jQuery API."
    ],
    links: [
      { t: "jQuery 2.1.1 was removed in model-driven apps (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/important-changes-coming" }
    ],
    checkTool: { t: "Scan your web resources with the JS Deprecation Checker", href: "jscheck/" }
  },

  {
    slug: "dynamics-365-for-outlook-to-app-for-outlook",
    title: "Move from Dynamics 365 for Outlook to App for Outlook",
    short: "D365 for Outlook \u2192 App for Outlook",
    area: "Customer Engagement (apps)",
    kind: "Deprecation",
    summary: "The legacy Dynamics 365 for Outlook COM add-in is deprecated. Use the modern, server-side Dynamics 365 App for Outlook instead.",
    status: "Dynamics 365 for Outlook (the heavy COM add-in, sometimes called the Outlook client) is deprecated. The replacement is Dynamics 365 App for Outlook, which runs on server-side synchronization and works across Outlook on the web, desktop and mobile.",
    moveTo: "Deploy Dynamics 365 App for Outlook and switch users to it. It needs server-side synchronization configured for mailboxes.",
    moveToCode: "",
    steps: [
      "Configure server-side synchronization for your mailboxes (incoming/outgoing/ACT).",
      "Enable and deploy Dynamics 365 App for Outlook to the required users/security roles.",
      "Verify tracking, set-regarding and the contextual pane work for your users.",
      "Uninstall the old Dynamics 365 for Outlook add-in from client machines.",
      "Update any user documentation / training that referenced the old add-in."
    ],
    gotchas: [
      "App for Outlook relies on server-side sync \u2014 get that healthy first, or tracking won't work.",
      "Feature parity isn't 1:1 with the old add-in; validate the scenarios your users depend on.",
      "Offline capability differs from the legacy add-in."
    ],
    links: [
      { t: "Dynamics 365 App for Outlook (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/user/app-for-outlook" },
      { t: "Important changes coming in Power Platform (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/important-changes-coming" }
    ]
  },

  {
    slug: "legacy-advanced-find-to-modern",
    title: "Move users to modern Advanced Find",
    short: "Legacy Advanced Find \u2192 modern",
    area: "Model-driven apps (users)",
    kind: "Deprecation",
    summary: "The legacy Advanced Find experience is deprecated. The modern search and filter experience replaces it across model-driven apps.",
    status: "The legacy Advanced Find (the separate pop-up window) is deprecated. Model-driven apps now use the modern Advanced Find \u2014 search, column filters and the modern filter editor built into the app.",
    moveTo: "Use the modern filtering and the modern Advanced Find built into the grid and the search experience. No separate pop-up window is needed.",
    moveToCode: "",
    steps: [
      "Show users the modern Advanced Find entry point (Edit filters / Advanced filter on views).",
      "Recreate any saved views they relied on using the modern filter editor.",
      "Confirm complex queries (across related tables) can be built with modern filters, or move them to a saved view / personal view.",
      "Update training and internal docs that reference the old pop-up Advanced Find."
    ],
    gotchas: [
      "Very complex cross-table queries may be easier to express as a saved system view \u2014 build those with a maker rather than end users.",
      "Personal views created in the legacy experience still work; it's the editing UI that changes.",
      "The modern experience is per-app \u2014 confirm it's enabled where your users work."
    ],
    links: [
      { t: "Important changes coming in Power Platform (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/important-changes-coming" }
    ]
  },

  {
    slug: "legacy-web-client-to-unified-interface",
    title: "Move apps from the legacy web client to Unified Interface",
    short: "Legacy web client \u2192 Unified Interface",
    area: "Model-driven apps (platform)",
    kind: "Removal",
    summary: "The legacy web client is removed. All model-driven apps run on Unified Interface, which is responsive and accessible.",
    status: "The legacy web client (the old main.aspx experience) is deprecated and removed \u2014 model-driven apps run only on Unified Interface. Unified Interface is responsive, accessible and consistent across web, tablet and phone.",
    moveTo: "Run your apps on Unified Interface. Rework any customization that assumed the legacy web client's DOM, URLs or classic-only controls.",
    moveToCode: "",
    steps: [
      "Confirm your apps are Unified Interface apps (they are, by default, on current environments).",
      "Review JavaScript and HTML web resources for assumptions about the legacy DOM, window layout or main.aspx URLs.",
      "Replace classic-only controls and dialogs with Unified Interface equivalents (e.g. modern dialogs via Xrm.Navigation).",
      "Re-test ribbon/command bar customizations, which render differently on Unified Interface.",
      "Validate accessibility and responsive behaviour on tablet/phone."
    ],
    gotchas: [
      "Don't rely on parent.window / DOM structure from the legacy client \u2014 use the supported Client API instead.",
      "Classic dialogs and some legacy navigation patterns don't exist on Unified Interface.",
      "URL-addressable forms changed \u2014 update any hardcoded main.aspx links."
    ],
    links: [
      { t: "About Unified Interface (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/admin/about-unified-interface" },
      { t: "Important changes coming in Power Platform (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/important-changes-coming" }
    ],
    checkTool: { t: "Scan your JavaScript with the JS Deprecation Checker", href: "jscheck/" }
  },

  {
    slug: "web-api-v8-to-v9",
    title: "Update Web API calls from v8.x to v9.x",
    short: "Web API v8.x \u2192 v9.x",
    area: "Server / integration",
    kind: "Change",
    summary: "Calls that pin the Web API to an old /api/data/v8.x path should move to the current v9.x version.",
    status: "The Dataverse Web API is versioned in the URL (/api/data/v9.x). Code that still targets an old v8.x path should move to the current v9.x to stay on a supported version and get the latest capabilities.",
    moveTo: "Change the version segment of the Web API URL from v8.x to the current v9.x. The rest of your OData query usually stays the same.",
    moveToCode: "GET [org]/api/data/v9.2/accounts?$select=name",
    steps: [
      "Search integrations, web resources and scripts for /api/data/v8.",
      "Replace the version segment with the current v9.x (for example v9.2).",
      "Review any calls that depend on version-specific behaviour or newer functions only available in v9.x.",
      "Test reads, writes, actions and functions against the new version.",
      "Centralize the version in config so future bumps are one change."
    ],
    before: "GET [org]/api/data/v8.2/accounts?$select=name",
    after: "GET [org]/api/data/v9.2/accounts?$select=name",
    gotchas: [
      "Most query syntax is unchanged \u2014 it's the version segment that matters.",
      "Some newer actions/functions exist only from v9.x onward.",
      "Keep the version in one place so you don't hunt it down across the codebase next time."
    ],
    links: [
      { t: "Use the Dataverse Web API (Microsoft Learn)", u: "https://learn.microsoft.com/power-apps/developer/data-platform/webapi/overview" }
    ],
    checkTool: { t: "Build a v9.x request with the Web API Request Builder", href: "webapi/" }
  },

  {
    slug: "dataverse-for-teams-environments",
    title: "Migrate off Dataverse for Teams environments",
    short: "Dataverse for Teams environments",
    area: "Power Platform (admin)",
    kind: "Retirement",
    summary: "Dataverse for Teams environments are being retired. Move apps, flows and agents to a standard Dataverse environment before the deadlines.",
    status: "Microsoft Dataverse for Teams environments are deprecated and retire in phases: you can't create new ones since November 15, 2026; environments not upgraded to Dataverse are suspended on September 15, 2027; and decommissioned (apps, flows, agents and data removed) on October 30, 2027.",
    moveTo: "Upgrade each Dataverse for Teams environment to a standard Dataverse environment, or rebuild its apps/flows in a Dataverse environment and re-add them to Teams, before the dates above.",
    moveToCode: "",
    steps: [
      "In the Power Platform admin center, go to Environments and filter where Type is Microsoft Teams to list your Dataverse for Teams environments.",
      "Use the Last activity column to see which are still in use and who owns them.",
      "For each one worth keeping, upgrade it to Dataverse, or rebuild its apps, flows and agents in a Dataverse environment and add them back to Teams.",
      "Validate the migrated apps/flows and permissions.",
      "Complete upgrades well before September 15, 2027 (suspension) \u2014 don't wait for the October 30, 2027 decommission."
    ],
    gotchas: [
      "Each Dataverse for Teams environment is named after its team \u2014 that's how you'll recognize them in the admin center.",
      "After suspension (Sep 15, 2027) the apps, flows, agents and data are no longer available even though the environment still briefly exists.",
      "This is an environment-lifecycle retirement, not just one feature \u2014 anything stored in those environments is affected."
    ],
    links: [
      { t: "Important changes coming in Power Platform (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/important-changes-coming" },
      { t: "About the Dataverse for Teams environment (Microsoft Learn)", u: "https://learn.microsoft.com/power-platform/admin/about-teams-environment" }
    ],
    checkTool: { t: "See everything retiring for your apps", href: "affected/" }
  }
];

#!/usr/bin/env node
/* BM simulator — a small fake Salesforce B2C Commerce Business Manager for
   developing and testing the extension without a real instance.

   It is NOT a copy of Business Manager. It reproduces the parts the extension
   depends on (see docs/bm-notes.md): host names per instance type, the
   /on/demandware.store/Sites-Site/ URL shape, csrf_token in links, the hidden
   first frame of the Cosmos UI (<ccbm class="is-loading">), classic table
   screens, redirect-only pages, script apps that render late in #bm-root,
   storefront pages on the same host, Page Designer's canvas frame, site and
   instance time zones, dates in lists and forms, personal data in lists, risky
   buttons, and the 15-minute idle logout.

   Node built-ins only. HTTPS with a self-signed certificate made by openssl on
   first run (the extension only matches https://). Map the hosts in data.js
   to 127.0.0.1 in the browser: dev/launch.js does that for you.

     node dev/simulator/server.js            # https://127.0.0.1:8443
     PORT=9443 SIM_IDLE_MIN=2 node dev/simulator/server.js
*/
"use strict";
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { HOSTS, freshState } = require("./data");

const PORT = +process.env.PORT || 8443;
const IDLE_MS = (+process.env.SIM_IDLE_MIN || 15) * 60 * 1000;
const RELEASE = "26.12";
const BM = "/on/demandware.store/Sites-Site/default/";
const STATIC = "/on/demandware.static/Sites-Site/-/default/sim/";
const ASSETS = path.join(__dirname, "assets");

/* ---------- certificate ---------- */
function certs() {
  const dir = path.join(__dirname, ".certs");
  const key = path.join(dir, "key.pem"), cert = path.join(dir, "cert.pem");
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert,
      "-days", "365", "-subj", "/CN=bm-simulator"], { stdio: "ignore" });
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

/* ---------- state ---------- */
const states = {};      // host -> data
const sessions = {};    // sid -> { host, lastSeen, csrf, site, ui }
const stateFor = (host) => states[host] || (states[host] = freshState());

/* ---------- helpers ---------- */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ZONES = (() => { try { return Intl.supportedValuesOf("timeZone"); } catch (e) { return ["Etc/UTC", "America/New_York", "Europe/Berlin", "Asia/Tokyo"]; } })();
if (ZONES.indexOf("Etc/UTC") < 0) ZONES.unshift("Etc/UTC");

function offsetLabel(tz, d = new Date()) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(d);
  const n = (p.find((x) => x.type === "timeZoneName") || {}).value || "GMT";
  return n === "GMT" ? "GMT+00:00" : n;
}
// "2026-12-24T09:00" -> "12/24/2026 9:00 AM" (wall-clock, BM's US display)
function showWall(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || "");
  if (!m) return "";
  let h = +m[4]; const ap = h < 12 ? "AM" : "PM"; h = h % 12 || 12;
  return `${+m[2]}/${+m[3]}/${m[1]} ${h}:${m[5]} ${ap}`;
}
const datePart = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${m[2]}/${m[3]}/${m[1]}` : ""; };
const timePart = (iso) => showWall(iso).split(" ").slice(1).join(" ");
function parseShown(date, time) {
  const d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((date || "").trim());
  const t = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec((time || "0:00").trim());
  if (!d || !t) return null;
  let h = +t[1] % 12; if (t[3] && /pm/i.test(t[3])) h += 12; if (!t[3]) h = +t[1];
  const pad = (n) => String(n).padStart(2, "0");
  return `${d[3]}-${pad(d[1])}-${pad(d[2])}T${pad(h)}:${t[2]}`;
}
function nowIn(tz) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "numeric", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date());
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || "").split(";").forEach((p) => { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function readBody(req) {
  return new Promise((res) => {
    let b = ""; req.on("data", (c) => { b += c; if (b.length > 1e6) req.destroy(); });
    req.on("end", () => res(Object.fromEntries(new URLSearchParams(b))));
  });
}

/* ---------- page chrome ---------- */
const MENU = [
  ["Merchant Tools", [
    ["Products", "ViewProductList-List"],
    ["Content Assets", "ViewLibraryContentList-List"],
    ["Campaigns", "ViewCampaignList-List"],
    ["Promotions", "ViewPromotion-Edit", { PromotionID: "holiday-2026" }],
    ["Customers", "ViewCustomerList-List"],
    ["Customer Groups", "ViewCustomerGroups-Start"],
    ["Orders", "ViewOrderList-List"],
    ["Page Designer", "PageDesigner-Edit"]
  ]],
  ["Administration", [
    ["Manage Sites", "ViewSiteList-List"],
    ["Global Preferences", "ViewGlobalPreferences-Show"],
    ["Jobs", "ViewJobList-List"],
    ["Replication", "ViewReplication-List"],
    ["Code Deployment", "ViewCodeDeployment-List"],
    ["Static Cache", "ViewCacheInvalidation-Show"]
  ]]
];

function ctxOf(req, sess) {
  const host = (req.headers.host || "").split(":")[0];
  const info = HOSTS[host] || { type: "Sandbox", realm: "local" };
  const st = stateFor(host);
  const site = st.sites.find((s) => s.id === (sess && sess.site)) || st.sites[0];
  const url = (pipe, params) => {
    const q = new URLSearchParams(params || {});
    if (sess) q.set("csrf_token", sess.csrf);
    return BM + pipe + "?" + q.toString();
  };
  return { host, info, st, site, sess, url, ui: (sess && sess.ui) || "cosmos" };
}

function menuHTML(c, cls) {
  return MENU.map(([group, items]) => `<div class="${cls}-group"><div class="${cls}-head slds-text-heading_label">${esc(group)}</div>` +
    items.map(([label, pipe, params]) => `<a class="${cls}__item ${cls}-item" href="${esc(c.url(pipe, params))}">${esc(label)}</a>`).join("") + "</div>").join("");
}
function siteSelect(c) {
  return `<select class="sim-site-select" aria-label="Site" onchange="location.href=this.value">` +
    c.st.sites.map((s) => `<option value="${esc(c.url("ViewSiteSelect-Select", { SiteID: s.id }))}"${s.id === c.site.id ? " selected" : ""}>${esc(s.name)}</option>`).join("") + "</select>";
}
function footer(c) {
  return `Version ${RELEASE} | Mode: ${esc(c.info.type)} · Instance time ${esc(nowIn(c.st.instanceTz))} (${esc(c.st.instanceTz)})`;
}

function page(c, title, body, opts = {}) {
  const head = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)} | Business Manager</title>
<link rel="icon" href="${STATIC}favicon.svg">
<link rel="stylesheet" href="${STATIC}${c.ui === "classic" ? "classic" : "cosmos"}.css">${opts.head || ""}</head>`;
  const uiLink = `<a href="${esc(c.url("ViewUserPreferences-SetUI", { ui: c.ui === "classic" ? "cosmos" : "classic" }))}">${c.ui === "classic" ? "New UI" : "Classic UI"}</a>`;
  const logout = `<a href="${esc(c.url("ViewApplication-Logout"))}">Log out</a>`;
  if (c.ui === "classic") {
    return head + `<body class="sim-classic">
<table class="top_bar" width="100%" cellspacing="0"><tr>
<td class="top_bar_left"><b>Business Manager</b></td><td>Site: ${siteSelect(c)}</td>
<td class="top_bar_right">admin · ${uiLink} · ${logout}</td></tr></table>
<table width="100%" cellspacing="0" class="main_table"><tr>
<td class="menu" valign="top" width="190"><a class="menu_item" href="${esc(c.url("ViewApplication-DisplayWelcomePage"))}">Home</a>${menuHTML(c, "menu")}</td>
<td id="bm_content_column" valign="top"><h1 class="overview_title">${esc(title)}</h1>${body}</td></tr></table>
<div class="copyright">${footer(c)}</div>
<script src="${STATIC}sim.js"></script></body></html>`;
  }
  return head + `<body class="ldsbm">
<ccbm class="is-loading">
<div class="ldsbm-bg-surface-container-3 sim-header"><div class="slds-global-header">
  <div class="slds-global-header__item sim-brand"><a href="${esc(c.url("ViewApplication-DisplayWelcomePage"))}">Business Manager</a></div>
  <div class="slds-global-header__item sim-site">${siteSelect(c)}</div>
  <div class="slds-global-header__item sim-search"><input type="search" class="slds-input" placeholder="Search Business Manager" aria-label="Search"></div>
  <div class="slds-global-header__item sim-user">admin · ${uiLink} · ${logout}</div>
</div></div>
<div class="sim-body">
  <div class="cc-utility-bar" role="toolbar" aria-label="Apps">
    <a class="cc-utility-bar__action cc-utility-bar__action_active" href="${esc(c.url("ViewApplication-DisplayWelcomePage"))}" title="Home"><span>⌂</span></a>
    <a class="cc-utility-bar__action" href="${esc(c.url("ViewProductList-List"))}" title="Merchant Tools"><span>▦</span></a>
    <a class="cc-utility-bar__action" href="${esc(c.url("ViewGlobalPreferences-Show"))}" title="Administration"><span>⚙</span></a>
  </div>
  <nav class="uda-leftside" aria-label="Menu">${menuHTML(c, "slds-tree")}</nav>
  <main class="ldsbm-content slds-brand-band">
    <div class="slds-page-header"><h1 class="slds-page-header__title">${esc(title)}</h1></div>
    ${body}
    <footer class="sim-footer">${footer(c)}</footer>
  </main>
</div>
</ccbm>
<script src="${STATIC}sim.js"></script></body></html>`;
}

const card = (title, inner) => `<article class="slds-card"><div class="slds-card__header"><h2 class="slds-card__header-title">${esc(title)}</h2></div><div class="slds-card__body">${inner}</div></article>`;
const table = (heads, rows) => `<table class="infobox w" cellspacing="0" width="100%"><tr>${heads.map((x) => `<td class="table_header">${esc(x)}</td>`).join("")}</tr>` +
  rows.map((r) => `<tr>${r.map((x) => `<td class="table_detail">${x}</td>`).join("")}</tr>`).join("") + "</table>";
const tzSelect = (name, value) => `<select name="${esc(name)}" class="dropdown">` +
  ZONES.map((z) => `<option value="${esc(z)}"${z === value ? " selected" : ""}>(${esc(offsetLabel(z))}) ${esc(z)}</option>`).join("") + "</select>";
const danger = (label, confirmText) => `<button type="submit" name="${esc(label.toLowerCase().replace(/\W+/g, ""))}" class="button slds-button slds-button_destructive" onclick="return confirm(${esc(JSON.stringify(confirmText))})">${esc(label)}</button>`;

/* ---------- screens ---------- */
const screens = {
  "ViewApplication-DisplayWelcomePage": (c) => page(c, "Welcome", `
    <div class="sim-banner whats-new" role="note"><b>What's new in ${RELEASE}</b> Unified header search, workspaces and a collapsible menu. <a href="#">Learn more</a></div>
    <div class="sim-tiles">
      ${card("Merchant Tools", "Products, content, campaigns, customers and orders for " + esc(c.site.name) + ".")}
      ${card("Administration", "Sites, preferences, jobs, replication and code.")}
      ${card("Merchant Agent", "Ask questions about your store in plain language. <button type='button' class='slds-button slds-button_brand'>Try it</button>")}
    </div>
    ${card("Simulator map", `<p>This is the BM simulator (${esc(c.info.type)}, ${esc(c.host)}). Every screen:</p>
      <ul class="sim-map">${MENU.map(([, items]) => items.map(([l, p, q]) => `<li><a href="${esc(c.url(p, q))}">${esc(l)}</a></li>`).join("")).join("")}
      <li><a href="/s/RefArch/home">Storefront (RefArch)</a></li></ul>`)}`),

  "ViewSiteSelect-Select": (c, q, res) => { c.sess.site = q.get("SiteID") || c.sess.site; return redirect(res, c.url("ViewApplication-DisplayWelcomePage")); },
  "ViewUserPreferences-SetUI": (c, q, res) => { c.sess.ui = q.get("ui") === "classic" ? "classic" : "cosmos"; return redirect(res, c.url("ViewApplication-DisplayWelcomePage")); },

  "ViewProductList-List": (c, q) => {
    const term = (q.get("SearchTerm") || "").toLowerCase();
    const rows = c.st.products.filter((p) => !term || (p.id + " " + p.name).toLowerCase().includes(term))
      .map((p) => [`<a href="${esc(c.url("ViewProduct-Edit", { ProductID: p.id }))}">${esc(p.id)}</a>`, esc(p.name), p.online ? "Yes" : "No", esc(p.price)]);
    return page(c, "Products", `
      <form method="get" class="sim-search-form"><input type="hidden" name="csrf_token" value="${esc(c.sess.csrf)}">
      <input type="text" name="SearchTerm" value="${esc(q.get("SearchTerm") || "")}" placeholder="ID or name" class="inputfield_en"> <button type="submit" class="button">Find</button></form>
      ${table(["ID", "Name", "Online", "Price"], rows)}`);
  },
  "ViewProduct-Edit": (c, q) => {
    const p = c.st.products.find((x) => x.id === q.get("ProductID")) || c.st.products[0];
    return page(c, "Product " + p.id, `
      <form method="post" action="${esc(c.url("ViewProduct-Save", { ProductID: p.id }))}" class="sim-form">
      <table class="infobox" cellspacing="0">
        <tr><td class="fielditem2">Name</td><td><input type="text" name="name" value="${esc(p.name)}" class="inputfield_en"></td></tr>
        <tr><td class="fielditem2">Price</td><td><input type="text" name="price" value="${esc(p.price)}" class="inputfield_en"></td></tr>
        <tr><td class="fielditem2">Swatch colour</td><td><input type="text" name="color" value="${esc(p.color)}" class="inputfield_en"></td></tr>
        <tr><td class="fielditem2">Online</td><td><input type="checkbox" name="online"${p.online ? " checked" : ""}></td></tr>
      </table>
      <div class="sim-actions"><button type="submit" name="apply" class="button slds-button slds-button_brand">Apply</button>
      <button type="reset" class="button">Reset</button>
      ${danger("Delete", "Do you really want to delete this product?")}</div></form>`);
  },

  "ViewLibraryContentList-List": (c) => page(c, "Content Assets", table(["ID", "Name"],
    Object.keys(c.st.content).map((id) => [`<a href="${esc(c.url("ViewContentAsset-Edit", { ContentID: id }))}">${esc(id)}</a>`, esc(c.st.content[id].name)]))),
  "ViewContentAsset-Edit": (c, q) => {
    const id = q.get("ContentID") in c.st.content ? q.get("ContentID") : "home-hero";
    const a = c.st.content[id];
    return page(c, "Content Asset " + id, `
      <form method="post" action="${esc(c.url("ViewContentAsset-Save", { ContentID: id }))}" class="sim-form">
      <div class="slds-form-element"><label class="slds-form-element__label" for="body">Body (HTML)</label>
        <textarea id="body" name="body" rows="10" class="slds-textarea">${esc(a.body)}</textarea></div>
      <div class="slds-form-element"><label class="slds-form-element__label" for="config">Config (JSON)</label>
        <textarea id="config" name="config" rows="3" class="slds-textarea">${esc(a.config)}</textarea></div>
      <div class="slds-form-element"><label class="slds-form-element__label" for="bg">Background colour</label>
        <input id="bg" name="bg" type="text" value="${esc(a.bg)}" class="slds-input"></div>
      <div class="sim-actions"><button type="submit" name="save" class="slds-button slds-button_brand">Save</button></div></form>`);
  },

  "ViewCampaignList-List": (c) => page(c, "Campaigns", `<p class="sim-hint">Times are in the site time zone (${esc(c.site.tz)}).</p>` +
    table(["ID", "Name", "Site", "Start", "End"], c.st.campaigns.filter((x) => x.site === c.site.id || true).map((x) => [
      `<a href="${esc(c.url("ViewCampaign-Edit", { CampaignID: x.id }))}">${esc(x.id)}</a>`, esc(x.name), esc(x.site),
      `<span class="date">${esc(showWall(x.start))}</span>`, `<span class="date">${esc(showWall(x.end))}</span>`]))),
  "ViewCampaign-Edit": (c, q) => {
    const x = c.st.campaigns.find((k) => k.id === q.get("CampaignID")) || c.st.campaigns[0];
    return page(c, "Campaign " + x.id, `
      <form method="post" action="${esc(c.url("ViewCampaign-Save", { CampaignID: x.id }))}" class="sim-form">
      <table class="infobox" cellspacing="0">
        <tr><td class="fielditem2">Name</td><td><input type="text" name="name" value="${esc(x.name)}" class="inputfield_en"></td></tr>
        <tr><td class="fielditem2">Start date</td><td><input type="text" name="startDate" value="${esc(datePart(x.start))}" class="inputfield_en dateinput" size="10">
          <input type="text" name="startTime" value="${esc(timePart(x.start))}" class="inputfield_en timeinput" size="8"></td></tr>
        <tr><td class="fielditem2">End date</td><td><input type="text" name="endDate" value="${esc(datePart(x.end))}" class="inputfield_en dateinput" size="10">
          <input type="text" name="endTime" value="${esc(timePart(x.end))}" class="inputfield_en timeinput" size="8"></td></tr>
      </table><p class="sim-hint">All times correspond to the time zone of your site.</p>
      <div class="sim-actions"><button type="submit" name="apply" class="button">Apply</button>${danger("Delete", "Delete this campaign?")}</div></form>`);
  },
  "ViewPromotion-Edit": (c, q) => {
    const x = c.st.campaigns.find((k) => k.id === q.get("PromotionID")) || c.st.campaigns[0];
    return page(c, "Promotion " + x.id, `
      <form method="post" action="${esc(c.url("ViewCampaign-Save", { CampaignID: x.id }))}" class="sim-form">
      <div class="slds-form-element"><label class="slds-form-element__label" for="ps">Start</label><input id="ps" type="datetime-local" name="start" value="${esc(x.start)}" class="slds-input"></div>
      <div class="slds-form-element"><label class="slds-form-element__label" for="pe">End</label><input id="pe" type="datetime-local" name="end" value="${esc(x.end)}" class="slds-input"></div>
      <div class="sim-actions"><button type="submit" name="save" class="slds-button slds-button_brand">Save</button></div></form>`);
  },

  "ViewCustomerList-List": (c) => page(c, "Customers", table(["Customer No", "Name", "Email", "Phone", "City"],
    c.st.customers.map((x) => [esc(x.no), esc(x.first + " " + x.last), `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>`, esc(x.phone), esc(x.city)]))),
  "ViewOrderList-List": (c) => page(c, "Orders", table(["Order No", "Customer", "Total", "Payment", "IP address", "Status"],
    c.st.orders.map((x) => [esc(x.no), esc(x.customer), esc(x.total), esc(x.card), esc(x.ip), esc(x.status)])) +
    card("API credentials", `<table class="infobox"><tr><td class="fielditem2">Client ID</td><td>aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee</td></tr>
      <tr><td class="fielditem2">Client secret</td><td><input type="text" name="secret" value="s3cr3t-Value-Do-Not-Share" class="inputfield_en" readonly></td></tr>
      <tr><td class="fielditem2">Password</td><td><input type="password" value="hunter22" class="inputfield_en" readonly></td></tr></table>`)),

  // Menu link answers with a redirect-only page; the real screen is a script app.
  "ViewCustomerGroups-Start": (c) => `<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0; url=${esc(c.url("ViewApplication-BM", { screen: "customergroups" }))}"></head><body></body></html>`,
  "ViewApplication-BM": (c) => page(c, "Customer Groups", `<div id="bm-root" data-sim-app="customergroups"></div>`),

  "PageDesigner-Edit": (c) => page(c, "Page Designer", card("Canvas", `<iframe class="sim-canvas" title="Page canvas" src="/on/demandware.store/Sites-${esc(c.site.id)}-Site/${esc(c.site.locale)}/Page-Show?cid=homepage&amp;pd=1" width="100%" height="320"></iframe>`)),

  "ViewSiteList-List": (c) => page(c, "Manage Sites", table(["ID", "Name", "Time zone"],
    c.st.sites.map((s) => [`<a href="${esc(c.url("ViewSite-Edit", { SiteID: s.id }))}">${esc(s.id)}</a>`, esc(s.name), esc(s.tz)]))),
  "ViewSite-Edit": (c, q) => {
    const s = c.st.sites.find((x) => x.id === q.get("SiteID")) || c.site;
    return page(c, "Site " + s.id + " - Settings", `
      <form method="post" action="${esc(c.url("ViewSite-Save", { SiteID: s.id }))}" class="sim-form">
      <table class="infobox" cellspacing="0">
        <tr><td class="fielditem2">Name</td><td><input type="text" name="name" value="${esc(s.name)}" class="inputfield_en"></td></tr>
        <tr><td class="fielditem2">Time Zone</td><td>${tzSelect("TimeZone", s.tz)}</td></tr>
      </table><div class="sim-actions"><button type="submit" name="apply" class="button">Apply</button></div></form>`);
  },
  "ViewGlobalPreferences-Show": (c) => page(c, "Global Preferences", `
    <form method="post" action="${esc(c.url("ViewGlobalPreferences-Save"))}" class="sim-form">
    <table class="infobox" cellspacing="0"><tr><td class="fielditem2">Instance Time Zone</td><td>${tzSelect("InstanceTimeZone", c.st.instanceTz)}</td></tr></table>
    <p class="sim-hint">Used for jobs and scheduled processes.</p>
    <div class="sim-actions"><button type="submit" name="apply" class="button">Apply</button></div></form>`),
  "ViewJobList-List": (c) => page(c, "Jobs", `<p class="sim-hint">Times are in the instance time zone (${esc(c.st.instanceTz)}).</p>` +
    table(["Job", "Schedule", "Next run", "Last status", ""], c.st.jobs.map((j) => [esc(j.id), esc(j.every), `<span class="date">${esc(showWall(j.next))}</span>`, esc(j.last),
      `<form method="post" action="${esc(c.url("ViewJobList-Run", { JobID: j.id }))}"><button type="submit" name="run" class="button">Run Now</button></form>`]))),
  "ViewReplication-List": (c) => page(c, "Replication Processes", table(["ID", "Type", "Target", "Status", "Scheduled", ""],
    c.st.replications.map((r) => [esc(r.id), esc(r.type), esc(r.target), esc(r.status), esc(showWall(r.when)),
      `<form method="post" action="${esc(c.url("ViewReplication-Action", { id: r.id }))}">${r.status === "Pending" ? '<button type="submit" name="start" class="button">Start</button> ' : ""}${danger("Delete", "Delete replication process " + r.id + "?")}</form>`]))),
  "ViewCodeDeployment-List": (c) => page(c, "Code Deployment", table(["Version", "Active", ""],
    [["release_26_12", "Yes", ""], ["release_26_11", "No", `<form method="post" action="${esc(c.url("ViewCodeDeployment-Activate"))}"><button type="submit" name="activate" class="button">Activate</button></form>`]])),
  "ViewCacheInvalidation-Show": (c) => page(c, "Static Content & Page Cache", `
    <form method="post" action="${esc(c.url("ViewCacheInvalidation-Run"))}" class="sim-form">
      <p>Invalidate the page cache for ${esc(c.site.name)}.</p>
      <div class="sim-actions"><button type="submit" name="invalidate" class="button">Invalidate</button>
      <button type="submit" name="clearall" class="button">Clear All Caches</button></div></form>`),

  "ViewApplication-Logout": (c, q, res) => { delete sessions[c.sess.id]; return redirect(res, BM + "ViewApplication-Login"); }
};

// POST handlers: save, then show the screen again (like BM's Apply).
const posts = {
  "ViewProduct-Save": (c, q, b) => {
    const p = c.st.products.find((x) => x.id === q.get("ProductID"));
    if (p && "delete" in b) c.st.products = c.st.products.filter((x) => x !== p);
    else if (p) Object.assign(p, { name: b.name || p.name, price: b.price || p.price, color: b.color || p.color, online: !!b.online });
    return "delete" in b ? c.url("ViewProductList-List") : c.url("ViewProduct-Edit", { ProductID: q.get("ProductID") });
  },
  "ViewContentAsset-Save": (c, q, b) => {
    const a = c.st.content[q.get("ContentID")];
    if (a) Object.assign(a, { body: b.body, config: b.config, bg: b.bg });
    return c.url("ViewContentAsset-Edit", { ContentID: q.get("ContentID") });
  },
  "ViewCampaign-Save": (c, q, b) => {
    const x = c.st.campaigns.find((k) => k.id === q.get("CampaignID"));
    if (x && "delete" in b) c.st.campaigns = c.st.campaigns.filter((k) => k !== x);
    else if (x) {
      x.name = b.name || x.name;
      x.start = b.start || parseShown(b.startDate, b.startTime) || x.start;
      x.end = b.end || parseShown(b.endDate, b.endTime) || x.end;
    }
    return c.url("ViewCampaignList-List");
  },
  "ViewSite-Save": (c, q, b) => {
    const s = c.st.sites.find((x) => x.id === q.get("SiteID"));
    if (s && ZONES.indexOf(b.TimeZone) >= 0) s.tz = b.TimeZone;
    if (s && b.name) s.name = b.name;
    return c.url("ViewSite-Edit", { SiteID: q.get("SiteID") });
  },
  "ViewGlobalPreferences-Save": (c, q, b) => { if (ZONES.indexOf(b.InstanceTimeZone) >= 0) c.st.instanceTz = b.InstanceTimeZone; return c.url("ViewGlobalPreferences-Show"); },
  "ViewJobList-Run": (c) => c.url("ViewJobList-List"),
  "ViewReplication-Action": (c, q, b) => {
    if ("delete" in b) c.st.replications = c.st.replications.filter((r) => r.id !== q.get("id"));
    else { const r = c.st.replications.find((x) => x.id === q.get("id")); if (r) r.status = "Running"; }
    return c.url("ViewReplication-List");
  },
  "ViewCodeDeployment-Activate": (c) => c.url("ViewCodeDeployment-List"),
  "ViewCacheInvalidation-Run": (c) => c.url("ViewCacheInvalidation-Show")
};

function loginPage(expired) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Log in | Business Manager</title><link rel="stylesheet" href="${STATIC}cosmos.css"></head>
<body class="sim-login"><form method="post" action="${BM}ViewApplication-ProcessLogin" class="sim-login-box">
<h1>Business Manager</h1>${expired ? '<p class="sim-expired">Your session has expired. Please log in again.</p>' : ""}
<p>Simulator login: no password needed.</p><button type="submit" class="slds-button slds-button_brand">Log in</button></form></body></html>`;
}

/* ---------- storefront (same host) ---------- */
function storefront(site, title) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)} | ${esc(site)}</title>
<link rel="icon" href="${STATIC}store.svg"><link rel="stylesheet" href="${STATIC}store.css"></head>
<body><header class="sf-header"><b>${esc(site)}</b> <nav><a href="/s/${esc(site)}/home">Home</a> <a href="/s/${esc(site)}/sale">Sale</a></nav></header>
<main class="sf-main"><div class="hero"><h1>${esc(title)}</h1><p>Storefront page. The extension must leave it alone.</p></div>
<table class="sf-table"><tr><td>Product</td><td>Price</td></tr><tr><td>Linen Shirt</td><td>$49.00</td></tr></table></main></body></html>`;
}

/* ---------- server ---------- */
function redirect(res, to) { res.writeHead(302, { location: to }); res.end(); return null; }
function send(res, status, type, body, extra) { res.writeHead(status, Object.assign({ "content-type": type, "cache-control": "no-store" }, extra || {})); res.end(body); }

async function handle(req, res) {
  const u = new URL(req.url, "https://" + (req.headers.host || "localhost"));
  const p = u.pathname;
  const host = u.hostname;

  // Simulator controls for tests (not part of BM).
  if (p.startsWith("/__sim/")) {
    const act = p.slice(7);
    if (act === "reset") { delete states[host]; for (const k in sessions) if (sessions[k].host === host) delete sessions[k]; return send(res, 200, "application/json", '{"ok":true}'); }
    if (act === "age") { const s = +u.searchParams.get("sec") || 0; for (const k in sessions) if (sessions[k].host === host) sessions[k].lastSeen -= s * 1000; return send(res, 200, "application/json", '{"ok":true}'); }
    if (act === "state") return send(res, 200, "application/json", JSON.stringify({ host, info: HOSTS[host] || null, idleMs: IDLE_MS, state: stateFor(host) }));
    return send(res, 404, "text/plain", "unknown simulator action");
  }

  if (p.startsWith(STATIC)) {
    const f = path.join(ASSETS, path.basename(p));
    if (!fs.existsSync(f)) return send(res, 404, "text/plain", "not found");
    const type = { ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" }[path.extname(f)] || "application/octet-stream";
    return send(res, 200, type, fs.readFileSync(f));
  }

  // Storefront on the same host.
  let m = /^\/s\/([^/]+)(?:\/(.*))?$/.exec(p);
  if (m) return send(res, 200, "text/html; charset=utf-8", storefront(m[1], m[2] || "Home"));
  m = /^\/on\/demandware\.store\/Sites-([^/]+)-Site\/[^/]+\/([^/?]+)/.exec(p);
  if (m) return send(res, 200, "text/html; charset=utf-8", storefront(m[1], m[2] + (u.searchParams.get("pd") ? " (Page Designer canvas)" : "")));

  if (p === "/" || p === "/on/demandware.store/Sites-Site" || p === BM.slice(0, -1)) return redirect(res, BM + "ViewApplication-DisplayWelcomePage");
  if (!p.startsWith(BM)) return send(res, 404, "text/html; charset=utf-8", `<!DOCTYPE html><title>Not found</title><p>Not found. <a href="${BM}ViewApplication-DisplayWelcomePage">BM home</a></p>`);

  const pipe = p.slice(BM.length);
  const cookies = parseCookies(req);
  let sess = sessions[cookies.dwsid];
  const now = Date.now();

  if (pipe === "ViewApplication-Login") return send(res, 200, "text/html; charset=utf-8", loginPage(u.searchParams.get("expired") === "1"));
  if (pipe === "ViewApplication-ProcessLogin" || !cookies.dwsid) {
    // First visit (no cookie) logs straight in, so tests and the launcher
    // start on a working BM.
    const id = crypto.randomBytes(12).toString("hex");
    sess = sessions[id] = { id, host, lastSeen: now, csrf: crypto.randomBytes(16).toString("hex"), site: null, ui: "cosmos" };
    res.setHeader("set-cookie", `dwsid=${id}; Path=/; Secure; HttpOnly; SameSite=Lax`);
    if (pipe === "ViewApplication-ProcessLogin") return redirect(res, BM + "ViewApplication-DisplayWelcomePage?csrf_token=" + sess.csrf);
  }
  if (!sess || sess.host !== host || now - sess.lastSeen > IDLE_MS) {
    if (sess) delete sessions[sess.id];
    return redirect(res, BM + "ViewApplication-Login?expired=1");
  }
  sess.lastSeen = now;   // any BM request counts as activity
  const c = ctxOf(req, sess);

  if (req.method === "POST") {
    const fn = posts[pipe];
    if (!fn) return send(res, 404, "text/plain", "no such action");
    const body = await readBody(req);
    return redirect(res, fn(c, u.searchParams, body));
  }
  const fn = screens[pipe];
  if (!fn) return send(res, 404, "text/html; charset=utf-8", page(c, "Not found", `<p>The simulator has no screen called ${esc(pipe)}.</p>`));
  const html = fn(c, u.searchParams, res);
  if (html != null) send(res, 200, "text/html; charset=utf-8", html);
}

if (require.main === module || process.env.SIM_START) start();
function start(port = PORT) {
  const srv = https.createServer(certs(), (req, res) => handle(req, res).catch((e) => { console.error(e); try { send(res, 500, "text/plain", "simulator error"); } catch (x) {} }));
  return new Promise((r) => srv.listen(port, "127.0.0.1", () => {
    if (require.main === module) {
      console.log(`BM simulator on https://127.0.0.1:${port} (idle logout ${IDLE_MS / 60000} min)`);
      console.log("Hosts: " + Object.keys(HOSTS).join(", "));
    }
    r(srv);
  }));
}
module.exports = { start, HOSTS, BM };

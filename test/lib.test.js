/* Tests for the logic behind Labs and its settings. No browser, no
   dependencies: node --test
   The dates, labels and HTML are in the shapes real BM screens use. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = {};
const ctx = vm.createContext({ window, Intl, Date, URL, console, matchMedia: () => ({ matches: false }) });
for (const f of ["shared.js", "labs/lib.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx, { filename: f });
const L = window.SFCCLABS, E = window.SFCCTHEMER;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), b, m);
const wall = (p) => p && [p.y, p.mo, p.d, p.h, p.mi];
const NOW = Date.UTC(2026, 11, 22, 9, 30);     // 22 Dec 2026, 3:30 am in US/Central

test("reads the application and the site from BM's path", () => {
  eq(L.bmPath("/on/demandware.store/Sites-Site/default%3bapp%3d__bm_merchant%3bsite%3dRefArch/ViewBM-Home"), { app: "merchant", site: "RefArch", screen: "ViewBM-Home" });
  eq(L.bmPath("/on/demandware.store/Sites-Site/default;app=__bm_admin/ViewApplication-BM"), { app: "admin", site: "", screen: "ViewApplication-BM" });
  eq(L.bmPath("/on/demandware.store/Sites-Site/default/ViewBM-Home"), { app: "", site: "", screen: "ViewBM-Home" });
  eq(L.bmPath("/on/demandware.store/Sites-Site/default;app=__bm-merchant;site=RefArch/ViewBM-Home"), { app: "merchant", site: "RefArch", screen: "ViewBM-Home" }, "Demandware With Ease's links");
  eq(L.bmPath("/%E0%A4%A"), { app: "", site: "", screen: "%E0%A4%A" }, "a malformed escape doesn't throw");
});

test("the short name of an instance", () => {
  assert.equal(L.envShort("development-eu01-acme.demandware.net"), "DEV");
  assert.equal(L.envShort("zzxx-001.dx.commercecloud.salesforce.com"), "ZZXX-001");
  assert.equal(L.envShort("bm.acme.com"), "");
});

test("shortcuts: one key for one thing, and only with Alt+Shift", () => {
  const press = (code, o) => L.keyFor(Object.assign({ code, altKey: true, shiftKey: true }, o));
  assert.equal(new Set(Object.values(L.KEYS)).size, Object.keys(L.KEYS).length);
  for (const id of ["images", "tree", "plan", "export", "clocks", "dark"]) assert.equal(press("Key" + L.KEYS[id].slice(-1)), id);
  assert.equal(press("KeyF"), "", "Find a field takes care of its own");
  assert.equal(press("KeyE", { ctrlKey: true }), "");
  assert.equal(press("KeyE", { shiftKey: false }), "");
  assert.equal(press("KeyE", { repeat: true }), "", "held down: once");
  assert.equal(L.keyText("export", false), "Alt+Shift+E");
  assert.equal(L.keyText("export", true), "⌥⇧E");
  assert.equal(L.keyText("Ctrl D", true), "⌘D");
  Object.keys(L.KEYS).forEach((id) => assert.ok(id === "dark" || L.EXPERIMENTS.some((x) => x.id === id), id));
});

test("finds dates inside BM's sentences", () => {
  const one = L.findDates("Ends on 1/30/2027 6:00:00 pm");
  assert.equal(one.length, 1); eq(wall(one[0]), [2027, 1, 30, 18, 0]);
  eq(L.findDates("10/31/2026 7:00:00 pm to 11/30/2026 6:00:00 pm").map(wall), [[2026, 10, 31, 19, 0], [2026, 11, 30, 18, 0]]);
  eq(L.findDates("10/31/2026 7:00 pm - 11/30/2026 6:00 pm").map(wall), [[2026, 10, 31, 19, 0], [2026, 11, 30, 18, 0]]);
  eq(L.findDates("2026-12-24T09:05").map(wall), [[2026, 12, 24, 9, 5]]);
  eq(L.findDates("24.12.2026 09:05").map(wall), [[2026, 12, 24, 9, 5]]);
  eq(L.findDates("12/22/2026 12:15:00 am").map(wall), [[2026, 12, 22, 0, 15]]);
});

test("orders name their zone and use two-digit years", () => {
  const d = L.findDates("12/17/26 4:05:09 am US/Central")[0];
  eq(wall(d), [2026, 12, 17, 4, 5]); assert.equal(d.zone, "US/Central");
  assert.equal(L.findDates("12/17/26 4:05:09 am America/Argentina/Buenos_Aires")[0].zone, "America/Argentina/Buenos_Aires");
  assert.equal(L.findDates("12/17/26 4:05:09 am by System")[0].zone, "");
});

test("day-first pages", () => {
  assert.equal(L.dayFirst("31/10/2026 19:00"), true);
  assert.equal(L.dayFirst("10/31/2026 19:00"), false);
  assert.equal(L.dayFirst("5/6/2026"), false);
  eq(wall(L.findDates("5/6/2026 19:00", "dmy")[0]), [2026, 6, 5, 19, 0]);
  eq(wall(L.findDates("5/6/2026 19:00")[0]), [2026, 5, 6, 19, 0]);
});

test("things that aren't dates", () => {
  ["1/30/2027", "0:00:02", "Version 26.10 22:7", "13/13/2026 10:00", "2/30/2026 10:00 am", "1/2/2026 25:00", "ratio 16:9", ""].forEach((s) => eq(L.findDates(s), [], s));
  assert.equal(L.parseDate("2/30/2026"), null);
  eq(L.parseDate("10/31/2026"), { y: 2026, mo: 10, d: 31 });
  eq(L.parseTime("7:00 pm"), { h: 19, mi: 0 });
  assert.equal(L.parseTime("7 pm"), null);
});

test("schedules, and only schedules, get a status", () => {
  const st = (s) => { const p = L.parseSchedule(s); return p && L.scheduleState(p, "US/Central", NOW).text; };
  assert.equal(st("10/31/2026 7:00:00 pm to 11/30/2026 6:00:00 pm"), "Ended 21 days ago");
  assert.equal(st("Ends on 1/30/2027 6:00:00 pm"), "Ends in 40 days");
  assert.equal(st("Starts on 12/22/2026 5:30:00 am"), "Starts in 2 h");
  assert.equal(st("12/22/2026 4:00:00 am to 12/30/2026 4:00:00 am"), "Starts in 30 min");
  assert.equal(st("12/22/2026 3:17:02 am"), null, "when a job ran");
  assert.equal(st("Continuously"), null);
  assert.equal(st("Changed 10/31/2026 7:00 pm - 11/30/2026 6:00 pm by Ann"), null);
});

test("the campaign that ends on 1 December, shown by BM as 30 November", () => {
  const p = L.findDates("11/30/2026 6:00:00 pm")[0];
  const r = L.wallToUtc(p, "US/Central");
  assert.equal(new Date(r.ms).toISOString(), "2026-12-01T00:00:00.000Z");
  const s = L.wallToUtc(L.findDates("10/31/2026 7:00:00 pm")[0], "US/Central");
  assert.equal(new Date(s.ms).toISOString(), "2026-11-01T00:00:00.000Z", "still daylight time in October");
});

test("clock changes: gaps, overlaps and what's coming", () => {
  assert.equal(L.wallToUtc({ y: 2027, mo: 3, d: 28, h: 2, mi: 30 }, "Europe/Berlin").status, "gap");
  const o = L.wallToUtc({ y: 2026, mo: 10, d: 25, h: 2, mi: 30 }, "Europe/Berlin");
  assert.equal(o.status, "overlap"); assert.equal(o.later - o.ms, 3600e3);
  const t = L.transitions("US/Central", Date.UTC(2027, 2, 1), 21);
  assert.equal(t.length, 1); assert.equal(new Date(t[0].at).toISOString(), "2027-03-14T08:00:00.000Z");
  assert.equal(L.transitions("Asia/Kolkata", NOW, 21).length, 0);
});

test("the instance's offset in BM's header", () => {
  assert.equal(L.headerOffset("Development - abcd (CST GMT-06:00)"), -360);
  assert.equal(L.headerOffset("Sandbox - zzxx (IST GMT+05:30)"), 330);
  assert.equal(L.headerOffset("Sandbox - zzxx (GMT)"), 0);
  assert.equal(L.headerOffset("Sandbox"), null);
});

test("relative times", () => {
  assert.equal(L.relText(NOW + 20e3, NOW), "now");
  assert.equal(L.relText(NOW - 45 * 60e3, NOW), "45 min ago");
  assert.equal(L.relText(NOW + 30 * 3600e3, NOW), "in 30 h");
  assert.equal(L.relText(NOW + 90 * 864e5, NOW), "in 3 months");
});

test("blur follows the labels on real order, customer and settings screens", () => {
  const why = (l, r) => L.privacyReason(l, r);
  ["Customer:", "First Name:*", "Last Name", "Login"].forEach((l) => assert.equal(why(l), "names", l));
  ["Email", "Email:", "Customer Email", "Phone:", "Phone Home", "Business Phone", "Fax"].forEach((l) => assert.equal(why(l), "contact", l));
  ["IP Address:", "Address 1", "Billing Address:", "Postal Code", "City"].forEach((l) => assert.equal(why(l), "address", l));
  ["Client Secret", "API Key", "Password:", "WebDAV Access Key"].forEach((l) => assert.equal(why(l), "secrets", l));
  ["Name", "ID", "Customer No.:", "Customer Groups", "Customer List", "Email Settings", "Order Status:", "Site", "Total", "Number", "Schedule", ""].forEach((l) => assert.equal(why(l), "", l));
});

test("payment providers' tokens are blurred, their dates and states aren't", () => {
  assert.equal(L.privacyReason("PayLater Token:", {}), "secrets");
  assert.equal(L.privacyReason("Token:", {}), "secrets");
  assert.equal(L.privacyReason("Next Birthday:", {}), "address", "gives the birthday away");
  for (const l of ["PayLater Status:", "Token Expiration:", "Tokenized:"]) assert.equal(L.privacyReason(l, {}), "", l);
});

test("the user decides: add a label, leave one alone, undo both", () => {
  let r = L.togglePrivacyLabel("Order Status:", {});
  eq(r, { off: [], add: ["order status"], skip: [] });
  assert.equal(L.privacyReason("Order Status", r), "own");
  r = L.togglePrivacyLabel("order status", r);
  eq(r, { off: [], add: [], skip: [] });
  r = L.togglePrivacyLabel("City", r);
  eq(r.skip, ["city"]); assert.equal(L.privacyReason("City", r), "");
  r = L.togglePrivacyLabel("City", r);
  eq(r.skip, []); assert.equal(L.privacyReason("City", r), "address");
  assert.equal(L.privacyReason("Phone", { off: ["contact"] }), "");
  r = L.togglePrivacyLabel("Phone", { off: ["contact"] });
  assert.equal(L.privacyReason("Phone", r), "own", "one label from a group that's off");
  eq(L.normalizePrivacy({ off: ["x", "names"], add: "no", skip: [1, "City", "city "] }), { off: ["names"], add: [], skip: ["city"] });
});

test("emails anywhere", () => {
  assert.equal(L.hasEmail("Sent to ann.lee+12@mail.example.com today"), true);
  assert.equal(L.hasEmail("@media print"), false);
  assert.equal(L.hasEmail("a @ b"), false);
});

test("content links: an include inside src becomes a file, not a broken tag", () => {
  const r = L.resolveContent(`<img class="img-fluid" src="$include('DIS-GetURL','context','content','src','images/Blog/A Guide/IMG_1.jpg','scaleWidth','1200')$" alt="x">`);
  assert.equal(r.html, '<img class="img-fluid" src="sfcc-lib:images/Blog/A%20Guide/IMG_1.jpg" alt="x">');
  eq(r.files, ["images/Blog/A Guide/IMG_1.jpg"]); eq(r.includes, []);
});

test("content links: static links, URLs, page includes", () => {
  const r = L.resolveContent(`<a href="$url('Page-Show','cid','about')$">A</a><img src="images/a.png?$staticlink$"><div style="background:url(images/b.jpg?$staticlink$)"></div>$include('Page-Include','cid','x')$<img src="https://cdn.x.com/c.png?$staticlink$">`);
  assert.equal(r.links, 1);
  eq(r.files, ["images/a.png", "images/b.jpg"]);
  eq(r.includes, ["Page-Include"]);
  assert.match(r.html, /<a href="#">A<\/a><img src="sfcc-lib:images\/a\.png">/);
  assert.match(r.html, /url\(sfcc-lib:images\/b\.jpg\)/);
  assert.match(r.html, /<span class="sfcc-include">Page-Include<\/span>/);
  assert.match(r.html, /src="https:\/\/cdn\.x\.com\/c\.png"/);
  eq(L.librariesIn('<img src="/on/demandware.static/-/Library-Sites-AcmeShared/default/dw12/images/x.svg">'), ["AcmeShared"]);
});

test("an include's name can't inject markup", () => {
  assert.doesNotMatch(L.resolveContent(`$include('<img onerror=x>')$`).html, /<img/);
});

test("find a field: words in the label, or a piece of the value", () => {
  assert.ok(L.matchField("Page Title:", "", "title page"));
  assert.ok(L.matchField("Body:", "<p>Sorry</p>", "sorry"));
  assert.ok(L.matchField("ID:*", "", ""));
  assert.ok(L.matchField("ID:*", "2551870", "id"));
  assert.ok(L.matchField("Manufacturer Product ID:", "", "ID"));
  assert.ok(!L.matchField("Width:", "hidden", "id"), "two letters start a word");
  assert.ok(L.matchField("ID:*", "2551870", "1870"));
  assert.ok(L.matchField("Allow a customer to continue through checkout when the address is wrong Vendor_allowInvalidAddressBypass", "", "allowInvalidAddressBypass"), "long names keep their ID");
  for (const q of ["stickerType1", "c_stickerType1", "custom.stickerType1", "sticker type"]) assert.ok(L.matchField("Sticker Type 1:", "", q), q);
  assert.ok(!L.matchField("Page Title:", "404", "keywords"));
});

test("several searches at once, and picked fields", () => {
  const f = (label) => ({ name: L.fieldName(label), label });
  const title = f("Page Title:"), sticker = f("Sticker Type 1:"), sub = f("Sticker Type 1 Text:");
  const terms = [{ t: "title" }, { t: "Sticker Type 1", x: true }];
  assert.ok(L.matchTerms(title, "", terms, false));
  assert.ok(L.matchTerms(sticker, "", terms, false));
  assert.ok(!L.matchTerms(sub, "", terms, false), "a picked field is that field only");
  assert.ok(L.matchTerms(sticker, "", terms, true), "a picked field always shows");
  assert.ok(!L.matchTerms(sub, "", terms, true));
  assert.ok(!L.matchTerms(sticker, "", [{ t: "sticker" }, { t: "new" }], true));
  assert.ok(L.matchTerms(sticker, "New", [{ t: "sticker" }, { t: "new" }], true), "all: one on the name, one on the value");
  assert.equal(L.fieldName(" ID:* "), "ID");
});

test("what Find a field remembers", () => {
  const set = { name: " ABC-12 ", on: "ViewProduct", terms: [{ t: "Name", x: true }, { t: "name", x: true }, { t: "name" }, { t: " " }, null], all: 1 };
  eq(L.normalizeFieldSets({ sets: [set, { name: "", on: "ViewProduct", terms: [{ t: "a" }] }, { name: "x", on: "a b", terms: [{ t: "a" }] }, null], now: { ViewProduct: { terms: [{ t: "a" }], pause: true }, empty: { terms: [] }, constructor: { terms: [{ t: "a" }] } } }),
    { now: { ViewProduct: { terms: [{ t: "a" }], all: false, pause: true, name: "" } }, sets: [{ name: "ABC-12", on: "ViewProduct", terms: [{ t: "Name", x: true }, { t: "name" }], all: false }] });
  eq(L.normalizeFieldSets("junk"), { now: {}, sets: [] });
});

test("places in BM: the user's correction wins, bad ones don't get in", () => {
  assert.equal(L.part("prefs.row"), "tr.dw-row");
  const pack = E.normalizePack({ sfccThemerRules: 1, rules: [], parts: { "prefs.row": "tr.new-row", "form.id": "[data-x]", "prefs.id": "a{color:red}", "constructor": "a" } }).parts;
  eq(pack, { "prefs.row": "tr.new-row", "form.id": "[data-x]" });
  assert.equal(L.setParts({ "form.id": "[data-mine]" }, pack), true);
  assert.equal(L.part("prefs.row"), "tr.new-row");
  assert.equal(L.part("form.id"), "[data-mine]");
  assert.equal(L.setParts({}, {}), true);
  assert.equal(L.setParts({}, {}), false);
  assert.equal(L.part("form.id"), "[data-dw-tooltip]");
  L.BM_PARTS.forEach((p) => assert.equal(E.safeSelector(p.s), p.s, p.id));
  // What gets pressed isn't decided by a download, only by us or the user.
  const press = { "app.new": "button.other" }, ours = L.part("app.new");
  assert.equal(L.setParts({}, press), false);
  assert.equal(L.part("app.new"), ours);
  assert.equal(L.packPart(L.BM_PARTS.find((p) => p.id === "app.new"), press), "");
  assert.equal(L.setParts(press, {}), true);
  assert.equal(L.part("app.new"), "button.other");
  L.setParts({}, {});
});

test("HTML notes", () => {
  const kinds = (h) => Array.from(L.lintHTML(h), (i) => i.kind);
  eq(kinds('<div><p>ok</div><br><img src="a" alt="">'), []);
  eq(kinds("<div><b>x</div>"), ["unclosed"]);
  eq(kinds("</div>"), ["stray"]);
  eq(kinds('<img src="http://x.com/a.png">'), ["alt", "http"]);
  eq(kinds('<svg><path d="M0"></svg>'), []);
});

test("JSON or not", () => {
  assert.equal(L.looksLikeJSON('{"a":1}'), true);
  assert.equal(L.looksLikeJSON("{{handlebars}}"), false);
  const r = L.checkJSON('{\n "a": 1,\n}');
  assert.equal(r.ok, false); assert.equal(r.line, 3); assert.equal(r.hint, "Trailing comma?");
});

test("settings: dropped experiments go, bad values don't get in", () => {
  const s = E.normalizeSettings({
    version: 2, labs: { env: true, calm: true, safety: true, clocks: true, tabs: "yes" },
    domains: { "a.demandware.net": {
      env: "production",
      tz: { instance: "US/Central", at: 5, sites: [{ id: "RefArch", name: "Ref", tz: "US/Central" }, { name: "Old", tz: "Europe/Berlin" }, { id: "refarch", name: "Twice", tz: "UTC" }, { name: "Bad", tz: "Mars/Base" }] },
      css: { RefArch: "css/global.css", evil: "../../x.css", url: "https://x.com/a.css", "a/b": "css/a.css" }
    } }
  }).settings;
  eq(s.labs, { search: true, clocks: true, fields: true });
  eq(E.normalizeLabs({ fields: false }), { search: true, fields: false });
  eq(E.normalizeLabs(null), { search: true, fields: true });
  const d = s.domains["a.demandware.net"];
  assert.equal("env" in d, false);
  eq(d.tz, { instance: "US/Central", at: 5, sites: [{ id: "RefArch", name: "Ref", tz: "US/Central" }, { id: "", name: "Old", tz: "Europe/Berlin" }] });
  eq(d.css, { RefArch: "css/global.css" });
});

test("storefront pages and the Page Designer canvas are left alone", () => {
  ["/s/RefArch/home", "/s/RefArch", "/on/demandware.store/Sites-RefArch-Site/default/__SYSTEM__Page-Show"].forEach((p) => assert.equal(E.isStorefrontPath(p), true, p));
  ["/on/demandware.store/Sites-Site/default/ViewBM-Home", "/on/demandware.store/Sites-Site/default%3bapp%3d__bm_merchant%3bsite%3dRefArch/ViewBM-Home"].forEach((p) => assert.equal(E.isStorefrontPath(p), false, p));
});

test("a moment, however it's written", () => {
  const at = Date.UTC(2026, 11, 24, 3, 12, 45), is = (s, ms, zone) => { const r = L.readMoment(s, "Europe/Berlin", at); assert.ok(r, "not read: " + s); assert.equal(new Date(r.ms).toISOString(), new Date(ms).toISOString(), s); if (zone !== undefined) assert.equal(r.zone, zone, s); };
  is(String(at), at, "UTC"); is(String(at / 1000), at, "UTC");
  is("[2026-12-24 03:12:45.123 GMT] ERROR PipelineCallServlet|12|Sites-RefArch-Site|Cart-Show|x custom [] it broke", at + 123, "UTC");
  is("2026-12-24T03:12:45Z", at, "UTC"); is("2026-12-24T03:12:45.000+0000", at, "UTC"); is("2026-12-24T04:12:45+01:00", at, "UTC+1"); is("2026-12-23T22:12:45-05:00", at);
  is("Thu, 24 Dec 2026 03:12:45 GMT", at, "UTC");
  is("12/23/26 9:12:00 pm US/Central", at - 45e3, "US/Central");
  is("12/24/2026 4:12 am", at - 45e3, ""); is("2026-12-24 04:12", at - 45e3, "");
  is("4:12", at - 45e3, ""); is("16:12", at - 45e3 + 12 * 36e5, "");
  assert.equal(L.readMoment("2027-03-28 02:30", "Europe/Berlin", at).status, "gap"); assert.equal(L.readMoment("2026-10-25 02:30", "Europe/Berlin", at).status, "overlap"); assert.equal(L.readMoment("2026-10-25 02:30 GMT", "Europe/Berlin", at).status, undefined);
  // The zone in other ways, and the seconds without one.
  ["2026-12-24 04:12:45 GMT+01:00", "2026-12-24 04:12:45 UTC+1", "2026-12-24 04:12:45 +0100", "24 Dec 2026 04:12:45 GMT+0100", "Thu Dec 24 2026 04:12:45 GMT+0100 (Central European Standard Time)", "24/Dec/2026:04:12:45 +0100", "2026-12-24T04:12:45+01", "4:12:45 GMT+1", "Dec 24, 2026 4:12:45 AM UTC+1"].forEach((s) => is(s, at, "UTC+1"));
  is("2026-12-23 21:12:45 GMT-06:00", at, "UTC−6"); is("12/23/2026 10:12:45 pm EST", at, "EST (UTC−5)"); is("2026-12-24 08:42:45 GMT+05:30", at, "UTC+5:30"); is("2026-12-24 04:12:45 CET", at, "CET (UTC+1)"); is("22:12:45 EST", at, "EST (UTC−5)");
  is("2026-12-24 04:12:45", at, ""); is("2026-12-24 04:12:45,123", at + 123, ""); is("24 December 2026 04:12:45", at, ""); is("4:12:45", at, ""); is("2026-12-24 04:12:45 POST /x", at, ""); is("2026-12-24 04:12:45 -12 orders", at, "");
  assert.equal(L.readMoment("2026-12-24 04:12 BST", "Europe/Berlin", at).unsure, "BST"); assert.equal(L.readMoment("2026-12-24 04:12:75", "UTC", at), null); assert.equal(L.readMoment("4:12 of them", "UTC", at), null); assert.equal(L.readMoment("30 Feb 2026 04:12", "UTC", at), null); assert.equal(L.readMoment("24 Foo 2026 04:12", "UTC", at), null);
  ["", "Cart-Show", "00012345", "12345678901", "2026-13-40 03:12 GMT", "2026-12-24", "25:00", "TypeError: x is not a function"].forEach((s) => assert.equal(L.readMoment(s, "UTC", at), null, s));
});

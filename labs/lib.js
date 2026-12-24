/* SFCC BM Companion — Labs: shared, side-effect-free helpers used by the page
   (labs/*.js) and the popup. Tested by test/lib.test.js. Experiments are
   opt-in and off by default. Exposes window.SFCCLABS. */
(function (root) {
  "use strict";
  if (root.SFCCLABS && root.SFCCLABS.lib) return;

  /* ---------- the experiments ---------- */
  const EXPERIMENTS = [
    { id: "search", name: "Search everything", sub: "Go anywhere, find anything" },
    { id: "fields", name: "Find a field", sub: "Search BM's long forms" },
    { id: "logs", name: "Logs, jobs and files", sub: "New errors, job runs, BM's folders" },
    { id: "code", name: "Code", sub: "Read it, see what changed, review it" },
    { id: "images", name: "Product images", sub: "Find missing ones; edit, replace and download" },
    { id: "tree", name: "Category map", sub: "See and change which products are where" },
    { id: "plan", name: "Campaign calendar", sub: "What runs when, and why something doesn't" },
    { id: "export", name: "Export", sub: "Only the metadata, products and orders you pick" },
    { id: "clocks", name: "Clocks", sub: "What BM's dates mean in your time" },
    { id: "preview", name: "Quick preview", sub: "See HTML with your site's own styles" },
    { id: "privacy", name: "Privacy blur", sub: "Hide customer data while you share your screen" },
    { id: "own", name: "Your own tools", sub: "Add tools that you, others or an AI made" }
  ];

  /* ---------- shortcuts on a BM page ----------
     One for everything that opens or switches. labs/core.js listens for the ones
     with Alt+Shift; Search, Logs and Find a field take care of theirs, and Chrome
     of the blur's (chrome://extensions/shortcuts). The popup shows them. */
  const KEYS = { search: "Ctrl K", logs: "Ctrl J", fields: "Alt Shift F", code: "Alt Shift S", images: "Alt Shift I", tree: "Alt Shift C", plan: "Alt Shift K", export: "Alt Shift E", own: "Alt Shift O", clocks: "Alt Shift H", privacy: "Alt Shift B", dark: "Alt Shift D" };
  const BY_KEY = { KeyS: "code", KeyI: "images", KeyC: "tree", KeyK: "plan", KeyE: "export", KeyO: "own", KeyH: "clocks", KeyD: "dark" };
  const MAC = typeof navigator !== "undefined" && /mac/i.test(navigator.platform || ""), SIGNS = { Ctrl: "⌘", Alt: "⌥", Shift: "⇧" };
  // "Alt Shift E" -> "Alt+Shift+E", on a Mac "⌥⇧E". Takes a key, or a tool's id.
  function keyText(k, mac) {
    k = KEYS[k] || k || "";
    return (mac == null ? MAC : mac) ? k.split(" ").map((x) => SIGNS[x] || x).join("") : k.split(" ").join("+");
  }
  // Which one a key event is for, or "".
  const keyFor = (e) => e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.repeat && !e.isComposing && BY_KEY[e.code] || "";

  /* ---------- what we look for in BM ----------
     Every place in BM's pages the tools depend on, in one list, because a BM
     release can move any of them. A selector can be replaced without a new
     version: by the user (popup, Settings, "When BM changes") or by the rule pack
     (rules/rules.json, "parts"). part(name) is the one in use. */
  const BM_PARTS = [
    { id: "form.group", name: "Classic form: a group's heading", on: "a product", s: "td.table_header" },
    { id: "form.id", name: "Classic form: the attribute's ID", on: "a product", s: "[data-dw-tooltip]" },
    { id: "prefs.row", name: "Site preferences: one row", on: "a preference group", s: "tr.dw-row" },
    { id: "prefs.id", name: "Site preferences: the preference's ID", on: "a preference group", s: '[class*="bm-attribute-id-"]' },
    { id: "designer.group", name: "Page Designer: a group of settings", on: "a selected component", s: ".component-settings__inner-fieldset" },
    { id: "designer.row", name: "Page Designer: one setting", on: "a selected component", s: ".slds-form-element__row" },
    { id: "designer.label", name: "Page Designer: a setting's name", on: "a selected component", s: "label, legend, .slds-form-element__label" },
    { id: "header.instance", name: "Header: the instance's name and time", on: "any screen", s: ".cc-instance" },
    { id: "menu.data", name: "Menu: the list of every screen", on: "any screen", s: "#bm-navigation-entries" },
    { id: "page.state", name: "Page: the site and the list of sites", on: "any screen", s: "#bmApplicationStateJSON" },
    { id: "menu.site", name: "Menu: the site picker", on: "a Merchant Tools screen", s: "#siteselect_select" },
    { id: "zone.site", name: "Site settings: the time zone list", on: "a site's settings", s: "select[name=ChannelForm_SiteTimeZone]" },
    { id: "zone.instance", name: "Global preferences: the instance's time zone", on: "Instance Time Zone", s: "select[name=FormUpdateInstanceTimeZone_InstanceTimeZone]" },
    { id: "app.new", name: "Coupons, customer groups: the New button", on: "the list of coupons", s: ".screenActions button.slds-button_brand", press: true },
    { id: "page.breadcrumb", name: "Classic screens: the breadcrumb", on: "a content asset", s: "td.breadcrumb" },
    { id: "types.link", name: "Object types: the link to a type", on: "System Object Types", s: 'a.table_detail_link[href*="ObjectTypeDefinitionUUID"]' },
    { id: "type.title", name: "Object type or order: its heading", on: "an object type", s: "td.table_title" },
    { id: "groups.id", name: "Attribute grouping: a group's ID", on: "an object type's Attribute Grouping", s: 'input[type=text][name$="_ID"]' },
    { id: "orders.box", name: "Orders: an order's checkbox", on: "Orders, after a search", s: "input[name=SelectedOrderUUID]" },
    { id: "orders.number", name: "Orders: an order's number", on: "Orders, after a search", s: "a.table_detail_link" },
    { id: "orders.count", name: "Orders: how many were found", on: "Orders, after a search", s: "td.pagecursortxt" },
    { id: "orders.pick", name: "Order export: an order's checkbox", on: "Order export, Select Orders", s: "input[name=SelectedObjectUUID]" },
    { id: "products.catalog", name: "Catalog export: a catalog's button", on: "Catalog export, Select Catalog", s: "input[name=CategoryExportForm_CatalogID]" },
    { id: "products.pick", name: "Catalog export: a product's checkbox", on: "Catalog export, Select Products", s: "input[name=SelectedProductUUID]" },
    { id: "products.id", name: "Catalog export: a product's ID", on: "Catalog export, Select Products", s: "a.table_detail_link" }
  ];
  let changedParts = {};
  // The rule pack's selector for a place, or "". Never for a button a tool
  // presses (press): what gets pressed in BM isn't decided by a download.
  const packPart = (p, pack) => !p.press && pack && typeof pack[p.id] === "string" ? pack[p.id] : "";
  function setParts(mine, pack) {
    const was = JSON.stringify(changedParts);
    changedParts = {};
    BM_PARTS.forEach((p) => { const s = mine && typeof mine[p.id] === "string" ? mine[p.id] : packPart(p, pack); if (s) changedParts[p.id] = s; });
    return JSON.stringify(changedParts) !== was;
  }
  function part(id) {
    const p = BM_PARTS.find((x) => x.id === id);
    return changedParts[id] || (p ? p.s : "x-unknown");
  }

  /* ---------- where am I in BM ---------- */
  // BM puts the application and the site in the path:
  //   /on/demandware.store/Sites-Site/default;app=__bm_merchant;site=RefArch/ViewBM-Home
  // (";" and "=" arrive percent-encoded).
  function bmPath(pathname) {
    let p = String(pathname || "");
    try { p = decodeURIComponent(p); } catch (e) {}
    const app = /;app=([\w-]+)/.exec(p), site = /;site=([^;/]+)/.exec(p);
    return {
      app: app ? app[1].replace(/^__bm[_-]/, "") : "",       // "merchant", "admin" or ""
      site: site ? site[1] : "",
      screen: (p.split("/").pop() || "").split(";")[0]
    };
  }
  const ENV_SHORT = { production: "PROD", staging: "STG", development: "DEV" };
  function envShort(host) {
    const m = /^(production|staging|development)[-.]/i.exec(String(host || ""));
    return m ? ENV_SHORT[m[1].toLowerCase()] : (/^([a-z]{4}-\d{3})\./i.exec(String(host || "")) || ["", ""])[1].toUpperCase();
  }

  /* ---------- time zones ---------- */
  const zoneCache = {};
  function zoneValid(tz) {
    if (typeof tz !== "string" || !tz || tz.length > 64) return false;
    if (Object.prototype.hasOwnProperty.call(zoneCache, tz)) return zoneCache[tz];
    let ok = false;
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); ok = true; } catch (e) {}
    return (zoneCache[tz] = ok);
  }
  function allZones() {
    let z = [];
    try { z = Intl.supportedValuesOf("timeZone"); } catch (e) {}
    if (z.indexOf("UTC") < 0 && z.indexOf("Etc/UTC") < 0) z = ["UTC"].concat(z);
    return z;
  }
  const partsFmt = {};
  function wallOf(ms, tz) {
    const f = partsFmt[tz] || (partsFmt[tz] = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"
    }));
    const o = {};
    f.formatToParts(new Date(ms)).forEach((p) => { if (p.type !== "literal") o[p.type] = +p.value; });
    return { y: o.year, mo: o.month, d: o.day, h: o.hour === 24 ? 0 : o.hour, mi: o.minute, s: o.second };
  }
  // Minutes east of UTC in `tz` at instant `ms`.
  function offsetMin(tz, ms) {
    const w = wallOf(ms, tz);
    return Math.round((Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s) - Math.floor(ms / 1000) * 1000) / 60000);
  }
  // Wall-clock time in `tz` -> instant. status: "ok", "gap" (doesn't exist:
  // clocks jumped forward; the instant uses the offset before the jump) or
  // "overlap" (happens twice: clocks went back; the first one is returned,
  // `later` holds the second).
  function wallToUtc(w, tz) {
    const t = Date.UTC(w.y, w.mo - 1, w.d, w.h || 0, w.mi || 0);
    const offs = [offsetMin(tz, t - 864e5), offsetMin(tz, t + 864e5)];
    const hits = [];
    offs.forEach((o) => {
      const u = t - o * 60000;
      const b = wallOf(u, tz);
      if (b.y === w.y && b.mo === w.mo && b.d === w.d && b.h === (w.h || 0) && b.mi === (w.mi || 0) && hits.indexOf(u) < 0) hits.push(u);
    });
    hits.sort((a, b) => a - b);
    if (!hits.length) return { ms: t - offs[0] * 60000, status: "gap" };
    if (hits.length > 1) return { ms: hits[0], later: hits[1], status: "overlap" };
    return { ms: hits[0], status: "ok" };
  }
  // Offset changes in `tz` within `days` from `fromMs`: [{ at, from, to }].
  function transitions(tz, fromMs, days) {
    const out = [], step = 6 * 3600e3, end = fromMs + days * 864e5;
    let a = fromMs, oa = offsetMin(tz, a);
    while (a < end && out.length < 6) {
      const b = Math.min(a + step, end), ob = offsetMin(tz, b);
      if (ob !== oa) {
        let lo = a, hi = b;
        while (hi - lo > 60000) { const mid = Math.floor((lo + hi) / 2 / 60000) * 60000; if (mid <= lo) break; if (offsetMin(tz, mid) === oa) lo = mid; else hi = mid; }
        out.push({ at: Math.ceil(hi / 60000) * 60000, from: oa, to: ob });
      }
      a = b; oa = ob;
    }
    return out;
  }
  // Old names that browsers still report (Chromium says Asia/Calcutta).
  const RENAMED = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh", Katmandu: "Kathmandu", Rangoon: "Yangon", Kiev: "Kyiv",
    Uzhgorod: "Uzhhorod", Zaporozhye: "Zaporizhzhia", Godthab: "Nuuk", Ulan_Bator: "Ulaanbaatar", Dacca: "Dhaka", Thimbu: "Thimphu" };
  const isUTC = (tz) => /^(Etc\/)?(UTC|GMT|Universal|Zulu|UCT)$/i.test(tz || "");
  function zoneName(tz) {
    if (!tz) return "";
    if (isUTC(tz)) return "UTC";
    if (/^US\//.test(tz)) return tz.replace(/_/g, " ");       // "US/Central", as BM shows it
    const city = tz.split("/").pop();
    return (RENAMED[city] || city).replace(/_/g, " ");
  }
  function hoursText(min) {
    const a = Math.abs(min);
    return (min < 0 ? "−" : "+") + Math.floor(a / 60) + (a % 60 ? ":" + String(a % 60).padStart(2, "0") : "");
  }
  function offsetText(min) { return "UTC" + hoursText(min); }
  // Difference between two zones, e.g. "+5 h", "−9:30 h", "same time".
  function diffText(min) { return min ? hoursText(min) + " h" : "same time"; }
  // The instance's offset now, from BM's header: "(CST GMT-06:00)" -> -360.
  function headerOffset(text) {
    const m = /\bGMT\s*(?:([+-])(\d{1,2}):?(\d{2}))?\s*\)/.exec(String(text || ""));
    if (!m) return null;
    return m[1] ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
  }
  const fmtCache = {};
  // kind: "time", "day" or "full". Dates outside this year show the year.
  function fmt(ms, tz, kind) {
    const yr = kind !== "time" && wallOf(ms, tz || "UTC").y !== new Date().getFullYear();
    const key = tz + "|" + kind + (yr ? "|y" : "");
    const opts = kind === "time" ? { hour: "numeric", minute: "2-digit" }
      : kind === "day" ? { weekday: "short", month: "short", day: "numeric" }
      : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
    if (yr) opts.year = "numeric";
    const f = fmtCache[key] || (fmtCache[key] = new Intl.DateTimeFormat(undefined, Object.assign({ timeZone: tz || undefined }, opts)));
    return f.format(new Date(ms));
  }
  // Same calendar day in both zones? Returns -1, 0 or 1 (day of a vs b).
  function dayDelta(ms, tzA, tzB) {
    const a = wallOf(ms, tzA), b = wallOf(ms, tzB);
    return Math.sign(Date.UTC(a.y, a.mo - 1, a.d) - Date.UTC(b.y, b.mo - 1, b.d));
  }
  // "22 days ago", "in 3 h", "in 5 min", "now"
  function relText(ms, now) {
    const d = ms - now, a = Math.abs(d), min = Math.round(a / 60000);
    if (min < 1) return "now";
    let t;
    if (min < 90) t = min + " min";
    else if (a < 36 * 3600e3) t = Math.round(a / 3600e3) + " h";
    else { const days = Math.round(a / 864e5); t = days < 60 ? days + " days" : days < 700 ? Math.round(days / 30.4) + " months" : Math.round(days / 365.25) + " years"; }
    return d < 0 ? t + " ago" : "in " + t;
  }

  /* ---------- dates in BM's text ----------
     Seen on real screens:
       Ends on 1/30/2027 6:00:00 pm                         campaigns
       10/31/2026 7:00:00 pm to 11/30/2026 6:00:00 pm       campaigns, promotions
       10/31/2026 7:00 pm - 11/30/2026 6:00 pm              a campaign's experiences
       12/22/2026 3:17:02 am                                jobs
       12/17/26 4:05:09 am US/Central                       orders (names its zone)
     Dates without a time are left alone: a day can't be converted. */
  const DATE_SRC = "(?:(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})([/.])(\\d{1,2})\\5(\\d{4}|\\d{2}))";
  const TIME_SRC = "(\\d{1,2}):(\\d{2})(?::\\d{2}(?:\\.\\d+)?)?(?:\\s*([AaPp])\\.?[Mm]\\b\\.?)?";
  const ZONE_SRC = "(?:\\s+((?:Etc|US|Africa|America|Antarctica|Asia|Atlantic|Australia|Brazil|Canada|Europe|Indian|Mexico|Pacific)\\/[A-Za-z_+\\-\\/0-9]+|UTC|GMT)(?![\\w+-]))?";
  const DATE_TIME = new RegExp("(?<![\\d/.-])" + DATE_SRC + "(?:T|,?\\s+)" + TIME_SRC + ZONE_SRC, "g");
  const DATE_ONLY = new RegExp("^" + DATE_SRC + "$");
  function readDate(m, i, order) {
    let y, mo, d;
    if (m[i]) { y = +m[i]; mo = +m[i + 1]; d = +m[i + 2]; }
    else {
      const a = +m[i + 3], b = +m[i + 5];
      y = +m[i + 6]; if (m[i + 6].length === 2) y += 2000;
      const dayFirst = m[i + 4] === "." || order === "dmy" ? !(b > 12) : a > 12;
      if (dayFirst) { d = a; mo = b; } else { mo = a; d = b; }
    }
    if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate() || y < 1970 || y > 2200) return null;
    return { y, mo, d };
  }
  function readTime(m, i) {
    let h = +m[i]; const mi = +m[i + 1];
    if (m[i + 2]) { if (h < 1 || h > 12) return null; h = h % 12 + (/p/i.test(m[i + 2]) ? 12 : 0); }
    return h > 23 || mi > 59 ? null : { h, mi };
  }
  // Every date with a time in `text`: [{ y, mo, d, h, mi, zone, index, end }].
  // order: "dmy" when the page writes 31/10/2026.
  function findDates(text, order) {
    text = String(text || "");
    const out = [];
    if (text.length > 400 || !/\d:\d/.test(text)) return out;
    DATE_TIME.lastIndex = 0;
    let m;
    while ((m = DATE_TIME.exec(text)) && out.length < 6) {
      const d = readDate(m, 1, order), t = readTime(m, 8);
      if (!d || !t) continue;
      out.push(Object.assign(d, t, { zone: m[11] && zoneValid(m[11]) ? m[11] : "", index: m.index, end: m.index + m[0].length }));
    }
    return out;
  }
  function parseDate(s, order) { const m = DATE_ONLY.exec(String(s || "").trim()); return m ? readDate(m, 1, order) : null; }
  function parseTime(s) { const m = new RegExp("^" + TIME_SRC + "$").exec(String(s || "").trim()); return m ? readTime(m, 1) : null; }
  // What stands behind a time and says its zone: "Z", "GMT+01:00", "UTC+1", "-0500", "EST".
  // -> { min, zone, all: nothing comes after it }, { unsure: "BST" } for letters that
  // mean a different zone in different countries, or null.
  const LETTERS = { EST: -300, EDT: -240, CST: -360, CDT: -300, MST: -420, MDT: -360, PST: -480, PDT: -420, AKST: -540, AKDT: -480, HST: -600, WET: 0, WEST: 60, CET: 60, CEST: 120, EET: 120, EEST: 180, MSK: 180, JST: 540, KST: 540, AEST: 600, AEDT: 660, NZST: 720, NZDT: 780, BST: null, IST: null, AST: null, GST: null };
  function zoneBehind(s) {
    const m = /^(?:\s?(?:GMT|UTC)\s?([+\u2212-])(\d\d?)(?::?(\d\d))?|\s?([+\u2212-])(\d\d):?(\d\d)|([+-])(\d\d)|\s?(Z|GMT|UTC)|\s\(?([A-Z]{3,4})\)?)(?![\w:/+-])/.exec(s); if (!m) return null;
    const all = m[0].length === s.trimEnd().length; if (m[9]) return { min: 0, zone: "UTC", all };
    if (m[10]) { if (!Object.prototype.hasOwnProperty.call(LETTERS, m[10])) return null; const min = LETTERS[m[10]]; return min === null ? { unsure: m[10], all } : { min, zone: m[10] + " (" + offsetText(min) + ")", all }; }
    const h = +(m[2] || m[5] || m[8]), mi = +(m[3] || m[6] || 0), min = ((m[1] || m[4] || m[7]) === "+" ? 1 : -1) * (h * 60 + mi); if (h > 14 || mi > 59) return null; return { min, zone: min ? offsetText(min) : "UTC", all };
  }
  // One moment in whatever way somebody has it: a line of a log, BM's own dates,
  // ISO, as browsers, mail and web servers write it, the seconds or milliseconds
  // since 1970, or only a time (today's).
  // tz: the zone when the text doesn't name one. -> { ms, zone, how } or null;
  // zone: "" when it was the one given. how: "count", "date" or "time".
  // unsure: letters for a zone that can mean several.
  const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec", CLOCK = "(\\d{1,2}):(\\d\\d)(?::\\d\\d)?", WORDY = new RegExp("\\b(?:(\\d{1,2})([ /-])([A-Z][a-z]{2})[a-z]*\\2(\\d{4})(?:,? +|:)|([A-Z][a-z]{2})[a-z]* (\\d{1,2}),? (\\d{4}),? +)" + CLOCK + "(?:\\s*([AaPp])\\.?[Mm]\\b)?");
  function readMoment(text, tz, now, order) {
    const s = String(text || "").trim(); if (!s || s.length > 400) return null;
    const ok = (ms, zone, how) => ms > 0 && ms < 72e11 ? { ms, zone, how } : null;
    let m = /^(\d{10}|\d{13})(?:\.\d+)?$/.exec(s); if (m) return ok(m[1].length === 10 ? Math.round(parseFloat(s) * 1000) : +m[1], "UTC", "count");
    let w = null, end = 0, from = 0, how = "date";
    if ((m = WORDY.exec(s))) {
      const mo = MONTHS.indexOf(m[3] || m[5]) / 3 + 1, t = readTime(m, 8), d = t && mo >= 1 && mo % 1 === 0 && readDate([0, m[4] || m[7], String(mo).padStart(2, "0"), (m[1] || m[6]).padStart(2, "0")], 1);
      if (d) { w = Object.assign(d, t, { zone: "" }); from = m.index; end = from + m[0].length; }
    }
    if (!w && (w = findDates(s, order)[0])) { from = w.index; end = w.end; }
    if (!w) {
      m = new RegExp("^" + TIME_SRC).exec(s); const t = m && readTime(m, 1), rest = t ? s.slice(m[0].length) : "", z = rest && zoneBehind(rest); if (!t || rest && !(z && z.all)) return null;
      const at = now || Date.now(), day = z && z.zone ? wallOf(at + z.min * 60000, "UTC") : wallOf(at, tz); w = Object.assign({ y: day.y, mo: day.mo, d: day.d, zone: "" }, t); end = m[0].length; how = "time";
    }
    // The seconds, which the dates on BM's pages don't need.
    const x = /(?<!\d)\d{1,2}:\d\d(?::(\d\d)(?:[.,](\d{1,9}))?)?/.exec(s.slice(from)), more = x && x[1] ? +x[1] * 1000 + +((x[2] || "") + "000").slice(0, 3) : 0; if (more > 60999) return null;
    const z = w.zone ? null : zoneBehind(s.slice(end).replace(/^[.,]\d+/, ""));
    if (z && z.zone) return ok(Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi) + more - z.min * 60000, z.zone, how);
    // status and later: the clocks go forward or back just then (see wallToUtc).
    const r = wallToUtc(w, w.zone || tz), out = ok(r.ms + more, w.zone === "GMT" ? "UTC" : w.zone, how); if (out && r.status !== "ok") Object.assign(out, { status: r.status, later: r.later + more }); if (out && z) out.unsure = z.unsure; return out;
  }
  // Does this text show that the page writes the day first?
  function dayFirst(text) {
    const m = /(?<![\d/])(\d{1,2})\/(\d{1,2})\/(?:\d{4}|\d{2})(?![\d/])/.exec(String(text || ""));
    return !!m && +m[1] > 12 && +m[2] <= 12;
  }
  // A schedule: { start, end } (either may be missing), or null when the text
  // is something else, such as when a job ran.
  function parseSchedule(text, order) {
    const s = String(text || "").trim();
    const f = findDates(s, order);
    if (!f.length || f.length > 2 || f[f.length - 1].end !== s.length) return null;
    const before = s.slice(0, f[0].index).trim();
    if (f.length === 2) return !before && /^(to|until|through|[-–—])$/i.test(s.slice(f[0].end, f[1].index).trim()) ? { start: f[0], end: f[1] } : null;
    if (/^(ends?|until)( on)?:?$/i.test(before)) return { end: f[0] };
    if (/^(starts?|begins?|from)( on)?:?$/i.test(before)) return { start: f[0] };
    return null;
  }
  // What a schedule means now. It speaks only about the dates: something can be
  // inside its dates and still be switched off, so this never says "live".
  function scheduleState(sch, tz, now) {
    const at = (p) => p ? wallToUtc(p, p.zone || tz).ms : null;
    const a = at(sch.start), b = at(sch.end);
    if (b != null && b <= now) return { state: "ended", text: "Ended " + relText(b, now) };
    if (a != null && a > now) return { state: "soon", text: "Starts " + relText(a, now) };
    if (b != null) return { state: "open", text: "Ends " + relText(b, now) };
    return { state: "open", text: "Started " + relText(a, now) };
  }

  /* ---------- privacy: labels, not guesses ----------
     Every value in BM sits next to a label ("Phone:") or under a column header
     ("Email"). What to blur follows from that label. */
  function normLabel(s) {
    return String(s || "").replace(/[*:]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 60);
  }
  const PRIVACY_GROUPS = [
    { id: "names", name: "Names", eg: "Customer, First Name, Login", re: /^((customer|first|last|second|middle|full|billing|shipping|contact|recipient|card ?holder)'?s? ?name|customer|login|user ?name|company( name)?|salutation|name on card)$/ },
    { id: "contact", name: "Email and phone", eg: "Email, Phone, Mobile", re: /^(.*\be-?mail( address)?|(.* )?(tele)?phone( (number|no\.?|home|mobile|business))?|(.* )?(mobile|cell)( (phone|number))?|fax|recipient e-?mail)$/ },
    { id: "address", name: "Address, birthday", eg: "Address 1, Postal Code, IP Address", re: /^((.* )?address( ?(line )?\d)?|street|house number|suite( no\.?)?|post(al)? ?(code|box)|zip( code)?|city|ip address|remote (host|address)|(next )?birthday|birth date|date of birth)$/ },
    { id: "secrets", name: "Passwords, keys", eg: "Client Secret, API Key", re: /^((.* )?token|.*\b(password|passphrase|secret|api ?key|access ?key|private ?key|(access|auth|refresh|api) token|credentials?)( .*)?)$/ }
  ];
  // rules: { off: [group ids], add: [labels], skip: [labels] }. Returns the
  // reason to blur ("names", "own", …) or "".
  function privacyReason(label, rules) {
    const l = normLabel(label);
    if (!l) return "";
    rules = rules || {};
    if ((rules.skip || []).indexOf(l) >= 0) return "";
    if ((rules.add || []).indexOf(l) >= 0) return "own";
    const off = rules.off || [];
    const g = PRIVACY_GROUPS.find((x) => off.indexOf(x.id) < 0 && x.re.test(l));
    return g ? g.id : "";
  }
  // Flip one label: what's blurred is left alone from now on, and the reverse.
  function togglePrivacyLabel(label, rules) {
    const l = normLabel(label), r = normalizePrivacy(rules);
    if (!l) return r;
    const was = !!privacyReason(l, r);
    r.add = r.add.filter((x) => x !== l); r.skip = r.skip.filter((x) => x !== l);
    const base = !!privacyReason(l, r);
    if (was && base) r.skip.push(l);
    if (!was && !base) r.add.push(l);
    return r;
  }
  function normalizePrivacy(r) {
    r = r && typeof r === "object" ? r : {};
    const list = (a) => (Array.isArray(a) ? a : []).filter((x) => typeof x === "string").map(normLabel).filter((x, i, all) => x && all.indexOf(x) === i).slice(0, 100);
    return { off: list(r.off).filter((x) => PRIVACY_GROUPS.some((g) => g.id === x)), add: list(r.add), skip: list(r.skip) };
  }
  const RE_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
  const hasEmail = (s) => { s = String(s || ""); return s.length < 4000 && s.indexOf("@") > 0 && RE_EMAIL.test(s); };

  // Find a field: every word has to be in the label, or all of it in the value.
  // One or two letters only count at the start of a word ("id" isn't "Width").
  // BM doesn't put attribute IDs in the page, but an ID is mostly the name
  // written together: "c_stickerType1" finds "Sticker Type 1".
  function matchField(label, value, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return true;
    const has = (s, w) => w.length > 2 ? s.indexOf(w) >= 0 : s.split(/[^\p{L}\p{N}]+/u).some((x) => x.indexOf(w) === 0);
    const l = String(label || "").toLowerCase(), join = (s) => s.replace(/[^\p{L}\p{N}]+/gu, "");
    const id = join(q.replace(/^(c_|custom\.)/, ""));
    return q.split(/\s+/).every((w) => has(l, w)) || (id.length > 2 && join(l).indexOf(id) >= 0) || has(String(value || "").toLowerCase(), q);
  }

  const fieldName = (s) => String(s || "").replace(/[*:]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  // Several searches at once: any of them has to match, or all of them. A term
  // is { t: text } for a search, or { t: name, x: true } for one picked field;
  // picked fields always show, any/all is about the searches.
  function matchTerms(item, value, terms, all) {
    if (terms.some((k) => k.x && item.name.toLowerCase() === k.t.toLowerCase())) return true;
    const texts = terms.filter((k) => !k.x), hit = (k) => matchField(item.label, value, k.t);
    return texts.length > 0 && (all ? texts.every(hit) : texts.some(hit));
  }
  // What Find a field remembers. now: { screen: { terms, all, pause } }, the
  // searches in use on each kind of screen; sets: [{ name, on, terms, all }].
  function normalizeFieldSets(f) {
    f = f && typeof f === "object" ? f : {};
    const key = (k) => typeof k === "string" && /^[\w-]{1,60}$/.test(k) && !(k in {});
    const terms = (a) => (Array.isArray(a) ? a : []).filter((k) => k && typeof k.t === "string").map((k) => {
      const t = k.t.replace(/\s+/g, " ").trim().slice(0, 100);
      return k.x === true ? { t, x: true } : { t };
    }).filter((k, i, l) => k.t && l.findIndex((o) => o.t.toLowerCase() === k.t.toLowerCase() && !!o.x === !!k.x) === i).slice(0, 60);
    const now = {};
    Object.keys(f.now && typeof f.now === "object" ? f.now : {}).filter(key).slice(0, 40).forEach((k) => {
      const v = f.now[k] || {}, t = terms(v.terms);
      if (t.length) now[k] = { terms: t, all: v.all === true, pause: v.pause === true, name: typeof v.name === "string" ? v.name.slice(0, 40) : "" };
    });
    const sets = (Array.isArray(f.sets) ? f.sets : []).map((s) => s && typeof s.name === "string" && key(s.on)
      ? { name: s.name.replace(/\s+/g, " ").trim().slice(0, 40), on: s.on, terms: terms(s.terms), all: s.all === true } : null)
      .filter((s) => s && s.name && s.terms.length).slice(0, 60);
    return { now, sets };
  }

  /* ---------- HTML / JSON ---------- */
  function looksLikeHTML(s) {
    s = String(s || "");
    return s.length >= 6 && s.length < 500000 && /<([a-z][a-z0-9-]*)\b[^>]*>/i.test(s) && !/^\s*[{[]/.test(s) && !/^\s*<\?xml/.test(s);
  }
  function looksLikeJSON(s) {
    s = String(s || "").trim();
    return s.length >= 2 && s.length < 500000 && ((/^\{/.test(s) && /\}$/.test(s) && !/^\{\{/.test(s)) || (/^\[/.test(s) && /\]$/.test(s)));
  }

  // BM fills these in when the storefront renders the content:
  //   $url('Page-Show','cid','about')$        a link
  //   $include('Some-Pipeline', …)$           another piece of page, or, inside
  //                                           src="", the address of an image
  //   images/hero.jpg?$staticlink$            a file in the content library
  // Resolve what can be known from the text alone. Library files become
  // "sfcc-lib:<path>" for the page to look up; the rest is listed in `notes`.
  const IMG_EXT = "\\.(?:png|jpe?g|gif|webp|svg|avif)";
  function resolveContent(html) {
    let links = 0; const includes = [], files = [];
    const lib = (p) => {
      p = p.replace(/^\.?\//, "").trim();
      if (files.indexOf(p) < 0) files.push(p);
      return "sfcc-lib:" + encodeURI(p).replace(/['()]/g, (c) => "%" + c.charCodeAt(0).toString(16));
    };
    const quoted = new RegExp("(['\"])([^'\"]+?" + IMG_EXT + ")\\1", "i");
    let out = String(html || "")
      // An include that names an image file, wherever it is used as an address.
      .replace(/\$include\(((?:[^$]|\$(?!\s*["'<\s]))*?)\)\$/g, (m, args, at, all) => {
        const f = quoted.exec(args);
        const before = all.slice(Math.max(0, at - 40), at);
        const inAttr = /(?:=\s*["']?|url\(\s*["']?|,\s*)$/i.test(before);
        if (f) return lib(f[2]);
        const name = (/^\s*['"]([^'"]+)/.exec(args) || ["", "?"])[1];
        includes.push(name);
        return inAttr ? "" : '<span class="sfcc-include">' + name.replace(/[<>&"]/g, "") + "</span>";
      })
      .replace(/\$(?:url|httpUrl|httpsUrl)\([^$]*?\)\$/g, () => { links++; return "#"; })
      .replace(/([^\s"'(),]+)\?\$(?:staticlink|urlstatic)\$/g, (m, p) => /^(https?:)?\/\//i.test(p) ? p : lib(p));
    return { html: out, links, includes: includes.filter((x, i) => includes.indexOf(x) === i), files };
  }
  // Content libraries the text itself names, e.g. RefArchSharedLibrary.
  function librariesIn(html) {
    const out = [];
    String(html || "").replace(/\/Library-Sites-([\w.-]+)\//g, (m, id) => { if (out.indexOf(id) < 0) out.push(id); return m; });
    return out;
  }

  const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|param|keygen)$/i;
  const AUTO_CLOSE = /^(p|li|dt|dd|tr|td|th|thead|tbody|tfoot|option|optgroup|colgroup|caption|rt|rp)$/i;
  const SVG_LEAF = /^(path|circle|rect|line|polyline|polygon|ellipse|use|stop)$/i;
  // Quick checks for HTML a merchant pastes into a content asset.
  function lintHTML(html) {
    html = String(html || "");
    const issues = [];
    const stripped = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "");
    const stack = [];
    const tagRe = /<\/?([a-zA-Z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
    let m, imgNoAlt = 0;
    while ((m = tagRe.exec(stripped))) {
      const name = m[1].toLowerCase(), closing = m[0][1] === "/", selfClosed = /\/\s*>$/.test(m[0]);
      if (name === "img" && !closing && !/\balt\s*=/i.test(m[2])) imgNoAlt++;
      if (closing) {
        const i = stack.lastIndexOf(name);
        if (i < 0) { if (!AUTO_CLOSE.test(name) && !SVG_LEAF.test(name)) issues.push({ kind: "stray", text: "</" + name + "> closes nothing" }); continue; }
        stack.splice(i).slice(1).forEach((x) => { if (!AUTO_CLOSE.test(x) && !SVG_LEAF.test(x)) issues.push({ kind: "unclosed", text: "<" + x + "> isn't closed" }); });
      } else if (!VOID.test(name) && !selfClosed) stack.push(name);
    }
    stack.forEach((x) => { if (!AUTO_CLOSE.test(x) && !SVG_LEAF.test(x)) issues.push({ kind: "unclosed", text: "<" + x + "> isn't closed" }); });
    if (imgNoAlt) issues.push({ kind: "alt", text: imgNoAlt + (imgNoAlt === 1 ? " image has" : " images have") + " no alt text" });
    const insecure = (html.match(/\b(?:src|href)\s*=\s*["']?http:\/\//gi) || []).length;
    if (insecure) issues.push({ kind: "http", text: insecure + " http:// link" + (insecure === 1 ? "" : "s") + " (use https://)" });
    return issues;
  }
  // JSON.parse with a line and column for the error.
  function checkJSON(s) {
    s = String(s || "");
    try { return { ok: true, value: JSON.parse(s) }; }
    catch (e) {
      const msg = String(e && e.message || "Invalid JSON");
      const p = /position (\d+)/i.exec(msg), lc = /line (\d+) column (\d+)/i.exec(msg);
      let line = 0, col = 0;
      if (lc) { line = +lc[1]; col = +lc[2]; }
      else if (p) { const before = s.slice(0, +p[1]); line = before.split("\n").length; col = +p[1] - before.lastIndexOf("\n"); }
      const hint = /,\s*[}\]]/.test(s) ? "Trailing comma?" : /'[^']*'\s*:/.test(s) ? "Use double quotes" : "";
      return { ok: false, line, col, error: msg.replace(/ in JSON at.*$/, "").replace(/, "[\s\S]*$/, ""), hint };
    }
  }

  root.SFCCLABS = Object.assign(root.SFCCLABS || {}, {
    lib: true, EXPERIMENTS, BM_PARTS, packPart, setParts, part,
    KEYS, keyFor, keyText, bmPath, envShort,
    zoneValid, allZones, wallOf, offsetMin, wallToUtc, transitions, zoneName, isUTC, offsetText, diffText, headerOffset, fmt, dayDelta, relText,
    findDates, parseDate, parseTime, readMoment, dayFirst, parseSchedule, scheduleState,
    normLabel, PRIVACY_GROUPS, privacyReason, togglePrivacyLabel, normalizePrivacy, hasEmail, matchField, fieldName, matchTerms, normalizeFieldSets,
    looksLikeHTML, looksLikeJSON, resolveContent, librariesIn, lintHTML, checkJSON
  });
})(typeof window !== "undefined" ? window : this);

/* Tools › Your own tools: the rules. What a tool somebody made may read from BM, and
   what it may show. The code of such a tool runs in a sealed box (box.html), and
   everything that comes out of the box goes through here first: nothing in it is
   trusted. No page, no Chrome in this file. Tests: test/own.test.js.

     describe(raw)      what the tool says about itself -> { tool } or { problem }
     request(raw, may)  what it asks BM for -> { path, body } or { no: why }
     table(raw)         what it wants to show -> a note and rows we can draw
     answers(ask, raw)  what the user typed into its questions, tidied
     stored(raw)        the tools the user added, as they're kept in the browser */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);
  // No control characters, and none that turn the writing direction around.
  const text = (v, max) => String(v == null ? "" : typeof v === "object" ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, max || 300);

  /* ---------- what can be read ----------
     Everything not in this list is refused. On purpose not in it: customers, orders,
     BM's users, site preferences and jobs (both can hold keys and passwords). * is one
     part of the address. "find" is a search: a POST that only reads. */
  const DEFS = ["system_object_definitions", "custom_object_definitions"];
  const AREAS = [
    { id: "products", name: "Products", get: ["products/*", "products/*/variations"], find: ["product_search"] },
    { id: "categories", name: "Catalogs and categories", get: ["catalogs", "catalogs/*", "catalogs/*/categories", "catalogs/*/categories/*", "catalogs/*/categories/*/products"],
      find: ["category_search", "catalogs/*/category_search", "catalogs/*/categories/*/category_product_assignment_search"] },
    { id: "stock", name: "Stock", get: ["inventory_lists", "inventory_lists/*", "inventory_lists/*/product_inventory_records", "inventory_lists/*/product_inventory_records/*"], find: ["inventory_list_search"] },
    { id: "promotions", name: "Campaigns, promotions and content slots", get: ["sites/*/campaigns", "sites/*/campaigns/*", "sites/*/promotions/*", "sites/*/slots", "sites/*/slot_configurations"],
      find: ["sites/*/campaign_search", "sites/*/promotion_search", "sites/*/promotion_campaign_assignment_search", "sites/*/slot_configuration_search", "sites/*/slot_configuration_campaign_assignment_search"] },
    { id: "coupons", name: "Coupons", get: ["sites/*/coupons", "sites/*/coupons/*"], find: ["sites/*/coupon_search"] },
    { id: "content", name: "Content", get: ["libraries/*/content/*", "libraries/*/folders/*", "libraries/*/folders/*/sub_folders", "libraries/*/folders/*/content"], find: [] },
    { id: "groups", name: "Customer groups, not who is in them", get: ["sites/*/customer_groups", "sites/*/customer_groups/*"], find: ["sites/*/customer_group_search"] },
    { id: "sources", name: "Source codes", get: ["sites/*/source_code_groups", "sites/*/source_code_groups/*"], find: ["sites/*/source_code_group_search"] },
    { id: "stores", name: "Stores", get: ["sites/*/stores", "sites/*/stores/*"], find: ["sites/*/store_search"] },
    { id: "sites", name: "Sites", get: ["sites", "sites/*"], find: [] },
    { id: "attributes", name: "Attributes and their groups", get: DEFS.flatMap((d) => [d, d + "/*", d + "/*/attribute_definitions", d + "/*/attribute_definitions/*", d + "/*/attribute_groups", d + "/*/attribute_groups/*"]),
      find: ["system_object_definition_search"].concat(DEFS.flatMap((d) => [d + "/*/attribute_definition_search", d + "/*/attribute_group_search"])) }
  ];
  const area = (id) => AREAS.find((a) => a.id === id);
  const fits = (pattern, parts) => { const p = pattern.split("/"); return p.length === parts.length && p.every((x, i) => x === "*" || x === parts[i]); };
  // The definition of a preference has its default value, which can be a key too.
  const PRIVATE = /preferences$/i;
  const PARAMS = ["select", "expand", "start", "count", "levels", "locale"], BODY = ["query", "select", "expand", "start", "count", "sorts"];
  const MOST = 200, LONG = 60000;

  /* raw: { find: true for a search, path: ["products", "123"] or "products/123", more: the
     parameters of a read, or a search's body }. may: the ids of what it's allowed to read.
     -> { path, body } for L.api, or { no: why, for whoever writes the tool }. */
  function request(raw, may) {
    if (!isObj(raw)) return { no: "This isn't a request." };
    const list = Array.isArray(raw.path) ? raw.path : String(raw.path == null ? "" : raw.path).replace(/^\/+|\/+$/g, "").split("/");
    const parts = list.map((p) => typeof p === "string" || typeof p === "number" ? String(p) : "");
    if (!parts.length || parts.length > 8 || parts.some((p) => !p || p.length > 256 || p === "." || p === ".." || /[\u0000-\u001f\\]|%(?:2e|2f|5c)/i.test(p))) return { no: "The address has an empty or impossible part: " + text(list.join("/"), 120) };
    const find = !!raw.find, shown = text(parts.join("/"), 120), has = AREAS.filter((a) => (find ? a.find : a.get).some((p) => fits(p, parts)));
    if (!has.length || parts.some((p, i) => i === 1 && DEFS.includes(parts[0]) && PRIVATE.test(p))) {
      const other = AREAS.find((a) => (find ? a.get : a.find).some((p) => fits(p, parts)));
      return { no: other ? shown + " is " + (find ? "read with bm.get, not searched." : "searched with bm.search, not read with bm.get.") : "Tools can't read this: " + shown };
    }
    if (!has.some((a) => (may || []).includes(a.id))) return { no: shown + " needs \"" + has[0].id + "\" in the tool's reads." };
    const more = isObj(raw.more) ? raw.more : {}, n = (v, max) => Math.max(0, Math.min(max, Math.floor(+v) || 0)), path = parts.map(encodeURIComponent).join("/");
    const tidy = {};
    for (const k of Object.keys(more)) {
      if (!(find ? BODY : PARAMS).includes(k)) return { no: "\"" + text(k, 40) + "\" can't be used here. Known: " + (find ? BODY : PARAMS).join(", ") };
      tidy[k] = k === "count" ? Math.max(1, n(more[k], MOST)) : k === "start" ? n(more[k], 1e6) : more[k];
    }
    if (find) {
      if (!isObj(tidy.query)) tidy.query = { match_all_query: {} };
      if (!tidy.select) tidy.select = "(**)";                       // BM gives only the IDs without it
      return JSON.stringify(tidy).length > LONG ? { no: "The search is too long. Ask for fewer at a time." } : { path, body: tidy };
    }
    const q = Object.keys(tidy).map((k) => k + "=" + encodeURIComponent(Array.isArray(tidy[k]) ? tidy[k].map(String).join(",") : String(tidy[k]))).join("&");
    return q.length > 6000 ? { no: "The address is too long." } : { path: path + (q ? "?" + q : ""), body: null };
  }

  /* ---------- what a tool says about itself ---------- */
  const KINDS = ["text", "list", "number", "switch", "choice"], ID = /^[a-z][a-z0-9-]{2,39}$/, WORD = /^[A-Za-z][A-Za-z0-9_]{0,29}$/;
  function question(raw) {
    if (!isObj(raw) || !WORD.test(raw.id || "")) return null;
    const q = { id: raw.id, label: text(raw.label, 80) || raw.id, kind: raw.kind === undefined ? "text" : raw.kind, hint: text(raw.hint, 200) };
    if (!KINDS.includes(q.kind)) return null;
    if (q.kind === "choice") {
      q.options = (Array.isArray(raw.options) ? raw.options : []).slice(0, 60).map((o) => Array.isArray(o) ? [text(o[0], 100), text(o[1], 100) || text(o[0], 100)] : [text(o, 100), text(o, 100)]).filter((o) => o[1]);
      if (!q.options.length) return null;
    }
    if (raw.value !== undefined) q.value = answer(q, raw.value);
    return q;
  }
  // What comes in is what it says; problem is for the person who makes the tool.
  function describe(raw) {
    const no = (problem) => ({ problem });
    if (!isObj(raw)) return no("The file has to call tool({ … }) once. It didn't.");
    if (!ID.test(raw.id || "")) return no("It needs an id of small letters, digits and hyphens, like id: \"empty-categories\".");
    const name = text(raw.name, 60), about = text(raw.about, 400);
    if (!name) return no("It needs a name, like name: \"Empty categories\".");
    if (!about) return no("It needs a few words about what it does: about: \"…\".");
    if (raw.run !== true) return no("It needs a function that does the work: async run(bm, answers) { … }.");
    const reads = Array.isArray(raw.reads) ? [...new Set(raw.reads)] : [], odd = reads.find((r) => !area(r));
    if (odd !== undefined) return no("\"" + text(odd, 40) + "\" isn't something a tool can read. Known: " + AREAS.map((a) => a.id).join(", ") + ".");
    const ask = Array.isArray(raw.ask) ? raw.ask.map(question) : [];
    if (ask.length > 12) return no("Twelve questions is the most.");
    const bad = ask.findIndex((q) => !q);
    if (bad >= 0) return no("Question " + (bad + 1) + " in ask isn't right. It needs an id, a label and a kind: " + KINDS.join(", ") + ". A choice needs options.");
    if (new Set(ask.map((q) => q.id)).size < ask.length) return no("Two questions in ask have the same id.");
    return { tool: { id: raw.id, name, about, by: text(raw.by, 60), version: text(raw.version, 20), reads: AREAS.filter((a) => reads.includes(a.id)).map((a) => a.id), ask } };
  }
  const names = (reads) => AREAS.filter((a) => (reads || []).includes(a.id)).map((a) => a.name);
  // What this one wants to read and the other one didn't.
  const extra = (reads, had) => (reads || []).filter((r) => !(had || []).includes(r));

  /* ---------- the user's answers ---------- */
  // Pasted from a sheet or a ticket: one on each line, or commas between them.
  const listIn = (v) => [...new Set((Array.isArray(v) ? v.map(String) : String(v == null ? "" : v).split(/[\n\r\t,;]+/)).map((x) => x.trim().slice(0, 256)).filter(Boolean))].slice(0, 5000);
  function answer(q, v) {
    if (q.kind === "list") return listIn(v);
    if (q.kind === "switch") return v === true || v === "true";
    if (q.kind === "number") return v === "" || v == null || !Number.isFinite(+v) ? null : +v;
    if (q.kind === "choice") { const s = v == null ? "" : String(v); return q.options.some((o) => o[0] === s) ? s : q.options[0][0]; }
    return String(v == null ? "" : v).slice(0, 5000);
  }
  const answers = (ask, raw) => Object.fromEntries((ask || []).map((q) => [q.id, answer(q, raw && own(raw, q.id) ? raw[q.id] : q.value)]));

  /* ---------- what it shows ---------- */
  // Screens a cell can lead to: the name in a tool -> the kind in L.search.address.
  const LINKS = { product: "product", category: "category", catalog: "catalog", promotion: "promo", campaign: "campaign", coupon: "coupon", content: "content", group: "group", source: "source", store: "store" };
  const TONES = ["good", "bad", "quiet"];
  /* A cell: text, a number, yes or no, several texts, or an object from bm.link, bm.when,
     bm.good, bm.bad or bm.quiet. -> { t: what's written, n: a number, at: a time, all: several,
     go: { k, id, g }, tone } with only what applies. */
  function cell(v) {
    if (v == null || v === "") return { t: "" };
    if (typeof v === "boolean") return { t: v ? "Yes" : "No" };
    if (typeof v === "number") return Number.isFinite(v) ? { t: v.toLocaleString("en", { maximumFractionDigits: 6 }), n: v } : { t: "" };
    if (typeof v === "string") return { t: text(v, 500) };
    if (Array.isArray(v)) { const all = v.slice(0, 50).map((x) => cell(x).t).filter(Boolean); return { t: all.join(", ").slice(0, 1000), all }; }
    if (!isObj(v)) return { t: "" };
    const at = v.at === undefined ? NaN : typeof v.at === "number" ? v.at : Date.parse(v.at);
    const c = Number.isFinite(at) && Math.abs(at) < 8e15 ? { t: "", at } : v.t !== undefined && !isObj(v.t) ? cell(v.t) : { t: "" };
    if (TONES.includes(v.tone)) c.tone = v.tone;
    if (c.at === undefined && isObj(v.link) && own(LINKS, v.link.kind)) {
      const id = text(v.link.id, 256);
      if (id) { c.go = { k: LINKS[v.link.kind], id, g: text(v.link.catalog, 256) }; if (!c.t) c.t = id; }
    }
    return c;
  }
  const ROWS = 5000, COLS = 12;
  /* raw: a text, or { note, columns: { id: "Product" }, rows: [{ id: … }], group: the column
     whose values you can choose from above the table }.
     -> { note, cols: [{ id, t, num }], rows: [[cell]], group: its place or -1, more: rows left
     out } or { problem }. */
  function table(raw) {
    if (raw == null || typeof raw === "string") return { note: text(raw, 1000), cols: [], rows: [], group: -1, more: 0 };
    if (!isObj(raw)) return { problem: "run() has to return a text, or { columns, rows }." };
    const note = text(raw.note, 1000), list = raw.rows === undefined ? [] : raw.rows;
    if (!Array.isArray(list)) return { problem: "rows has to be a list." };
    if (!list.length && raw.columns === undefined) return { note, cols: [], rows: [], group: -1, more: 0 };
    if (!isObj(raw.columns) || !Object.keys(raw.columns).length) return { problem: "columns has to say what's in each column, like { id: \"Product\", why: \"What's missing\" }." };
    const ids = Object.keys(raw.columns).slice(0, COLS), cols = ids.map((id) => ({ id: text(id, 60), t: text(raw.columns[id], 80), num: false }));
    const odd = list.findIndex((r) => !isObj(r));
    if (odd >= 0) return { problem: "Row " + (odd + 1) + " isn't an object with a value for each column." };
    const rows = list.slice(0, ROWS).map((r) => ids.map((id) => cell(own(r, id) ? r[id] : null)));
    cols.forEach((c, i) => { let some = false; c.num = rows.every((r) => { const x = r[i]; if (x.n !== undefined) some = true; return x.n !== undefined || !x.t && x.at === undefined; }) && some; });
    return { note, cols, rows, group: raw.group === undefined ? -1 : ids.indexOf(raw.group), more: Math.max(0, list.length - ROWS) };
  }
  // The values of the column to choose from, the most common first: [["No picture", 12], …].
  const valuesOf = (c) => c.all && c.all.length ? [...new Set(c.all)] : [c.t];
  function groups(tab) {
    if (!tab || tab.group < 0) return [];
    const m = new Map();
    tab.rows.forEach((r) => valuesOf(r[tab.group]).forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
    return m.size < 2 || m.size > 24 ? [] : [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  // o: { q: words to find, pick: a group's value or null, by: a column's place, down }.
  function view(tab, o, say) {
    const q = String(o && o.q || "").toLowerCase().trim(), pick = o ? o.pick : null, t = (c) => c.at === undefined ? c.t : say ? say(c.at) : String(c.at);
    let rows = tab.rows;
    if (pick != null) rows = rows.filter((r) => valuesOf(r[tab.group]).includes(pick));
    if (q) rows = rows.filter((r) => r.some((c) => t(c).toLowerCase().includes(q)));
    if (o && o.by >= 0) {
      const v = (c) => c.n !== undefined ? c.n : c.at !== undefined ? c.at : c.t.toLowerCase(), empty = (c) => !c.t && c.at === undefined;
      rows = rows.slice().sort((x, y) => {
        const a = x[o.by], b = y[o.by]; if (empty(a) || empty(b)) return empty(a) - empty(b);
        const p = v(a), r = v(b), s = typeof p === "number" && typeof r === "number" ? p - r : String(p).localeCompare(String(r), "en", { numeric: true });
        return o.down ? -s : s;
      });
    }
    return rows;
  }
  // For Excel. What could be read as a formula gets a ' in front.
  function csv(tab, rows, say) {
    const c = (v) => { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [tab.cols.map((x) => c(x.t))].concat(rows.map((r) => r.map((x) => c(x.n !== undefined ? x.n : x.at !== undefined ? say(x.at) : x.t)))).map((l) => l.join(",")).join("\r\n");
  }
  // The IDs in the first column that leads somewhere: { t: its title, ids }, or null.
  function idsOf(tab, rows) {
    const i = tab.cols.findIndex((c, n) => tab.rows.some((r) => r[n].go));
    return i < 0 ? null : { t: tab.cols[i].t, ids: [...new Set(rows.map((r) => r[i].go && r[i].go.id).filter(Boolean))] };
  }

  /* ---------- the file, and the tools that were added ---------- */
  const BIG = 200000, MANY = 30;
  // Copied from a chat with an AI, the code can be between ``` lines.
  function codeIn(v) {
    const s = String(v == null ? "" : v).replace(/^\ufeff/, ""), m = /```[a-z]*[ \t]*\r?\n([\s\S]*?)\r?\n?```/i.exec(s);
    return m && /\btool\s*\(/.test(m[1]) ? m[1] : s;
  }
  // Why this can't be a tool, or "".
  const notCode = (s) => !s.trim() ? "It's empty." : s.length > BIG ? "It's too large. 200 KB is the most." : !/\btool\s*\(/.test(s) ? "This isn't a tool. A tool is a JavaScript file that calls tool({ … })." : "";
  // { id: { tool, code or file: one that comes with the extension, at: when it was added } }
  function stored(raw) {
    const out = {};
    for (const id of Object.keys(isObj(raw) ? raw : {}).slice(0, MANY)) {
      const x = raw[id], d = isObj(x) && isObj(x.tool) ? describe(Object.assign({}, x.tool, { run: true })) : {};
      if (!d.tool || d.tool.id !== id) continue;
      const file = typeof x.file === "string" && /^[a-z][a-z0-9-]{2,39}\.js$/.test(x.file) ? x.file : "";
      if (file || typeof x.code === "string" && !notCode(x.code)) out[id] = Object.assign({ tool: d.tool, at: +x.at || 0 }, file ? { file } : { code: x.code });
    }
    return out;
  }

  L.own = { AREAS, KINDS, LINKS, MANY, request, describe, names, extra, answers, listIn, table, groups, view, csv, idsOf, codeIn, notCode, stored, text };
})(typeof window !== "undefined" ? window : this);

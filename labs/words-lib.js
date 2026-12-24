/* Tools › Translations: the part without a page. Which texts of a record are
   missing in a language, a list for whoever translates them, and that list
   turned into a file for BM's catalog import. No side effects; tested by
   test/words.test.js. Exposes window.SFCCLABS.words.

   An item is { kind, id, name, catalog, vals }, where vals has the texts per
   field and language: { name: { default: "Shoes", de: "Schuhe" } }. Languages
   are written as in "de-AT", and "default" is the original.

   A storefront looks for de-AT, then de, then the default. So a text that's only
   there in de isn't missing in de-AT. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.words) return;

  // [BM's name in the API, ours, the element in a catalog file]
  const FIELDS = {
    product: [["name", "Name", "display-name"], ["short_description", "Short description", "short-description"], ["long_description", "Long description", "long-description"], ["page_title", "Page title", "page-title"], ["page_description", "Page description", "page-description"], ["page_keywords", "Page keywords", "page-keywords"], ["page_url", "Page URL", "page-url"]],
    category: [["name", "Name", "display-name"], ["description", "Description", "description"], ["page_title", "Page title", "page-title"], ["page_description", "Page description", "page-description"], ["page_keywords", "Page keywords", "page-keywords"], ["page_url", "Page URL", "page-url"]],
    promo: [["name", "Name"], ["callout_msg", "Callout message"]]
  };
  // These are kept in an import, but hardly anybody translates them.
  const QUIET = new Set(["page_keywords", "page_url"]);
  const fields = (kind) => FIELDS[kind].filter((f) => !QUIET.has(f[0]));
  const tag = (l) => { const p = String(l).replace(/_/g, "-").split("-"); return p.length > 1 ? p[0].toLowerCase() + "-" + p.slice(1).join("-").toUpperCase() : /^(x-)?default$/i.test(l) ? "default" : p[0].toLowerCase(); };
  const lang = (l) => /^x-default$/i.test(l) ? "default" : tag(l);
  const str = (v) => typeof v === "string" ? v : v && typeof v === "object" ? String(v.source != null ? v.source : v.markup != null ? v.markup : "") : "";

  function item(kind, h, catalog) {
    const id = String(h && (h.id || h.product_id) || ""); if (!id) return null;
    const vals = {};
    FIELDS[kind].forEach(([f]) => {
      const v = h[f]; if (v == null) return;
      const out = {}, l = typeof v === "string" || v.source != null || v.markup != null ? { default: v } : v;
      Object.keys(l).forEach((k) => { const s = str(l[k]); if (s.trim()) out[lang(k)] = s; });
      if (Object.keys(out).length) vals[f] = out;
    });
    const n = vals.name || {};
    return { kind, id, name: (n.default || Object.values(n)[0] || id).slice(0, 200), catalog: String(h.owning_catalog_id || h.catalog_id || catalog || ""), vals };
  }

  /* ---------- what's missing ---------- */
  const plain = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  // state: "own", "same" (own, but word for word the original), "from" (another
  // language stands in: de for de-AT), "missing", or "" when there's no original.
  function look(vals, loc) {
    const v = vals || {}, orig = v.default || "", own = v[loc];
    if (own) return { state: orig && plain(own) === plain(orig) && /\p{L}{3}/u.test(plain(orig)) ? "same" : "own", text: own, orig };
    const up = loc.includes("-") ? loc.split("-")[0] : "";
    if (up && v[up]) return { state: "from", text: v[up], from: up, orig };
    return { state: orig ? "missing" : "", text: "", orig };
  }
  const has = (it, loc, state, only) => fields(it.kind).some(([f]) => (!only || only === f) && look(it.vals[f], loc).state === state);
  function tally(items, loc, only) {
    const t = { missing: 0, same: 0, texts: 0, all: 0 };
    items.forEach((it) => { let m = 0, s = 0; fields(it.kind).forEach(([f]) => { if (only && only !== f) return; const x = look(it.vals[f], loc).state; if (!x) return; t.all++; if (x === "missing") { m++; t.texts++; } else if (x === "same") s++; }); if (m) t.missing++; if (s) t.same++; });
    return t;
  }
  // Languages found in the texts themselves, for when BM doesn't tell the site's.
  function langs(items) { const s = new Set(); items.forEach((it) => Object.values(it.vals).forEach((v) => Object.keys(v).forEach((l) => l !== "default" && s.add(l)))); return [...s].sort(); }

  /* ---------- a list for the translator ---------- */
  // One text per row. A cell that a spreadsheet would run as a formula gets an
  // apostrophe in front, which reading it back takes off again.
  const cell = (v) => { v = String(v == null ? "" : v); if (/^'*[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",;\t\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const bare = (v) => /^'+[=+\-@\t\r]/.test(v) ? v.slice(1) : v;
  const HEAD = ["ID", "Field", "Original"];
  // which: the states to write, e.g. ["missing"].
  function sheet(items, loc, which, only) {
    const out = [HEAD.concat(loc)];
    items.forEach((it) => fields(it.kind).forEach(([f, name]) => { if (only && only !== f) return; const x = look(it.vals[f], loc); if (which.includes(x.state)) out.push([it.id, name, x.orig, x.state === "missing" ? "" : x.text]); }));
    return out;
  }
  const csv = (rows) => "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n");

  // Excel saves in the computer's own character set unless told otherwise.
  function decode(bytes) {
    const b = new Uint8Array(bytes), D = root.TextDecoder || TextDecoder;
    if (b[0] === 0xff && b[1] === 0xfe) return new D("utf-16le").decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new D("utf-16be").decode(b);
    try { return new D("utf-8", { fatal: true }).decode(b); } catch (e) { return new D("windows-1252").decode(b); }
  }
  // "," or ";" or a tab between the cells: whatever the first line has most of.
  function rows(text) {
    text = String(text).replace(/^\ufeff/, "");
    const said = /^sep=(.)\r?\n/i.exec(text); if (said) text = text.slice(said[0].length);
    const first = text.slice(0, (text + "\n").search(/\r|\n/)).replace(/"[^"]*"/g, ""), sep = said ? said[1] : ["\t", ";", ","].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    const out = []; let row = [], v = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { v += c; i++; } else q = false; } else v += c; }
      else if (c === '"' && !v) q = true;
      else if (c === sep) { row.push(v); v = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(v); out.push(row); row = []; v = ""; }
      else v += c;
    }
    if (v || row.length) { row.push(v); out.push(row); }
    return out.filter((r) => r.some((x) => x.trim())).map((r) => r.map(bare));
  }

  const tags = (s) => (String(s).match(/<\/?[a-z][a-z0-9-]*/gi) || []).map((t) => t.toLowerCase()).sort().join(" ");
  // What the translated list changes: { loc, changes: [{ it, field, text, had }],
  // left: [{ id, field, why }], empty }. why: "id" (not here), "field", "tags"
  // (its HTML isn't the original's any more), "old" (the original has changed
  // since), "twice". Rows with "tags" and "old" are left out too: they'd break
  // something, or say something else than the shop. null: it isn't such a list.
  function back(list, items, known) {
    const head = (list[0] || []).map((x) => x.trim()), at = HEAD.map((x) => head.findIndex((y) => y.toLowerCase() === x.toLowerCase()));
    if (at.some((i) => i < 0)) return null;
    const col = head.findIndex((x, i) => !at.includes(i) && known.includes(lang(x))); if (col < 0) return null;
    const loc = lang(head[col]), by = new Map(items.map((it) => [it.id, it])), out = { loc, changes: [], left: [], empty: 0, same: 0 }, seen = new Set();
    list.slice(1).forEach((r) => {
      const id = (r[at[0]] || "").trim(), name = (r[at[1]] || "").trim(), text = (r[col] || "").trim(); if (!id && !text) return;
      if (!text) { out.empty++; return; }
      const it = by.get(id), f = it && fields(it.kind).find((x) => x[1].toLowerCase() === name.toLowerCase()), no = (why) => out.left.push({ id, field: name, why });
      if (!it) return no("id"); if (!f) return no("field");
      const v = it.vals[f[0]] || {}, orig = v.default || "", key = id + "\n" + f[0];
      if ((v[loc] || "").trim() === text) { out.same++; return; }
      if (seen.has(key)) return no("twice"); seen.add(key);
      if (plain(r[at[2]]) !== plain(orig)) return no("old");
      if (tags(text) !== tags(orig)) return no("tags");
      out.changes.push({ it, field: f[0], label: f[1], text, had: v[loc] || "" });
    });
    return out;
  }

  /* ---------- a file for BM's catalog import ---------- */
  // One per catalog: -> [{ catalog, xml, texts }]. Each text goes along in all its
  // languages. So the file says the same however BM treats the languages that
  // aren't in it (not known for sure, docs/bm-notes.md).
  function files(changes, loc) {
    const esc = (s) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), by = new Map();
    changes.forEach((c) => { if (!by.has(c.it.catalog)) by.set(c.it.catalog, new Map()); const m = by.get(c.it.catalog), k = c.it.kind + "\n" + c.it.id; if (!m.has(k)) m.set(k, { it: c.it, set: {} }); m.get(k).set[c.field] = c.text; });
    return [...by].map(([catalog, m]) => {
      const out = []; let texts = 0;
      [...m.values()].sort((a, b) => (a.it.kind === "product") - (b.it.kind === "product")).forEach(({ it, set }) => {
        const line = ([f, , el]) => { const v = Object.assign({}, it.vals[f]); if (set[f]) { v[loc] = set[f]; texts++; } return Object.keys(v).sort((a, b) => (b === "default") - (a === "default") || (a < b ? -1 : 1)).map((l) => "<" + el + ' xml:lang="' + (l === "default" ? "x-default" : esc(l)) + '">' + esc(v[l]) + "</" + el + ">"); };
        const l = FIELDS[it.kind], page = l.filter((f) => /^page_/.test(f[0])), own = l.filter((f) => !/^page_/.test(f[0]) && set[f[0]]);
        out.push("<" + it.kind + " " + it.kind + '-id="' + esc(it.id) + '">', ...own.flatMap(line).map((x) => "    " + x));
        if (page.some((f) => set[f[0]])) out.push("    <page-attributes>", ...page.flatMap(line).map((x) => "        " + x), "    </page-attributes>");
        out.push("</" + it.kind + ">", "");
      });
      return { catalog, texts, xml: '<?xml version="1.0" encoding="UTF-8"?>\n<catalog xmlns="http://www.demandware.com/xml/impex/catalog/2006-10-31" catalog-id="' + esc(catalog) + '">\n' + out.map((x) => x ? "    " + x + "\n" : "\n").join("").replace(/\n\n$/, "\n") + "</catalog>\n" };
    });
  }

  L.words = { FIELDS, fields, lang, item, plain, look, has, tally, langs, sheet, csv, decode, rows, back, files };
})(typeof window !== "undefined" ? window : this);

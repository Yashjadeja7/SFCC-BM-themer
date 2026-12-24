/* Tools › Export: the part without a page. Turns what BM's API says about
   attributes and groups into the metadata XML that BM's own export writes
   (metadata.xsd, 2006-10-31), and reads what BM's order and catalog exports wrote. No side
   effects; tested by test/export.test.js. Exposes window.SFCCLABS.impex.

   What an import does with it: it replaces each definition that's in the file,
   whole. A group with one attribute in the file has one attribute afterwards.
   So a group is always written with everything that's in it, or not at all. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.impex) return;

  /* ---------- XML ---------- */
  // XML has no way to write most control characters.
  const esc = (s) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r/g, "&#13;");
  const quote = (s) => esc(s).replace(/"/g, "&quot;");
  const plain = (s) => String(s).replace(/&(?:lt|gt|quot|apos|amp|#(\d+)|#x([0-9a-f]+));/gi, (m, d, x) => d || x ? String.fromCodePoint(parseInt(d || x, d ? 10 : 16)) : { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&amp;": "&" }[m.toLowerCase()]);
  const el = (tag, value) => value === undefined || value === null || value === "" ? [] : ["<" + tag + ">" + esc(value) + "</" + tag + ">"];
  const block = (open, lines) => lines.length ? ["<" + open + ">", ...lines.map((l) => "    " + l), "</" + open.split(" ")[0] + ">"] : [];
  // A text in every language it has: { default: "Red", fr: "Rouge" }.
  function texts(tag, v, only) {
    v = v && typeof v === "object" ? v : {};
    return Object.keys(v).filter((l) => typeof v[l] === "string" && v[l] !== "" && (!only || l === only)).sort((a, b) => (b === "default") - (a === "default"))
      .map((l) => "<" + tag + ' xml:lang="' + (l === "default" ? "x-default" : quote(l)) + '">' + esc(v[l]) + "</" + tag + ">");
  }

  /* ---------- attributes ---------- */
  // BM only writes these for the object types that know them. Seen (26.10).
  const LOCALIZED = ["Category", "Content", "Folder", "PaymentMethod", "Product", "Promotion", "ShippingMethod", "SlotConfiguration", "Store"];
  const typeName = (d) => String(d.value_type || "").replace(/_/g, "-");
  const hasValues = (d) => /^enum/.test(d.value_type || "");
  const first = (v) => v && typeof v === "object" ? v.default || Object.values(v).find((x) => typeof x === "string") || "" : v === undefined || v === null ? "" : v;
  const WORDS = { string: "Text", text: "Long text", html: "HTML", int: "Whole number", double: "Number", boolean: "Yes or no", date: "Date", datetime: "Date and time", image: "Image", email: "Email", password: "Password", money: "Money", quantity: "Quantity" };
  function typeText(d) {
    const t = String(d.value_type || ""), base = t.replace(/^(enum|set)_of_/, "");
    return /^enum/.test(t) ? (d.multi_value_type ? "List, several" : "List") : /^set/.test(t) ? "Set of " + ({ string: "texts", int: "whole numbers", double: "numbers" }[base] || base) : WORDS[t] || t;
  }
  // One attribute as the API gives it, for the list.
  const attribute = (d) => d && d.id ? { id: d.id, name: first(d.display_name), type: typeText(d), at: Date.parse(d.last_modified) || 0 } : null;

  /* The filters above the list. rows: [{ t, a }], t the object type and a an
     attribute as above. f: { q, since, kind, side: "system" | "custom", ids:
     a group's attributes, or not: the attributes that are in any group }. */
  function filter(rows, f) {
    const words = String(f.q || "").toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter(({ t, a }) => (!f.side || t.custom === (f.side === "custom")) && (!f.kind || a.type === f.kind) && a.at >= (f.since || 0) &&
      (!f.ids || f.ids.has(a.id)) && !(f.not && f.not.has(a.id)) && (!words.length || words.every((w) => (a.name + "\n" + a.id + "\n" + t.id).toLowerCase().includes(w))));
  }
  // Which kinds there are, for the filter: ["Date", "List", "Text"].
  const kinds = (rows) => [...new Set(rows.map((r) => r.a.type))].filter(Boolean).sort((a, b) => a.localeCompare(b));

  // values: the API gives a list's values only when asked for one attribute.
  // Without them the import would empty the list, so that's an error here.
  function attributeXml(d, type, custom) {
    const product = !custom && type === "Product", list = hasValues(d), dflt = d.default_value ? first(d.default_value.value) : undefined;   // may be false or 0
    if (list && !Array.isArray(d.value_definitions)) throw new Error("values of " + d.id);
    const flag = (tag, v) => ["<" + tag + ">" + (v ? "true" : "false") + "</" + tag + ">"];
    const values = !list ? [] : d.value_definitions.slice().sort((a, b) => (a.position || 0) - (b.position || 0)).flatMap((v) => {
      const is = String(first(v.value));
      return block("value-definition" + (dflt !== undefined && String(dflt) === is ? ' default="true"' : ""), [...texts("display", v.display_value), ...el("value", is)]);
    });
    return block('attribute-definition attribute-id="' + quote(d.id) + '"', [
      ...texts("display-name", d.display_name), ...texts("description", d.description),
      ...el("type", typeName(d)),
      ...(d.value_type !== "boolean" && (custom || d.localizable || LOCALIZED.includes(type)) ? flag("localizable-flag", d.localizable) : []),
      ...(d.site_specific || (!custom && (product || type === "Content")) ? flag("site-specific-flag", d.site_specific) : []),
      ...flag("mandatory-flag", d.mandatory),
      ...(product ? flag("visible-flag", d.visible) : []),
      ...flag("externally-managed-flag", d.externally_managed),
      ...(product ? [...flag("order-required-flag", d.order_required), ...flag("externally-defined-flag", d.externally_defined)] : []),
      ...(d.value_type === "string" ? el("min-length", d.min_length) : []),
      ...el("field-length", d.field_length), ...el("field-height", d.field_height),
      ...texts("unit", d.unit), ...el("scale", d.scale), ...el("min-value", decimal(d.min_value)), ...el("max-value", decimal(d.max_value)),
      ...el("regex", d.regular_expression),
      ...(list && d.multi_value_type ? flag("select-multiple-flag", true) : []),
      ...block("value-definitions", values),
      ...(list ? [] : el("default-value", dflt))
    ]);
  }
  // BM writes these limits as 1.0, JavaScript as 1.
  const decimal = (v) => Number.isInteger(v) && Math.abs(v) < 1e7 ? v.toFixed(1) : v;

  /* ---------- groups ---------- */
  const members = (g) => Array.isArray(g.attribute_definitions) ? g.attribute_definitions : [];
  // The API also lists groups that BM neither shows nor exports, some with an ID
  // that's there twice. shown: the IDs on BM's own page, in BM's order. null: that
  // page couldn't be read, so all of them. Each ID once, or an import would
  // replace the group by its empty double.
  function realGroups(groups, shown) {
    const ids = shown || [...new Set(groups.slice().sort((a, b) => (a.position || 0) - (b.position || 0)).map((g) => g.id))];
    return ids.map((id) => groups.filter((g) => g.id === id).sort((a, b) => members(b).length - members(a).length)[0]).filter(Boolean);
  }
  // The groups these attributes are in.
  const groupsOf = (groups, ids) => groups.filter((g) => members(g).some((a) => ids.has(a.id)));
  // What a group lists that isn't in the file: the other BM has to have it.
  const absent = (g, ids) => members(g).filter((a) => !a.system && !ids.has(a.id)).map((a) => a.id);
  function groupXml(g) {
    // Half a group would take the other half out of it.
    if (g.attribute_definitions_count > members(g).length) throw new Error("group " + g.id);
    // BM translates the names of its own groups by itself.
    const open = 'attribute-group group-id="' + quote(g.id) + '"', lines = [
      ...texts("display-name", g.display_name, g.internal ? "default" : ""), ...texts("description", g.description, g.internal ? "default" : ""),
      ...members(g).map((a) => '<attribute attribute-id="' + quote(a.id) + '"' + (a.system ? ' system="true"' : "") + "/>")];
    return lines.length ? block(open, lines) : ["<" + open + "/>"];
  }

  /* ---------- the list of all attributes, kept for a while ----------
     Reading it takes a request for each object type, about a hundred. So it's
     kept until the browser closes, by type: { at, n, u, list }. n: how many
     attributes BM said the type has. One small request gives that for all types,
     and says which got a new attribute or lost one. An edited attribute doesn't
     show there, and BM's date of the type doesn't move either. So a type is
     also marked when its screens are opened, and nothing is used for longer
     than KEEP. Only for the list: files are made from what BM says then. */
  const KEEP = 30 * 60e3, ALL = "*";
  // -> Map: type -> its count. The API doesn't say which custom type is which,
  // so those share one mark: all their counts.
  function marks(data, types) {
    const own = new Set(types.filter((t) => !t.custom).map((t) => t.id)), by = new Map(), rest = [];
    (Array.isArray(data) ? data : []).forEach((d) => { const n = d && d.attribute_definition_count; if (typeof n !== "number") return; if (own.has(d.object_type)) by.set(d.object_type, String(n)); else rest.push(n); });
    const customs = rest.sort((a, b) => a - b).join();
    return new Map(types.map((t) => [t.id, t.custom ? customs : by.get(t.id)]).filter((x) => x[1]));
  }
  // What can still be shown without asking BM: Map: type -> { at, n, u, list }.
  function usable(kept, now, marked) {
    const from = Math.max(now - KEEP, kept && kept[ALL] && kept[ALL].at || 0);
    return new Map([...marked].filter(([id, n]) => { const k = kept && kept[id]; return k && Array.isArray(k.list) && k.n === n && k.at > from && k.at <= now; }).map(([id]) => [id, kept[id]]));
  }
  // Compared with another BM, by the list this browser made there: a function that
  // says for an attribute "" (the same), "gone" (not there), "type" (its whole
  // object type isn't there), "kind" (another kind of value) or "?" (not read there).
  const READ = "*read";                  // { at, ids }: every object type of that BM
  function against(other) {
    const by = new Map(), all = other && other[READ] && other[READ].ids;
    return (t, a) => {
      const o = other && other[t.id]; if (!o || !Array.isArray(o.list)) return all && !all.includes(t.id) ? "type" : "?";
      if (!by.has(t.id)) by.set(t.id, new Map(o.list.map((x) => [x.id, x])));
      const x = by.get(t.id).get(a.id); return !x ? "gone" : x.type !== a.type ? "kind" : "";
    };
  }
  // What only the other one has: ["Product.giftWrap"]. lists: Map: type -> its attributes here.
  const onlyThere = (other, lists) => Object.keys(other || {}).filter((id) => Array.isArray(other[id].list) && lists.has(id)).sort().flatMap((id) => { const here = new Set(lists.get(id).map((a) => a.id)); return other[id].list.filter((a) => !here.has(a.id)).map((a) => id + "." + a.id); });
  // Another tab may have kept something newer, or marked a type since.
  function together(kept, more) {
    const out = Object.assign({}, kept);
    Object.keys(more).forEach((id) => { if (!out[id] || out[id].at < more[id].at) out[id] = more[id]; });
    return out;
  }
  // Someone's changing this type, by its ID in BM's addresses. "": can't tell which, so all.
  function touched(kept, uuid, now) {
    const id = uuid && Object.keys(kept || {}).find((k) => kept[k].u === uuid);
    return Object.assign({}, kept, id ? { [id]: { at: now, u: uuid } } : { [ALL]: { at: Math.max(now, kept && kept[ALL] && kept[ALL].at || 0) } });
  }

  /* ---------- object types ---------- */
  const STAGING = { 0: "no-staging", 1: "source-to-target" }, SCOPE = { 1: "organization", 2: "site" };
  // A custom object type's own settings, from the fields of BM's page, which
  // writes 1000 days as "1,000".
  function header(f) {
    const staging = STAGING[f.StagingMode], scope = SCOPE[f.StorageScope], days = +String(f.RetentionDays || "").replace(/\D/g, "");
    return f.KeyName && staging && scope ? { key: f.KeyName, staging, scope, days: days > 0 ? days : undefined, name: { default: f.DisplayName || "" }, about: { default: f.Description || "" } } : null;
  }
  // t: { id, head (custom types), attributes: what the API gave, groups }.
  // Only custom attributes are written; BM's own ones just stand in the groups.
  function typeXml(t) {
    const defs = (t.attributes || []).filter((d) => !d.system && !d.key).flatMap((d) => attributeXml(d, t.id, !!t.head)), groups = (t.groups || []).flatMap(groupXml), id = ' type-id="' + quote(t.id) + '"';
    if (!t.head) return block("type-extension" + id, [...block("custom-attribute-definitions", defs), ...block("group-definitions", groups)]);
    const k = t.key || { value_type: "string" }, H = t.head;
    return block("custom-type" + id, [
      ...texts("display-name", H.name), ...texts("description", H.about),
      ...el("staging-mode", H.staging), ...el("storage-scope", H.scope), ...el("retention-days", H.days),
      ...block('key-definition attribute-id="' + quote(H.key) + '"', [...texts("display-name", k.display_name), ...texts("description", k.description), ...el("type", typeName(k)), ...(k.value_type === "string" ? el("min-length", k.min_length) : [])]),
      ...block("attribute-definitions", defs), ...block("group-definitions", groups)]);
  }
  // System types first, then custom ones: the schema wants that order.
  function metadata(types) {
    const parts = types.slice().sort((a, b) => !!a.head - !!b.head).map(typeXml).filter((x) => x.length);
    return ['<?xml version="1.0" encoding="UTF-8"?>', '<metadata xmlns="http://www.demandware.com/xml/impex/metadata/2006-10-31">',
      parts.map((p) => p.map((l) => "    " + l).join("\n")).join("\n\n"), "</metadata>", ""].join("\n");
  }

  /* ---------- orders ---------- */
  // Did BM finish writing this file?
  const whole = (xml, root) => new RegExp("(?:</" + (root || "orders") + ">|<" + (root || "orders") + "\\b[^>]*/>)\\s*$").test(xml);
  const orderNos = (xml) => [...String(xml).matchAll(/<order\s[^>]*?\border-no="([^"]*)"/g)].map((m) => plain(m[1]));
  // "Details for Order '00001'"
  const orderIn = (title) => (/'([^']{1,60})'/.exec(String(title || "")) || ["", ""])[1];
  // "Showing 1 - 10 of 1,160 items", in any language: the largest number.
  const countIn = (text) => Math.max(0, ...(String(text || "").match(/\d+(?:[.,\u00a0\u202f']\d{3})*/g) || []).map((n) => +n.replace(/\D/g, "")));
  // Which rows of BM's search are the wanted orders ({ no, uuid })? Never take
  // a row that wasn't asked for. Without its UUID, only a single match will do.
  const chosen = (want, rows) => want.every((o) => o.uuid) ? rows.filter((u) => want.some((o) => o.uuid === u)) : want.length === 1 && rows.length === 1 ? rows : [];
  // The token BM's own script puts into every form of the page.
  const csrfIn = (html) => (/CSRFInjector\(\s*['"]csrf_token['"]\s*,\s*['"]([^'"]+)['"]/.exec(String(html)) || ["", ""])[1];
  const lost = (want, got) => want.filter((x) => !got.includes(x));

  /* ---------- products ---------- */
  // One product of BM's API, for the list. catalog: the one it belongs to, which
  // is seldom the site's own: that one only has it in its categories.
  const TYPES = { master: "With variations", variant: "Variation", variation_group: "Variation group", set: "Set", bundle: "Bundle", option: "With options" };
  // Online or not can differ by site: { default: true, "default@RefArch": false }.
  function onlineOn(v, site) {
    if (!v || typeof v !== "object") return v !== false;
    return (("default@" + site) in v ? v["default@" + site] : v.default) !== false;
  }
  function productRow(h, site) {
    if (!h || !h.id) return null;
    const type = Object.keys(TYPES).find((t) => h.type && h.type[t]) || "", files = new Set((h.image_groups || []).flatMap((g) => g.images || []).map((i) => i.path || i.abs_url));
    return { id: String(h.id), name: String(first(h.name) || h.id), type, kind: TYPES[type] || "Product", online: onlineOn(h.online_flag, site), catalog: h.owning_catalog_id || "", at: Date.parse(h.last_modified) || 0, images: files.size };
  }
  // Several IDs, pasted from a sheet or a ticket: one on each line, or with
  // commas between them. [] when it's just something to look for.
  function idsIn(text) {
    const l = [...new Set(String(text || "").split(/[\n\r\t,;]+/).map((x) => x.trim()).filter(Boolean))];
    return l.length > 1 ? l : [];
  }
  // What to ask the API for. o: { q, ids, catalog: the site's, online }.
  function productQuery(o) {
    const is = (f, v) => ({ term_query: { fields: [f], operator: v.length > 1 ? "one_of" : "is", values: v } }), must = [];
    if (o.ids && o.ids.length) must.push(is("id", o.ids));
    else if (o.q) must.push({ text_query: { fields: ["id", "name"], search_phrase: o.q } });
    if (o.catalog) must.push(is("catalog_id", [o.catalog]));
    if (typeof o.online === "boolean") must.push(is("online_flag", [o.online]));
    return must.length ? { bool_query: { must } } : { match_all_query: {} };
  }
  // Rows of BM's search ({ id, uuid }) that were asked for, and no others.
  const chosenProducts = (want, rows) => { const w = new Set(want); return rows.filter((r) => r.uuid && w.has(r.id)); };
  // What belongs to these products, and to those in turn: a set can hold a
  // product with variations. of: a row -> the IDs of its parts. get: IDs -> rows.
  async function belongings(rows, of, get, most) {
    const seen = new Set(rows.map((r) => r.id)), out = [], gone = [];
    for (let next = rows; next.length;) {
      const ids = [...new Set((await Promise.all(next.map(of))).flat())].filter((i) => i && !seen.has(i));
      ids.forEach((i) => seen.add(i));
      if (!ids.length || seen.size > most) break;
      next = await get(ids); out.push(...next); gone.push(...lost(ids, next.map((r) => r.id)));
    }
    return { rows: out, lost: gone, n: seen.size };
  }
  const productIds = (xml) => [...String(xml).matchAll(/<product\s[^>]*?\bproduct-id="([^"]*)"/g)].map((m) => plain(m[1]));
  // The images a catalog file names. path: from the catalog's own folder on, or
  // elsewhere: true when it keeps them on another server.
  function imagesOf(xml) {
    const base = /<internal-location\b[^>]*?\bbase-path="([^"]*)"/.exec(xml), out = new Set();
    for (const m of String(xml).matchAll(/<image\s[^>]*?\bpath="([^"]*)"/g)) {
      const parts = ((base ? plain(base[1]) : "") + "/" + plain(m[1])).split("/").filter(Boolean);
      // Nothing that could leave the folder when the ZIP is unpacked.
      if (parts.length && !parts.some((p) => p === "." || p === ".." || /[\\:\0]/.test(p))) out.add(parts.join("/"));
    }
    return { elsewhere: /<external-location\b/.test(xml), paths: [...out] };
  }
  // The categories a product is in, in one catalog. -> [{ id, main }]
  function categoriesOf(h, catalog) {
    const ids = (l) => [...new Set((l || []).filter((c) => c && c.category_id && c.catalog_id === catalog).map((c) => c.category_id))], main = ids(h.primary_categories);
    return ids(h.assigned_categories).map((id) => ({ id, main: main.includes(id) }));
  }
  // Catalog XML that puts these products (rows with cats) in their categories.
  // xml: BM's file for the same catalog, if there is one; what it already has
  // stays as it is. Without a position, so an import leaves the sorting alone.
  // -> { xml, n: categories, rows: products in one }
  function withCategories(catalog, rows, xml) {
    const had = new Set([...String(xml || "").matchAll(/<category-assignment\s([^>]*)>/g)].map((m) => { const at = (n) => plain((new RegExp("\\b" + n + '="([^"]*)"').exec(m[1]) || [])[1] || ""); return at("category-id") + "\n" + at("product-id"); }));
    const lines = rows.flatMap((r) => r.cats.filter((c) => !had.has(c.id + "\n" + r.id)).flatMap((c) => {
      const tag = '    <category-assignment category-id="' + quote(c.id) + '" product-id="' + quote(r.id) + '"';
      return c.main ? [tag + ">", "        <primary-flag>true</primary-flag>", "    </category-assignment>"] : [tag + "/>"];
    }));
    const count = { n: new Set(rows.flatMap((r) => r.cats.map((c) => c.id))).size, rows: rows.filter((r) => r.cats.length).length };
    if (!lines.length) return Object.assign({ xml: xml || "" }, count);
    if (!xml) return Object.assign({ xml: ['<?xml version="1.0" encoding="UTF-8"?>', '<catalog xmlns="http://www.demandware.com/xml/impex/catalog/2006-10-31" catalog-id="' + quote(catalog) + '">', ...lines, "</catalog>", ""].join("\n") }, count);
    // The schema wants them after the products and before any recommendation.
    const rec = /^[ \t]*<recommendation\s/m.exec(xml), at = rec ? rec.index : xml.lastIndexOf("</catalog>");
    return Object.assign({ xml: xml.slice(0, at) + lines.join("\n") + "\n" + (rec ? "\n" : "") + xml.slice(at) }, count);
  }
  // Salesforce warns that a site import fails on file names with umlauts and the like.
  const oddName = (path) => /[^\x20-\x7e]/.test(path);
  // The file itself, past the caches: BM ignores the version in the address.
  const imageUrl = (catalog, path, n) => "/on/demandware.static/-/Sites-" + encodeURIComponent(catalog) + "/default/v" + n.toString(16).padStart(40, "0") + "/" + path.split("/").map(encodeURIComponent).join("/");
  // Where BM's Site Import looks for things. The folder on top has the ZIP's name.
  const inZip = (root, catalog, path) => root + "/catalogs/" + catalog + "/" + (path ? "static/default/" + path : "catalog.xml");

  /* ---------- names ---------- */
  const two = (n) => String(n).padStart(2, "0");
  const stamp = (t) => { const d = new Date(t); return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "-" + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()); };
  const safe = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_").replace(/^[_.]+|[_.]+$/g, "").slice(0, 60);
  const metaName = (ids, t) => "metadata-" + (ids.length <= 3 ? ids.map(safe).filter(Boolean).join("-") || "export" : ids.length + "-types") + "-" + stamp(t) + ".xml";
  const productName = (ids, t) => (ids.length === 1 ? "product-" + (safe(ids[0]) || "1") : "products-" + ids.length) + "-" + stamp(t);
  const orderName = (nos, t) => (nos.length === 1 ? "order-" + (safe(nos[0]) || "1") : "orders-" + nos.length) + "-" + stamp(t) + ".xml";

  L.impex = { esc, first, attribute, filter, kinds, attributeXml, hasValues, typeText, realGroups, groupsOf, members, absent, groupXml, header, marks, usable, READ, against, onlyThere, together, touched, typeXml, metadata, whole, orderNos, orderIn, countIn, chosen, csrfIn, lost, productRow, idsIn, productQuery, chosenProducts, belongings, productIds, imagesOf, categoriesOf, withCategories, oddName, imageUrl, inZip, metaName, productName, orderName };
})(typeof window !== "undefined" ? window : this);

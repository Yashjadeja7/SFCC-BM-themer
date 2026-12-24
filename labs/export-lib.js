/* Tools › Export: the part without a page. Turns what BM's API says about
   attributes and groups into the metadata XML that BM's own export writes
   (metadata.xsd, 2006-10-31), and reads what BM's order export wrote. No side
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
  const attribute = (d) => d && d.id ? { id: d.id, name: first(d.display_name), type: typeText(d), system: !!d.system, key: !!d.key, at: Date.parse(d.last_modified) || 0, d } : null;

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
  const whole = (xml) => /<\/orders>\s*$/.test(xml) || /<orders\b[^>]*\/>\s*$/.test(xml);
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

  /* ---------- names ---------- */
  const two = (n) => String(n).padStart(2, "0");
  const stamp = (t) => { const d = new Date(t); return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "-" + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()); };
  const safe = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_").replace(/^[_.]+|[_.]+$/g, "").slice(0, 60);
  const metaName = (ids, t) => "metadata-" + (ids.length <= 3 ? ids.map(safe).filter(Boolean).join("-") || "export" : ids.length + "-types") + "-" + stamp(t) + ".xml";
  const orderName = (nos, t) => (nos.length === 1 ? "order-" + (safe(nos[0]) || "1") : "orders-" + nos.length) + "-" + stamp(t) + ".xml";

  L.impex = { esc, first, attribute, filter, kinds, attributeXml, hasValues, typeText, realGroups, groupsOf, members, absent, groupXml, header, typeXml, metadata, whole, orderNos, orderIn, countIn, chosen, csrfIn, lost, metaName, orderName };
})(typeof window !== "undefined" ? window : this);

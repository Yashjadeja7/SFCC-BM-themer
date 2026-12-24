/* Tools › Search everything: site preferences, their value on each site and
   what a save changes. The part without a page. No side effects; tested by
   test/prefs.test.js. Exposes window.SFCCLABS.prefs.

   def     what BM says about a preference: { type, options: [{ v, name }],
           preset (its default, or null), must (it can't be empty) }
   values  { <site ID>: its own value }. A site that isn't in there, or has null,
           has none of its own and uses the default. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.prefs) return;

  /* ---------- which instance this is ---------- */
  // BM keeps a value for each type of instance, and has to be told which one is
  // meant. The badge in BM's header says it, and so does the address. "" when
  // they don't agree or neither says: then nothing may be changed.
  const TYPES = ["production", "staging", "development", "sandbox"];
  function instance(host, badge, isProduction) {
    const h = String(host || "").toLowerCase(), b = String(badge || "").toLowerCase();
    const byHost = (/^(production|staging|development)[-.]/.exec(h) || [])[1] || (/^[a-z]{4}-\d{3}\./.test(h) || /\.sandbox\./.test(h) ? "sandbox" : "");
    const byBadge = TYPES.filter((t) => new RegExp("(^|[^a-z])cc-" + t + "($|[^a-z])").test(b));
    const all = [...new Set([byHost, ...byBadge].filter(Boolean))];
    if (all.length !== 1) return "";
    if (typeof isProduction === "boolean" && isProduction !== (all[0] === "production")) return "";
    return all[0];
  }

  /* ---------- one preference ---------- */
  const text = (v) => { if (v && typeof v === "object") v = v.default || Object.values(v).find((x) => typeof x === "string" && x); return typeof v === "string" ? v.trim() : v == null ? "" : String(v); };
  const plain = (v) => v === undefined || v === "" || Array.isArray(v) && !v.length ? null : v;
  // How each type is edited. A type that isn't here is only shown.
  const HOW = { boolean: "yesno", enum_of_string: "list", enum_of_int: "list", string: "line", email: "line", text: "text", int: "number", double: "number", set_of_string: "lines", set_of_int: "lines", set_of_double: "lines" };
  const NAMES = { boolean: "Yes or no", enum_of_string: "One of a list", enum_of_int: "One of a list", string: "Text", email: "Email", text: "Long text", int: "Whole number", double: "Number", set_of_string: "Several texts", set_of_int: "Several whole numbers", set_of_double: "Several numbers", password: "Password", html: "HTML", image: "Image", date: "Date", datetime: "Date and time" };
  // BM's attribute definition -> def.
  function define(d) {
    const o = d || {}, type = String(o.value_type || ""), options = (Array.isArray(o.value_definitions) ? o.value_definitions : []).filter((x) => x && x.value != null)
      .slice().sort((a, b) => (a.position || 0) - (b.position || 0)).map((x) => ({ v: x.value, name: text(x.display_value) || String(x.value) }));
    const pre = o.default_value && typeof o.default_value === "object" ? o.default_value.value : o.default_value;
    let how = HOW[type] || "";
    if (o.read_only || o.externally_managed || how === "list" && !options.length) how = "";
    return { type, how, name: NAMES[type] || type, options, preset: plain(pre) === null ? null : pre, must: o.mandatory === true, about: text(o.description) };
  }
  // A key or password that somebody keeps in a plain text preference. BM shows
  // those openly; here they stay covered until you ask.
  const secret = (def, id) => /^(string|text|set_of_string)$/.test(def.type) && /secret|passw|passphrase|(^|[^a-z])pwd|private.?key|api.?key|access.?key|(auth|access|api|bearer|refresh).?token/i.test(String(id).replace(/([a-z])([A-Z])/g, "$1_$2"));
  const isNumber = (type) => /int$|double$/.test(type), isWhole = (type) => /int$/.test(type);

  // Two values that mean the same. None of its own, empty and [] are all none.
  function same(a, b) {
    a = plain(a); b = plain(b);
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i]);
    return a === b || !!a && !!b && typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b);
  }
  // Can this value be shown in its field and come back the same?
  function fits(def, v) {
    v = plain(v);
    if (v === null) return true;
    const one = (x) => isNumber(def.type) ? typeof x === "number" : typeof x === "string";
    if (def.how === "yesno") return typeof v === "boolean";
    if (def.how === "lines") return Array.isArray(v) && v.every((x) => one(x) && !/[\r\n]/.test(String(x)) && String(x).trim() === String(x) && x !== "");
    if (def.how === "line") return one(v) && !/[\r\n]/.test(v);
    return !!def.how && one(v);
  }
  // Value -> what's in the field, and back: { v } or { bad: why not }.
  const show = (def, v) => { v = plain(v); return v === null ? "" : def.how === "lines" ? v.join("\n") : String(v); };
  function number(type, t) {
    const n = Number(t);
    if (isWhole(type) && /^[-+]?\d+[.,]\d+$/.test(t)) return { bad: "This takes whole numbers only." };
    if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) || !isFinite(n)) return { bad: "“" + t + "” isn't a number" + (/^\d+,\d+$/.test(t) ? ". Use a point, not a comma." : ".") };
    if (isWhole(type) && !Number.isSafeInteger(n)) return { bad: "This takes whole numbers only." };
    return { v: n };
  }
  function parse(def, t) {
    t = String(t == null ? "" : t);
    if (def.how === "yesno") return { v: t === "true" ? true : t === "false" ? false : null };
    if (def.how === "list") { const o = def.options.find((x) => String(x.v) === t); return { v: t === "" ? null : o ? o.v : isNumber(def.type) ? Number(t) : t }; }
    if (def.how === "number") return t.trim() ? number(def.type, t.trim()) : { v: null };
    if (def.how === "lines") {
      const l = t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      if (!isNumber(def.type)) return { v: l.length ? l : null };
      const n = l.map((x) => number(def.type, x)), bad = n.find((x) => x.bad);
      return bad || { v: l.length ? n.map((x) => x.v) : null };
    }
    return { v: t === "" ? null : t };
  }
  // For people: "Yes", an option's name, "a, b". "" for none.
  function say(def, v) {
    v = plain(v);
    if (v === null) return "";
    if (typeof v === "boolean") return v ? "Yes" : "No";
    if (def.how === "list") { const o = def.options.find((x) => x.v === v); return o ? o.name : String(v); }
    return Array.isArray(v) ? v.join(", ") : typeof v === "object" ? text(v.markup || v.source || v) || "Has a value" : String(v);
  }
  // What a site without its own value uses.
  const fallback = (def) => { const t = say(def, def.preset); return t ? "Default: " + t : def.how === "yesno" || def.how === "list" ? "Default (none)" : "No value"; };

  /* ---------- all sites ---------- */
  const get = (values, id) => values && Object.prototype.hasOwnProperty.call(values, id) ? plain(values[id]) : null;
  // The value all these sites have, or that they differ.
  function common(values, ids) { const v = get(values, ids[0]); return ids.every((id) => same(get(values, id), v)) ? { v } : { differ: true }; }
  // What a save sends: only the sites that change. null: back to the default.
  function changes(was, now, ids) { const out = {}; ids.forEach((id) => { const v = get(now, id); if (!same(get(was, id), v)) out[id] = v; }); return out; }
  // Read again right before saving: which of the sites to change did somebody
  // else change meanwhile? One that already has the new value is fine.
  const clashes = (was, fresh, change) => Object.keys(change).filter((id) => !same(get(was, id), get(fresh, id)) && !same(get(fresh, id), change[id]));
  // Read again after it: what didn't come through, and what changed on a site
  // nobody asked for.
  function check(before, change, after) {
    const ids = [...new Set(Object.keys(before || {}).concat(Object.keys(after || {})))];
    return { missed: Object.keys(change).filter((id) => !same(get(after, id), change[id])), moved: ids.filter((id) => !(id in change) && !same(get(before, id), get(after, id))) };
  }
  // The change that puts these sites back.
  const back = (before, change) => { const out = {}; Object.keys(change).forEach((id) => { out[id] = get(before, id); }); return out; };

  // This site first, then by name.
  const order = (sites, here) => (sites || []).filter((s) => s && s.id).map((s) => ({ id: String(s.id), name: text(s.displayName || s.display_name || s.name) || String(s.id), here: String(s.id) === here }))
    .sort((a, b) => b.here - a.here || a.name.localeCompare(b.name, "en", { numeric: true }));

  L.prefs = { instance, define, secret, same, fits, show, parse, say, fallback, get, common, changes, clashes, check, back, order };
})(typeof window !== "undefined" ? window : this);

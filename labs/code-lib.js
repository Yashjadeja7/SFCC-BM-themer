/* Tools › Code: the part without a page. Which file runs when several
   cartridges have it, where a require leads, what's different between two
   versions, and what's wrong with a code version. No side effects; tested by
   test/code.test.js. Exposes window.SFCCLABS.code.

   files  a code version's files: { cartridge: { "cartridge/controllers/Cart.js":
          [size, time] } }, as plain objects, so that they can be kept in memory.
   path   a site's cartridges, in the order BM looks into them. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.code) return;

  const ABC = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const has = (files, cart, rel) => own(files, cart) && own(files[cart], rel);

  /* ---------- the files ---------- */
  // What BM's folder list has below "Cartridges/<version>/". A cartridge without
  // a file is there too.
  function pack(list, dir) {
    const out = {};
    (list || []).forEach((f) => {
      if (!f.path.startsWith(dir)) return;
      const rest = f.path.slice(dir.length), i = rest.indexOf("/"), cart = i < 0 ? rest : rest.slice(0, i);
      if (!cart || i < 0 && !f.dir || cart[0] === ".") return;
      if (!own(out, cart)) out[cart] = {};
      if (!f.dir && i >= 0) out[cart][rest.slice(i + 1)] = [f.size, f.at];
    });
    return out;
  }
  // "app_custom:plugin_x:app_storefront_base" -> its parts.
  const order = (s) => [...new Set((Array.isArray(s) ? s : String(s || "").split(/[:,\s]+/)).map((x) => String(x).trim()).filter(Boolean))];
  const newest = (files) => { let best = null; for (const cart in files) for (const rel in files[cart]) { const at = files[cart][rel][1]; if (!best || at > best.at) best = { at, cart, rel }; } return best; };
  const countOf = (files) => Object.values(files || {}).reduce((n, c) => n + Object.keys(c).length, 0);
  const KINDS = [["controllers", "Controllers", /^cartridge\/controllers\//], ["templates", "Templates", /^cartridge\/templates\//], ["models", "Models", /^cartridge\/models\//], ["scripts", "Scripts", /^cartridge\/scripts\//], ["other", "Other", /./]];
  const kind = (rel) => KINDS.find((k) => k[2].test(rel))[0];
  // "cartridge/controllers/Cart.js" -> ["Cart.js", "controllers"].
  function parts(rel) { const p = rel.replace(/^cartridge\//, "").split("/"), name = p.pop(); return [name, p.join("/")]; }

  // Every file by its place inside the cartridge: { rel, on: [cartridges on the
  // path, the first one is used], off: [those that aren't on it] }.
  function layers(files, path) {
    const by = new Map(), at = new Map(path.map((c, i) => [c, i]));
    Object.keys(files).forEach((cart) => Object.keys(files[cart]).forEach((rel) => { let x = by.get(rel); if (!x) by.set(rel, x = { rel, on: [], off: [] }); (at.has(cart) ? x.on : x.off).push(cart); }));
    by.forEach((x) => { x.on.sort((a, b) => at.get(a) - at.get(b)); x.off.sort(ABC.compare); });
    return [...by.values()];
  }
  // Words that all have to be in the path; a cartridge's name counts too. An
  // error's "app_x/cartridge/scripts/a.js:12" finds that file. When no path has the
  // one word that was typed, its letters in a name, in that order: "crthlp" is cartHelpers.js.
  function find(all, q) {
    const words = String(q || "").toLowerCase().replace(/:\d+$/, "").split(/\s+/).filter(Boolean); if (!words.length) return all;
    const rate = (x) => { const name = parts(x.rel)[0].toLowerCase(), w = words[words.length - 1], bare = name.replace(/\.\w+$/, ""); return name === w || bare === w ? 0 : name.startsWith(w) ? 1 : name.includes(w) ? 2 : 3; };
    const hit = all.map((x) => [x, x.on.concat(x.off).map((c) => c + "/" + x.rel).join("\n").toLowerCase()]).filter(([, hay]) => words.every((w) => hay.includes(w))).map(([x]) => [x, rate(x)])
      .sort((a, b) => a[1] - b[1] || b[0].on.length - a[0].on.length || a[0].rel.length - b[0].rel.length || ABC.compare(a[0].rel, b[0].rel)).map(([x]) => x);
    if (hit.length || words.length > 1 || !/^[\w.-]{3,40}$/.test(words[0])) return hit;
    const far = (x) => { const name = parts(x.rel)[0].toLowerCase(); let i = -1, from = -1, holes = 0; for (const c of words[0]) { const j = name.indexOf(c, i + 1); if (j < 0) return -1; if (from < 0) from = j; else holes += j - i - 1; i = j; } return from * 2 + holes; };
    return all.map((x) => [x, far(x)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1] || b[0].on.length - a[0].on.length || ABC.compare(a[0].rel, b[0].rel)).map(([x]) => x);
  }
  const sorted = (l) => l.slice().sort((a, b) => ABC.compare(a.rel, b.rel));

  /* ---------- where a require leads ---------- */
  const flat = (p) => { const out = []; p.split("/").forEach((x) => { if (x === "..") out.pop(); else if (x && x !== ".") out.push(x); }); return out.join("/"); };
  const ENDS = ["", ".js", ".ds", ".json", "/index.js"];
  // id: what's in require("…"), in the file `rel` of `cart`.
  //   -> { cart, rel } when it's found, { missing: true }, or null: BM's own.
  function lead(files, path, id, cart, rel) {
    if (/^dw(\/|\.)/.test(id) || !id) return null;
    const inside = (c, r) => ENDS.map((e) => r + e).find((r2) => has(files, c, r2)), first = (carts, r) => { for (const c of carts) { const x = inside(c, r); if (x) return { cart: c, rel: x }; } return { missing: true }; };
    if (id.startsWith("*/")) return first(path, flat(id.slice(2)));
    if (id.startsWith("~/")) return first([cart], flat(id.slice(2)));
    if (id[0] === ".") { const to = flat(cart + "/" + rel.split("/").slice(0, -1).join("/") + "/" + id).split("/"); return first([to[0]], to.slice(1).join("/")); }
    const c = id.split("/")[0], rest = id.split("/").slice(1).join("/");
    if (own(files, c) && rest) return first([c], flat(rest));
    // "server" and the like are in the folder "modules" next to the cartridges.
    if (own(files, "modules")) { const x = first(["modules"], flat(id)); if (!x.missing) return x; }
    return /\/cartridge\//.test(id) ? { missing: true } : null;
  }
  // A template by its name, "cart/cart": in the first cartridge that has it, in
  // the folder "default" or in one for a language.
  function template(files, path, name) {
    const end = "/" + String(name).replace(/\.isml$/, "") + ".isml";
    for (const c of path) {
      const r = "cartridge/templates/default" + end; if (has(files, c, r)) return { cart: c, rel: r };
      const other = own(files, c) && Object.keys(files[c]).find((x) => x.startsWith("cartridge/templates/") && x.replace(/^cartridge\/templates\/[^/]+/, "") === end); if (other) return { cart: c, rel: other };
    }
    return { missing: true };
  }
  // What a file uses -> [{ name, line, to: { cart, rel } | { missing } }], each once.
  function uses(files, path, cart, rel, text) {
    const out = new Map(), add = (name, line, to) => { if (to && !out.has(name)) out.set(name, { name, line, to }); };
    String(text).split("\n").forEach((l, i) => {
      if (/^\s*(\/\/|\*)/.test(l)) return;
      let m; const req = /\brequire\(\s*(["'])([^"'+]+)\1\s*\)/g, tpl = /(?:\brender\(\s*|<is(?:include|decorate)\b[^>]*?\btemplate\s*=\s*)(["'])([\w./-]+)\1/g;
      while ((m = req.exec(l))) add(m[2], i + 1, lead(files, path, m[2], cart, rel));
      while ((m = tpl.exec(l))) add(m[2], i + 1, template(files, path, m[2]));
    });
    if (!path.loose && /\bmodule\.superModule\b/.test(text)) { const i = path.indexOf(cart), next = i < 0 ? null : path.slice(i + 1).find((c) => has(files, c, rel)); add("module.superModule", 0, next ? { cart: next, rel } : { missing: true }); }
    return [...out.values()];
  }
  // When BM doesn't give a site's path: every cartridge, in no order. Then nobody can
  // say which file runs, or what's below it.
  const anywhere = (files) => Object.assign(Object.keys(files), { loose: true });
  // A controller's routes, and whether it builds on the one below it. The second way
  // to write them is the one from before SFRA.
  function routes(text) { const out = new Set(), s = String(text).replace(/^\s*\/\/.*$/gm, ""); let m; for (const re of [/\bserver\.(?:get|post|use|replace)\(\s*["']([\w-]+)["']/g, /^\s*(?:module\.)?exports\.([\w$]+)\s*=\s*guard\.\w+\s*\(/gm]) while ((m = re.exec(s))) out.add(m[1]); return { names: [...out], extends: /\bmodule\.superModule\b/.test(s) }; }

  /* ---------- what's different ---------- */
  // Two versions, file by file. Only the size can be compared without reading
  // them: `same` has those of the same size with another time. Copies on this
  // computer have a fingerprint of the text as well, and then that tells.
  function compare(a, b) {
    const out = { added: [], gone: [], changed: [], same: [] }, carts = new Set(Object.keys(a).concat(Object.keys(b)));
    carts.forEach((c) => {
      const x = a[c] || {}, y = b[c] || {};
      Object.keys(y).forEach((r) => { if (!own(x, r)) out.added.push({ cart: c, rel: r }); else if (x[r][2] && y[r][2]) { if (x[r][2] !== y[r][2]) out.changed.push({ cart: c, rel: r }); } else if (x[r][0] !== y[r][0]) out.changed.push({ cart: c, rel: r }); else if (x[r][1] !== y[r][1]) out.same.push({ cart: c, rel: r }); });
      Object.keys(x).forEach((r) => { if (!own(y, r)) out.gone.push({ cart: c, rel: r }); });
    });
    Object.values(out).forEach((l) => l.sort((p, q) => ABC.compare(p.cart, q.cart) || ABC.compare(p.rel, q.rel)));
    return out;
  }
  // Two texts, line by line: [{ is: " ", "-" or "+", a, b, s }]. a, b: line numbers.
  // null: hardly a line in common.
  function diff(one, two, most) {
    const lines = (s) => { const l = String(s).replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").split("\n"); if (l[l.length - 1] === "") l.pop(); return l; };
    const A = lines(one), B = lines(two), out = [];
    let head = 0, end = 0; while (head < A.length && head < B.length && A[head] === B[head]) head++;
    while (end < A.length - head && end < B.length - head && A[A.length - 1 - end] === B[B.length - 1 - end]) end++;
    const a = A.slice(head, A.length - end), b = B.slice(head, B.length - end), mid = fewest(a, b, most || 1500) || bySigns(a, b); if (!mid) return null;
    for (let i = 0; i < head; i++) out.push({ is: " ", a: i + 1, b: i + 1, s: A[i] });
    mid.forEach(([is, x, y]) => out.push({ is, a: is === "+" ? 0 : head + x + 1, b: is === "-" ? 0 : head + y + 1, s: is === "+" ? b[y] : a[x] }));
    for (let i = end; i > 0; i--) out.push({ is: " ", a: A.length - i + 1, b: B.length - i + 1, s: A[A.length - i] });
    return out;
  }
  // Myers: the fewest lines out and in -> [[is, line in a, line in b]], or null when it's more than `most`.
  function fewest(a, b, most) {
    const n = a.length, m = b.length, max = Math.min(n + m, most), mid = []; let v = new Map([[1, 0]]), trace = [], done = n + m === 0;
    for (let d = 0; d <= max && !done; d++) {
      trace.push(new Map(v));
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || k !== d && (v.get(k - 1) || 0) < (v.has(k + 1) ? v.get(k + 1) : -1) ? v.get(k + 1) : (v.get(k - 1) || 0) + 1, y = x - k;
        while (x < n && y < m && a[x] === b[y]) { x++; y++; }
        v.set(k, x); if (x >= n && y >= m) { done = true; break; }
      }
    }
    if (!done) return null;
    for (let d = trace.length - 1, x = n, y = m; d >= 0; d--) {
      const t = trace[d], k = x - y, down = k === -d || k !== d && (t.get(k - 1) || 0) < (t.has(k + 1) ? t.get(k + 1) : -1), px = d ? t.get(down ? k + 1 : k - 1) || 0 : 0, py = d ? px - (down ? k + 1 : k - 1) : 0;
      while (x > px && y > py && x > 0 && y > 0 && a[x - 1] === b[y - 1]) { x--; y--; mid.push([" ", x, y]); }
      if (d) { if (down) mid.push(["+", x, py]); else mid.push(["-", px, y]); }
      x = px; y = py;
    }
    return mid.reverse();
  }
  // Much has changed: first the lines that both have exactly once, in the same order,
  // then what's between them.
  function bySigns(a, b) {
    const once = (l) => { const at = new Map(); l.forEach((s, i) => at.set(s, at.has(s) ? -1 : i)); return at; }, inA = once(a), inB = once(b), both = []; inA.forEach((i, s) => { const j = inB.get(s); if (i >= 0 && j >= 0 && s.trim()) both.push([i, j]); }); both.sort((x, y) => x[0] - y[0]);
    // The longest row of them that goes forward in both.
    const tails = [], from = []; both.forEach(([, j], n) => { let lo = 0, hi = tails.length; while (lo < hi) { const c = lo + hi >> 1; if (both[tails[c]][1] < j) lo = c + 1; else hi = c; } from[n] = lo ? tails[lo - 1] : -1; tails[lo] = n; });
    const signs = []; for (let n = tails.length ? tails[tails.length - 1] : -1; n >= 0; n = from[n]) signs.push(both[n]); signs.reverse(); if (signs.length * 10 < Math.min(a.length, b.length)) return null;
    const out = []; let x = 0, y = 0;
    signs.concat([[a.length, b.length]]).forEach(([i, j]) => {
      const p = a.slice(x, i), q = b.slice(y, j), part = fewest(p, q, 300) || p.map((s, n) => ["-", n, 0]).concat(q.map((s, n) => ["+", p.length, n])); part.forEach(([is, u, w]) => out.push([is, x + u, y + w]));
      if (i < a.length && j < b.length) out.push([" ", i, j]); x = i + 1; y = j + 1;
    });
    return out;
  }
  // Only the lines around a change: [{ skip: how many lines } | a line of diff].
  function around(d, n) {
    const keep = new Set(); d.forEach((x, i) => { if (x.is !== " ") for (let j = i - n; j <= i + n; j++) keep.add(j); });
    const out = []; let skip = 0;
    d.forEach((x, i) => { if (keep.has(i)) { if (skip) out.push({ skip }); skip = 0; out.push(x); } else skip++; });
    if (skip) out.push({ skip });
    return out;
  }

  /* ---------- what's wrong with a version ---------- */
  const json = (s) => { try { const j = JSON.parse(String(s).replace(/^\ufeff/, "")); return j && typeof j === "object" ? j : null; } catch (e) { return null; } };
  // What can be said from the list alone.
  function troubles(files, path) {
    const out = { missing: path.filter((c) => !own(files, c)), spare: Object.keys(files).filter((c) => c !== "modules" && !path.includes(c)).sort(ABC.compare), letters: [] };
    // "cart.js" doesn't replace "Cart.js": the one below still runs.
    const by = new Map(); path.filter((c) => own(files, c)).forEach((cart) => Object.keys(files[cart]).forEach((rel) => { if (/^cartridge\/(?!static\/)/.test(rel)) { const k = rel.toLowerCase(); if (!by.has(k)) by.set(k, []); by.get(k).push({ cart, rel }); } }));
    by.forEach((l) => { if (new Set(l.map((x) => x.rel)).size > 1) out.letters.push(l); });
    return out;
  }
  // The files that have to be read for the rest: each cartridge's package.json
  // and steptypes.json, and controllers that several cartridges have.
  function toRead(files, path) {
    const out = []; path.forEach((c) => ["package.json", "steptypes.json"].forEach((r) => { if (has(files, c, r)) out.push({ cart: c, rel: r }); }));
    const twice = layers(files, path).filter((x) => x.on.length > 1 && /^cartridge\/controllers\/[^/]+\.js$/.test(x.rel));
    return { config: out, controllers: twice };
  }
  // package.json's "hooks": "./cartridge/scripts/hooks.json" -> that file, or null.
  function hooksFile(files, cart, text) { const j = json(text), at = j && typeof j.hooks === "string" ? flat(j.hooks) : ""; return at ? { cart, rel: at, missing: !has(files, cart, at) } : null; }
  // hooks.json -> [{ hook, fn, to }]. fn: the function BM calls, for its own hooks.
  function hooks(files, path, cart, rel, text) {
    const j = json(text); if (!j) return null;
    return (Array.isArray(j.hooks) ? j.hooks : []).filter((x) => x && x.name && x.script).map((x) => ({ hook: String(x.name), fn: /^dw\./.test(x.name) ? String(x.name).split(".").pop() : "", script: String(x.script), to: lead(files, path, /^[.*~]/.test(x.script) ? String(x.script) : own(files, String(x.script).split("/")[0]) ? String(x.script) : "./" + x.script, cart, rel) || { missing: true } }));
  }
  // steptypes.json -> [{ step, fn, script, to }].
  function steps(files, path, cart, text) {
    const j = json(text), all = j && j["step-types"]; if (!all || typeof all !== "object") return j ? [] : null;
    return Object.values(all).flat().filter((x) => x && typeof x === "object" && x.module).map((x) => ({ step: String(x["@type-id"] || ""), fn: typeof x.function === "string" ? x.function : "", script: String(x.module), to: lead(files, path, String(x.module), cart, "steptypes.json") || { missing: true } }));
  }
  // Is a function with this name anywhere in the file? Without its name, it can't be.
  const offers = (text, fn) => !fn || new RegExp("(^|[^\\w$])" + fn.replace(/[^\w$]/g, "\\$&") + "(?![\\w$])").test(String(text));

  // Files that every cartridge has for itself: BM reads all of them, none stands before another.
  const single = (rel) => !rel.startsWith("cartridge/") || /(^|\/)hooks\.json$/.test(rel) || /^cartridge\/[^/]+\.properties$/.test(rel);

  L.code = { single, pack, order, anywhere, newest, countOf, KINDS, kind, parts, layers, find, sorted, lead, template, uses, routes, compare, diff, around, troubles, toRead, hooksFile, hooks, steps, offers };
})(typeof window !== "undefined" ? window : globalThis);

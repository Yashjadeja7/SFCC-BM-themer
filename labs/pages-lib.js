/* Tools › Pages: the part without a page. Reads the file that BM's library
   export writes (library.xsd, 2006-10-31) and says what's in it: every Page
   Designer page with its components in order, its pictures and words, when it's
   shown, what links to it, and which pages are nearly the same. No side effects;
   tested by test/pages.test.js. Exposes window.SFCCLABS.pages.

   In that file pages, components, content blocks and content assets are all a
   <content>. They differ by <type>: "page.…", "component.…", "fragment.…", or
   none. What's in a component is JSON in <data>, one per language. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.pages) return;

  const NAMED = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&", nbsp: " " };
  const plain = (s) => String(s).indexOf("&") < 0 ? String(s) : String(s).replace(/&(?:(lt|gt|quot|apos|amp|nbsp)|#(\d{1,7})|#x([0-9a-f]{1,6}));/gi, (m, n, d, x) => {
    if (n) return NAMED[n.toLowerCase()];
    const c = parseInt(d || x, d ? 10 : 16); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : "";
  });
  const inside = (s) => /^\s*<!\[CDATA\[/.test(s) ? s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim() : plain(s).trim();
  const attr = (tag, name) => { const m = new RegExp("\\s" + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')').exec(tag); return m ? plain(m[1] !== undefined ? m[1] : m[2]) : ""; };
  // Every <tag …>text</tag> in a piece of XML: [[attributes, text]].
  const PATTERNS = {};
  function all(xml, tag) {
    if (xml.indexOf("<" + tag) < 0) return [];
    const re = PATTERNS[tag] = PATTERNS[tag] || new RegExp("<" + tag + "((?:\\s(?:[^>\"']|\"[^\"]*\"|'[^']*')*?)?)(?:/>|>([\\s\\S]*?)</" + tag + "\\s*>)", "g");
    const out = []; let m; re.lastIndex = 0;
    while ((m = re.exec(xml))) out.push([m[1], m[2] || ""]);
    return out;
  }
  const one = (xml, tag) => { const f = all(xml, tag)[0]; return f ? inside(f[1]) : ""; };
  const lang = (a) => { const l = attr(a, "xml:lang"); return !l || l === "x-default" ? "" : l; };
  // Languages apart; the main one first.
  const texts = (xml, tag) => all(xml, tag).map(([a, t]) => [lang(a), inside(t)]).filter((x) => x[1]).sort((a, b) => (a[0] !== "") - (b[0] !== ""));

  /* ---------- what's in a component ---------- */
  const PICTURE = /\.(?:jpe?g|png|gif|webp|avif|svg)(?=$|[?#])/i;
  const strip = (html) => plain(html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  // "/images/a.jpg?$staticlink$", "images/a.jpg" and a whole address of the
  // same file are one picture: "images/a.jpg".
  function picture(s) {
    let p = String(s).trim().split(/[?#]/)[0];
    const lib = /\/on\/demandware\.static\/.*?\/(?:default|[a-z]{2}(?:_[A-Z]{2})?)\/(?:dw[0-9a-f]{8}\/)?(.+)$/.exec(p);
    if (lib) p = lib[1]; else if (/^(?:https?:)?\/\//.test(p)) return p;
    try { p = decodeURIComponent(p); } catch (e) {}
    return p.replace(/^\/+/, "");
  }
  const HEADING = /head|title/i, WORDY = /text|copy|body|markup|content|label|caption|cta|button|descr|message|quote|name|alt/i;
  // it: { pics, refs, words, title, cats }. Adds what one text says.
  function take(it, key, s) {
    s = s.trim(); if (!s) return;
    if (/<[a-z!/][^>]*>/i.test(s)) {
      (s.match(/\b(?:src|srcset|poster|data-src)\s*=\s*(?:"[^"]*"|'[^']*')/gi) || []).forEach((x) => plain(x.replace(/^[^=]*=\s*["']|["']$/g, "")).split(/,\s+/).forEach((u) => { u = u.trim().split(/\s+/)[0]; if (PICTURE.test(u)) it.pics.add(picture(u)); }));
      (s.match(/url\((?:[^()'"]|"[^"]*"|'[^']*')+\)/gi) || []).forEach((x) => { const u = plain(x.slice(4, -1)).replace(/^["']|["']$/g, ""); if (PICTURE.test(u)) it.pics.add(picture(u)); });
      links(it, plain(s));
      const head = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]\s*>/i.exec(s), top = head ? strip(head[1]) : "", t = strip(head ? s.replace(head[0], " ") : s);
      if (top && !it.title) it.title = top.slice(0, 200);
      it.words.push(...[top, t].filter(Boolean));
      return;
    }
    links(it, s);
    if (/^\S+$/.test(s) || PICTURE.test(s)) {
      if (PICTURE.test(s)) { it.pics.add(picture(s)); return; }
      if (s.length <= 256 && !/^(?:https?:|\/|#|\$)/.test(s)) it.refs.add(s);
      // One word is only text when its setting says so: the others are choices.
      if (!(HEADING.test(key) || WORDY.test(key)) || /^(?:https?:|\/|#|\$|true$|false$|[\d.]+(?:px|%|rem|em)?$)/.test(s)) return;
    }
    const t = plain(s).replace(/\s+/g, " ");
    if (!it.title && HEADING.test(key)) it.title = t.slice(0, 200);
    it.words.push(t);
  }
  // $url('Page-Show','cid','about-us')$ and addresses with cid=, cgid=, pid=.
  function links(it, s) {
    if (s.indexOf("cid") < 0 && s.indexOf("cgid") < 0) return;
    const re = /\b(cid|cgid)['"]?\s*[,=]\s*['"]?([^'"&,)\s$#<>]+)/g; let m;
    while ((m = re.exec(s))) { let v = m[2]; try { v = decodeURIComponent(v); } catch (e) {} (m[1] === "cid" ? it.refs : it.shows).add(v); }
  }
  function walk(it, key, v, deep) {
    if (typeof v === "string") take(it, key, v);
    else if (Array.isArray(v)) v.forEach((x) => deep < 12 && walk(it, key, x, deep + 1));
    else if (v && typeof v === "object") Object.keys(v).forEach((k) => deep < 12 && walk(it, k, v[k], deep + 1));
  }

  /* ---------- one <content> ---------- */
  const KIND = { page: "page", fragment: "block", component: "part" };
  function content(id, xml) {
    const type = one(xml, "type"), names = texts(xml, "display-name");
    const it = { id, kind: type ? KIND[type.split(".")[0]] || "part" : "content", type, name: names.length ? names[0][1] : "", online: {}, links: [], folders: [], cats: [], rules: [], unseen: false,
      dynamic: one(xml, "aspect-type"), tags: [], title: "", words: [], pics: new Set(), refs: new Set(), shows: new Set(), print: "", langs: [] };
    all(xml, "online-flag").forEach(([a, t]) => { it.online[attr(a, "site-id")] = inside(t) === "true"; });
    // The main language counts; another one can be shown where it isn't.
    const modes = texts(xml, "visibility-mode"); it.unseen = modes.length > 0 && modes.every((m) => m[1] === "invisible");
    all(xml, "content-link").forEach(([a, t], i) => { const to = attr(a, "content-id"), n = parseFloat(one(t, "position")); if (to) it.links.push({ id: to, region: attr(a, "type").split(".").pop(), pos: Number.isFinite(n) ? n : 1e9, i }); });
    ["classification-link", "folder-link"].forEach((tag) => all(xml, tag).forEach(([a]) => { const f = attr(a, "folder-id"); if (f && f !== "root" && !it.folders.includes(f)) it.folders.push(f); }));
    all(xml, "content-object-assignment").forEach(([a, t]) => { const to = attr(a, "object-id") || one(t, "object-id"); if (to) it.cats.push({ id: to, type: attr(a, "object-type") || one(t, "object-type") || "category" }); });
    all(xml, "content-tag-assignment").forEach(([a, t]) => { const v = attr(a, "tag-id") || inside(t.replace(/<[^>]*>/g, " ")); if (v) it.tags.push(v); });
    const config = one(xml, "config");
    if (config) try { const v = JSON.parse(config).visibility; it.rules = (Array.isArray(v) ? v : v ? [v] : []).filter((r) => r && typeof r === "object").map(rule); } catch (e) {}
    texts(xml, "data").forEach(([l, t], i) => {
      let v; try { v = JSON.parse(t); } catch (e) { return; }
      if (l) it.langs.push(l);
      if (i === 0 && v && Object.keys(v).length) it.print = type + "|" + t;
      walk(it, "", v, 0);
    });
    if (it.kind === "content") {
      const own = xml.replace(/<(?:content-links|folder-links)>[\s\S]*?<\/(?:content-links|folder-links)>/g, "");
      all(own, "custom-attribute").forEach(([a, t]) => { const k = attr(a, "attribute-id"); (/<value\b/.test(t) ? all(t, "value").map((x) => inside(x[1])) : [inside(t)]).forEach((s) => take(it, k, s)); const l = lang(a); if (l && !it.langs.includes(l)) it.langs.push(l); });
      if (it.words.length) it.print = "content|" + it.words[0];
    }
    it.words = [...new Set(it.words)];
    return it;
  }
  const time = (s) => { const t = s ? Date.parse(s) : NaN; return Number.isFinite(t) ? t : 0; };
  const list = (v) => Array.isArray(v) ? v.map(String) : v && Array.isArray(v.ids) ? v.ids.map(String) : [];
  function rule(r) {
    const s = r.schedule || {}, c = r.campaign_qualifier || {};
    return { from: time(s.valid_from), to: time(s.valid_to), groups: list(r.customer_group_ids || r.customer_groups), locales: list(r.locale_ids || r.locales), campaign: String(c.campaign_id || ""), promo: String(c.promotion_id || "") };
  }

  /* ---------- the file ---------- */
  // In turns, so that a big library doesn't freeze BM: yields 0-1.
  function* reading(xml) {
    const head = /<library\b((?:[^>"']|"[^"]*"|'[^']*')*)>/.exec(xml.slice(0, 5000));
    if (!head) throw new Error("not a library");
    const items = new Map(), folders = new Map();
    let at = head.index + head[0].length, n = 0;
    for (;;) {
      const a = xml.indexOf("<content ", at); if (a < 0) break;
      const end = xml.indexOf(">", a), id = attr(xml.slice(a, end + 1), "content-id"), gone = /\smode\s*=\s*["']delete/.test(xml.slice(a, end));
      if (end < 0) break;
      if (xml[end - 1] === "/") { at = end + 1; if (id && !gone && !items.has(id)) items.set(id, content(id, "")); continue; }
      const z = xml.indexOf("</content>", end); if (z < 0) break;
      if (id && !gone) items.set(id, content(id, xml.slice(end + 1, z)));
      at = z + 10;
      if (++n % 200 === 0) yield at / xml.length;
    }
    let f = head.index;
    for (;;) {
      const a = xml.indexOf("<folder ", f); if (a < 0) break;
      const z = xml.indexOf("</folder>", a), end = xml.indexOf(">", a); if (end < 0) break;
      const id = attr(xml.slice(a, end + 1), "folder-id"), closed = xml[end - 1] === "/", names = closed || z < 0 ? [] : texts(xml.slice(end + 1, z), "display-name");
      if (id) folders.set(id, names.length ? names[0][1] : id);
      f = closed || z < 0 ? end + 1 : z + 9;
    }
    return { library: attr(head[0], "library-id"), items, folders };
  }
  function parse(xml) { const g = reading(xml); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  const isLibrary = (start) => /<library\b[^>]*\bxmlns/.test(start);

  /* ---------- a page ---------- */
  // "component.commerce_assets.editorialRichText" -> "Editorial rich text".
  const typeName = (t) => { const s = String(t || "").split(".").pop().replace(/[_-]+/g, " ").replace(/([a-z\d])([A-Z])/g, "$1 $2").trim().toLowerCase(); return s ? s[0].toUpperCase() + s.slice(1) : ""; };
  // Everything on it, from top to bottom: [{ it, deep, region }].
  function parts(lib, id) {
    const out = [], way = new Set();
    const go = (x, deep, region) => {
      const it = lib.items.get(x); if (!it || way.has(x) || out.length > 3000) return;
      if (deep) out.push({ it, deep, region });
      way.add(x);
      const first = new Map(); it.links.forEach((l) => { if (!first.has(l.region)) first.set(l.region, l.i); });
      it.links.slice().sort((a, b) => first.get(a.region) - first.get(b.region) || a.pos - b.pos || a.i - b.i).forEach((l) => go(l.id, deep + 1, l.region));
      way.delete(x);
    };
    go(id, 0, ""); return out;
  }
  // A file that doesn't say is no reason to call a page offline.
  const isOnline = (it, site) => site in it.online ? it.online[site] : "" in it.online ? it.online[""] : !Object.keys(it.online).length;
  // "off", "soon", "ended" or "on". Several rules: one that's open is enough.
  function stateOf(it, now, site) {
    if (it.kind !== "part" && (!isOnline(it, site) || it.unseen)) return "off";
    if (!it.rules.length || it.rules.some((r) => (!r.from || r.from <= now) && (!r.to || r.to > now))) return "on";
    return it.rules.some((r) => r.from > now) ? "soon" : "ended";
  }
  // For whom, when not for everybody.
  const some = (it) => it.rules.length > 0 && it.rules.every((r) => r.groups.length || r.locales.length || r.campaign || r.promo);

  /* Everything the screen needs, once: { list, by, pics, missing }.
     list: [{ id, kind, name, type, state, some, dynamic, cats, folders, parts,
     title, words, pics, from, to, back, copies, on }]. back: what links to it, on:
     the pages that a block, asset or picture is on. */
  function look(lib, now, site) {
    const by = new Map(), up = new Map(), pics = new Map();
    lib.items.forEach((it) => {
      if (it.kind === "part") return;
      const inIt = parts(lib, it.id), title = it.title || (inIt.find((p) => p.it.title) || { it: {} }).it.title || "", shown = new Set(it.pics), words = it.words.slice(), refs = new Set(it.refs);
      inIt.forEach((p) => { p.it.pics.forEach((x) => shown.add(x)); p.it.refs.forEach((x) => refs.add(x)); words.push(...p.it.words); if (!up.has(p.it.id)) up.set(p.it.id, new Set()); up.get(p.it.id).add(it.id); });
      const from = it.rules.length ? Math.min(...it.rules.map((r) => r.from)) : 0, to = it.rules.length && it.rules.every((r) => r.to) ? Math.max(...it.rules.map((r) => r.to)) : 0;
      by.set(it.id, { id: it.id, it, kind: it.kind, name: it.name || it.id, type: typeName(it.type), state: stateOf(it, now, site), some: some(it), dynamic: it.dynamic, cats: it.cats, folders: it.folders.map((f) => lib.folders.get(f) || f),
        parts: inIt, title, words, pics: [...shown], from, to, refs, back: [], copies: [], on: [], empty: !shown.size && !words.length && !inIt.some((p) => p.it.print),
        old: inIt.filter((p) => stateOf(p.it, now, site) === "ended").length, hay: "" });
    });
    const page = (id) => { const s = by.get(id); return s && s.kind === "page"; };
    by.forEach((s) => {
      s.refs.forEach((r) => { const t = by.get(r); if (t && t !== s) t.back.push(s.id); });
      s.pics.forEach((p) => { if (!pics.has(p)) pics.set(p, { path: p, on: [] }); pics.get(p).on.push(s.id); });
      s.hay = (s.name + "\n" + s.id + "\n" + s.type + "\n" + s.words.join("\n") + "\n" + s.pics.join("\n") + "\n" + s.folders.join("\n") + "\n" + s.it.tags.join("\n")).toLowerCase();
    });
    by.forEach((s) => { if (s.kind !== "page") s.on = [...new Set([...(up.get(s.id) || []), ...s.back])].filter(page); });
    // Nothing in the library leads there. A page for categories or products is
    // chosen by BM itself.
    by.forEach((s) => { s.alone = s.kind === "page" ? !s.back.length && !s.dynamic && !s.cats.length : !s.on.length && !s.back.length && !s.cats.length; });
    copies([...by.values()].filter((s) => s.kind === "page"));
    return { list: [...by.values()].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })), by, pics };
  }

  // Pages that are mostly the same components with the same content: what "Copy"
  // leaves behind. A copy's components have new IDs, so their content is compared.
  function copies(pages) {
    const sets = pages.map((s) => new Set(s.parts.map((p) => p.it.print).filter(Boolean))), on = new Map();
    sets.forEach((set, i) => set.forEach((p) => { if (!on.has(p)) on.set(p, []); on.get(p).push(i); }));
    sets.forEach((set, i) => {
      if (set.size < 2) return;
      const same = new Map();
      set.forEach((p) => { const l = on.get(p); if (l.length <= 200) l.forEach((j) => { if (j !== i) same.set(j, (same.get(j) || 0) + 1); }); });
      same.forEach((n, j) => { const share = n / (set.size + sets[j].size - n); if (n > 1 && share >= .6) pages[i].copies.push({ id: pages[j].id, share }); });
      pages[i].copies.sort((a, b) => b.share - a.share);
    });
  }

  /* ---------- finding ---------- */
  const wordsOf = (q) => String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  // Every word somewhere on it. Those with it in the name come first.
  function find(rows, q) {
    const w = wordsOf(q); if (!w.length) return rows;
    const hit = rows.filter((s) => w.every((x) => s.hay.includes(x))), named = (s) => w.every((x) => (s.name + "\n" + s.id).toLowerCase().includes(x));
    return hit.filter(named).concat(hit.filter((s) => !named(s)));
  }
  // The words around it, when it isn't in the name: [before, match, after].
  function where(s, q) {
    const w = wordsOf(q).filter((x) => !(s.name + "\n" + s.id).toLowerCase().includes(x)).sort((a, b) => b.length - a.length)[0];
    if (!w) return null;
    for (const t of s.words.concat(s.pics)) {
      const i = t.toLowerCase().indexOf(w); if (i < 0) continue;
      const a = Math.max(0, i - 28), b = Math.min(t.length, i + w.length + 48);
      return [(a ? "…" : "") + t.slice(a, i), t.slice(i, i + w.length), t.slice(i + w.length, b) + (b < t.length ? "…" : "")];
    }
    return null;
  }
  /* What the search needs to know about pages and content assets, small enough
     to keep in the browser's memory. k: "page" or "content", w: its words, p: its
     state, ids: what it points to that isn't another page (products, categories). */
  function index(rows) {
    const l = rows.filter((s) => s.it && (s.kind === "page" || s.kind === "content")).slice(0, 6000), room = Math.max(80, Math.min(900, Math.floor(1.2e6 / Math.max(1, l.length))));
    return l.map((s) => {
      const o = { k: s.kind, id: s.id, t: s.name, w: s.words.join(" · ").slice(0, room), p: s.state };
      if (s.from) o.from = s.from; if (s.to) o.to = s.to; if (s.alone) o.alone = 1; if (s.empty) o.empty = 1;
      if (s.back.length) o.back = s.back.slice(0, 20); if (s.copies.length) o.like = s.copies.slice(0, 5).map((c) => c.id);
      if (s.cats.length) o.cats = s.cats.slice(0, 40).map((c) => c.id);
      const ids = [...new Set(s.parts.flatMap((p) => [...p.it.shows]).concat([...s.refs].filter((r) => /^[\w.-]{2,60}$/.test(r) && !/^(?:true|false|null|none|left|right|center|top|bottom|small|medium|large|auto|default)$/.test(r))))]; if (ids.length) o.ids = ids.slice(0, Math.min(80, Math.ceil(60000 / l.length)));
      return o;
    });
  }
  // files: paths in the library's folder. -> those that no page or asset shows.
  function unused(files, pics) { const low = new Set([...pics.keys()].map((p) => p.toLowerCase())); return files.filter((f) => PICTURE.test(f) && !low.has(f.replace(/^\/+/, "").toLowerCase())); }
  // Which files in Impex to look into first: a library export's name often says so.
  const order = (files) => files.filter((f) => /\.xml(?:\.gz)?$/i.test(f.path)).sort((a, b) => /librar|content/i.test(b.path) - /librar|content/i.test(a.path) || b.at - a.at);

  L.pages = { parse, reading, isLibrary, look, parts, stateOf, some, typeName, picture, find, where, index, unused, order, isPicture: (p) => PICTURE.test(p) };
})(typeof window !== "undefined" ? window : this);

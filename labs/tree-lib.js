/* Tools › Category map: the part without a page. A catalog's categories as a
   tree, what the user changed in it, and the shortest list of steps that makes
   BM the same. No side effects; tested by test/tree.test.js. Exposes
   window.SFCCLABS.tree.

   A state is { cats, goods } and is never changed: every edit gives a new one.
     cats   Map: id -> { id, name, parent, pos, online, menu }
            pos: null when BM has none. menu: "show in menu", null when unknown.
     goods  Map: category id -> { ids, placed }, only of the categories that were
            read. ids: its products in order. placed: a Set of those that have a
            position in BM; the others come after them.
   So what has to be saved is the difference of two states, and undoing it is
   the same difference the other way round. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.tree) return;

  const text = (v) => String((v && typeof v === "object" ? v.default || Object.values(v).find((x) => typeof x === "string") : v) || "").replace(/\s+/g, " ").trim().slice(0, 200);
  const ABC = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

  /* ---------- the tree ---------- */
  function category(h) {
    if (!h || !h.id) return null;
    return { id: String(h.id), name: text(h.name) || String(h.id), parent: String(h.parent_category_id || ""), pos: Number.isFinite(h.position) ? h.position : null,
      online: h.online === true, menu: typeof h.c_showInMenu === "boolean" ? h.c_showInMenu : null };
  }
  // hits: categories as BM's API gives them, in any order. -> { cats, top }.
  // One whose parent isn't there hangs under the top, so that it can be seen.
  function build(hits, top) {
    const cats = new Map();
    (hits || []).forEach((h) => { const c = category(h); if (c && !cats.has(c.id)) cats.set(c.id, c); });
    if (!top) {
      const all = [...cats.values()], first = all.find((c) => !c.parent), under = all.find((c) => !cats.has(c.parent));
      top = cats.has("root") ? "root" : first ? first.id : under ? under.parent : "root";
    }
    if (!cats.has(top)) cats.set(top, { id: top, name: top, parent: "", pos: null, online: true, menu: null });
    cats.forEach((c) => { c.parent = c.id === top ? "" : cats.has(c.parent) && c.parent !== c.id ? c.parent : top; });
    // A circle has no way up to the top: open it.
    cats.forEach((c) => { const been = new Set(); for (let x = c; x.parent; x = cats.get(x.parent)) { if (been.has(x.id)) { x.parent = top; break; } been.add(x.id); } });
    return { cats, top };
  }
  const bySpot = (a, b) => (a.pos === null) - (b.pos === null) || (a.pos || 0) - (b.pos || 0) || ABC.compare(a.name, b.name) || (a.id < b.id ? -1 : 1);
  // -> Map: id -> its children's ids, in BM's order.
  function kids(cats) {
    const out = new Map();
    cats.forEach((c) => { if (c.parent) { if (!out.has(c.parent)) out.set(c.parent, []); out.get(c.parent).push(c); } });
    out.forEach((l, id) => out.set(id, l.sort(bySpot).map((c) => c.id)));
    return out;
  }
  // From below the top down to this one: ["mens", "mens-shoes"].
  function path(cats, id) {
    const out = [];
    for (let c = cats.get(id); c && c.parent; c = cats.get(c.parent)) out.unshift(c.id);
    return out;
  }
  const pathText = (cats, id) => path(cats, id).map((x) => cats.get(x).name).join(" › ") || (cats.has(id) ? cats.get(id).name : id);
  const isUnder = (cats, id, top) => { for (let c = cats.get(id); c; c = cats.get(c.parent)) if (c.id === top) return true; return false; };

  // Where each one is drawn: x is how deep, y the row. A parent is on the row of
  // its first child. open: ids whose children are shown. only: draw just these.
  function layout(cats, top, open, only) {
    const of = kids(cats), nodes = [];
    let row = 0;
    (function put(id, x) {
      const all = of.get(id) || [], list = only ? all.filter((k) => only.has(k)) : all, wide = list.length > 0 && open.has(id);
      nodes.push({ id, x, y: row, kids: all.length, open: wide });
      if (!wide) { row++; return; }
      list.forEach((k) => put(k, x + 1));
    })(top, 0);
    return { nodes, rows: row, cols: 1 + Math.max(...nodes.map((n) => n.x)) };
  }

  /* ---------- what's wrong with it ---------- */
  // counts: Map: id -> how many products.
  function troubles(cats, top, counts) {
    const of = kids(cats), out = { off: new Set(), shut: new Set(), empty: new Set(), unlisted: new Set() };
    const menus = [...cats.values()].some((c) => c.menu !== null);
    (function walk(id, dark) {
      const c = cats.get(id), below = of.get(id) || [];
      if (id !== top) {
        if (!c.online) out.off.add(id); else if (dark) out.shut.add(id);          // on, but a parent is off: nobody sees it
        if (!below.length && counts && counts.get(id) === 0) out.empty.add(id);
        if (menus && c.online && !dark && c.menu !== true) out.unlisted.add(id);
      }
      below.forEach((k) => walk(k, dark || id !== top && !c.online));
    })(top, false);
    return out;
  }
  // These and everything above them, so that they can be drawn.
  const withParents = (cats, ids) => { const out = new Set(); ids.forEach((id) => { for (let c = cats.get(id); c; c = cats.get(c.parent)) out.add(c.id); }); return out; };
  function find(cats, top, q) {
    const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const rate = (c) => { const n = c.name.toLowerCase(), id = c.id.toLowerCase(), all = words.join(" "); return n === all || id === all ? 0 : n.startsWith(all) ? 1 : 2; };
    return [...cats.values()].filter((c) => c.id !== top && words.every((w) => (c.name + "\n" + c.id).toLowerCase().includes(w))).sort((a, b) => rate(a) - rate(b) || ABC.compare(a.name, b.name)).map((c) => c.id);
  }

  /* ---------- edits ---------- */
  const withCats = (s, list) => { const cats = new Map(s.cats); list.forEach((c) => cats.set(c.id, c)); return { cats, goods: s.goods }; };
  const withGoods = (s, id, g) => { const goods = new Map(s.goods); goods.set(id, g); return { cats: s.cats, goods }; };
  function set(s, id, to) {
    const c = s.cats.get(id);
    return !c || Object.keys(to).every((k) => c[k] === to[k]) ? s : withCats(s, [Object.assign({}, c, to)]);
  }
  // Put a category under another one, in front of `before`, or last. Last costs
  // one step. In between, its neighbours get the numbers 1, 2, 3… as well: that
  // comes out right whether BM takes a position as it is or counts along.
  function move(s, id, parent, before) {
    const c = s.cats.get(id);
    if (!c || !c.parent || !s.cats.has(parent) || isUnder(s.cats, parent, id)) return s;
    const was = kids(s.cats).get(parent) || [], list = was.filter((x) => x !== id), at = before ? list.indexOf(before) : -1;
    if (at < 0 && c.parent === parent && was[was.length - 1] === id) return s;
    if (at >= 0 && c.parent === parent && was[was.indexOf(id) + 1] === before) return s;
    const spots = list.map((x) => s.cats.get(x).pos);
    if (at < 0 && !spots.includes(null)) return withCats(s, [Object.assign({}, c, { parent, pos: Math.max(0, ...spots) + 1 })]);
    list.splice(at < 0 ? list.length : at, 0, id);
    return withCats(s, list.map((x, i) => { const y = s.cats.get(x); return x === id ? Object.assign({}, c, { parent, pos: i + 1 }) : y.pos === i + 1 ? y : Object.assign({}, y, { pos: i + 1 }); }));
  }
  const idOk = (id) => /^[^\s/\\?#%&"<>]{1,256}$/.test(id);
  // "Winter Boots" under "mens-shoes": mens-shoes-winter-boots.
  function idFor(cats, top, parent, name) {
    const own = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), base = (parent && parent !== top && own ? parent + "-" : "") + own;
    if (!own) return "";
    let id = base; for (let n = 2; cats.has(id); n++) id = base + "-" + n;
    return id;
  }
  // A new one is off until somebody switches it on.
  function create(s, id, name, parent) {
    if (!idOk(id) || s.cats.has(id) || !s.cats.has(parent)) return s;
    const made = withCats(s, [{ id, name: text(name) || id, parent, pos: null, online: false, menu: null }]);
    const last = Math.max(0, ...(kids(s.cats).get(parent) || []).map((x) => s.cats.get(x).pos || 0));
    return withGoods(set(made, id, { pos: last + 1 }), id, { ids: [], placed: new Set() });
  }
  // Take back one that isn't in BM yet, with all that's in it.
  function uncreate(s, was, id) {
    if (was.cats.has(id) || !s.cats.has(id)) return s;
    const cats = new Map(s.cats), goods = new Map(s.goods), inside = kids(s.cats).get(id) || [], up = s.cats.get(id).parent;
    cats.delete(id); goods.delete(id);
    let out = { cats, goods };
    inside.forEach((k) => { const old = was.cats.get(k); if (old) out = withCats(out, [Object.assign({}, out.cats.get(k), { parent: old.parent && cats.has(old.parent) ? old.parent : up, pos: old.pos })]); else out = uncreate(out, was, k); });
    return out;
  }
  const add = (s, cat, ids) => { const g = s.goods.get(cat), more = g ? [...new Set(ids)].filter((x) => !g.ids.includes(x)) : []; return more.length ? withGoods(s, cat, { ids: g.ids.concat(more), placed: g.placed }) : s; };
  const take = (s, cat, ids) => { const g = s.goods.get(cat), out = new Set(ids); return g && g.ids.some((x) => out.has(x)) ? withGoods(s, cat, { ids: g.ids.filter((x) => !out.has(x)), placed: g.placed }) : s; };
  // Put these products in front of `before`, or last, in the order they have.
  function sort(s, cat, ids, before) {
    const g = s.goods.get(cat), pick = new Set(ids);
    if (!g || pick.has(before)) return s;
    const mine = g.ids.filter((x) => pick.has(x)), list = g.ids.filter((x) => !pick.has(x)), at = before ? list.indexOf(before) : list.length;
    if (!mine.length || at < 0) return s;
    list.splice(at, 0, ...mine);
    return list.every((x, i) => x === g.ids[i]) ? s : withGoods(s, cat, { ids: list, placed: g.placed });
  }

  /* ---------- from one state to another ---------- */
  // The longest run that's in order already: those can stay where they are.
  function steady(nums) {
    const ends = [], back = [];
    nums.forEach((n, i) => {
      let a = 0, b = ends.length;
      while (a < b) { const m = a + b >> 1; if (nums[ends[m]] < n) a = m + 1; else b = m; }
      back[i] = a ? ends[a - 1] : -1; ends[a] = i;
    });
    const out = new Set();
    for (let i = ends.length ? ends[ends.length - 1] : -1; i >= 0; i = back[i]) out.add(i);
    return out;
  }
  // BM counts along: "position 3" takes a product out and puts it back as the
  // third, and those after it move up. want: the order it has to get. usual: the
  // order it has without doing anything. placed: those with a position, in order.
  // -> [{ id, n }], as few as possible, to be done in this order.
  function ranks(want, usual, placed) {
    const has = new Set(placed), nth = new Map(usual.map((x, i) => [x, i]));
    let end = want.length;
    // The last ones can stay without a position, as long as they keep their order.
    while (end && !has.has(want[end - 1]) && (end === want.length || nth.get(want[end - 1]) < nth.get(want[end]))) end--;
    const head = want.slice(0, end), at = new Map(placed.map((x, i) => [x, i])), known = head.filter((x) => has.has(x)), stay = steady(known.map((x) => at.get(x))), still = new Set(known.filter((x, i) => stay.has(i)));
    const now = placed.slice(), out = [];
    head.forEach((x, i) => {
      if (still.has(x)) return;
      const from = now.indexOf(x); if (from >= 0) now.splice(from, 1);
      const n = i ? now.indexOf(head[i - 1]) + 1 : 0;
      now.splice(n, 0, x); out.push({ id: x, n: n + 1 });
    });
    return out;
  }
  const placedOf = (g) => g.ids.filter((x) => g.placed.has(x));
  const goodsDiff = (a, b) => {
    const had = new Set(a.ids), has = new Set(b.ids);
    return { added: b.ids.filter((x) => !had.has(x)), gone: a.ids.filter((x) => !has.has(x)), usual: a.ids.filter((x) => has.has(x)).concat(b.ids.filter((x) => !had.has(x))) };
  };
  const FIELDS = ["name", "online", "menu", "parent", "pos"];

  /* The steps that turn `a` into `b`, in an order that's safe to stop halfway:
     products are added to their new category before they leave the old one.
       { do: "create", id, c }        { do: "set", id, to: { online, parent, … } }
       { do: "add", cat, id }         { do: "rank", cat, id, n }
       { do: "take", cat, id }        { do: "delete", id }: only to undo a create */
  function steps(a, b) {
    const made = [...b.cats.values()].filter((c) => !a.cats.has(c.id)).sort((x, y) => path(b.cats, x.id).length - path(b.cats, y.id).length || bySpot(x, y));
    const sets = [];
    b.cats.forEach((c) => {
      const old = a.cats.get(c.id); if (!old) return;
      const to = {}; FIELDS.forEach((f) => { if (old[f] !== c[f]) to[f] = c[f]; });
      if (Object.keys(to).length) sets.push({ do: "set", id: c.id, to });
    });
    // Position 1 before 2; and no category may go into one that's still under it.
    sets.sort((x, y) => bySpot(b.cats.get(x.id), b.cats.get(y.id)));
    const now = new Map(a.cats), later = sets.slice(), cat = [];
    made.forEach((c) => { now.set(c.id, c); cat.push({ do: "create", id: c.id, c }); });
    while (later.length) {
      const i = Math.max(0, later.findIndex((s) => !s.to.parent || !isUnder(now, s.to.parent, s.id))), s = later.splice(i, 1)[0];
      now.set(s.id, Object.assign({}, now.get(s.id), s.to)); cat.push(s);
    }
    const adds = [], order = [], takes = [], none = { ids: [], placed: new Set() };
    b.goods.forEach((g, id) => {
      const old = a.goods.get(id) || (a.cats.has(id) ? g : none), d = goodsDiff(old, g);
      d.added.forEach((x) => adds.push({ do: "add", cat: id, id: x }));
      ranks(g.ids, d.usual, placedOf(old)).forEach((r) => order.push({ do: "rank", cat: id, id: r.id, n: r.n }));
      d.gone.forEach((x) => takes.push({ do: "take", cat: id, id: x }));
    });
    const gone = [...a.cats.values()].filter((c) => !b.cats.has(c.id)).sort((x, y) => path(a.cats, y.id).length - path(a.cats, x.id).length).map((c) => ({ do: "delete", id: c.id }));
    return cat.concat(adds, order, takes, gone);
  }
  // What BM has after one step. The steps of steps(a, b), done on a, give b.
  function apply(s, op) {
    const g = op.cat && s.goods.get(op.cat);
    if (op.do === "create") return withGoods(withCats(s, [op.c]), op.id, { ids: [], placed: new Set() });
    if (op.do === "set") return set(s, op.id, op.to);
    if (op.do === "delete") { const cats = new Map(s.cats), goods = new Map(s.goods); cats.delete(op.id); goods.delete(op.id); return { cats, goods }; }
    if (!g) return s;
    if (op.do === "add") return withGoods(s, op.cat, { ids: g.ids.concat(op.id), placed: g.placed });
    if (op.do === "take") return take(s, op.cat, [op.id]);
    const front = placedOf(g).filter((x) => x !== op.id), placed = new Set(g.placed).add(op.id);
    front.splice(op.n - 1, 0, op.id);
    return withGoods(s, op.cat, { ids: front.concat(g.ids.filter((x) => !placed.has(x))), placed });
  }

  // The same for people: one line for each thing they did.
  // -> [{ id: category, t: text }]
  function changes(a, b) {
    const out = [], quote = (x) => "“" + x + "”", say = (id, t) => out.push({ id, t }), n = (l) => l.length + (l.length === 1 ? " product" : " products"), order = new Set();
    b.cats.forEach((c) => {
      const old = a.cats.get(c.id);
      if (!old) { say(c.id, "New category " + quote(c.name) + " in " + pathText(b.cats, c.parent)); return; }
      if (old.parent !== c.parent) say(c.id, quote(old.name) + " moves from " + pathText(a.cats, old.parent) + " to " + pathText(b.cats, c.parent));
      else if (old.pos !== c.pos) order.add(c.parent);
      if (old.name !== c.name) say(c.id, quote(old.name) + " is now called " + quote(c.name));
      if (old.online !== c.online) say(c.id, quote(c.name) + " goes " + (c.online ? "online" : "offline"));
      if (old.menu !== c.menu && (old.menu === true || c.menu === true)) say(c.id, quote(c.name) + (c.menu ? " is shown in the menu" : " is left out of the menu"));
    });
    order.forEach((id) => { if ((kids(a.cats).get(id) || []).filter((x) => b.cats.has(x) && b.cats.get(x).parent === id).join("\n") !== (kids(b.cats).get(id) || []).filter((x) => a.cats.has(x) && a.cats.get(x).parent === id).join("\n")) say(id, quote(b.cats.get(id).name) + ": its categories in another order"); });
    b.goods.forEach((g, id) => {
      const old = a.goods.get(id), c = b.cats.get(id); if (!old && a.cats.has(id) || !c) return;
      const from = old || { ids: [], placed: new Set() }, d = goodsDiff(from, g), parts = [];
      if (d.added.length) parts.push(n(d.added) + " added");
      if (d.gone.length) parts.push(n(d.gone) + " taken out");
      if (d.usual.join("\n") !== g.ids.join("\n")) parts.push("products in another order");
      if (parts.length) say(id, quote(c.name) + ": " + parts.join(", "));
    });
    a.cats.forEach((c) => { if (!b.cats.has(c.id)) say(c.parent, quote(c.name) + " is removed again"); });
    return out;
  }
  // Categories that have to be the same in BM as when they were read, before
  // anything is saved: { cats: [ids], goods: [ids] }.
  function touched(a, b) {
    const cats = new Set(), goods = new Set();
    steps(a, b).forEach((o) => { if (o.cat) { if (a.cats.has(o.cat)) goods.add(o.cat); } else if (a.cats.has(o.id)) cats.add(o.id); });
    return { cats: [...cats], goods: [...goods] };
  }
  // With the lists of products that only `other` has.
  function fill(s, other) {
    const more = [...other.goods].filter(([id]) => s.cats.has(id) && !s.goods.has(id));
    return more.length ? { cats: s.cats, goods: new Map([...s.goods, ...more]) } : s;
  }
  // The state to go back to: `s`, but with what BM had just before the save
  // where others changed something, so that undoing leaves their work alone.
  function base(s, cats, goods) {
    const c = new Map(s.cats), g = new Map(s.goods);
    cats.forEach((x, id) => { const old = c.get(id); if (x && old) c.set(id, Object.assign({}, x, { parent: s.cats.has(x.parent) ? x.parent : old.parent })); });
    goods.forEach((x, id) => { if (x && g.has(id)) g.set(id, x); });
    return { cats: c, goods: g };
  }
  // Did BM take what this step sent? Its place is compared as an order, not here.
  const took = (op, c) => { const to = op.do === "create" ? op.c : op.to; return !!c && ["name", "online", "menu", "parent"].every((f) => to[f] === undefined || op.do === "create" && to[f] === null || (f === "name" ? text(to[f]) : to[f]) === c[f]); };
  const sameCat = (x, y) => !!x && !!y && FIELDS.every((f) => x[f] === y[f]);
  // Those without a position have no order of their own in BM.
  const sameGoods = (x, y) => !!x && !!y && x.ids.length === y.ids.length && placedOf(x).join("\n") === placedOf(y).join("\n") && x.ids.every((i) => y.ids.includes(i));

  /* ---------- to BM and to a file ---------- */
  // A step as BM's Data API wants it. at: "catalogs/<catalog>/".
  function request(op, catalog) {
    const enc = encodeURIComponent, cat = "catalogs/" + enc(catalog) + "/categories/";
    const doc = (c) => { const o = {}; if (c.name !== undefined) o.name = { default: c.name }; if (c.online !== undefined) o.online = c.online; if (c.parent !== undefined) o.parent_category_id = c.parent; if (c.pos !== undefined) o.position = c.pos; if (c.menu !== undefined && c.menu !== null) o.c_showInMenu = c.menu; return o; };
    const one = () => cat + enc(op.cat) + "/products/" + enc(op.id);
    switch (op.do) {
      case "create": return { method: "PUT", path: cat + enc(op.id), body: Object.assign({ id: op.id }, doc(op.c)) };
      // Back to "nobody said whether it's in the menu": null takes a value away.
      case "set": return { method: "PATCH", path: cat + enc(op.id), body: Object.assign(doc(op.to), op.to.menu === null ? { c_showInMenu: null } : {}) };
      case "delete": return { method: "DELETE", path: cat + enc(op.id) };
      case "add": return { method: "PUT", path: one(), body: { catalog_id: catalog, category_id: op.cat, product_id: op.id } };
      case "rank": return { method: "PATCH", path: one(), body: { position: op.n } };
      default: return { method: "DELETE", path: one() };
    }
  }
  // The same changes as a file for BM's own catalog import (catalog.xsd,
  // 2006-10-31), to be imported with "Merge": it only has what changes.
  function importFile(a, b, catalog) {
    const esc = (s) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const out = [], num = (n) => Number.isInteger(n) ? n + ".0" : String(n);
    b.cats.forEach((c) => {
      const old = a.cats.get(c.id); if (old && sameCat(old, c)) return;
      const is = (f) => !old || old[f] !== c[f], l = [];
      if (is("name")) l.push('<display-name xml:lang="x-default">' + esc(c.name) + "</display-name>");
      if (is("online")) l.push("<online-flag>" + c.online + "</online-flag>");
      if (c.parent) l.push("<parent>" + esc(c.parent) + "</parent>");
      if (is("pos") && c.pos !== null) l.push("<position>" + num(c.pos) + "</position>");
      if (is("menu") && c.menu !== null) l.push('<custom-attributes>', '    <custom-attribute attribute-id="showInMenu">' + c.menu + "</custom-attribute>", "</custom-attributes>");
      out.push('<category category-id="' + esc(c.id) + '">', ...l.map((x) => "    " + x), "</category>", "");
    });
    b.goods.forEach((g, id) => {
      const old = a.goods.get(id) || { ids: [], placed: new Set() }; if (!a.goods.has(id) && a.cats.has(id)) return;
      const d = goodsDiff(old, g), moved = ranks(g.ids, d.usual, placedOf(old)), open = (x) => '<category-assignment category-id="' + esc(id) + '" product-id="' + esc(x) + '"', at = new Map();
      if (moved.length) { const last = Math.max(...g.ids.map((x, i) => old.placed.has(x) || moved.some((m) => m.id === x) ? i : -1)); g.ids.slice(0, last + 1).forEach((x, i) => at.set(x, i + 1)); }
      g.ids.forEach((x) => { if (at.has(x)) out.push(open(x) + ">", "    <position>" + num(at.get(x)) + "</position>", "</category-assignment>"); else if (d.added.includes(x)) out.push(open(x) + "/>"); });
      d.gone.forEach((x) => out.push(open(x) + ' mode="delete"/>'));
    });
    return '<?xml version="1.0" encoding="UTF-8"?>\n<catalog xmlns="http://www.demandware.com/xml/impex/catalog/2006-10-31" catalog-id="' + esc(catalog) + '">\n' + out.map((l) => l ? "    " + l + "\n" : "\n").join("") + "</catalog>\n";
  }

  /* ---------- products ---------- */
  // The assignments of one category, all of them -> { ids, placed }.
  function goods(hits) {
    const l = (hits || []).filter((h) => h && h.product_id).map((h) => ({ id: String(h.product_id), pos: Number.isFinite(h.position) ? h.position : null }));
    l.sort((x, y) => (x.pos === null) - (y.pos === null) || (x.pos || 0) - (y.pos || 0) || ABC.compare(x.id, y.id));
    const ids = [...new Set(l.map((x) => x.id))];
    return { ids, placed: new Set(l.filter((x) => x.pos !== null).map((x) => x.id)) };
  }
  // Which categories of this catalog a product is in, and its main one.
  function homes(h, catalog) {
    const mine = (x) => x && x.category_id && (!x.catalog_id || x.catalog_id === catalog), main = (h.primary_categories || []).find(mine);
    return { cats: Array.isArray(h.assigned_categories) ? [...new Set(h.assigned_categories.filter(mine).map((x) => String(x.category_id)))] : null, main: main ? String(main.category_id) : h.primary_category_id ? String(h.primary_category_id) : "" };
  }
  // A list somebody pasted: from a spreadsheet, a mail, one on each line.
  const readIds = (s) => [...new Set(String(s || "").split(/[\s,;]+/).map((x) => x.replace(/^["']|["']$/g, "")).filter((x) => x && x.length <= 100))];

  L.tree = { build, kids, path, pathText, isUnder, layout, troubles, withParents, find, set, move, idOk, idFor, create, uncreate, add, take, sort, ranks, steps, apply, changes, touched, fill, base, took, sameCat, sameGoods, category, request, importFile, goods, homes, readIds, text };
})(typeof window !== "undefined" ? window : this);

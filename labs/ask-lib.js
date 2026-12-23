/* Tools › Search everything, tried out: questions and connections. The part
   without a page. No AI: a question is a kind of thing ("campaigns") with what
   should be true of it ("that end this week"), and is understood by the words
   listed here. No side effects; tested by test/ask.test.js. Exposes
   window.SFCCLABS.ask.

   data, as labs/ask.js reads it from BM:
     camps    [{ id, note, on, from, to, changed, made, coupons, groups, sources }]
     links    [{ promo, camp, on, from, to, coupons, groups, sources }]: which
              promotion is in which campaign
     promos   [{ id, name, on, changed, made }]
     coupons  [{ id, note, on, changed, made }]
     fails    [{ job, at }]: job runs that failed
     cats, goods   what BM found for "offline", as items of the search
     pages    the index that the Pages tool leaves (index in pages-lib.js) */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.ask) return;

  const DAY = 864e5, MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const NAMES = { promo: "Promotions", campaign: "Campaigns", coupon: "Coupons", category: "Categories", product: "Products", page: "Pages", job: "Jobs" };

  /* ---------- when ---------- */
  // Days begin at midnight here, on this computer; weeks on Monday.
  const midnight = (t, days) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (days || 0)); return d.getTime(); };
  const month = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };
  // -> { from, to, t: "this week", rest: the text without it }, or null.
  function when(text, now) {
    const monday = midnight(now, -((new Date(now).getDay() + 6) % 7)), week = (n) => [midnight(monday, 7 * n), midnight(monday, 7 * n + 7)];
    const LIST = [
      [/\b(?:in |within )?(?:the )?(next|coming|last|past) (\d{1,3}) (day|week|month)s?\b/, (m) => { const n = m[2] * { day: 1, week: 7, month: 30 }[m[3]], ago = /last|past/.test(m[1]); return [ago ? now - n * DAY : now, ago ? now : now + n * DAY, "in the " + (ago ? "last " : "next ") + m[2] + " " + m[3] + (+m[2] === 1 ? "" : "s")]; }],
      [/\b(this|next|last) (week|month)\b/, (m) => { const n = { last: -1, this: 0, next: 1 }[m[1]]; return (m[2] === "week" ? week(n) : [month(now, n), month(now, n + 1)]).concat(m[0]); }],
      [/\b(today|tomorrow|yesterday)\b/, (m) => { const n = { yesterday: -1, today: 0, tomorrow: 1 }[m[1]]; return [midnight(now, n), midnight(now, n + 1), m[1]]; }],
      [/\b(soon|recently|lately)\b/, (m) => m[1] === "soon" ? [now, now + 7 * DAY, "in the next 7 days"] : [now - 7 * DAY, now, "in the last 7 days"]],
      [new RegExp("\\b(?:in )?(" + MONTHS.filter((m) => m !== "may" && m !== "march").join("|") + ")\\b|\\bin (may|march)\\b"), (m) => { const name = m[1] || m[2], n = MONTHS.indexOf(name), at = new Date(now).getMonth(); let d = n - at; if (d < -6) d += 12; if (d > 6) d -= 12; return [month(now, d), month(now, d + 1), "in " + name[0].toUpperCase() + name.slice(1)]; }]
    ];
    for (const [re, fn] of LIST) { const m = re.exec(text); if (m) { const [from, to, t] = fn(m); return { from, to, t, rest: text.replace(m[0], " ") }; } }
    return null;
  }
  // "tomorrow 14:00", "Fri 26 Dec", "3 Mar 2025".
  function day(t, now) {
    const d = new Date(t), n = Math.round((midnight(t) - midnight(now)) / DAY), clock = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    if (Math.abs(n) < 2) return ["yesterday", "today", "tomorrow"][n + 1] + " " + clock;
    const far = Math.abs(n) > 300;
    return (far ? "" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + " ") + d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3).replace(/^./, (x) => x.toUpperCase()) + (far ? " " + d.getFullYear() : "");
  }

  /* ---------- what's asked ---------- */
  // In this order: the first that's in the text. [what, how it's said]
  const TRUE_OF = [
    ["nocamp", /\b(?:in no|without(?: an?| any)?|with no|not in (?:an?|any)) campaigns?\b/],
    ["lost", /\b(?:in no|without(?: an?| any)?|with no|not in (?:an?|any)) categor(?:y|ies)\b|\buncategori[sz]ed\b/],
    ["bare", /\b(?:in no|without(?: any)?|with no) products?\b|\bempty\b/],
    ["alone", /\b(?:without(?: an?| any)?|with no|no) links?\b|\b(?:unused|orphans?|orphaned|not linked)\b/],
    ["copy", /\b(?:duplicates?|duplicated|copies|copied|twice)\b/],
    ["failed", /\b(?:failed|failing|fail|fails|broken|with errors?)\b/],
    ["ended", /\b(?:ended|expired|over|finished|past)\b/],
    ["end", /\b(?:end|ends|ending|expire|expires|expiring|run out|runs out|running out|stop|stops)\b/],
    ["started", /\b(?:started|began|launched)\b/],
    ["start", /\b(?:start|starts|starting|begin|begins|beginning|launch|launching|upcoming|planned|scheduled)\b/],
    ["changed", /\b(?:changed|modified|edited|updated|touched)\b/],
    ["made", /\b(?:created|made|added)\b/],
    ["off", /\b(?:off|disabled|inactive|offline|hidden|deactivated|not (?:on|active|online|enabled|live))\b/],
    ["live", /\b(?:live|running|current)\b/],
    ["on", /\b(?:on|enabled|active|online)\b/]
  ];
  const CAN = {                                             // what can be said of which kind
    campaign: ["ended", "end", "started", "start", "changed", "made", "off", "on", "live"], promo: ["nocamp", "ended", "end", "started", "start", "changed", "made", "off", "on", "live"],
    coupon: ["nocamp", "changed", "made", "off", "on"], category: ["bare", "off"], product: ["lost", "off"], page: ["alone", "copy", "ended", "end", "start", "off", "bare"], job: ["failed"]
  };
  const NOISE = /^(?:a|an|the|that|which|who|what|are|is|be|will|have|has|do|does|did|all|any|every|show|list|find|give|me|my|our|of|in|on|at|for|with|by|and|please|still|now|right|it|its|there|got|get|were|was|been|since|being)$/;
  const HOW = { nocamp: "in no campaign", lost: "in no category", bare: "with nothing in them", alone: "with no link to them", copy: "much like another", failed: "that failed", ended: "that ended", end: "that end", started: "that started", start: "that start", changed: "changed", made: "made", off: "that are off", on: "that are on", live: "running now" };
  const BRIEF = /^(?:what(?:'?s| is| are)? ?(?:needs?|wants?) (?:my |our )?attention|(?:needs |my )?attention|(?:morning |daily )?brief(?:ing)?|good morning|what(?:'?s| is) (?:up|wrong|going on|happening)(?: today)?|to ?do)\??$/;

  // kindOf: a word -> the kind of thing it names, or "" (S.kindNamed).
  // -> { brief: true } or { k, is, when, words, name, need: [...] }, or null.
  function read(text, now, kindOf) {
    let s = String(text || "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
    if (BRIEF.test(s)) return { brief: true, need: ["camps", "links", "promos", "coupons", "fails", "pages"] };
    if (!/ /.test(s) || s.includes(":")) return null;
    const time = when(s, now); if (time) s = time.rest;
    // "new campaigns this week" is a question, "new campaign" a command.
    let fresh = false;
    if (/^\s*(?:new|create|add|make|switch)\b/.test(s)) { if (!time || !/^\s*new\b/.test(s)) return null; fresh = true; s = s.replace(/^\s*new\b/, " made "); }
    let k = "", is = "";
    const pick = (list) => { for (const [what, re] of list) { const m = re.exec(s); if (m) { is = what; s = s.replace(m[0], " "); return true; } } return false; };
    // What it is comes first, as "on" and "over" can be said of many things.
    const words = () => s.replace(/[^\p{L}\p{N}' _-]+/gu, " ").split(/\s+/).filter(Boolean);
    const phrase = TRUE_OF.slice(0, 4), had = pick(phrase);
    for (const w of words()) { const x = kindOf(w); if (x && CAN[x]) { k = x; s = (" " + words().join(" ") + " ").replace(" " + w + " ", " "); break; } }
    if (!had) pick(TRUE_OF.slice(4));
    if (!k && is === "failed") k = "job";
    if (!k && /^(?:end|start|ended)$/.test(is) && time) k = "campaign";
    if (!k) return null;
    if (!is) { if (!time) return null; is = k === "campaign" ? "during" : "changed"; }
    if (is !== "during" && !CAN[k].includes(is)) return null;
    const left = words().filter((w) => !NOISE.test(w)); if (left.length > (fresh ? 0 : 3)) return null;
    let at = time ? { from: time.from, to: time.to, t: time.t } : null;
    if (!at && /^(?:end|start)$/.test(is)) at = { from: now, to: now + 14 * DAY, t: "in the next 14 days" };
    if (!at && /^(?:changed|made)$/.test(is)) at = { from: now - 7 * DAY, to: now, t: "in the last 7 days" };
    if (!at && is === "failed") at = { from: now - 7 * DAY, to: now, t: "in the last 7 days" };
    const how = is === "during" ? "" : k === "category" && is === "off" || k === "product" && is === "off" || k === "page" && is === "off" ? "that are offline" : HOW[is];
    const need = k === "campaign" ? ["camps"] : k === "promo" ? /^(?:changed|made|off|on)$/.test(is) ? ["promos"] : ["promos", "links", "camps"] : k === "coupon" ? is === "nocamp" ? ["coupons", "links", "camps"] : ["coupons"] : k === "job" ? ["fails"] : k === "page" ? ["pages"] : k === "category" ? is === "off" ? ["cats"] : [] : is === "off" ? ["goods"] : [];
    return { k, is, when: at, words: left, name: [NAMES[k], how, at ? at.t : ""].filter(Boolean).join(" ") + (left.length ? ", with “" + left.join(" ") + "”" : ""), need };
  }

  /* ---------- the answers ---------- */
  const inside = (t, w) => t > 0 && t >= w.from && t < w.to;
  const campItem = (c, s) => ({ k: "campaign", id: c.id, t: c.id, s: s || c.note || "", w: c.note || "", off: !c.on || undefined });
  const promoItem = (p, s) => ({ k: "promo", id: p.id, t: p.name || p.id, s: s || (p.name && p.name !== p.id ? p.id : ""), w: p.id, off: !p.on || undefined });
  const couponItem = (c, s) => ({ k: "coupon", id: c.id, t: c.id, s: s || c.note || "", w: c.note || "", off: !c.on || undefined });
  const pageItem = (p, s) => ({ k: p.k, id: p.id, t: p.t, s: s === undefined ? p.id : s });
  const jobItem = (f, now) => ({ k: "job", id: f.job, t: f.job, s: "Failed " + day(f.at, now), c: f.job, g: f.g || "Sites" });
  const open = (x, now) => x.on && (!x.from || x.from <= now) && (!x.to || x.to > now);
  // A promotion runs when it's in a campaign, for as long as both do.
  function runsOf(d) {
    const camps = new Map((d.camps || []).map((c) => [c.id, c])), out = new Map();
    (d.links || []).forEach((l) => {
      const c = camps.get(l.camp) || { on: true, from: 0, to: 0 };
      if (!out.has(l.promo)) out.set(l.promo, []);
      out.get(l.promo).push({ camp: l.camp, on: c.on && l.on !== false, from: Math.max(l.from || 0, c.from || 0), to: Math.min(l.to || Infinity, c.to || Infinity) === Infinity ? 0 : Math.min(l.to || Infinity, c.to || Infinity) });
    });
    return out;
  }
  // One line about when something with dates runs.
  function spell(x, now) {
    if (x.to && x.to <= now) return "Ended " + day(x.to, now);
    if (x.from > now) return "Starts " + day(x.from, now);
    return x.to ? "Ends " + day(x.to, now) : "No end date";
  }
  const byDate = (l, f, down) => l.sort((a, b) => (f(a) - f(b)) * (down ? -1 : 1));
  // rows: things with { on, from, to, changed, made }. -> [[row, line]]
  function dated(rows, q, now) {
    const w = q.when, has = (fn, f, line, down) => byDate(rows.filter(fn), f, down).map((x) => [x, line(x)]);
    switch (q.is) {
      case "end": return has((x) => inside(x.to, w), (x) => x.to, (x) => (x.to > now ? "Ends " : "Ended ") + day(x.to, now));
      case "ended": return has((x) => x.to && x.to <= now && (!w || inside(x.to, w)), (x) => x.to, (x) => "Ended " + day(x.to, now), true);
      case "start": return has((x) => inside(x.from, w), (x) => x.from, (x) => (x.from > now ? "Starts " : "Started ") + day(x.from, now));
      case "started": return has((x) => x.from && x.from <= now && (!w || inside(x.from, w)), (x) => x.from, (x) => "Started " + day(x.from, now), true);
      case "during": return has((x) => (!x.from || x.from < w.to) && (!x.to || x.to > w.from), (x) => x.from || 0, (x) => spell(x, now));
      case "live": return has((x) => open(x, now), (x) => x.to || Infinity, (x) => spell(x, now));
      case "changed": return has((x) => inside(x.changed, w), (x) => x.changed, (x) => "Changed " + day(x.changed, now), true);
      case "made": return has((x) => inside(x.made, w), (x) => x.made, (x) => "Made " + day(x.made, now), true);
      case "off": return rows.filter((x) => !x.on).map((x) => [x, ""]);
      default: return rows.filter((x) => x.on).map((x) => [x, ""]);
    }
  }
  // Promotions with the run that says most about each: the one that's on, else the next, else the last.
  function promoRows(d, now) {
    const runs = runsOf(d);
    return (d.promos || []).map((p) => { const l = (runs.get(p.id) || []).slice().sort((a, b) => open(b, now) - open(a, now) || (b.from > now) - (a.from > now) || (b.to || Infinity) - (a.to || Infinity)), r = l[0]; return Object.assign({}, p, r ? { from: r.from, to: r.to, camp: r.camp, on: p.on && r.on, was: p.on } : { from: 0, to: 0, camp: "", was: p.on }); });
  }
  function answer(q, d, now) {
    let items = [];
    const fit = (it) => q.words.every((w) => (it.t + " " + it.id + " " + (it.s || "") + " " + (it.w || "")).toLowerCase().includes(w));
    if (q.k === "campaign") items = dated(d.camps || [], q, now).map(([c, s]) => campItem(c, s));
    else if (q.k === "promo" && q.is === "nocamp") items = lone(d, now).map(([p, s]) => promoItem(p, s));
    else if (q.k === "promo" && /^(?:changed|made|off|on)$/.test(q.is)) items = dated(d.promos || [], q, now).map(([p, s]) => promoItem(p, s));
    else if (q.k === "promo") items = dated(promoRows(d, now).filter((p) => p.camp), q, now).map(([p, s]) => promoItem(Object.assign({}, p, { on: p.was }), s + ", in " + p.camp));
    else if (q.k === "coupon" && q.is === "nocamp") items = loose(d).map((c) => couponItem(c, "In no campaign"));
    else if (q.k === "coupon") items = dated(d.coupons || [], q, now).map(([c, s]) => couponItem(c, s));
    else if (q.k === "job") { const seen = new Set(); items = byDate((d.fails || []).filter((f) => inside(f.at, q.when)), (f) => f.at, true).filter((f) => !seen.has(f.job) && seen.add(f.job)).map((f) => jobItem(f, now)); }
    else if (q.k === "category") items = (d.cats || []).slice();
    else if (q.k === "product") items = (d.goods || []).slice();
    else if (q.k === "page") {
      const l = (d.pages || []).filter((p) => p.k === "page"), rows = l.map((p) => Object.assign({ on: p.p !== "off" }, p));
      items = q.is === "alone" ? l.filter((p) => p.alone).map((p) => pageItem(p)) : q.is === "copy" ? l.filter((p) => (p.like || []).length).map((p) => pageItem(p, "Like " + p.like[0])) : q.is === "bare" ? l.filter((p) => p.empty).map((p) => pageItem(p))
        : dated(rows, q, now).map(([p, s]) => Object.assign(pageItem(p, s || p.id), { off: p.p === "off" || undefined }));
    }
    items = items.filter(fit);
    return { items, total: items.length, note: q.k === "page" && !d.pages ? "Open the tool Pages once, and the search knows them too." : "" };
  }
  // Promotions that are on and yet do nothing, and why.
  function lone(d, now) {
    const runs = runsOf(d);
    return (d.promos || []).filter((p) => p.on).map((p) => {
      const l = runs.get(p.id) || [];
      return !l.length ? [p, "In no campaign"] : l.every((r) => r.to && r.to <= now) ? [p, "Its campaign ended " + day(Math.max(...l.map((r) => r.to)), now)] : l.every((r) => !r.on) ? [p, "Its campaign is off"] : null;
    }).filter(Boolean);
  }
  // Coupons that are on and that nothing asks for.
  function loose(d) { const on = new Set((d.camps || []).concat(d.links || []).flatMap((x) => x.coupons || [])); return (d.coupons || []).filter((c) => c.on && !on.has(c.id)); }

  /* "What needs attention": what would otherwise be noticed too late. Each part
     has the question that gives all of it. -> [{ name, q, items, total }] */
  function brief(d, now) {
    const out = [], add = (name, q, items) => { if (items.length) out.push({ name, q, items: items.slice(0, 5), total: items.length }); };
    const c = d.camps || [], next = (n) => ({ from: now, to: now + n * DAY });
    add("Ending within 3 days", "campaigns ending in the next 3 days", dated(c.filter((x) => x.on), { is: "end", when: next(3) }, now).map(([x, s]) => campItem(x, s)));
    add("Should start within 7 days, but is off", "campaigns starting in the next 7 days", dated(c.filter((x) => !x.on), { is: "start", when: next(7) }, now).map(([x, s]) => campItem(x, s)));
    add("Starting within 7 days", "campaigns starting in the next 7 days", dated(c.filter((x) => x.on), { is: "start", when: next(7) }, now).map(([x, s]) => campItem(x, s)));
    const seen = new Set(); add("Jobs that failed since yesterday", "failed jobs", byDate((d.fails || []).filter((f) => f.at >= midnight(now, -1)), (f) => f.at, true).filter((f) => !seen.has(f.job) && seen.add(f.job)).map((f) => jobItem(f, now)));
    add("On, but doing nothing", "promotions in no campaign", d.links ? lone(d, now).map(([p, s]) => promoItem(p, s)) : []);
    add("Coupons in no campaign", "coupons in no campaign", d.links ? loose(d).map((x) => couponItem(x)) : []);
    add("Pages that ended", "pages that ended", answer({ k: "page", is: "ended", words: [] }, d, now).items);
    return out;
  }

  /* ---------- connections ---------- */
  // What campaigns, promotions, coupons and groups have to do with each other.
  // -> [{ name, items }], from data that's there already.
  function around(it, d, now) {
    const camps = d.camps || [], links = d.links || [], byId = (l) => new Map((l || []).map((x) => [x.id, x])), P = byId(d.promos), C = byId(camps), K = byId(d.coupons), out = [];
    const uniq = (l) => [...new Set(l.filter(Boolean))], add = (name, items) => { if (items.length) out.push({ name, items }); };
    const campsOf = (ids) => uniq(ids).map((id) => C.has(id) ? campItem(C.get(id), spell(C.get(id), now)) : { k: "campaign", id, t: id, s: "" }), promosOf = (ids) => uniq(ids).map((id) => P.has(id) ? promoItem(P.get(id)) : { k: "promo", id, t: id, s: "" });
    const couponsOf = (ids) => uniq(ids).map((id) => K.has(id) ? couponItem(K.get(id)) : { k: "coupon", id, t: id, s: "" }), plain = (k) => (ids) => uniq(ids).map((id) => ({ k, id, t: id, s: "" }));
    const has = { coupon: "coupons", group: "groups", source: "sources" }[it.k];
    if (it.k === "promo") {
      const l = links.filter((x) => x.promo === it.id), c = l.map((x) => C.get(x.camp)).filter(Boolean), all = l.concat(c);
      add("In these campaigns", campsOf(l.map((x) => x.camp))); add("Needs one of these coupons", couponsOf(all.flatMap((x) => x.coupons || []))); add("For these customers", plain("group")(all.flatMap((x) => x.groups || []))); add("For these source codes", plain("source")(all.flatMap((x) => x.sources || [])));
    } else if (it.k === "campaign") {
      const l = links.filter((x) => x.camp === it.id), c = C.get(it.id) || {}, all = l.concat(c);
      add("Its promotions", promosOf(l.map((x) => x.promo))); add("Coupons", couponsOf(all.flatMap((x) => x.coupons || []))); add("For these customers", plain("group")(all.flatMap((x) => x.groups || []))); add("For these source codes", plain("source")(all.flatMap((x) => x.sources || [])));
    } else if (has) {
      const l = links.filter((x) => (x[has] || []).includes(it.id)), c = camps.filter((x) => (x[has] || []).includes(it.id)), own = new Set(c.map((x) => x.id));
      add("In these campaigns", campsOf(c.map((x) => x.id).concat(l.map((x) => x.camp)))); add("For these promotions", promosOf(l.map((x) => x.promo).concat(links.filter((x) => own.has(x.camp)).map((x) => x.promo))));
    }
    return out;
  }
  // The same for pages and what's on them, from the Pages tool's index.
  function pagesAround(it, pages) {
    const by = new Map((pages || []).map((p) => [p.id, p])), out = [], add = (name, l) => { if (l.length) out.push({ name, items: l.map((p) => pageItem(p)) }); };
    if (it.k === "category") add("Pages made for it", (pages || []).filter((p) => (p.cats || []).includes(it.id)));
    if (it.k === "product" || it.k === "category") add("Pages that show it", (pages || []).filter((p) => p.k === "page" && (p.ids || []).includes(it.id)));
    const me = by.get(it.id); if (!me || !/^(?:page|content)$/.test(it.k)) return out;
    const get = (l) => (l || []).map((id) => by.get(id)).filter(Boolean);
    add("Linked from", get(me.back)); add("Links to", (pages || []).filter((p) => (p.back || []).includes(it.id))); add("Much like it", get(me.like));
    return out;
  }

  /* ---------- the words on pages ---------- */
  // Pages with all these words on them, or in their name. -> items whose line is
  // the words around it, those with the words next to each other first.
  function onPages(pages, text, most) {
    const w = String(text || "").toLowerCase().split(/\s+/).filter(Boolean), q = w.join(" "); if (q.length < 3 || !pages) return { items: [], total: 0 };
    const hits = [];
    pages.forEach((p) => {
      const name = (p.t + " " + p.id).toLowerCase(), l = p.w.toLowerCase();
      if (!w.every((x) => name.includes(x) || l.includes(x))) return;
      const i = l.indexOf(q), first = w.map((x) => l.indexOf(x)).filter((x) => x >= 0), named = w.every((x) => name.includes(x));
      hits.push({ p, named, at: i >= 0 ? i : named ? -1 : (first.length ? Math.min(...first) : 0), n: named ? 2 : i >= 0 ? 1 : 0 });
    });
    hits.sort((a, b) => b.n - a.n);
    return { total: hits.length, items: hits.slice(0, most || 5).map(({ p, named, at }) => { const a = Math.max(0, at - 12); return Object.assign(pageItem(p, named ? p.id : (a ? "…" : "") + p.w.slice(a, a + 90)), { off: p.p === "off" || undefined }); }) };
  }

  const CONNECTED = new Set(["product", "category", "promo", "campaign", "coupon", "group", "source", "page", "content"]);
  L.ask = { read, when, day, answer, brief, around, pagesAround, onPages, connected: (it) => !!it && CONNECTED.has(it.k) };
})(typeof window !== "undefined" ? window : this);

/* Tools › Campaign calendar: the part without a page. What runs when, what's in
   the way of a promotion, and which promotions can't be combined. No side
   effects; tested by test/plan.test.js. Exposes window.SFCCLABS.plan.

   look(raw) -> { camps, promos, slots }, three lists of
     { id, name, kind, on, spans, ... }
   A span is one stretch on the calendar: { from, to, on, camp }. from is
   -Infinity and to is Infinity when BM has no date there. A promotion or a slot
   configuration only runs while its campaign runs too, so its spans are where
   both do. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.plan) return;

  const DAY = 864e5;
  const text = (v) => { if (v && typeof v === "object") v = v.default || Object.values(v).find((x) => typeof x === "string"); return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, 200); };
  const time = (v, none) => { const t = v ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : none; };
  const ids = (l) => (Array.isArray(l) ? l : []).map((x) => String(x && typeof x === "object" ? x.id || x.coupon_id || "" : x)).filter(Boolean);
  const both = (a, b) => [...new Set(a.concat(b))];

  // A schedule can be for certain days or hours only. -> "on Mon, Fri, 17:00 to 19:00", or "".
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  function hours(r) {
    if (!r || typeof r !== "object") return "";
    const list = [].concat(r.day_of_week || []).map((d) => DAYS.find((x) => x.toLowerCase() === String(d).slice(0, 3).toLowerCase())).filter(Boolean), days = DAYS.filter((d) => list.includes(d));
    const o = r.time_of_day || {}, clock = (v) => (/\b(\d\d:\d\d)/.exec(String(v || "")) || [])[1], from = clock(o.time_from), to = clock(o.time_to);
    const out = [days.length && days.length < 7 ? "on " + days.join(", ") : "", from && to ? "from " + from + " to " + to : ""].filter(Boolean).join(" ");
    return out || (days.length === 7 || !Object.keys(r).length ? "" : "on certain days or hours");
  }

  // raw: what BM's API gave: { camps, promos, uses, slots }, each a list or null
  // when it couldn't be read.
  function look(raw) {
    const camps = new Map(), promos = new Map(), slots = new Map();
    (raw.camps || []).forEach((c) => {
      const id = String(c.campaign_id || c.id || ""); if (!id) return;
      const span = { from: time(c.start_date, -Infinity), to: time(c.end_date, Infinity), on: c.enabled !== false, camp: id };
      camps.set(id, { kind: "camp", id, name: id, note: text(c.description), on: span.on, spans: [span], from: span.from, to: span.to, coupons: ids(c.coupons), groups: ids(c.customer_groups), sources: ids(c.source_code_groups), uses: [] });
    });
    (raw.promos || []).forEach((p) => {
      const id = String(p.id || ""); if (!id) return;
      promos.set(id, { kind: "promo", id, name: text(p.name) || id, note: "", on: p.enabled !== false, old: p.archived === true, type: String(p.promotion_class || ""), alone: String(p.exclusivity || ""), spans: [], uses: [] });
    });
    const use = (item, a) => {
      const c = camps.get(String(a.campaign_id || "")), s = a.schedule || {}, from = time(s.start_date, -Infinity), to = time(s.end_date, Infinity);
      const part = (is, own, up) => a[is] === false ? [] : both(own, up);
      const u = { item, camp: c || null, campId: String(a.campaign_id || ""), on: a.enabled !== false, from: Math.max(from, c ? c.from : -Infinity), to: Math.min(to, c ? c.to : Infinity), rank: Number.isFinite(a.rank) ? a.rank : null, only: hours(s.recurrence), all: a.required_qualifier === "all",
        coupons: part("coupons_based", ids(a.coupons), c ? c.coupons : []), groups: part("customer_groups_based", ids(a.customer_groups), c ? c.groups : []), sources: part("source_code_based", ids(a.source_code_groups), c ? c.sources : []) };
      u.own = !!c && (from > c.from || to < c.to);
      // Its own dates and its campaign's never meet.
      u.never = u.from >= u.to;
      item.uses.push(u); if (c) c.uses.push(u);
      if (!u.never) item.spans.push({ from: u.from, to: u.to, on: item.on && !item.old && u.on && (!c || c.on), camp: u.campId, use: u });
    };
    (raw.uses || []).forEach((a) => {
      const id = String(a.promotion_id || ""); if (!id) return;
      if (!promos.has(id)) promos.set(id, { kind: "promo", id, name: text(a.promotion && a.promotion.name) || id, note: "", on: !(a.promotion && a.promotion.enabled === false), type: "", alone: "", spans: [], uses: [], unread: !raw.promos });
      use(promos.get(id), a);
    });
    (raw.slots || []).forEach((a) => {
      const id = String(a.slot_configuration_id || ""), slot = String(a.slot_id || ""), where = String(a.slot_context_id || ""); if (!id) return;
      const key = String(a.slot_configuration_uuid || [slot, where, id].join("\n"));
      if (!slots.has(key)) slots.set(key, { kind: "slot", id: key, name: text(a.description) || id, conf: id, slot, where, note: slot + (where ? ", " + where : ""), on: true, spans: [], uses: [] });
      use(slots.get(key), a);
    });
    const out = { camps: [...camps.values()], promos: [...promos.values()], slots: [...slots.values()] };
    out.knowsUses = !!raw.uses;
    return out;
  }

  /* ---------- now ---------- */
  const running = (s, t) => s.on && s.from <= t && t < s.to;
  // "on", "soon" (it will), "ended", "off" (its dates are now or later, but
  // something is switched off or archived), "none" (in no campaign) or "never"
  // (its own dates and its campaign's never meet).
  function state(x, t) {
    const l = x.spans; if (!l.length) return !x.on || x.old ? "off" : x.uses.length ? "never" : "none";
    if (l.some((s) => running(s, t))) return "on";
    if (l.some((s) => s.on && s.from > t)) return "soon";
    return l.every((s) => s.to <= t) ? "ended" : "off";
  }
  // The stretch that matters most: the running one, else the next, else the last.
  // When several run, or several are over, it's the one that ends last.
  function main(x, t) {
    const l = x.spans.slice().sort((a, b) => a.from - b.from), last = (is) => l.filter(is).reduce((a, b) => !a || b.to > a.to ? b : a, null);
    return last((s) => running(s, t)) || l.find((s) => s.on && s.from > t) || last((s) => s.from <= t && t < s.to) || l.find((s) => s.from > t) || last(() => true);
  }

  // Why a promotion or slot isn't shown at that moment: a list of
  // { what, at, camp }, in the order somebody would look. [] when it runs.
  //   off, archived    it's switched off / archived
  //   homeless         it's in no campaign
  //   camp-off, use-off, camp-ended, camp-soon, ended, soon, never
  function why(x, t) {
    const out = [];
    if (!x.on) out.push({ what: "off" });
    if (x.old) out.push({ what: "archived" });
    if (!x.uses.length) { out.push({ what: "homeless" }); return out; }
    if (!out.length && x.spans.some((s) => running(s, t))) return [];
    x.uses.forEach((u) => {
      const c = u.camp, say = (what, at) => out.push({ what, at, camp: u.campId });
      if (c && !c.on) say("camp-off");
      if (!u.on) say("use-off");
      if (u.never) say("never");
      else if (c && c.to <= t) say("camp-ended", c.to);
      else if (c && c.from > t) say("camp-soon", c.from);
      else if (u.to <= t) say("ended", u.to);
      else if (u.from > t) say("soon", u.from);
    });
    return out;
  }
  // Who gets it, where it runs at that moment: { camps, coupons, groups, sources,
  // all }, one for each that's different. Everyone is a group too, and no condition.
  function terms(x, t) {
    const run = x.spans.filter((y) => running(y, t)), one = main(x, t), out = new Map();
    (run.length ? run : one ? [one] : []).forEach(({ use: u }) => {
      if (!u) return;
      const o = { coupons: u.coupons, groups: u.groups.some((g) => /^everyone$/i.test(g)) ? [] : u.groups, sources: u.sources, all: u.all }, key = JSON.stringify([o.coupons, o.groups, o.sources].map((l) => l.slice().sort()).concat([o.coupons, o.groups, o.sources].filter((l) => l.length).length > 1 && o.all));
      if (out.has(key)) out.get(key).camps.push(u.campId); else out.set(key, Object.assign({ camps: [u.campId] }, o));
    });
    return [...out.values()];
  }

  /* ---------- a campaign that runs without what's in it ---------- */
  // Only what's surely not meant: it runs, and something in it is switched off
  // or can never run. "empty": nothing is in it at all (told only when everything
  // could be read).
  function odd(c, t, whole) {
    if (c.kind !== "camp" || !c.spans.some((s) => running(s, t))) return [];
    const out = c.uses.filter((u) => u.never || !u.on || !u.item.on || u.item.old).map((u) => ({ use: u, what: u.never ? "never" : !u.on ? "use-off" : u.item.old ? "archived" : "off" }));
    if (whole && !c.uses.length) out.push({ what: "empty" });
    return out;
  }

  /* ---------- promotions that can't be combined ---------- */
  // BM's exclusivity: "global" goes with no other promotion, "class" with none of
  // its own class (product, order, shipping), "no" with any.
  const clash = (a, b) => a !== b && (a.alone === "global" || b.alone === "global" || !!a.type && a.type === b.type && (a.alone === "class" || b.alone === "class"));
  // Those that run at the same time as x and can't be combined with it, from
  // `from` on. -> [{ item, from, to }], the soonest first.
  function rivals(x, promos, from) {
    const out = [];
    promos.forEach((p) => {
      if (!clash(x, p)) return;
      let best = null;
      x.spans.forEach((a) => a.on && p.spans.forEach((b) => { if (!b.on) return; const s = Math.max(a.from, b.from, from), e = Math.min(a.to, b.to); if (s < e && (!best || s < best.from)) best = { item: p, from: s, to: e }; }));
      if (best) out.push(best);
    });
    return out.sort((a, b) => a.from - b.from || a.item.name.localeCompare(b.item.name));
  }

  /* ---------- the calendar ---------- */
  const inside = (x, from, to) => x.spans.some((s) => s.from < to && s.to > from);
  // Stretches of at least `min` in which nothing of the list runs.
  function gaps(list, from, to, min) {
    const l = []; list.forEach((x) => x.spans.forEach((s) => { if (s.on && s.from < to && s.to > from) l.push([Math.max(s.from, from), Math.min(s.to, to)]); }));
    l.sort((a, b) => a[0] - b[0]);
    const out = []; let at = from;
    l.concat([[to, to]]).forEach(([a, b]) => { if (a - at >= (min || DAY)) out.push({ from: at, to: a }); at = Math.max(at, b); });
    return out;
  }
  // Stretches that overlap get a lane each, the most telling ones on top.
  // -> [{ span, lane }]
  function lanes(spans) {
    const ends = [];
    return spans.slice().sort((a, b) => b.on - a.on || a.from - b.from || b.to - a.to).map((span) => {
      let lane = ends.findIndex((l) => l.every((s) => s.to <= span.from || span.to <= s.from)); if (lane < 0) lane = ends.push([]) - 1;
      ends[lane].push(span); return { span, lane };
    });
  }
  // By when they start; what has always been running and never ends comes last.
  function sorted(list, t) {
    const at = (x) => { const s = main(x, t); return !s ? Infinity : s.from === -Infinity ? (s.to === Infinity ? 9e15 : -Infinity) : s.from; }, end = (x) => { const s = main(x, t); return s ? s.to : Infinity; };
    const cmp = (a, b) => a === b ? 0 : a < b ? -1 : 1;
    return list.slice().sort((a, b) => cmp(at(a), at(b)) || cmp(end(a), end(b)) || a.name.localeCompare(b.name, "en", { numeric: true }));
  }
  const find = (x, q) => { const hay = [x.name, x.id, x.note, x.conf, x.type].concat(x.coupons || [], x.groups || [], ...x.uses.map((u) => [u.campId, u.item.name, u.item.id].concat(u.coupons))).join("\n").toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w)); };

  L.plan = { DAY, look, state, main, why, terms, odd, clash, rivals, inside, gaps, lanes, sorted, find };
})(typeof window !== "undefined" ? window : this);

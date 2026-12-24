/* Tools › Search everything: what campaigns, promotions, coupons, customer
   groups and source codes have to do with each other. The part without a page.
   No side effects; tested by test/near.test.js. Exposes window.SFCCLABS.near.

   data, as labs/near.js reads it from BM:
     camps    [{ id, note, on, from, to, coupons, groups, sources }]
     links    [{ promo, camp, coupons, groups, sources, skip }]: which promotion
              is in which campaign. skip: ["coupons", …], conditions that BM
              leaves out here, the campaign's too
     promos   [{ id, name, on }]
     coupons  [{ id, note, on }] */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.near) return;

  const DAY = 864e5, MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  // "tomorrow 14:00", "Fri 26 Dec", "3 Mar 2025": on this computer's clock.
  function day(t, now) {
    const d = new Date(t), n = Math.round((midnight(t) - midnight(now)) / DAY), clock = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    if (Math.abs(n) < 2) return ["yesterday", "today", "tomorrow"][n + 1] + " " + clock;
    const far = Math.abs(n) > 300;
    return (far ? "" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + " ") + d.getDate() + " " + MONTHS[d.getMonth()] + (far ? " " + d.getFullYear() : "");
  }
  // One line about when a campaign runs.
  function spell(x, now) {
    if (x.to && x.to <= now) return "Ended " + day(x.to, now);
    if (x.from > now) return "Starts " + day(x.from, now);
    return x.to ? "Ends " + day(x.to, now) : "No end date";
  }

  // As items of the search. w: what it says about itself, without the dates.
  const campItem = (c, s) => ({ k: "campaign", id: c.id, t: c.id, s: s || c.note || "", w: c.note || "", off: !c.on || undefined });
  const promoItem = (p) => ({ k: "promo", id: p.id, t: p.name || p.id, s: p.name && p.name !== p.id ? p.id : "", w: p.id, off: !p.on || undefined });
  const couponItem = (c) => ({ k: "coupon", id: c.id, t: c.id, s: c.note || "", w: c.note || "", off: !c.on || undefined });

  // -> [{ name, items }], from data that's there already.
  function around(it, d, now) {
    const camps = d.camps || [], links = d.links || [], byId = (l) => new Map((l || []).map((x) => [x.id, x])), P = byId(d.promos), C = byId(camps), K = byId(d.coupons), out = [];
    const uniq = (l) => [...new Set(l.filter(Boolean))], add = (name, items) => { if (items.length) out.push({ name, items }); };
    const of = (k, by, item) => (ids) => uniq(ids).map((id) => by && by.has(id) ? item(by.get(id)) : { k, id, t: id, s: "" });
    const campsOf = of("campaign", C, (c) => campItem(c, spell(c, now))), promosOf = of("promo", P, promoItem), couponsOf = of("coupon", K, couponItem);
    // What counts for a promotion in a campaign: its own and the campaign's.
    const part = (x, what) => (x.skip || []).includes(what) ? [] : (x[what] || []).concat((C.get(x.camp) || {})[what] || []);
    const both = (x) => ({ coupons: part(x, "coupons"), groups: part(x, "groups"), sources: part(x, "sources") });
    const terms = (all) => { add("For these customers", of("group")(all.flatMap((x) => x.groups || []))); add("For these source codes", of("source")(all.flatMap((x) => x.sources || []))); };
    const has = { coupon: "coupons", group: "groups", source: "sources" }[it.k];
    if (it.k === "promo") {
      const l = links.filter((x) => x.promo === it.id), all = l.map(both);
      add("In these campaigns", campsOf(l.map((x) => x.camp))); add("Needs one of these coupons", couponsOf(all.flatMap((x) => x.coupons || []))); terms(all);
    } else if (it.k === "campaign") {
      const l = links.filter((x) => x.camp === it.id), all = l.map(both).concat(C.get(it.id) || {});
      add("Its promotions", promosOf(l.map((x) => x.promo))); add("Coupons", couponsOf(all.flatMap((x) => x.coupons || []))); terms(all);
    } else if (has) {
      const l = links.filter((x) => part(x, has).includes(it.id)), c = camps.filter((x) => (x[has] || []).includes(it.id));
      add("In these campaigns", campsOf(c.map((x) => x.id).concat(l.map((x) => x.camp)))); add("For these promotions", promosOf(l.map((x) => x.promo)));
    }
    return out;
  }

  const KINDS = new Set(["product", "category", "promo", "campaign", "coupon", "group", "source"]);
  L.near = { day, spell, around, can: (it) => !!it && KINDS.has(it.k) && (it.k !== "category" || !!it.g) };
})(typeof window !== "undefined" ? window : this);

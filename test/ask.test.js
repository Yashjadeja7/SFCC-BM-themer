/* Tests for the search's questions and connections (labs/ask-lib.js). No
   browser, no dependencies: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = {};
const ctx = vm.createContext({ window, console });
["search-lib", "ask-lib"].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", f + ".js"), "utf8"), ctx, { filename: f + ".js" }));
const { ask: A, search: S } = window.SFCCLABS;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), b, m);

// A Wednesday, at noon.
const NOW = new Date(2025, 2, 12, 12, 0).getTime(), at = (days, hour) => new Date(2025, 2, 12 + days, hour === undefined ? 12 : hour).getTime();
const kindOf = (w) => S.tabScope(w, 1), read = (t) => A.read(t, NOW, kindOf);

const D = {
  camps: [
    { id: "spring", note: "Spring sale", on: true, from: at(-10), to: at(2), coupons: ["SPRING5"], groups: ["Everyone"], sources: [], changed: at(-1) },
    { id: "easter", note: "", on: false, from: at(4), to: at(20), coupons: [], groups: ["VIP"], sources: [], changed: at(-30) },
    { id: "winter", note: "", on: true, from: at(-90), to: at(-12), coupons: [], groups: [], sources: [], changed: at(-40) },
    { id: "always", note: "", on: true, from: 0, to: 0, coupons: [], groups: [], sources: ["mail"], changed: at(-40) }
  ],
  links: [
    { promo: "TEN", camp: "spring", on: true, from: 0, to: 0, coupons: [], groups: [], sources: [] },
    { promo: "OLD", camp: "winter", on: true, from: 0, to: 0, coupons: [], groups: [], sources: [] },
    { promo: "SHIP", camp: "always", on: true, from: 0, to: at(1), coupons: ["SHIPFREE"], groups: [], sources: [] }
  ],
  promos: [{ id: "TEN", name: "10% off", on: true, changed: at(-2) }, { id: "OLD", name: "Winter clearance", on: true, changed: at(-60) }, { id: "SHIP", name: "Free shipping", on: true, changed: at(-60) }, { id: "LONE", name: "Buy one get one", on: true, changed: at(-60) }, { id: "DONE", name: "Finished", on: false, changed: at(-60) }],
  coupons: [{ id: "SPRING5", on: true }, { id: "SHIPFREE", on: true }, { id: "NOBODY", on: true }, { id: "OFFCODE", on: false }],
  fails: [{ job: "feed", at: at(0, 3) }, { job: "feed", at: at(0, 2) }, { job: "stock", at: at(-4) }],
  pages: [
    { k: "page", id: "home", t: "Homepage", p: "on", w: "New in for spring · Shop dresses", back: [], ids: ["dresses", "25000001"] },
    { k: "page", id: "sale", t: "Sale", p: "ended", to: at(-3), w: "Up to 50% off", back: ["home"], like: ["sale-2"] },
    { k: "page", id: "sale-2", t: "Sale copy", p: "off", w: "Up to 50% off everything", alone: 1, back: [], like: ["sale"] },
    { k: "content", id: "footer", t: "Footer", p: "on", w: "Free returns within 30 days", back: ["home"] }
  ]
};
const ids = (t, d) => { const q = read(t); assert.ok(q, t + " is a question"); return A.answer(q, d || D, NOW).items.map((x) => x.id); };

test("Reads a question: what, how and when", () => {
  const q = (t) => { const x = read(t); return x && (x.brief ? "brief" : [x.k, x.is, x.when ? x.when.t : ""].join(" ").trim()); };
  assert.equal(q("campaigns ending this week"), "campaign end this week");
  assert.equal(q("Which campaigns end tomorrow?"), "campaign end tomorrow");
  assert.equal(q("campaigns next month"), "campaign during next month");
  assert.equal(q("ending soon"), "campaign end in the next 7 days");
  assert.equal(q("promotions that are off"), "promo off");
  assert.equal(q("promotions in no campaign"), "promo nocamp");
  assert.equal(q("coupons without a campaign"), "coupon nocamp");
  assert.equal(q("offline categories"), "category off");
  assert.equal(q("products in no category"), "product lost");
  assert.equal(q("failed jobs"), "job failed in the last 7 days");
  assert.equal(q("what failed today"), "job failed today");
  assert.equal(q("promotions changed in the last 3 days"), "promo changed in the last 3 days");
  assert.equal(q("new campaigns this week"), "campaign made this week");
  assert.equal(q("pages with no link"), "page alone");
  assert.equal(q("duplicate pages"), "page copy");
  assert.equal(q("campaigns in december"), "campaign during in December");
  assert.equal(q("What needs my attention?"), "brief");
  assert.equal(read("campaigns ending this week").name, "Campaigns that end this week");
});

test("Leaves everything else to the normal search", () => {
  ["summer sale", "promotions", "new promotion", "new promotion summer sale today", "create campaign ending soon", "campaign: spring", "price books", "Online Marketing", "SUMMER20", "", "page designer", "job schedules",
    "coupon preferences", "site off", "import & export", "on the go shoes", "over the knee boots", "catalogs changed", "products that sold a lot this year"].forEach((t) => assert.equal(read(t), null, t));
});

test("Days start at midnight and weeks on Monday", () => {
  const w = (t) => { const x = A.when(t, NOW); return [x.from, x.to]; };
  eq(w("this week"), [at(-2, 0), at(5, 0)]);
  eq(w("last week"), [at(-9, 0), at(-2, 0)]);
  eq(w("today"), [at(0, 0), at(1, 0)]);
  eq(w("next month"), [new Date(2025, 3, 1).getTime(), new Date(2025, 4, 1).getTime()]);
  eq(w("in december"), [new Date(2024, 11, 1).getTime(), new Date(2025, 0, 1).getTime()]);
  assert.equal(A.when("campaigns", NOW), null);
  assert.equal(A.day(at(1, 9), NOW), "tomorrow 09:00");
  assert.equal(A.day(at(3), NOW), "Sat 15 Mar");
});

test("Answers from the lists", () => {
  eq(ids("campaigns ending this week"), ["spring"]);
  eq(ids("campaigns that ended"), ["winter"]);
  eq(ids("campaigns this week"), ["always", "spring", "easter"]);
  eq(ids("campaigns starting next week"), []);
  eq(ids("campaigns running now"), ["spring", "always"]);
  eq(ids("sale campaigns ending this week"), ["spring"]);
  // A promotion ends with its campaign, or before it.
  eq(ids("promotions ending in the next 3 days"), ["SHIP", "TEN"]);
  eq(ids("promotions in no campaign"), ["OLD", "LONE"]);
  eq(ids("promotions changed this week"), ["TEN"]);
  eq(ids("coupons in no campaign"), ["NOBODY"]);
  eq(ids("failed jobs"), ["feed", "stock"]);
  eq(ids("failed jobs today"), ["feed"]);
  eq(ids("pages that ended"), ["sale"]);
  eq(ids("offline pages"), ["sale-2"]);
  eq(ids("duplicate pages"), ["sale", "sale-2"]);
  assert.match(A.answer(read("pages that ended"), {}, NOW).note, /Open the tool Pages/);
});

test("What needs attention, each part with the question that gives all of it", () => {
  const b = A.brief(D, NOW);
  eq(b.map((s) => [s.name, s.items.map((x) => x.id)]), [
    ["Ending within 3 days", ["spring"]], ["Should start within 7 days, but is off", ["easter"]], ["Jobs that failed since yesterday", ["feed"]],
    ["On, but doing nothing", ["OLD", "LONE"]], ["Coupons in no campaign", ["NOBODY"]], ["Pages that ended", ["sale"]]]);
  b.forEach((s) => assert.ok(read(s.q), s.q));
  eq(A.brief({}, NOW), []);
  // The assignments couldn't be read: that's no reason to say nothing is assigned.
  assert.ok(!A.brief({ promos: D.promos, coupons: D.coupons, camps: [] }, NOW).length);
});

test("Connections go both ways", () => {
  const a = (it) => A.around(it, D, NOW).map((s) => [s.name, s.items.map((x) => x.id)]);
  eq(a({ k: "promo", id: "TEN" }), [["In these campaigns", ["spring"]], ["Needs one of these coupons", ["SPRING5"]], ["For these customers", ["Everyone"]]]);
  eq(a({ k: "campaign", id: "always" }), [["Its promotions", ["SHIP"]], ["Coupons", ["SHIPFREE"]], ["For these source codes", ["mail"]]]);
  eq(a({ k: "coupon", id: "SPRING5" }), [["In these campaigns", ["spring"]], ["For these promotions", ["TEN"]]]);
  eq(a({ k: "coupon", id: "NOBODY" }), []);
  eq(a({ k: "group", id: "VIP" }), [["In these campaigns", ["easter"]]]);
  const p = (it) => A.pagesAround(it, D.pages).map((s) => [s.name, s.items.map((x) => x.id)]);
  eq(p({ k: "page", id: "home" }), [["Links to", ["sale", "footer"]]]);
  eq(p({ k: "page", id: "sale" }), [["Linked from", ["home"]], ["Much like it", ["sale-2"]]]);
  eq(p({ k: "category", id: "dresses" }), [["Pages that show it", ["home"]]]);
  eq(p({ k: "product", id: "25000001" }), [["Pages that show it", ["home"]]]);
});

test("Finds pages by the words on them", () => {
  const r = A.onPages(D.pages, "50% off", 5);
  eq(r.items.map((x) => x.id), ["sale", "sale-2"]);
  assert.equal(r.items[0].s, "Up to 50% off");
  eq(A.onPages(D.pages, "returns free", 5).items.map((x) => x.id), ["footer"]);
  eq(A.onPages(D.pages, "sale copy", 5).items.map((x) => [x.id, x.s, x.off]), [["sale-2", "sale-2", true]]);
  assert.equal(A.onPages(D.pages, "of", 5).total, 0);
});

test("Quick enough to run on every key", () => {
  const n = 4000, camps = Array.from({ length: n }, (_, i) => ({ id: "c" + i, on: true, from: at(-i % 90), to: at(i % 90), coupons: ["k" + i], groups: [], sources: [] }));
  const d = { camps, links: camps.map((c, i) => ({ promo: "p" + i, camp: c.id, on: true, from: 0, to: 0, coupons: [], groups: [], sources: [] })), promos: camps.map((c, i) => ({ id: "p" + i, name: "Promotion " + i, on: true })), coupons: camps.map((c, i) => ({ id: "k" + i, on: true })) };
  const t = process.hrtime.bigint();
  for (let i = 0; i < 5; i++) { A.answer(read("promotions ending this week"), d, NOW); A.brief(d, NOW); }
  assert.ok(Number(process.hrtime.bigint() - t) / 5e6 < 250);
});

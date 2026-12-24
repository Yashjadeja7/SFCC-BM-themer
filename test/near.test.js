/* Tests for the search's connections (labs/near-lib.js). No browser, no
   dependencies: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = {};
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "near-lib.js"), "utf8"), vm.createContext({ window, console }), { filename: "near-lib.js" });
const N = window.SFCCLABS.near;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), b, m);

// A Wednesday, at noon.
const NOW = new Date(2025, 2, 12, 12, 0).getTime(), at = (days, hour) => new Date(2025, 2, 12 + days, hour === undefined ? 12 : hour).getTime();
const D = {
  camps: [
    { id: "spring", note: "Spring sale", on: true, from: at(-10), to: at(2), coupons: ["SPRING5"], groups: ["Everyone"], sources: [] },
    { id: "easter", note: "", on: false, from: at(4), to: at(20), coupons: [], groups: ["VIP"], sources: [] },
    { id: "always", note: "", on: true, from: 0, to: 0, coupons: [], groups: [], sources: ["mail"] }
  ],
  links: [{ promo: "TEN", camp: "spring", coupons: [], groups: [], sources: [] }, { promo: "SHIP", camp: "always", coupons: ["SHIPFREE"], groups: [], sources: [] }, { promo: "GONE", camp: "nowhere", coupons: [], groups: [], sources: [] }],
  promos: [{ id: "TEN", name: "10% off", on: true }, { id: "SHIP", name: "Free shipping", on: false }],
  coupons: [{ id: "SPRING5", note: "Five", on: true }]
};
const names = (it, d) => N.around(it, d || D, NOW).map((s) => [s.name, s.items.map((x) => x.id)]);

test("connections go both ways", () => {
  eq(names({ k: "promo", id: "TEN" }), [["In these campaigns", ["spring"]], ["Needs one of these coupons", ["SPRING5"]], ["For these customers", ["Everyone"]]]);
  eq(names({ k: "campaign", id: "always" }), [["Its promotions", ["SHIP"]], ["Coupons", ["SHIPFREE"]], ["For these source codes", ["mail"]]]);
  eq(names({ k: "coupon", id: "SPRING5" }), [["In these campaigns", ["spring"]], ["For these promotions", ["TEN"]]]);
  eq(names({ k: "coupon", id: "SHIPFREE" }), [["In these campaigns", ["always"]], ["For these promotions", ["SHIP"]]]);
  eq(names({ k: "group", id: "VIP" }), [["In these campaigns", ["easter"]]]);
  eq(names({ k: "source", id: "mail" }), [["In these campaigns", ["always"]], ["For these promotions", ["SHIP"]]]);
  eq(names({ k: "coupon", id: "NOBODY" }), []);
});

test("conditions that BM leaves out aren't shown", () => {
  const d = Object.assign({}, D, { links: [{ promo: "TEN", camp: "spring", coupons: ["OWN"], groups: [], sources: [], skip: ["coupons", "groups"] }, { promo: "SHIP", camp: "spring", coupons: [], groups: [], sources: [] }] });
  eq(names({ k: "promo", id: "TEN" }, d), [["In these campaigns", ["spring"]]]);
  eq(names({ k: "coupon", id: "SPRING5" }, d), [["In these campaigns", ["spring"]], ["For these promotions", ["SHIP"]]]);
  eq(names({ k: "coupon", id: "OWN" }, d), []);
});

test("a campaign says when it runs, and what's off says so", () => {
  const line = (it) => N.around(it, D, NOW)[0].items[0];
  eq(line({ k: "promo", id: "TEN" }), { k: "campaign", id: "spring", t: "spring", s: "Ends Fri 14 Mar", w: "Spring sale" });
  eq(line({ k: "group", id: "VIP" }), { k: "campaign", id: "easter", t: "easter", s: "Starts Sun 16 Mar", w: "", off: true });
  assert.equal(line({ k: "campaign", id: "always" }).off, true);
  assert.equal(line({ k: "coupon", id: "SHIPFREE" }).s, "No end date");
});

test("what couldn't be read is left out or shown by its ID", () => {
  eq(names({ k: "promo", id: "GONE" }), [["In these campaigns", ["nowhere"]]]);
  eq(names({ k: "promo", id: "TEN" }, {}), []);
  eq(N.around({ k: "campaign", id: "spring" }, { links: D.links }, NOW), [{ name: "Its promotions", items: [{ k: "promo", id: "TEN", t: "TEN", s: "" }] }]);
});

test("days in plain words", () => {
  assert.equal(N.day(at(1, 9), NOW), "tomorrow 09:00");
  assert.equal(N.day(at(3), NOW), "Sat 15 Mar");
  assert.equal(N.day(new Date(2023, 2, 3).getTime(), NOW), "3 Mar 2023");
});

test("only for what has connections", () => {
  for (const k of ["product", "promo", "campaign", "coupon", "group", "source"]) assert.ok(N.can({ k, id: "x" }), k);
  for (const it of [null, { k: "menu", id: "x" }, { k: "page", id: "x" }, { k: "pref", id: "x" }, { k: "category", id: "x" }]) assert.ok(!N.can(it));
  assert.ok(N.can({ k: "category", id: "x", g: "catalog" }));
});

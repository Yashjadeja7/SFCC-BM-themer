/* Tests for the Campaign calendar (labs/plan-lib.js). No browser, no dependencies:
   node --test test/  (Node 18 or newer). */
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const window = {}, ctx = vm.createContext({ window });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "plan-lib.js"), "utf8"), ctx, { filename: "plan-lib.js" });
const P = window.SFCCLABS.plan, DAY = P.DAY, T0 = Date.UTC(2026, 10, 20), at = (n) => new Date(T0 + n * DAY).toISOString(), plain = (x) => JSON.parse(JSON.stringify(x));

const RAW = () => ({
  camps: [
    { campaign_id: "autumn", enabled: true, start_date: at(-30), end_date: at(5), coupons: ["SUN10"], customer_groups: ["VIP"] },
    { campaign_id: "winter", enabled: true, start_date: at(12), end_date: at(40) },
    { campaign_id: "paused", enabled: false, start_date: at(-2), end_date: at(9) },
    { campaign_id: "always", enabled: true },
    { campaign_id: "hollow", enabled: true, start_date: at(-1), end_date: at(1) }],
  promos: [
    { id: "TWENTY", name: { default: "20% off" }, enabled: true, promotion_class: "product", exclusivity: "class" },
    { id: "BOGO", name: { default: "Buy one get one" }, enabled: true, promotion_class: "product", exclusivity: "no" },
    { id: "SHIP", name: { default: "Free shipping" }, enabled: true, promotion_class: "shipping", exclusivity: "no" },
    { id: "SOLO", name: { default: "Solo" }, enabled: true, promotion_class: "order", exclusivity: "global" },
    { id: "ASLEEP", enabled: false, promotion_class: "order", exclusivity: "no" },
    { id: "LOST", enabled: true, promotion_class: "order", exclusivity: "no" }],
  uses: [
    { campaign_id: "autumn", promotion_id: "TWENTY", enabled: true, coupons: ["EXTRA"] },
    { campaign_id: "autumn", promotion_id: "BOGO", enabled: true, schedule: { start_date: at(-3), end_date: at(2) }, coupons_based: false },
    { campaign_id: "autumn", promotion_id: "ASLEEP", enabled: true },
    { campaign_id: "always", promotion_id: "SHIP", enabled: true, customer_groups: ["Everyone"] },
    { campaign_id: "winter", promotion_id: "SOLO", enabled: true },
    { campaign_id: "paused", promotion_id: "SOLO", enabled: true },
    { campaign_id: "winter", promotion_id: "BOGO", enabled: true, schedule: { start_date: at(-9), end_date: at(-5) } }],
  slots: [{ campaign_id: "winter", slot_configuration_id: "hero", slot_id: "home-main", enabled: true }]
});
const W = P.look(RAW()), promo = (id) => W.promos.find((x) => x.id === id), camp = (id) => W.camps.find((x) => x.id === id);

test("a promotion runs only while its campaign does", () => {
  assert.equal(P.state(promo("TWENTY"), T0), "on");
  assert.equal(P.state(promo("TWENTY"), T0 + 6 * DAY), "ended");
  assert.equal(P.state(promo("BOGO"), T0), "on");
  assert.equal(P.main(promo("BOGO"), T0).to, T0 + 2 * DAY, "its own end comes before the campaign's");
  assert.equal(P.state(promo("SOLO"), T0), "soon", "one campaign is off, the other one comes");
  assert.equal(P.state(promo("ASLEEP"), T0), "off");
  assert.equal(P.state(promo("LOST"), T0), "none");
  assert.equal(P.state(camp("paused"), T0), "off");
  assert.equal(P.state(camp("paused"), T0 + 20 * DAY), "ended");
  assert.equal(P.state(camp("always"), T0), "on");
  assert.equal(P.state(W.slots[0], T0), "soon");
  assert.equal(P.state(W.slots[0], T0 + 12 * DAY), "on", "from its first moment");
  assert.equal(P.state(W.slots[0], T0 + 40 * DAY), "ended", "not at its last");
});

test("why a promotion isn't shown", () => {
  const what = (id, t) => plain(P.why(promo(id), t == null ? T0 : t).map((x) => [x.what, x.camp || ""]));
  assert.deepEqual(what("TWENTY"), []);
  assert.deepEqual(what("ASLEEP"), [["off", ""]]);
  assert.deepEqual(what("LOST"), [["homeless", ""]]);
  assert.deepEqual(what("SOLO"), [["camp-soon", "winter"], ["camp-off", "paused"]]);
  assert.deepEqual(what("BOGO", T0 + 3 * DAY), [["ended", "autumn"], ["never", "winter"]], "its own dates in winter are before winter starts");
  assert.equal(P.why(promo("SOLO"), T0)[0].at, T0 + 12 * DAY);
});

test("who gets it", () => {
  assert.deepEqual(plain(P.terms(promo("TWENTY"), T0)), [{ camps: ["autumn"], coupons: ["EXTRA", "SUN10"], groups: ["VIP"], sources: [], all: false }]);
  assert.deepEqual(plain(P.terms(promo("BOGO"), T0)[0].coupons), [], "BM ignores the campaign's coupons here");
  assert.deepEqual(plain(P.terms(promo("SHIP"), T0)[0].groups), [], "everyone is no condition");
  assert.deepEqual(plain(P.terms(promo("LOST"), T0)), []);
});

test("in two campaigns at once: the last end counts, and each has its own conditions", () => {
  const raw = RAW(); raw.uses.push({ campaign_id: "always", promotion_id: "TWENTY", enabled: true });
  const x = P.look(raw).promos.find((p) => p.id === "TWENTY");
  assert.equal(P.main(x, T0).to, Infinity);
  assert.deepEqual(plain(P.terms(x, T0).map((t) => [t.camps, t.coupons])), [[["autumn"], ["EXTRA", "SUN10"]], [["always"], []]]);
  raw.uses.push({ campaign_id: "hollow", promotion_id: "SHIP", enabled: true });
  assert.deepEqual(plain(P.terms(P.look(raw).promos.find((p) => p.id === "SHIP"), T0).map((t) => t.camps)), [["always", "hollow"]], "the same conditions are told once");
  // All over: the one that ended last, not the one that started last.
  const over = P.look({ camps: [{ campaign_id: "a", start_date: at(-90), end_date: at(-1) }, { campaign_id: "b", start_date: at(-60), end_date: at(-50) }], promos: [], uses: [{ campaign_id: "a", promotion_id: "p" }, { campaign_id: "b", promotion_id: "p" }], slots: [] }).promos[0];
  assert.equal(P.main(over, T0).to, T0 - DAY);
});

test("archived, dates that never meet, certain days only", () => {
  const raw = RAW(); raw.promos.find((p) => p.id === "TWENTY").archived = true; raw.uses = raw.uses.filter((u) => u.promotion_id !== "BOGO" || u.campaign_id === "winter");
  const w = P.look(raw), one = (id) => w.promos.find((p) => p.id === id);
  assert.equal(P.state(one("TWENTY"), T0), "off"); assert.equal(P.why(one("TWENTY"), T0)[0].what, "archived");
  assert.equal(P.rivals(one("SHIP"), w.promos, T0).some((r) => r.item.id === "TWENTY"), false);
  assert.equal(P.state(one("BOGO"), T0), "never");
  const only = (recurrence) => P.look({ camps: [], promos: [], uses: [{ campaign_id: "x", promotion_id: "p", schedule: { recurrence } }], slots: [] }).promos[0].uses[0].only;
  assert.equal(only({ day_of_week: ["friday", "monday"], time_of_day: { time_from: "17:00:00", time_to: "19:00:00" } }), "on Mon, Fri from 17:00 to 19:00");
  assert.equal(only({ something: 1 }), "on certain days or hours"); assert.equal(only(undefined), ""); assert.equal(only({}), "");
});

test("promotions that can't be combined, only while both run", () => {
  assert.deepEqual(plain(P.rivals(promo("TWENTY"), W.promos, T0).map((r) => r.item.id)), ["BOGO"], "both are product promotions, one goes with none of its class");
  assert.deepEqual(plain(P.rivals(promo("SHIP"), W.promos, T0).map((r) => [r.item.id, (r.from - T0) / DAY])), [["SOLO", 12]]);
  assert.deepEqual(plain(P.rivals(promo("BOGO"), W.promos, T0 + 3 * DAY)), []);
  assert.equal(P.clash({ alone: "class", type: "" }, { alone: "class", type: "" }), false, "the class isn't known");
});

test("campaigns that run without what's in them", () => {
  assert.deepEqual(plain(P.odd(camp("autumn"), T0, true).map((o) => [o.what, o.use.item.id])), [["off", "ASLEEP"]]);
  assert.equal(P.odd(camp("hollow"), T0, true)[0].what, "empty");
  assert.equal(P.odd(camp("hollow"), T0, false).length, 0, "not when the promotions couldn't be read");
  assert.equal(P.odd(camp("winter"), T0, true).length, 0, "it doesn't run yet");
});

test("the calendar: what's in view, gaps, order", () => {
  assert.equal(P.inside(camp("winter"), T0, T0 + 12 * DAY), false);
  assert.equal(P.inside(camp("winter"), T0, T0 + 13 * DAY), true);
  const some = [camp("autumn"), camp("winter"), camp("paused")];
  assert.deepEqual(plain(P.gaps(some, T0, T0 + 60 * DAY).map((g) => [(g.from - T0) / DAY, (g.to - T0) / DAY])), [[5, 12], [40, 60]], "one that's off doesn't fill a gap");
  assert.equal(P.gaps(W.camps, T0, T0 + 60 * DAY).length, 0);
  assert.deepEqual(plain(P.sorted(W.camps, T0).map((c) => c.id)), ["autumn", "paused", "hollow", "winter", "always"]);
  assert.ok(P.find(promo("TWENTY"), "sun10 20%")); assert.ok(!P.find(promo("TWENTY"), "winter"));
});

test("overlapping stretches get their own lane", () => {
  const s = (from, to, on) => ({ from, to, on: on !== false });
  assert.deepEqual(plain(P.lanes([s(0, 9, false), s(2, 5), s(5, 8), s(4, 6)]).map((x) => [x.span.from, x.lane])), [[2, 0], [4, 1], [5, 0], [0, 2]]);
});

test("what BM doesn't give, or gives oddly", () => {
  const none = P.look({ camps: null, promos: null, uses: null, slots: null });
  assert.equal(none.camps.length + none.promos.length + none.slots.length, 0);
  const w = P.look({ camps: null, promos: null, uses: [{ campaign_id: "x", promotion_id: "p", schedule: { start_date: "nonsense", end_date: at(1) } }], slots: null });
  assert.equal(P.state(w.promos[0], T0), "on"); assert.equal(w.promos[0].uses[0].camp, null);
});

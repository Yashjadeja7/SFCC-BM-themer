/* Tests for what the Logs say about an error and about quotas (labs/errors-lib.js).
   No browser, no dependencies: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const window = {}, ctx = vm.createContext({ window });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "errors-lib.js"), "utf8"), ctx, { filename: "errors-lib.js" });
const E = window.SFCCLABS.errors, plain = (x) => JSON.parse(JSON.stringify(x));
const about = (text, cause, lines) => E.explain({ text }, cause, lines);

test("the errors people meet most are explained", () => {
  const says = (text, re) => { const x = about(text); assert.ok(x, "nothing for: " + text); assert.match(x.what, re, text); assert.ok(x.check.length); return x; };
  says('TypeError: Cannot read property "price" from null (app_x/cartridge/scripts/a.js#4)', /“price” of something that is null/);
  says("TypeError: Cannot call method \"getID\" of undefined", /“getID” of something that is undefined/);
  assert.equal(says("Unknown dynamic property 'giftWrap' for class dw.catalog.Product", /“giftWrap” doesn't exist/).meta, "giftWrap");
  says("ORM Exception: attempted to modify an object outside of a transaction", /without a transaction/);
  assert.equal(says("The function 'Shw' was not found in controller 'Cart'", /“Cart” has no route “Shw”/).code, "controllers/Cart.js");
  assert.equal(says('Error: Module "*/cartridge/scripts/tax" not found', /No cartridge/).code, "cartridge/scripts/tax");
  assert.equal(says("Requested template 'cart/cart' not found", /template/).code, "cart/cart.isml");
  says("service=tax.rates status=SERVICE_UNAVAILABLE errorCode=0 errorMessage=SocketTimeoutException:Read timed out", /didn't answer in time/);
  says("status=SERVICE_UNAVAILABLE unavailableReason=CIRCUIT_BROKEN", /stopped calling this service/);
  says('ReferenceError: "apiProduct" is not defined.', /“apiProduct”/);
  assert.equal(says("ErrorAcquiringEditingLocks", /Something else/).jobs, true);
});
test("what's behind an error counts more than what it's wrapped in, and no guess is better than a wrong one", () => {
  assert.match(about("Error while executing script", 'ReferenceError: "x" is not defined').what, /“x”/);
  assert.match(about("Exception occurred", "", ["Stack trace", "java.net.UnknownHostException: tax.example"]).what, /no server/);
  assert.equal(about("Nightly import finished with 3 orders"), null);
  assert.equal(about(""), null);
});
test("no pattern is so general that it takes over, and none leaves a hole in its text", () => {
  E.ERRORS.forEach(([re, what, check]) => { assert.ok(!re.test("Order 1 could not be placed") && !re.test(""), String(re)); assert.ok(what.endsWith(".") && check.every((c) => /[.?”)]$/.test(c)), what); });
  assert.doesNotMatch(about("Template not found").what + about("Template not found").check.join(), /\$|“”/); assert.equal(about("Template not found").code, "");
});

const at = (t, text, where) => ({ t, text, where: where || "" });
test("quota lines in words", () => {
  assert.deepEqual(plain(E.quota("Quota api.queryObjects@JOB (internal, limit 0): limit exceeded 5 time(s)")), { name: "queryObjects", scope: "JOB", internal: true, enforced: false, limit: 0, warn: null, over: true, times: 5, max: null, spot: "" });
  const q = E.quota('Quota api.dw.net.HTTPClient.send()@SF (enforced, limit 16, warn 10): warning, 3 time(s) in the last hour, max actual was 12, current location: request/site Sites-RefArch-Site/top pipeline "Cart"/controller "Cart-Show"/interaction node');
  assert.deepEqual([q.name, q.enforced, q.limit, q.warn, q.over, q.times, q.max, q.spot], ["HTTPClient.send()", true, 16, 10, false, 3, 12, "Cart-Show"]);
  assert.equal(E.quota("Something else"), null);
});
test("one line for each quota, what stopped a script first, BM's own last", () => {
  const l = E.quotas([
    at(1, "Quota api.queryObjects@JOB (internal, limit 0): limit exceeded 5 time(s)"),
    at(2, "Quota api.jsArraySize@SF (enforced, limit 20,000, warn 12,000): warning, 2 time(s), max actual was 13,500", "Search-Show"),
    at(5, "Quota api.jsArraySize@SF (enforced, limit 20,000, warn 12,000): warning, 1 time(s), max actual was 14,000", "Cart-Show"),
    at(3, "Quota api.dw.net.HTTPClient.send()@SF (enforced, limit 16, warn 10): limit exceeded 1 time(s), max actual was 17"), at(4, "nothing")]);
  assert.deepEqual(plain(l.map((q) => [q.name, q.level, q.times, q.max])), [["HTTPClient.send()", 0, 1, 17], ["jsArraySize", 2, 3, 14000], ["queryObjects", 3, 5, null]]);
  assert.deepEqual(plain(l[1].spots), [["Search-Show", 2], ["Cart-Show", 1]]); assert.match(l[1].help, /iterator/); assert.equal(l[1].first, 2); assert.equal(l[1].last, 5);
});

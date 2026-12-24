/* Tests for changing site preferences from the search (labs/prefs-lib.js). No
   browser, no dependencies: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = {};
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "prefs-lib.js"), "utf8"), vm.createContext({ window, console }), { filename: "prefs-lib.js" });
const P = window.SFCCLABS.prefs;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), b, m);
const def = (type, more) => P.define(Object.assign({ value_type: type }, more));

test("which instance: the address and the badge have to agree", () => {
  assert.equal(P.instance("development-na01-example.demandware.net", "slds-badge cc-Development cc-instance", false), "development");
  assert.equal(P.instance("staging-na01-example.demandware.net", "", false), "staging");
  assert.equal(P.instance("production-na01-example.demandware.net", "cc-Production", true), "production");
  assert.equal(P.instance("zzzz-001.dx.commercecloud.salesforce.com", "", false), "sandbox");
  assert.equal(P.instance("bm.example.com", "cc-Staging cc-instance", false), "staging", "a host name of their own");
  assert.equal(P.instance("bm.example.com", "cc-instance", false), "", "nothing says it");
  assert.equal(P.instance("staging-na01-example.demandware.net", "cc-Production cc-instance"), "", "they don't agree");
  assert.equal(P.instance("staging-na01-example.demandware.net", "cc-Staging", true), "", "BM says it's production");
  assert.equal(P.instance("production-na01-example.demandware.net", "", false), "");
});

test("what BM says about a preference", () => {
  const d = def("enum_of_string", { mandatory: true, description: { default: " How it looks " }, default_value: { value: "b", id: "x" }, value_definitions: [{ value: "b", position: 2, display_value: { default: "Big" } }, { value: "a", position: 1 }] });
  eq([d.how, d.options, d.preset, d.must, d.about], ["list", [{ v: "a", name: "a" }, { v: "b", name: "Big" }], "b", true, "How it looks"]);
  assert.equal(def("password").how, "", "never edited here");
  assert.equal(def("html").how, "");
  assert.equal(def("string", { externally_managed: true }).how, "");
  assert.equal(def("enum_of_int").how, "", "a list without its values");
  assert.equal(def("boolean").preset, null);
  assert.equal(def("boolean", { default_value: { value: false } }).preset, false);
});

test("into a field and back", () => {
  const round = (type, v, more) => { const d = def(type, more); assert.ok(P.fits(d, v), type); eq(P.parse(d, P.show(d, v)), { v }, type); };
  round("boolean", true); round("boolean", false); round("boolean", null);
  round("string", " with spaces "); round("text", "one\ntwo"); round("int", -3); round("double", 0.25);
  round("set_of_string", ["a", "b c"]); round("set_of_int", [3, 1]); round("string", null); round("set_of_string", null);
  round("enum_of_int", 2, { value_definitions: [{ value: 1 }, { value: 2 }] });
  eq(P.parse(def("string"), ""), { v: null }, "emptied: the default again");
  eq(P.parse(def("set_of_string"), "a\r\n\n  b "), { v: ["a", "b"] });
  assert.match(P.parse(def("int"), "1.5").bad, /whole/);
  assert.match(P.parse(def("int"), "1,5").bad, /whole/);
  assert.match(P.parse(def("double"), "1,5").bad, /point/);
  assert.match(P.parse(def("int"), "12abc").bad, /isn't a number/);
  assert.match(P.parse(def("set_of_int"), "1\nx").bad, /“x”/);
  assert.ok(P.parse(def("int"), "0x10").bad);
});

test("what wouldn't come back the same is only shown", () => {
  assert.equal(P.fits(def("set_of_string"), ["a\nb"]), false);
  assert.equal(P.fits(def("set_of_string"), [" a"]), false);
  assert.equal(P.fits(def("string"), "a\nb"), false, "a field of one line would lose the break");
  assert.equal(P.fits(def("string"), { source: "x" }), false);
  assert.equal(P.fits(def("html"), "x"), false);
  assert.equal(P.fits(def("password"), null), true);
});

test("in words", () => {
  const list = def("enum_of_string", { value_definitions: [{ value: "a", display_value: { default: "First" } }], default_value: { value: "a" } });
  assert.equal(P.say(list, "a"), "First"); assert.equal(P.say(list, "z"), "z"); assert.equal(P.say(list, null), "");
  assert.equal(P.fallback(list), "Default: First");
  assert.equal(P.say(def("boolean"), false), "No");
  assert.equal(P.fallback(def("boolean", { default_value: { value: false } })), "Default: No");
  assert.equal(P.fallback(def("string")), "No value");
  assert.equal(P.say(def("set_of_string"), ["a", "b"]), "a, b");
  assert.equal(P.say(def("html"), { source: "<p>", markup: "<p>" }), "<p>");
});

test("only what changed is sent, and null means the default again", () => {
  const was = { A: "x", B: "y" }, ids = ["A", "B", "C"];
  eq(P.changes(was, { A: "x", B: null, C: "z" }, ids), { B: null, C: "z" });
  eq(P.changes(was, { A: "x", B: "y", C: null }, ids), {});
  eq(P.changes({ A: false }, { A: null }, ["A"]), { A: null }, "No isn't the same as none");
  eq(P.changes({ A: ["a"] }, { A: ["a"] }, ["A"]), {});
  eq(P.changes({ A: 0 }, { A: null }, ["A"]), { A: null });
  eq(P.changes(was, { A: "new", B: "y", Z: "?" }, ["A", "B"]), { A: "new" }, "a site that isn't shown is never sent");
});

test("one value for all, or not", () => {
  eq(P.common({ A: 1, B: 1 }, ["A", "B"]), { v: 1 }); eq(P.common({ A: 1 }, ["A", "B"]), { differ: true }); eq(P.common({}, ["A", "B"]), { v: null });
});

test("somebody else changed it meanwhile", () => {
  const was = { A: "x" };
  eq(P.clashes(was, { A: "other" }, { A: "new" }), ["A"]);
  eq(P.clashes(was, { A: "new" }, { A: "new" }), [], "to the same value");
  eq(P.clashes(was, { A: "x", B: "other" }, { A: "new" }), [], "on a site we leave alone");
  eq(P.clashes(was, {}, { A: "new" }), ["A"]);
});

test("after saving: what came through, and nothing else", () => {
  const before = { A: "x", B: "y", C: "z" };
  eq(P.check(before, { A: "new", C: null }, { A: "new", B: "y" }), { missed: [], moved: [] });
  eq(P.check(before, { A: "new" }, { A: "x", B: "y", C: "z" }), { missed: ["A"], moved: [] });
  eq(P.check(before, { A: "new" }, { A: "new" }), { missed: [], moved: ["B", "C"] }, "BM emptied the others");
  eq(P.back(before, { A: "new", D: "w" }), { A: "x", D: null });
});

test("the site you're on goes first", () => {
  eq(P.order([{ id: "b", displayName: "Zebra" }, { id: "a", display_name: { default: "Apple" } }, { id: "c" }], "b"), [{ id: "b", name: "Zebra", here: true }, { id: "a", name: "Apple", here: false }, { id: "c", name: "c", here: false }]);
});

test("keys and passwords in a plain text preference are covered", () => {
  const s = def("string");
  for (const id of ["Shop_PrivateKey", "paymentApiKey", "clientSecret", "ftp_password", "authToken", "API_KEY"]) assert.ok(P.secret(s, id), id);
  for (const id of ["keywords", "monkeyBars", "tokenPrice", "PublicKey", "storeTitle", "keyFeatures"]) assert.ok(!P.secret(s, id), id);
  for (const type of ["text", "set_of_string"]) assert.ok(P.secret(def(type), "Shop_PrivateKey"), type);
  assert.ok(!P.secret(def("boolean"), "usePrivateKey"));
});

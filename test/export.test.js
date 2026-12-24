/* Tests for Export (labs/export-lib.js). No browser, no dependencies:
   node --test
   The shapes are those of BM 26.10: this code's output was compared with BM's own
   metadata export, 96 object types and 25,000 lines. The names are made up. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const window = {};
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "export-lib.js"), "utf8"), vm.createContext({ window }), { filename: "export-lib.js" });
const X = window.SFCCLABS.impex;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m || "not the same");
const attr = (id, o) => Object.assign({ id, display_name: { default: id + " name" }, value_type: "string", localizable: false, site_specific: false, mandatory: false, visible: false, externally_managed: false, order_required: false, externally_defined: false, min_length: 0, system: false, key: false, multi_value_type: false, set_value_type: false }, o);
const group = (id, list, o) => Object.assign({ id, display_name: { default: id }, internal: false, attribute_definitions: list, attribute_definitions_count: list.length }, o);

test("an attribute, as BM writes it", () => {
  eq(X.attributeXml(attr("washCare", { description: { default: "A & B <1>\r\nline" }, field_length: 30 }), "Product"), [
    '<attribute-definition attribute-id="washCare">',
    '    <display-name xml:lang="x-default">washCare name</display-name>',
    '    <description xml:lang="x-default">A &amp; B &lt;1&gt;&#13;\nline</description>',
    "    <type>string</type>",
    "    <localizable-flag>false</localizable-flag>", "    <site-specific-flag>false</site-specific-flag>", "    <mandatory-flag>false</mandatory-flag>",
    "    <visible-flag>false</visible-flag>", "    <externally-managed-flag>false</externally-managed-flag>", "    <order-required-flag>false</order-required-flag>", "    <externally-defined-flag>false</externally-defined-flag>",
    "    <min-length>0</min-length>", "    <field-length>30</field-length>",
    "</attribute-definition>"]);
});

test("the flags depend on the object type and the kind of attribute", () => {
  const flags = (d, type, custom) => X.attributeXml(d, type, custom).map((l) => (/<([\w-]+)-flag>/.exec(l) || [])[1]).filter(Boolean);
  eq(flags(attr("a"), "Basket"), ["mandatory", "externally-managed"]);
  eq(flags(attr("a"), "Category"), ["localizable", "mandatory", "externally-managed"]);
  eq(flags(attr("a", { value_type: "boolean" }), "Category"), ["mandatory", "externally-managed"], "a yes or no has no languages");
  eq(flags(attr("a"), "Content"), ["localizable", "site-specific", "mandatory", "externally-managed"]);
  eq(flags(attr("a"), "Feedback", true), ["localizable", "mandatory", "externally-managed"], "a custom object type");
  eq(flags(attr("a", { localizable: true }), "Basket")[0], "localizable");
});

test("defaults, limits and patterns", () => {
  const has = (d, line) => assert.ok(X.attributeXml(d, "Order").some((l) => l.trim() === line), line);
  has(attr("a", { value_type: "boolean", default_value: { value: false } }), "<default-value>false</default-value>");
  has(attr("a", { value_type: "int", default_value: { value: 0 } }), "<default-value>0</default-value>");
  has(attr("a", { value_type: "double", default_value: { value: 50 } }), "<default-value>50</default-value>");
  has(attr("a", { value_type: "double", min_value: 1 }), "<min-value>1.0</min-value>");
  has(attr("a", { regular_expression: "^[A-Z]{2}\\d+$" }), "<regex>^[A-Z]{2}\\d+$</regex>");
  has(attr("a", { value_type: "set_of_string", multi_value_type: true, set_value_type: true }), "<type>set-of-string</type>");
  assert.ok(!X.attributeXml(attr("a", { value_type: "int" }), "Order").some((l) => /min-length/.test(l)));
});

test("a list keeps its values, their order and its default", () => {
  const d = attr("fit", { value_type: "enum_of_string", multi_value_type: true, default_value: { value: "slim" }, value_definitions: [{ position: 2, value: "wide", display_value: { default: "Wide" } }, { position: 1, value: "slim", display_value: { default: "Slim", fr: "Étroit" } }] });
  eq(X.attributeXml(d, "Order").slice(5), ["    <select-multiple-flag>true</select-multiple-flag>", "    <value-definitions>",
    '        <value-definition default="true">', '            <display xml:lang="x-default">Slim</display>', '            <display xml:lang="fr">Étroit</display>', "            <value>slim</value>", "        </value-definition>",
    "        <value-definition>", '            <display xml:lang="x-default">Wide</display>', "            <value>wide</value>", "        </value-definition>", "    </value-definitions>", "</attribute-definition>"]);
  assert.throws(() => X.attributeXml(attr("fit", { value_type: "enum_of_string" }), "Order"), /values of fit/, "without its values the import would empty the list");
  assert.ok(X.attributeXml(attr("fit", { value_type: "enum_of_string", value_definitions: [] }), "Order").length);
});

test("a group is whole, or it isn't written", () => {
  const g = group("Care", [attr("washCare"), attr("brand", { system: true }), attr("dryCare")]);
  eq(X.groupXml(g), ['<attribute-group group-id="Care">', '    <display-name xml:lang="x-default">Care</display-name>', '    <attribute attribute-id="washCare"/>', '    <attribute attribute-id="brand" system="true"/>', '    <attribute attribute-id="dryCare"/>', "</attribute-group>"]);
  assert.throws(() => X.groupXml(Object.assign({}, g, { attribute_definitions_count: 9 })), /group Care/, "BM gave only a part of it");
  eq(X.absent(g, new Set(["washCare"])), ["dryCare"], "BM's own attributes are everywhere");
  eq(X.groupXml(group("Order", [attr("a", { system: true })], { internal: true, display_name: { default: "Order", de: "Bestellung" } })).length, 4, "BM translates its own groups itself");
  eq(X.groupXml(group("empty", [], { display_name: undefined })), ['<attribute-group group-id="empty"/>']);
});

test("only the groups BM shows, in its order", () => {
  const a = attr("a"), list = [group("Two", [a], { position: 2 }), group("Ghost", [a], { position: 0 }), group("One", [], { position: 0 }), group("One", [a], { position: 1 })];
  eq(X.realGroups(list, ["One", "Two"]).map((g) => [g.id, X.members(g).length]), [["One", 1], ["Two", 1]], "an ID that's there twice: the one with something in it");
  eq(X.realGroups(list, null).map((g) => [g.id, X.members(g).length]), [["Ghost", 1], ["One", 1], ["Two", 1]], "BM's page couldn't be read: each ID once, never the empty double");
  eq(X.groupsOf(X.realGroups(list, ["One", "Two"]), new Set(["a"])).map((g) => g.id), ["One", "Two"]);
  eq(X.groupsOf(list, new Set(["b"])), []);
});

test("a custom object type brings its own settings", () => {
  const H = X.header({ KeyName: "ID", StagingMode: "0", StorageScope: "2", RetentionDays: "1,000", DisplayName: "Feedback", Description: "" });
  eq([H.staging, H.scope, H.days], ["no-staging", "site", 1000], "BM writes 1,000 days");
  assert.equal(X.header({ KeyName: "ID" }), null); assert.equal(X.header({ KeyName: "ID", StagingMode: "7", StorageScope: "2" }), null);
  const key = attr("ID", { key: true, display_name: undefined });
  eq(X.typeXml({ id: "Feedback", head: H, key, attributes: [key, attr("creationDate", { system: true }), attr("stars", { value_type: "int" })], groups: [] }).map((l) => l.trim()).slice(0, 12), [
    '<custom-type type-id="Feedback">', '<display-name xml:lang="x-default">Feedback</display-name>', "<staging-mode>no-staging</staging-mode>", "<storage-scope>site</storage-scope>", "<retention-days>1000</retention-days>",
    '<key-definition attribute-id="ID">', "<type>string</type>", "<min-length>0</min-length>", "</key-definition>", "<attribute-definitions>", '<attribute-definition attribute-id="stars">', '<display-name xml:lang="x-default">stars name</display-name>']);
});

test("a whole file", () => {
  const care = group("Care", [attr("washCare"), attr("dryCare")]);
  const xml = X.metadata([{ id: "Feedback", head: X.header({ KeyName: "ID", StagingMode: "1", StorageScope: "1" }), attributes: [], groups: [] }, { id: "Product", attributes: [attr("washCare")], groups: [care] }]);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<metadata xmlns="http:\/\/www\.demandware\.com\/xml\/impex\/metadata\/2006-10-31">\n    <type-extension type-id="Product">/);
  assert.ok(xml.indexOf("<type-extension") < xml.indexOf("<custom-type"), "the schema wants system types first");
  assert.equal((xml.match(/<attribute-definition /g) || []).length, 1); assert.equal((xml.match(/<attribute attribute-id/g) || []).length, 2, "the group is whole");
  assert.match(xml, /<storage-scope>organization<\/storage-scope>[\s\S]*<\/metadata>\n$/);
});

test("orders: what BM wrote", () => {
  const xml = '<?xml version="1.0"?>\n<orders xmlns="x">\n  <order order-no="0001"><product-lineitem/></order>\n  <order order-no="A&amp;B&#45;2">\n</order></orders>\n';
  assert.ok(X.whole(xml)); assert.ok(!X.whole(xml.slice(0, -12)), "BM is still writing"); assert.ok(X.whole('<orders xmlns="x"/>'));
  eq(X.orderNos(xml), ["0001", "A&B-2"]); eq(X.orderNos('<orders xmlns="x"/>'), []);
  eq(X.lost(["0001", "0002"], ["0001"]), ["0002"]);
  assert.equal(X.orderIn("Details for Order '00001'"), "00001"); assert.equal(X.orderIn("Orders"), "");
});

test("only the orders that were asked for", () => {
  eq(X.chosen([{ no: "1", uuid: "a" }, { no: "2", uuid: "b" }], ["x", "b", "a"]), ["b", "a"], "not a row that came along");
  eq(X.chosen([{ no: "1", uuid: "a" }], ["x"]), [], "BM shows another order");
  eq(X.chosen([{ no: "1", uuid: "" }], ["x"]), ["x"], "one number, one order"); eq(X.chosen([{ no: "1", uuid: "" }], ["x", "y"]), [], "can't tell which");
  eq(X.chosen([{ no: "1", uuid: "a" }, { no: "2", uuid: "" }], ["a", "y"]), []);
});

test("how many orders the list has", () => {
  assert.equal(X.countIn(" Showing 1 - 10 of 160 items "), 160); assert.equal(X.countIn("1 - 10 von 1.160"), 1160); assert.equal(X.countIn("Showing 1,001 - 1,010 of 12,160 items"), 12160);
  assert.equal(X.countIn(""), 0); assert.equal(X.countIn(null), 0);
});

test("the token in BM's own script", () => {
  assert.equal(X.csrfIn("var i = new CSRFInjector( 'csrf_token', 'abc-1_2%3d', 'host'.split(':')[0]);"), "abc-1_2%3d"); assert.equal(X.csrfIn("<html>"), "");
});

test("file names", () => {
  const t = new Date(2026, 11, 3, 9, 5, 7).getTime();
  assert.equal(X.metaName(["Product", "SitePreferences"], t), "metadata-Product-SitePreferences-20261203-090507.xml");
  assert.equal(X.metaName(["A", "B", "C", "D"], t), "metadata-4-types-20261203-090507.xml");
  assert.equal(X.orderName(["00/01 é"], t), "order-00_01_e-20261203-090507.xml"); assert.equal(X.orderName(["1", "2"], t), "orders-2-20261203-090507.xml");
});

test("the filters above the list", () => {
  const row = (type, custom, id, name, kind, at) => ({ t: { id: type, custom: !!custom }, a: { id, name, type: kind, at } });
  const rows = [row("Product", 0, "giftWrap", "Gift wrap", "Yes or no", 50), row("Product", 0, "material", "Material", "List", 10), row("StoreEvent", 1, "startsAt", "Starts at", "Date and time", 40), row("StoreEvent", 1, "body", "", "HTML", 5)];
  const ids = (f) => X.filter(rows, f).map((r) => r.a.id);
  eq(ids({}), ["giftWrap", "material", "startsAt", "body"]);
  eq(ids({ side: "system" }), ["giftWrap", "material"]);
  eq(ids({ side: "custom", kind: "HTML" }), ["body"]);
  eq(ids({ since: 40 }), ["giftWrap", "startsAt"]);
  eq(ids({ q: " WRAP gift " }), ["giftWrap"]);
  eq(ids({ q: "storeevent at" }), ["startsAt"]);
  eq(ids({ ids: new Set(["material"]) }), ["material"]);
  eq(ids({ not: new Set(["material", "body"]) }), ["giftWrap", "startsAt"]);
  eq(X.kinds(rows), ["Date and time", "HTML", "List", "Yes or no"]);
});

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

test("the list of attributes is kept, but never past a change", () => {
  const types = [{ id: "Product", custom: false }, { id: "Order", custom: false }, { id: "Lookbook", custom: true }, { id: "Swatch", custom: true }];
  const said = (p, o, a, b) => [{ object_type: "Product", attribute_definition_count: p }, { object_type: "Order", attribute_definition_count: o }, { attribute_definition_count: a }, { attribute_definition_count: b }];
  const T = 1e12, MIN = 60e3, now = X.marks(said(120, 80, 3, 5), types), list = [{ id: "washCare", name: "Wash care", type: "Text", at: 5 }];
  eq([...now], [["Product", "120"], ["Order", "80"], ["Lookbook", "3,5"], ["Swatch", "3,5"]]);
  const kept = Object.fromEntries(types.map((t) => [t.id, { at: T, n: now.get(t.id), u: "u-" + t.id, list }]));
  const ids = (k, at, m) => [...X.usable(k, at, m || now).keys()];
  const every = types.map((t) => t.id);
  eq(ids(kept, T + 29 * MIN), every);
  eq(X.usable(kept, T + 1, now).get("Order").list, list);
  eq(ids(kept, T + 30 * MIN), [], "too old");
  eq(ids(kept, T - 1), [], "the computer's clock was put back");
  eq(ids(kept, T + 1, X.marks(said(121, 80, 3, 5), types)), ["Order", "Lookbook", "Swatch"], "Product has a new attribute");
  eq(ids(kept, T + 1, X.marks(said(120, 80, 4, 5), types)), ["Product", "Order"], "one of the custom types has, and BM doesn't say which");
  eq(ids(kept, T + 1, X.marks(said(120, 80, 5, 3), types)), every, "only their order is different");
  eq(ids(kept, T + 1, X.marks([], types)), [], "no counts: ask for everything");
  eq(ids(undefined, T, now), []);

  // Its screens were opened: that type again, or all if it can't tell which.
  eq(ids(X.touched(kept, "u-Order", T + 5), T + 9), ["Product", "Lookbook", "Swatch"]);
  eq(ids(X.touched(kept, "u-else", T + 5), T + 9), []);
  eq(ids(X.touched(kept, "", T), T + 9), []);
  eq(ids(X.touched(undefined, "u-Order", T), T + 9), []);
  // Read after the change: fine again. Read before it, by another tab: not.
  const again = (at) => ids(X.together(X.touched(kept, "u-Order", T + 5), { Order: { at, n: "80", u: "u-Order", list } }), T + 20);
  eq(again(T + 9).includes("Order"), true); eq(again(T + 2).includes("Order"), false);
  // An import marks ten minutes ahead, and a later mark doesn't take that back.
  const after = X.together(X.touched(X.touched(kept, "", T + 10 * MIN), "", T + MIN), { Order: { at: T + 2 * MIN, n: "80", u: "u-Order", list } });
  eq(ids(after, T + 3 * MIN), []);
  eq(ids(X.together(after, { Order: { at: T + 11 * MIN, n: "80", u: "u-Order", list } }), T + 12 * MIN), ["Order"]);
});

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

/* ---------- products ---------- */
// As BM 26.10 writes a catalog export of chosen products. The names are made up.
const CATALOG = (extra) => `<?xml version="1.0" encoding="UTF-8"?>
<catalog xmlns="http://www.demandware.com/xml/impex/catalog/2006-10-31" catalog-id="shirts-master">
    <header>
        <image-settings>
            ${extra || '<internal-location base-path="/"/>'}
            <view-types><view-type>large</view-type></view-types>
        </image-settings>
    </header>

    <product product-id="shirt-1">
        <images>
            <image-group view-type="large">
                <image path="images/large/shirt 1.jpg"/>
                <image path="images/large/shirt-1_b&amp;w.jpg"/>
            </image-group>
            <image-group view-type="swatch">
                <variation attribute-id="color" value="red"/>
                <image path="images/swatches/red.png"/>
                <image path="images/large/shirt 1.jpg"/>
                <image path="../../secret.txt"/>
            </image-group>
        </images>
        <variations><variants><variant product-id="shirt-1-red"/></variants></variations>
    </product>

    <product product-id="a&amp;b"/>
</catalog>
`;

test("a product for the list", () => {
  const h = { id: "shirt-1", name: { default: "Shirt" }, type: { _type: "product_type", master: true }, online_flag: { default: false }, owning_catalog_id: "shirts-master", last_modified: "2026-10-01T10:00:00.000Z", image_groups: [{ images: [{ path: "a.jpg" }, { path: "b.jpg" }] }, { images: [{ path: "a.jpg" }] }] };
  eq(X.productRow(h), { id: "shirt-1", name: "Shirt", type: "master", kind: "With variations", online: false, catalog: "shirts-master", at: Date.parse(h.last_modified), images: 2 });
  eq(X.productRow({ id: 7, type: { item: true }, online_flag: true }), { id: "7", name: "7", type: "", kind: "Product", online: true, catalog: "", at: 0, images: 0 });
  assert.equal(X.productRow({}), null);
  const flag = { default: true, "default@RefArch": false };
  eq(["RefArch", "RefArchGlobal", ""].map((s) => X.productRow({ id: "a", online_flag: flag }, s).online), [false, true, true], "by site");
});

test("what to ask for", () => {
  eq(X.idsIn("shirt-1\nshirt-2, shirt-1;\tshirt 3 "), ["shirt-1", "shirt-2", "shirt 3"]);
  eq(X.idsIn("red shirt"), []);
  eq(X.productQuery({}), { match_all_query: {} });
  eq(X.productQuery({ q: "shirt", catalog: "site", online: true }).bool_query.must, [{ text_query: { fields: ["id", "name"], search_phrase: "shirt" } },
    { term_query: { fields: ["catalog_id"], operator: "is", values: ["site"] } }, { term_query: { fields: ["online_flag"], operator: "is", values: [true] } }]);
  eq(X.productQuery({ q: "a,b", ids: ["a", "b"] }).bool_query.must, [{ term_query: { fields: ["id"], operator: "one_of", values: ["a", "b"] } }]);
});

test("only the products that were asked for are exported", () => {
  const rows = [{ id: "shirt-1", uuid: "u1" }, { id: "shirt-10", uuid: "u2" }, { id: "", uuid: "u3" }, { id: "shirt-2", uuid: "" }];
  eq(X.chosenProducts(["shirt-1", "shirt-2"], rows), [rows[0]]);
});

test("what belongs to the chosen products", async () => {
  const has = { look: ["shirt", "belt"], shirt: ["shirt-red", "shirt-blue"], kit: ["belt", "gone"], loop: ["look"] }, asked = [];
  const row = (id) => ({ id }), of = async (r) => has[r.id] || [], get = async (ids) => { asked.push(ids.join()); return ids.filter((i) => i !== "gone").map(row); };
  const r = await X.belongings([row("look"), row("kit")], of, get, 100);
  assert.equal(r.rows.map((x) => x.id).join(), "shirt,belt,shirt-red,shirt-blue", "a set's product brings its variations");
  assert.equal(r.lost.join(), "gone"); assert.equal(r.n, 7); assert.equal(asked.join(" "), "shirt,belt,gone shirt-red,shirt-blue", "each one once");
  has.shirt.push("look"); assert.equal((await X.belongings([row("look")], of, get, 100)).n, 5, "round in circles");
  assert.ok((await X.belongings([row("look")], of, get, 2)).n > 2, "stops when it's too many");
});

test("reading BM's catalog file", () => {
  const xml = CATALOG();
  eq(X.productIds(xml), ["shirt-1", "a&b"], "not its variants");
  assert.ok(X.whole(xml, "catalog")); assert.ok(!X.whole(xml.slice(0, -12), "catalog")); assert.ok(!X.whole(xml), "not a file with orders");
  assert.ok(X.whole("<orders></orders>\n")); assert.ok(X.whole('<catalog catalog-id="x"/>', "catalog"));
  eq(X.imagesOf(xml), { elsewhere: false, paths: ["images/large/shirt 1.jpg", "images/large/shirt-1_b&w.jpg", "images/swatches/red.png"] });
  eq(X.imagesOf(CATALOG('<internal-location base-path="/pictures/"/>')).paths[0], "pictures/images/large/shirt 1.jpg");
  assert.ok(X.imagesOf(CATALOG("<external-location><http-url>http://img.example</http-url></external-location>")).elsewhere);
});

test("the categories of the products", () => {
  const h = { assigned_categories: [{ catalog_id: "RefArch", category_id: "tops" }, { catalog_id: "RefArch", category_id: "sale" }, { catalog_id: "Other", category_id: "x" }, { catalog_id: "RefArch", category_id: "tops" }], primary_categories: [{ catalog_id: "Other", category_id: "sale" }, { catalog_id: "RefArch", category_id: "tops" }] };
  eq(X.categoriesOf(h, "RefArch"), [{ id: "tops", main: true }, { id: "sale", main: false }], "only this catalog's");
  eq(X.categoriesOf({}, "RefArch"), []);
  const rows = [{ id: "shirt-1", cats: X.categoriesOf(h, "RefArch") }, { id: "a&b", cats: [{ id: 'm"en', main: false }] }, { id: "shirt-1-red", cats: [] }];
  const r = X.withCategories("RefArch", rows);
  assert.equal(r.n, 3); assert.equal(r.rows, 2); assert.ok(X.whole(r.xml, "catalog"));
  assert.match(r.xml, /catalog-id="RefArch">\n    <category-assignment category-id="tops" product-id="shirt-1">\n        <primary-flag>true<\/primary-flag>\n    <\/category-assignment>\n    <category-assignment category-id="sale" product-id="shirt-1"\/>/);
  assert.match(r.xml, /category-id="m&quot;en" product-id="a&amp;b"/); assert.doesNotMatch(r.xml, /position/);
  assert.equal(X.withCategories("RefArch", [rows[2]]).xml, "", "no category, no file");
});

test("categories go into BM's file when it's the same catalog", () => {
  const rows = [{ id: "shirt-1", cats: [{ id: "tops", main: true }, { id: "sale", main: false }] }], own = '    <category-assignment product-id="shirt-1" category-id="tops">\n        <position>auto</position>\n    </category-assignment>\n';
  const xml = CATALOG().replace("</catalog>", own + '\n    <recommendation source-id="shirt-1"/>\n</catalog>'), r = X.withCategories("shirts-master", rows, xml).xml;
  assert.equal(r.match(/category-id="tops"/g).length, 1, "what BM wrote stays, once");
  assert.ok(r.indexOf('category-id="sale"') > r.indexOf("<position>") && r.indexOf('category-id="sale"') < r.indexOf("<recommendation"), "in the schema's order");
  assert.equal(r.replace('    <category-assignment category-id="sale" product-id="shirt-1"/>\n\n', ""), xml, "nothing else changed");
  eq(X.productIds(r), ["shirt-1", "a&b"]); assert.ok(X.whole(r, "catalog"));
  assert.equal(X.withCategories("shirts-master", [{ id: "shirt-1", cats: [{ id: "tops", main: true }] }], xml).xml, xml);
});

test("where things go in the ZIP", () => {
  assert.ok(X.oddName("images/gr\u00fcn.jpg")); assert.ok(!X.oddName("images/large/shirt 1_b&w.jpg"));
  const root = X.productName(["shirt-1"], new Date(2026, 9, 1, 8, 5, 9).getTime());
  assert.equal(root, "product-shirt-1-20261001-080509"); assert.match(X.productName(["a", "b"], 0), /^products-2-/);
  assert.equal(X.inZip(root, "shirts-master"), root + "/catalogs/shirts-master/catalog.xml");
  assert.equal(X.inZip(root, "shirts-master", "images/a.jpg"), root + "/catalogs/shirts-master/static/default/images/a.jpg");
  assert.equal(X.imageUrl("shirts-master", "images/a b#1.jpg", 255), "/on/demandware.static/-/Sites-shirts-master/default/v" + "ff".padStart(40, "0") + "/images/a%20b%231.jpg");
});

test("what's missing on another BM", () => {
  const a = (id, type) => ({ id, name: id, type, at: 1 }), P = { id: "Product" }, O = { id: "Order" }, L1 = { id: "Lookbook", custom: true };
  const other = { [X.READ]: { at: 5, ids: ["Product", "Order"] }, Product: { at: 5, list: [a("same", "Text"), a("kind", "Text"), a("there", "Date")] } }, how = X.against(other);
  assert.equal(how(P, a("same", "Text")), ""); assert.equal(how(P, a("here", "Text")), "gone"); assert.equal(how(P, a("kind", "Number")), "kind");
  assert.equal(how(L1, a("x", "Text")), "type", "that BM has no such object type"); assert.equal(how(O, a("x", "Text")), "?", "it has it, but it wasn't read there");
  assert.equal(X.against({ Product: other.Product })(L1, a("x", "Text")), "?", "without the list of its types nobody knows"); assert.equal(X.against(undefined)(P, a("x")), "?");
  eq(X.onlyThere(other, new Map([["Product", [a("same", "Text"), a("kind", "Number")]]])), ["Product.there"]); eq(X.onlyThere(undefined, new Map()), []);
});

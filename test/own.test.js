/* Tests for Your own tools: the rules (labs/own-lib.js), what a tool finds in its box
   (box.js) and every tool in tools/. No browser, no dependencies:
   node --test test/  (Node 18 or newer). */
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const at = (...p) => path.join(__dirname, "..", ...p), text = (...p) => fs.readFileSync(at(...p), "utf8").replace(/\r\n/g, "\n");
const window = {}; vm.runInContext(text("labs", "own-lib.js"), vm.createContext({ window }), { filename: "own-lib.js" });
const P = window.SFCCLABS.own, plain = (x) => JSON.parse(JSON.stringify(x)), eq = (a, b, m) => assert.deepEqual(plain(a), b, m);
const GUIDE = text("tools", "README.md"), INDEX = JSON.parse(text("tools", "index.json"));

/* box.js with a stand-in for Chrome: runs a tool like the real one does, and lets the test
   answer what it asks. bm(req) gets { path, body } after the rules had their say. */
async function runTool(code, answers, bm, env, may) {
  const files = new Map(), said = []; let hear = null, line = null, n = 0;
  class Worker {
    constructor(url) {
      const w = this, later = (fn) => setImmediate(fn), subs = []; let gone = false; w.terminate = () => { gone = true; };
      const self = { postMessage: (d) => later(() => { if (!gone) w.onmessage({ data: d }); }), addEventListener: (t, f) => { if (t === "message") subs.push(f); }, location: { href: url }, setTimeout };
      const ctx = vm.createContext(Object.assign(self, { self })); self.importScripts = (u) => vm.runInContext(files.get(u), ctx, { filename: u });
      vm.runInContext("self = this;", ctx); w.postMessage = (d) => later(() => { if (!gone) subs.forEach((f) => f({ data: d })); });
      later(() => { try { vm.runInContext(files.get(url), ctx, { filename: url }); } catch (e) { if (w.onerror) w.onerror({ message: "Uncaught " + e, lineno: 1, preventDefault() {} }); } });
    }
  }
  const page = { Worker, Blob: class { constructor(p) { this.code = p.join(""); } }, URL: { createObjectURL: (b) => { const u = "blob:null/" + ++n; files.set(u, b.code); return u; }, revokeObjectURL() {} }, setTimeout };
  const parent = page.parent = {}; page.addEventListener = (t, f) => { hear = f; };
  vm.runInContext(text("box.js"), vm.createContext(page), { filename: "box.js" });
  return new Promise((ok, no) => {
    const port = { postMessage: async (d) => {
      const m = JSON.parse(d);
      if (m.ready) line({ do: "load", code, env: Object.assign({ site: "RefArch", siteName: "Reference Global", production: false }, env) });
      else if (m.failed) no(new Error(m.failed.m + " (line " + m.failed.line + ")"));
      else if ("is" in m) { const x = P.describe(m.is); if (!x.tool) return no(new Error(x.problem)); runTool.tool = x.tool; line({ do: "run", answers: P.answers(x.tool.ask, answers) }); }
      else if (m.say) said.push(m.say);
      else if (m.ask) { const r = P.request(m.ask, may || runTool.tool.reads); try { if (r.no) throw new Error(r.no); line({ do: "got", n: m.n, v: await bm(r) }); } catch (e) { line({ do: "got", n: m.n, no: e.message, status: e.status }); } }
      else if ("done" in m) ok({ got: P.table(m.done), raw: m.done, said });
    } };
    line = (m) => port.onmessage({ data: JSON.stringify(m) });
    hear({ source: parent, data: "sfcc-box", ports: [port] });
  });
}

const ALL = P.AREAS.map((a) => a.id), get = (path, more, may) => P.request({ path, more }, may || ALL), find = (path, more, may) => P.request({ find: true, path, more }, may || ALL);
test("reads what's on the list, and only for who asked for it", () => {
  eq(get(["products", "a/b c"], { expand: ["images", "prices"] }), { path: "products/a%2Fb%20c?expand=images%2Cprices", body: null });
  eq(get("/catalogs/storefront/categories/boots/"), { path: "catalogs/storefront/categories/boots", body: null });
  eq(find("product_search", { count: 5000, start: -3 }), { path: "product_search", body: { count: 200, start: 0, query: { match_all_query: {} }, select: "(**)" } });
  assert.match(get("products/P1", null, ["sites"]).no, /needs "products"/);
  assert.match(get("product_search").no, /bm\.search/); assert.match(find("products/P1").no, /bm\.get/);
});
test("nothing that holds customers, orders, users or keys", () => {
  for (const p of ["customer_lists/RefArch/customers/1", "customer_lists/RefArch/customer_search", "sites/RefArch/order_search", "sites/RefArch/orders/1", "users", "users/me", "roles", "sites/RefArch/customer_groups/VIP/members", "sites/RefArch/customer_groups/VIP/member_search",
    "site_preferences/preference_groups/Pay/development/preferences/c_key", "sites/RefArch/site_preferences/preference_groups/Pay/development", "global_preferences/preference_groups/a/development", "jobs/x", "job_search", "job_execution_search", "jobs/x/executions", "code_versions", "gift_certificates",
    "system_object_definitions/SitePreferences/attribute_definitions", "system_object_definitions/SitePreferences/attribute_groups/Pay", "system_object_definitions/OrganizationPreferences/attribute_definitions/c_key", "", "/", "sites//campaigns"])
    for (const f of [get, find]) assert.ok(f(p).no, p);
});
test("an address can't lead somewhere else", () => {
  for (const p of ["products/..", "products/../users", "products/%2e%2e%2fusers", "products/%2E%2E", ["products", ".."], ["products", ""], ["products", null], ["products", { a: 1 }], ["products", "a\\b"], ["products", "a\nb"], "products/P1?method=DELETE/x/y", Array(9).fill("catalogs")]) assert.ok(get(p).no, String(p));
  eq(get(["products", "x?y#z"]).path, "products/x%3Fy%23z");
  for (const k of ["x-dw-http-method-override", "client_id", "body", "method"]) assert.ok(get("products/P1", { [k]: "DELETE" }).no && find("product_search", { [k]: 1 }).no, k);
  assert.ok(find("product_search", { query: { term_query: { values: Array(9000).fill("12345678") } } }).no, "too long");
  [null, 1, "products", [], {}].forEach((x) => assert.ok(P.request(x, ALL).no));
});

const OK = { id: "abc", name: "A", about: "B", run: true };
test("what a tool says about itself", () => {
  eq(P.describe(Object.assign({}, OK, { reads: ["sites", "products", "sites"], by: " Me\u202e ", evil: 1 })), { tool: { id: "abc", name: "A", about: "B", by: "Me", version: "", reads: ["products", "sites"], ask: [] } });
  for (const [k, v, m] of [["id", "../x", /id/], ["id", "constructor!", /id/], ["name", "", /name/], ["about", null, /about/], ["run", false, /run/], ["reads", ["orders"], /"orders"/], ["reads", ["constructor"], /constructor/], ["ask", [{}], /Question 1/], ["ask", [{ id: "a", kind: "password" }], /Question 1/], ["ask", [{ id: "a", kind: "choice" }], /Question 1/], ["ask", [{ id: "a" }, { id: "a" }], /same id/], ["ask", Array(13).fill({ id: "a" }), /Twelve/]])
    assert.match(P.describe(Object.assign({}, OK, { [k]: v })).problem || "", m, k);
  assert.ok(P.describe(null).problem && P.describe([]).problem);
  eq(P.extra(["products", "coupons"], ["products"]), ["coupons"]);
});
test("answers", () => {
  const { ask } = P.describe(Object.assign({}, OK, { ask: [{ id: "ids", kind: "list" }, { id: "n", kind: "number", value: 3 }, { id: "on", kind: "switch" }, { id: "c", kind: "choice", options: ["a", ["b", "Bee"]], value: "b" }, { id: "t" }] })).tool;
  eq(P.answers(ask, null), { ids: [], n: 3, on: false, c: "b", t: "" });
  eq(P.answers(ask, { ids: " P1\r\nP2,P1;P3\t\n", n: "", on: true, c: "zzz", t: "x" }), { ids: ["P1", "P2", "P3"], n: null, on: true, c: "a", t: "x" });
});

test("a table: only text, numbers and links to screens we know", () => {
  const t = P.table({ note: " Hi\u0000 ", columns: { a: "A", n: "N", w: "W" }, group: "w", rows: [{ a: { link: { kind: "product", id: "P1" } }, n: 3, w: ["x", "y"] }, { a: { link: { kind: "https://evil.example", id: "x" }, t: "no" }, n: 10, w: ["y"] }, { a: { at: "2026-12-24T10:00:00Z", tone: "bad", link: { kind: "product", id: "P1" } }, w: { t: ["x"], tone: "loud" } }] });
  assert.equal(t.note, "Hi"); eq(t.cols.map((c) => c.num), [false, true, false]); assert.equal(t.group, 2);
  eq(t.rows[0][0], { t: "P1", go: { k: "product", id: "P1", g: "" } }); eq(t.rows[1][0], { t: "no" }); eq(t.rows[2][0], { t: "", at: Date.UTC(2026, 11, 24, 10), tone: "bad" }); eq(t.rows[2][2], { t: "x", all: ["x"] });
  eq(P.groups(t), [["x", 2], ["y", 2]]); eq(P.view(t, { pick: "x", by: 1, down: true }).map((r) => r[1].t), ["3", ""], "empty ones stay at the end");
  eq(P.view(t, { q: "P1", by: -1 }).length, 1); eq(P.idsOf(t, t.rows), { t: "A", ids: ["P1"] });
  assert.equal(P.csv(t, t.rows.slice(0, 1), String), 'A,N,W\r\nP1,3,"x, y"');
  assert.equal(P.csv(P.table({ columns: { a: "=A" }, rows: [{ a: "=1+1" }, { a: '@x"' }, { a: -5 }, { a: "-5" }, { a: "+x" }] }), P.table({ columns: { a: "=A" }, rows: [{ a: "=1+1" }, { a: '@x"' }, { a: -5 }, { a: "-5" }, { a: "+x" }] }).rows, String), "'=A\r\n'=1+1\r\n\"'@x\"\"\"\r\n-5\r\n-5\r\n'+x");
  for (const x of [5, [], { rows: 1 }, { rows: [{}] }, { columns: {}, rows: [{}] }, { columns: { a: "A" }, rows: [1] }]) assert.ok(P.table(x).problem, JSON.stringify(x));
  eq(P.table("Fine"), { note: "Fine", cols: [], rows: [], group: -1, more: 0 }); eq(P.table({ note: "None", rows: [] }).rows, []);
  const big = P.table({ columns: { a: "A" }, rows: Array.from({ length: 5003 }, () => ({ a: 1 })) }); assert.equal(big.rows.length, 5000); assert.equal(big.more, 3);
  assert.equal(P.table({ columns: { constructor: "C" }, rows: [{}] }).rows[0][0].t, "", "not what every object has");
});
test("the file, and what's kept of it", () => {
  assert.equal(P.codeIn("Sure!\n```js\ntool({})\n```\nBye"), "tool({})"); assert.equal(P.codeIn("\ufefftool({}) // ```x```"), "tool({}) // ```x```");
  assert.ok(P.notCode("") && P.notCode("alert(1)") && P.notCode("tool({" + " ".repeat(200001))); assert.equal(P.notCode("tool({})"), "");
  const tool = { id: "abc", name: "A", about: "B", reads: ["products"], ask: [] }, keep = (x) => Object.keys(P.stored({ abc: x }));
  eq(keep({ tool, code: "tool({})" }), ["abc"]); eq(keep({ tool, file: "abc.js" }), ["abc"]);
  for (const x of [null, {}, { tool }, { tool, code: "x" }, { tool, file: "../x.js" }, { tool: Object.assign({}, tool, { id: "other" }), code: "tool({})" }, { tool: Object.assign({}, tool, { reads: ["orders"] }), code: "tool({})" }]) eq(keep(x), []);
});

test("in the box: helpers, errors with their line, and refusals", async () => {
  const t = (run) => 'tool({ id: "abc", name: "A", about: "B", reads: ["products"],\n  async run(bm, a) {\n    ' + run + "\n  } });";
  const r = await runTool(t(`return { columns: { a: "A", b: "B", c: "C" }, rows: [{ a: bm.here({ default: true, "default@RefArch": false }), b: bm.text({ default: { source: "<b>x</b> y" } }), c: bm.bad(bm.link("product", "P1")) }] };`), {}, () => null);
  eq(r.got.rows[0], [{ t: "No" }, { t: "x y" }, { t: "P1", tone: "bad", go: { k: "product", id: "P1", g: "" } }]);
  const all = await runTool(t(`return String((await bm.all("product_search", {}, 450)).length);`), {}, ({ body }) => ({ total: 1000, hits: Array(200).fill(body.start) })); assert.equal(all.raw, "450");
  await assert.rejects(runTool(t("nope();"), {}, () => null), /nope is not defined \(line 3\)/);
  await assert.rejects(runTool(t(`await bm.get("users");`), {}, () => null), /can't read this: users/);
  await assert.rejects(runTool("tool({ id: 'x' })", {}, () => null), /id/); await assert.rejects(runTool("tool({", {}, () => null), /Unexpected/);
});

/* ---------- the tools that come with the extension, and the guide ---------- */
test("every tool in tools/ is on the list and can be added", async () => {
  eq(fs.readdirSync(at("tools")).filter((f) => f.endsWith(".js")).sort(), INDEX.slice().sort());
  for (const f of INDEX) {
    const code = text("tools", f); assert.equal(P.notCode(code), "", f);
    await runTool(code, {}, () => { throw Object.assign(new Error("BM doesn't let you read this."), { status: 403 }); }).catch(() => {});
    assert.equal(runTool.tool.id + ".js", f, "called like its id"); assert.ok(runTool.tool.by, f + " says who made it");
  }
});
test("the guide says what there is, and its example works", async () => {
  P.AREAS.forEach((a) => assert.ok(GUIDE.includes("| `" + a.id + "` |"), a.id)); P.KINDS.forEach((k) => assert.ok(GUIDE.includes('| `"' + k + '"` |'), k)); Object.keys(P.LINKS).forEach((k) => assert.ok(GUIDE.includes("`" + k + "`"), k));
  const r = await runTool(P.codeIn(GUIDE), { word: "o" }, ({ path, body }) => path === "sites/RefArch" ? { site_catalog_id: "storefront" } : path === "category_search" ? { total: 3, hits: [["boots", true], ["hats", true], ["socks", true]].map(([id, online]) => ({ id, online, name: { default: id } })) } : { total: /boots/.test(path) ? 4 : 0, hits: [] });
  assert.equal(r.got.note, "1 of 2 categories are empty."); assert.equal(r.got.rows[0][0].go.id, "socks");
});
test("Ready for the site?", async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString(), P1 = { name: { default: "Boot" }, type: { item: true }, online_flag: { default: true }, searchable: { default: true }, long_description: { default: { source: "Fine" } }, image_groups: [{ images: [{ path: "a.jpg" }] }], assigned_categories: [{ catalog_id: "storefront", category_id: "boots" }] };
  const all = Object.entries({ fine: {}, off: { online_flag: { default: true, "default@RefArch": false } }, soon: { valid_from: { "default@RefArch": day(2) } }, over: { valid_to: { default: day(-2) } }, hidden: { searchable: { default: false } }, nowhere: { assigned_categories: [] }, elsewhere: { assigned_categories: [{ catalog_id: "other", category_id: "boots" }] }, below: { assigned_categories: [{ catalog_id: "storefront", category_id: "hats" }] }, bare: { image_groups: [], long_description: { default: { source: "<p> </p>" } } },
    green: { type: { variant: true }, assigned_categories: undefined, image_groups: [] }, lone: { type: { variant: true } }, tent: { type: { master: true }, searchable: { default: false } } }).map(([id, o]) => Object.assign({ id }, P1, o));
  const bm = ({ path, body }) => path.startsWith("sites/") ? { site_catalog_id: "storefront" } : path === "category_search" ? { total: 4, hits: [{ id: "root", online: true }, { id: "boots", online: true, parent_category_id: "root" }, { id: "sale", online: false, parent_category_id: "root" }, { id: "hats", online: true, parent_category_id: "sale" }] }
    : path === "product_search" ? { hits: all.filter((x) => { const q = body.query.term_query; return !q || (q.fields[0] === "id" ? q.values.includes(x.id) : (x.assigned_categories || []).some((c) => c.catalog_id === q.values[0])); }).map((x, i) => Object.assign({ last_modified: day(-i) }, x)) } : path.startsWith("products/green") ? { id: "green", master: { master_id: "tent" } } : { id: "lone" };
  const r = await runTool(text("tools", "ready-for-the-site.js"), { ids: "fine\noff\nsoon\nover\nhidden\nnowhere\nelsewhere\nbelow\nbare\ngreen\nlone\ngone" }, bm);
  eq(r.got.rows.map((x) => x[0].t + ": " + x[2].t), ["off: Offline", "soon: Not online yet", "over: No longer online", "hidden: Hidden from search", "nowhere: In no category", "elsewhere: Not in this site's catalog", "below: Category offline", "bare: No picture, No description", "green: Hidden from search", "lone: Not checked", "gone: Not in BM"]);
  assert.match(r.got.note, /^1 of 12 products are ready for Reference Global/);
  // Without IDs: what this site sells and what's in no category yet, not what only other sites sell.
  const last = await runTool(text("tools", "ready-for-the-site.js"), {}, bm), ids = last.got.rows.map((x) => x[0].t);
  assert.ok(ids.includes("off") && ids.includes("nowhere") && !ids.includes("elsewhere") && !ids.includes("green"), ids.join(" ")); eq(new Set(ids).size, ids.length);
});

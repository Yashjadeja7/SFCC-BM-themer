/* Tests for Logs, jobs and files (labs/logs-lib.js). No browser, no
   dependencies: node --test
   The lines are made up, in the shapes BM writes. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = {};
const ctx = vm.createContext({ window, console, URL });
for (const f of ["logs-lib.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", f), "utf8"), ctx, { filename: f });
const G = window.SFCCLABS.logs;
const plain = (a) => JSON.parse(JSON.stringify(a === undefined ? null : a));
const eq = (a, b, m) => assert.deepEqual(plain(a), b, m);

const at = (s) => Date.parse("2027-03-04T" + s + "Z");
const own = (time, msg, o) => "[2027-03-04 " + time + ".000 GMT] " + (o && o.level || "ERROR") + " PipelineCallServlet|1234567|Sites-RefArch-Site|" + (o && o.where || "Cart-Show") + "|PipelineCall|SeCrEtSeSsIoN custom.cart [] " + msg;

test("a folder's list", () => {
  const res = (href, more) => "<response>\n<href>" + href + "</href><propstat><prop><getlastmodified>Thu, 04 Mar 2027 10:00:00 GMT</getlastmodified>" + more + "</prop></propstat></response>";
  const xml = '<?xml version="1.0"?><multistatus xmlns="DAV:">' +
    res("/on/demandware.servlet/webdav/Sites/Impex/src/", "<resourcetype><collection/></resourcetype>") +
    res("/on/demandware.servlet/webdav/Sites/Impex/src/price%20list%20%26%20more.xml", "<resourcetype/><getcontentlength>1200</getcontentlength>") + "</multistatus>";
  eq(G.parseDav(xml), [
    { path: "Impex/src", name: "src", dir: true, size: 0, at: at("10:00:00") },
    { path: "Impex/src/price list & more.xml", name: "price list & more.xml", dir: false, size: 1200, at: at("10:00:00") }]);
  eq(G.parseDav('<D:multistatus xmlns:D="DAV:"><D:response><D:href>https://bm.example/on/demandware.servlet/webdav/Sites/Logs/a&amp;b.log</D:href><D:getcontentlength>5</D:getcontentlength></D:response></D:multistatus>').map((f) => [f.path, f.size]), [["Logs/a&b.log", 5]]);
  eq(G.parseDav("not xml"), []);
});

test("which log files are read", () => {
  eq(G.logFile("customerror-ecom-app-1-appserver-20270304.log"), { level: "error", server: "ecom-app-1" });
  assert.equal(G.logFile("fatal-ecom-app-1-appserver-20270304.log").level, "error");
  assert.equal(G.logFile("warn-ecom-app-1-appserver-20270304.log").level, "warn");
  assert.equal(G.logFile("service-Tax-ecom-app-1-appserver-20270304.log").level, "any");
  ["jobs-ecom-app-1-appserver-20270304.log", "info-ecom-app-1-appserver-20270304.log", "syslog-ecom-20270304.log", "log_archive", ".last_cleanup"].forEach((n) => assert.equal(G.logFile(n), null, n));
  const f = (name, o) => Object.assign({ path: "Logs/" + name, name, dir: false, size: 10, at: 1000 }, o);
  const all = [f("error-a-appserver-20270304.log"), f("warn-a-appserver-20270304.log"), f("customerror-a-appserver-20270303.log", { at: 10 }), f("customerror-a-appserver-20270304.log", { size: 0 })];
  eq(G.pickLogs(all, 500, false).map((x) => x.name), ["error-a-appserver-20270304.log"]);
  assert.equal(G.pickLogs(all, 500, true).length, 2);
});

test("a site's own error", () => {
  const { entries } = G.parseLog("the end of an entry that began earlier\n" + own("10:00:01", "Basket is empty") + "\n\tat app_custom/cartridge/scripts/cart.js:12 (show)\n\n" + own("10:00:02", "Next", { level: "WARN" }) + "\n");
  assert.equal(entries.length, 2);
  const e = entries[0];
  eq([e.t, e.level, e.cat, e.site, e.where, e.job, e.text, e.more.length], [at("10:00:01"), "ERROR", "custom.cart", "RefArch", "Cart-Show", "", "Basket is empty", 1]);
  assert.ok(!JSON.stringify(entries).includes("SeCrEt"), "the session's ID isn't kept");
});

test("BM's own errors and jobs", () => {
  const { entries } = G.parseLog([
    "[2027-03-04 10:00:00.000 GMT] ERROR SystemJobThread|42|nightly-import|ImportCatalog com.demandware.component.foo.BarStep Sites-Site JOB ab cd 99 - Import failed",
    "[2027-03-04 10:00:01.000 GMT] ERROR CustomJobThread|42|Feed Export|Write File custom.feed [] No products",
    "[2027-03-04 10:00:02.000 GMT] ERROR some-pool-7 com.demandware.core.internal.Baz - - - - 77 - Exception while doing it",
    "[2027-03-04 10:00:03.000 GMT] Something else altogether"].join("\n"));
  eq(entries.map((e) => [e.cat, e.site, e.job, e.where, e.text]), [
    ["BarStep", "", "nightly-import", "nightly-import › ImportCatalog", "Import failed"],
    ["custom.feed", "", "Feed Export", "Feed Export › Write File", "No products"],
    ["Baz", "", "", "", "Exception while doing it"],
    ["", "", "", "", "Something else altogether"]]);
});

test("a file that grew", () => {
  const one = G.parseLog(own("10:00:01", "First") + "\n" + own("10:00:02", "Second") + "\n\tat one\n");
  const two = G.parseLog(one.rest + "\tat two\n" + own("10:00:03", "Third") + "\n");
  const all = one.entries.slice(0, -1).concat(two.entries);
  eq(all.map((e) => [e.text, e.more.length]), [["First", 0], ["Second", 2], ["Third", 0]]);
  eq(G.parseLog(""), { entries: [], rest: "" });
});

test("a very long line doesn't hold things up", () => {
  const t0 = Date.now();
  G.group(G.parseLog(own("10:00:01", '{"a":' + "x.y ".repeat(300000)) + "\n" + "[2027-03-04 10:00:03.000 GMT] ERROR " + "a.b".repeat(300000)).entries, 0);
  assert.ok(Date.now() - t0 < 500, "took " + (Date.now() - t0) + " ms");
});

test("the same error is shown once", () => {
  const g = G.group(G.parseLog([
    own("10:00:01", "Order 00012 failed"), own("10:00:05", "Order 00013 failed", { where: "Order-Submit" }),
    own("10:00:03", "Something else")].join("\n")).entries, at("10:00:03"));
  eq(g.map((x) => [x.title, x.count, x.fresh, x.where]), [["Order 00013 failed", 2, true, ["Order-Submit", "Cart-Show"]], ["Something else", 1, false, ["Cart-Show"]]]);
  eq([g[0].first, g[0].last], [at("10:00:01"), at("10:00:05")]);
  assert.equal(G.group(G.parseLog(own("10:00:01", "x")).entries, 0)[0].fresh, false, "nothing is new the first time");
});

const SYSTEM = ["[2027-03-04 10:00:00.000 GMT] ERROR some-pool-7 com.demandware.core.Baz - - - - 77 - Exception occurred during request processing", "",
  "System Information", "------------------", "RequestID: r-1", "Truncated SessionID: abcdef", "ServerName: bm.example", "",
  "Request Information", "-------------------", "URI: /on/demandware.store/Sites-RefArch-Site/en_US/Cart-Show", "Method: POST", "QueryString: email=jo@example.com", "Remote Address: 203.0.113.9", "",
  "Request Parameters", "------------------", "password: hunter2", "phone: 5550100", "",
  "Stack trace <abc>:", "com.demandware.core.PipelineException: Error executing script", "\tat com.demandware.Foo.bar(Foo.java:12)", "Caused by: com.demandware.core.ScriptException: TypeError: x is null",
  "\tat app_custom/cartridge/controllers/Cart.js:45 (show)"].join("\n");

test("when it happened", () => {
  const e = G.parseLog([own("10:05:00", "Order 1 failed"), own("10:20:00", "Other"), own("10:29:59", "Order 2 failed"), own("10:30:00", "Order 3 failed")].join("\n")).entries, key = G.group(e, 0).find((g) => g.count === 3).key;
  const s = G.slots(e, at("10:10:00"), at("10:45:00"), 15 * 60e3, key);
  eq(s.map((x) => [new Date(x.t).toISOString().slice(11, 16), x.n, x.mine]), [["10:00", 1, 1], ["10:15", 2, 1], ["10:30", 1, 1], ["10:45", 0, 0]]);
  eq(G.slots(e, at("10:25:00"), at("10:26:00"), 60e3, "").map((x) => x.n), [0, 0], "others are left out");
});

test("what it was, and where in your code", () => {
  const g = G.group(G.parseLog(SYSTEM).entries, 0)[0];
  eq([g.title, g.cause, g.code], ["Exception occurred during request processing", "TypeError: x is null", "app_custom/cartridge/controllers/Cart.js:45"]);
  eq([g.where, g.sites], [["Cart-Show"], ["RefArch"]], "from the request's address");
});

test("the request and the shopper are left out", () => {
  const g = G.group(G.parseLog(SYSTEM).entries, 0)[0], p = G.publicLines(g.all[0]), text = p.lines.join("\n");
  assert.equal(p.hidden, 5);
  ["hunter2", "5550100", "abcdef", "203.0.113.9", "jo@example.com"].forEach((s) => { assert.ok(!text.includes(s), s); assert.ok(!G.report(g).includes(s), s + " in the copy"); });
  assert.ok(text.includes("Method: POST") && text.includes("Cart.js:45"));
  assert.match(G.report(g), /^Exception occurred during request processing\nTypeError: x is null\n\n2027-03-04 10:00:00 GMT\nWhere: Cart-Show \(RefArch\)\nCode: app_custom/);
  assert.equal(G.mask("jo.doe+x@example.co.uk paid with 4111 1111 1111 1111 at https://x.example/a/b?token=1&c=2 on 2027-03-04"), "(email) paid with (number) at https://x.example/a/b?(…) on 2027-03-04");
});

const exec = (job, start, o) => Object.assign({ id: job + start, job_id: job, start_time: "2027-03-04T" + start + ".000Z", end_time: "2027-03-04T" + start.slice(0, 6) + "59.000Z", duration: 1000, status: "OK", execution_status: "finished", is_log_file_existing: true }, o);

test("a job's runs", () => {
  const r = G.run(exec("feed", "10:00:00", { status: "ERROR", exit_status: { code: "NO_FILE" }, log_file_path: "/Sites/LOGS/jobs/feed/Job-feed-1.log", step_executions: [{ step_id: "Write", status: "ERROR", start_time: "2027-03-04T10:00:01.000Z", end_time: "2027-03-04T10:00:02.000Z", duration: 1000, execution_scope: "Sites-RefArch-Site" }] }));
  eq([r.state, r.code, r.log, r.steps], ["failed", "NO_FILE", "Logs/jobs/feed/Job-feed-1.log", [{ id: "Write", start: at("10:00:01"), ms: 1000, state: "failed", scope: "RefArch" }]]);
  assert.equal(G.run(exec("a", "10:00:00", { end_time: undefined, execution_status: "running" })).state, "running");
  assert.equal(G.run(exec("a", "10:00:00", { log_file_path: "/Sites/LOGS/../../x" })).log, "");
  assert.equal(G.run(exec("a", "10:00:00", { log_file_path: "/Sites/LOGS/a.log", is_log_file_existing: false })).log, "");
  const runs = [exec("feed", "10:00:00", { status: "ERROR" }), exec("feed", "11:00:00"), exec("other", "10:30:00", { status: "ERROR" }), exec("other", "10:30:00", { status: "ERROR" })].map(G.run);
  eq(G.jobs(runs).map((j) => [j.job, j.last.state, j.runs.length, j.fails]), [["feed", "ok", 2, 1], ["other", "failed", 1, 1]]);
});

test("files that changed while a job ran", () => {
  const f = (name, t, dir) => ({ path: "Impex/" + name, name, dir: !!dir, size: 1, at: at(t) });
  const files = [f("before", "09:59:58"), f("start", "10:00:00"), f("end", "10:01:01"), f("after", "10:02:00"), f("folder", "10:00:30", true)];
  const r = { start: at("10:00:00") + 400, end: at("10:01:00") };
  eq(G.filesOf(files, r).map((x) => x.name), ["end", "start"]);
  eq(G.filesOf(files, null), []);
});

test("the job on this screen", () => {
  assert.equal(G.jobIn("job#editor!id!nightly-import!config!nightly-import!domain!Sites"), "nightly-import");
  assert.equal(G.jobIn("job%23editor!id!a%2F%21b!config!x"), "a!b");
  assert.equal(G.jobIn("job#list"), "");
  assert.equal(G.jobIn(""), "");
});

test("sizes, durations, filter", () => {
  eq([500, 1500, 2.5e6, 25e6].map(G.size), ["500 B", "2 KB", "2.5 MB", "25 MB"]);
  eq([300, 5000, 65e3, 120e3, 3.7e6].map(G.took), ["under a second", "5 s", "1 min 5 s", "2 min", "1 h 1 min"]);
  assert.ok(G.has("cart ref", ["Cart-Show", "", "RefArch"]));
  assert.ok(!G.has("cart plp", ["Cart-Show"]));
});

const file = (path, size, when, dir) => ({ path, name: path.split("/").pop(), dir: !!dir, size: size || 0, at: when || 0 });

test("a folder's contents, without the folder itself", () => {
  const l = [file("Impex/src", 0, 0, true), file("Impex/src/a.xml", 1), file("Impex/src/feeds", 0, 0, true)];
  eq(G.inside(l, "Impex/src/").map((f) => f.path), ["Impex/src/a.xml", "Impex/src/feeds"]);
});

test("where files may be uploaded", () => {
  ["Impex/", "Impex/src/feeds/", "Cartridges/version1/", "Realmdata/"].forEach((d) => assert.equal(G.writable(d), true, d));
  ["Logs/", "Logs/jobs/", "Securitylogs/", "", "Elsewhere/", "LogsX/"].forEach((d) => assert.equal(G.writable(d), false, d));
});

test("the path to a folder, and as the script API has it", () => {
  eq(G.crumbs("Realmdata/x/"), [{ name: "Realm data", path: "Realmdata/" }, { name: "x", path: "Realmdata/x/" }]);
  assert.equal(G.apiPath("Impex/src/Impex/a.xml"), "IMPEX/src/Impex/a.xml");
  assert.equal(G.apiPath("Logs/a.log"), "Logs/a.log");
});

test("folders come first, however the files are sorted", () => {
  const l = [file("a10.xml", 5, 1), file("a9.xml", 9, 3), file("zoo", 0, 2, true), file("bar", 0, 9, true)], by = (k, up) => G.sorted(l, k, up).map((f) => f.name);
  eq(by("name", true), ["bar", "zoo", "a9.xml", "a10.xml"]);
  eq(by("name", false), ["zoo", "bar", "a10.xml", "a9.xml"]);
  eq(by("at", false), ["bar", "zoo", "a9.xml", "a10.xml"]);
  eq(by("size", false), ["bar", "zoo", "a9.xml", "a10.xml"]);
  eq(by("size", true), ["bar", "zoo", "a10.xml", "a9.xml"]);
});

test("an upload says what it replaces", () => {
  const there = [file("Impex/src/a.xml", 10, 5), file("Impex/src/feeds", 0, 5, true)];
  const p = G.plan([{ name: "a.xml", file: 1 }, { name: "b.xml", file: 2 }, { name: "a.xml", file: 3 }, { name: "feeds", file: 4 }, { name: "../up.xml", file: 5 }, { name: "..", file: 6 }, { name: "x\\y", file: 7 }], there);
  eq(p.map((x) => [x.name, x.file, x.old && x.old.size]), [["a.xml", 3, 10], ["b.xml", 2, null]]);
});

test("a file that changed meanwhile isn't the same file", () => {
  const a = file("a", 1, 2);
  assert.ok(G.sameFile(a, file("a", 1, 2)) && G.sameFile(null, null) && G.sameFile(undefined, null));
  assert.ok(!G.sameFile(a, file("a", 2, 2)) && !G.sameFile(a, file("a", 1, 3)) && !G.sameFile(a, null) && !G.sameFile(null, a));
});

test("what's too big to keep for undoing", () => {
  const it = (name, size) => ({ name, old: size == null ? null : file(name, size) });
  eq(G.tooBig([it("new"), it("a", 40), it("b", 70), it("c", 60), it("d", 1)], 100), ["b", "d"]);
});

test("a job that takes far longer than usual, and what ran beside it", () => {
  const run = (id, start, ms, state, job) => ({ id, job: job || "feed", start, end: state === "running" ? 0 : start + ms, ms, state: state || "ok" }), M = 60e3;
  const good = [1, 2, 3, 4, 5].map((i) => run("g" + i, i * 100 * M, (4 + i % 3) * M)), slow = run("s", 900 * M, 13 * M);
  assert.equal(G.slower(good.concat(slow), slow), 5 * M);
  assert.equal(G.slower(good.concat(slow), good[0]), 0, "a usual one");
  assert.equal(G.slower(good.slice(0, 3).concat(slow), slow), 0, "too few to say what's usual");
  const quick = [1, 2, 3, 4].map((i) => run("q" + i, i * M, 2000)), q = run("q", 90 * M, 9000);
  assert.equal(G.slower(quick.concat(q), q), 0, "a few seconds more don't matter");
  const going = run("r", 900 * M, 0, "running");
  assert.equal(G.slower(good.concat(going), going, 915 * M), 5 * M, "one that's still running counts up to now"); assert.equal(G.slower(good.concat(going), going, 902 * M), 0);
  const all = [run("a", 10 * M, 5 * M, "ok", "x"), run("b", 14 * M, 9 * M, "ok", "y"), run("c", 40 * M, M, "ok", "z"), run("d", 1 * M, 0, "running", "w"), run("e", 12 * M, M)];
  eq(G.during(all, 12 * M, 20 * M, "feed").map((r) => r.id), ["d", "a", "b"]);
});

test("an error that began with a release", () => {
  const M = 60e3, live = 600 * M;
  eq(G.sinceLive({ first: 612 * M }, live, 60 * M), { after: 12 * M, quiet: 540 * M });
  assert.equal(G.sinceLive({ first: 590 * M }, live, 60 * M), null, "it happened before");
  assert.equal(G.sinceLive({ first: 612 * M }, live, 590 * M), null, "the logs don't go back far enough to say");
  assert.equal(G.sinceLive({ first: 612 * M }, 0, 60 * M), null, "BM didn't say when it went live");
});

test("the quota files, and the place in a line of a stack trace", () => {
  eq(G.pickQuotas([file("Logs/quota-ecom-1-appserver-20261224.log", 5, 10), file("Logs/quota-old.log", 5, 1), file("Logs/customerror-x-20261224.log", 5, 10), file("Logs/quota-empty.log", 0, 10)], 5).map((f) => f.path), ["Logs/quota-ecom-1-appserver-20261224.log"]);
  assert.equal(G.placeIn("\tat app_x/cartridge/scripts/cart/totals.js:14 (anonymous)"), "app_x/cartridge/scripts/cart/totals.js:14");
  assert.equal(G.placeIn("\tat modules/server/route.js:69 (next)"), "");
});

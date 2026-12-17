/* labs/lib.js: pure helpers (no browser needed). */
"use strict";
const vm = require("vm"), fs = require("fs"), path = require("path");
const win = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../../labs/lib.js"), "utf8"), { window: win, Intl, Date, Math, JSON, String, Object, Array, RegExp });
const L = win.SFCCLABS;
const plain = (x) => JSON.parse(JSON.stringify(x));   // values from the vm have other prototypes
const iso = (ms) => new Date(ms).toISOString().slice(0, 16);

test("environment from the host", async (t) => {
  const eq = (h, v) => t.assert.strictEqual(L.detectEnv(h), v, h);
  eq("production-eu01-acme.demandware.net", "production");
  eq("staging-eu01-acme.demandware.net", "staging");
  eq("development-eu01-acme.demandware.net", "development");
  eq("dev02-web-acme.demandware.net", "development");
  eq("zzxx-001.dx.commercecloud.salesforce.com", "sandbox");
  eq("bm.acme.com", "");
  t.assert.strictEqual(L.envOf("bm.acme.com", { env: "production" }), "production");
  t.assert.strictEqual(L.envOf("staging-x.demandware.net", { env: "auto" }), "staging");
  t.assert.strictEqual(L.envTag("production", "ACME EU"), "ACME EU PROD");
});

test("wall clock to UTC, with DST gaps and overlaps", async (t) => {
  let r = L.wallToUtc({ y: 2026, mo: 12, d: 24, h: 9, mi: 0 }, "America/New_York");
  t.assert.deepStrictEqual([iso(r.ms), r.status], ["2026-12-24T14:00", "ok"]);
  r = L.wallToUtc({ y: 2027, mo: 3, d: 28, h: 2, mi: 30 }, "Europe/Berlin");   // spring forward
  t.assert.strictEqual(r.status, "gap");
  r = L.wallToUtc({ y: 2027, mo: 10, d: 31, h: 2, mi: 30 }, "Europe/Berlin");  // fall back
  t.assert.strictEqual(r.status, "overlap");
  t.assert.deepStrictEqual([iso(r.ms), iso(r.later)], ["2027-10-31T00:30", "2027-10-31T01:30"]);
  r = L.wallToUtc({ y: 2027, mo: 7, d: 1, h: 0, mi: 0 }, "Asia/Tokyo");
  t.assert.strictEqual(iso(r.ms), "2027-06-30T15:00");
});

test("offsets, transitions and labels", async (t) => {
  t.assert.strictEqual(L.offsetMin("Asia/Kolkata", Date.UTC(2026, 0, 1)), 330);
  t.assert.strictEqual(L.offsetMin("America/New_York", Date.UTC(2026, 6, 1)), -240);
  const tr = L.transitions("Europe/Berlin", Date.UTC(2027, 2, 20), 14);
  t.assert.strictEqual(tr.length, 1);
  t.assert.strictEqual(new Date(tr[0].at).toISOString(), "2027-03-28T01:00:00.000Z");
  t.assert.deepStrictEqual([tr[0].from, tr[0].to], [60, 120]);
  t.assert.strictEqual(L.transitions("Asia/Tokyo", Date.UTC(2027, 0, 1), 365).length, 0);
  t.assert.strictEqual(L.zoneName("America/New_York"), "New York");
  t.assert.strictEqual(L.zoneName("Etc/UTC"), "UTC");
  t.assert.strictEqual(L.zoneName("Asia/Calcutta"), "Kolkata");
  t.assert.strictEqual(L.offsetText(330), "UTC+5:30");
  t.assert.strictEqual(L.diffText(-300), "−5 h");
  t.assert.ok(L.zoneValid("Europe/Berlin") && !L.zoneValid("Mars/Olympus"));
});

test("BM date formats", async (t) => {
  const p = (s) => { const r = L.parseDateText(s); return r && [r.y, r.mo, r.d, r.h, r.mi, r.time]; };
  t.assert.deepStrictEqual(p("12/24/2026 9:00 AM"), [2026, 12, 24, 9, 0, true]);
  t.assert.deepStrictEqual(p("12/24/2026 12:30 PM"), [2026, 12, 24, 12, 30, true]);
  t.assert.deepStrictEqual(p("1/2/2027 12:05 AM"), [2027, 1, 2, 0, 5, true]);
  t.assert.deepStrictEqual(p("2026-12-24T09:00"), [2026, 12, 24, 9, 0, true]);
  t.assert.deepStrictEqual(p("24.12.2026 21:15"), [2026, 12, 24, 21, 15, true]);
  t.assert.deepStrictEqual(p("12/24/2026"), [2026, 12, 24, 0, 0, false]);
  t.assert.strictEqual(p("13/45/2026"), null);
  t.assert.strictEqual(p("Linen Shirt"), null);
  t.assert.strictEqual(p("12/24/2026 25:00"), null);
});

test("personal data patterns", async (t) => {
  const k = (s) => L.sensitiveKind(s);
  t.assert.strictEqual(k("jane.doe@example.com"), "email");
  t.assert.strictEqual(k("4111 1111 1111 1111"), "card");
  t.assert.strictEqual(k("5555-5555-5555-4444"), "card");
  t.assert.strictEqual(k("************4444"), "");
  t.assert.strictEqual(k("+1 415 555 0134"), "phone");
  t.assert.strictEqual(k("(555) 010-9988"), "phone");
  t.assert.strictEqual(k("+49 30 5550 1234"), "phone");
  t.assert.strictEqual(k("192.0.2.44"), "ip");
  t.assert.strictEqual(k("2001:db8::17"), "ip");
  for (const s of ["00012001", "2026-12-24", "12/24/2026 9:00 AM", "129.00", "26.12 | Mode", "P-1001", "1,234,567.00", "release_26_12", "Version 26.12"])
    t.assert.strictEqual(k(s), "", s);
  t.assert.ok(L.RE_SECRET.test("Client secret") && L.RE_SECRET.test("password") && !L.RE_SECRET.test("Product name"));
});

test("HTML and JSON checks", async (t) => {
  const html = '<div class="hero"><h1>Sale</h1><img src="$staticlink$/a.jpg"><a href="http://x.com">x</a><div>open</div>';
  const issues = plain(L.lintHTML(html)).map((i) => i.kind).sort();
  t.assert.deepStrictEqual(issues, ["alt", "http", "unclosed"]);
  t.assert.deepStrictEqual(plain(L.lintHTML("<ul><li>a<li>b</ul><p>x<br><img alt='' src=x>")), []);
  t.assert.deepStrictEqual(plain(L.linkFunctions("$url('A-B')$ $staticlink$ $url('C')$")), { url: 2, staticlink: 1 });
  t.assert.ok(L.looksLikeHTML("<p>hi</p>") && !L.looksLikeHTML("a < b and c > d") && !L.looksLikeHTML('{"a":"<b>"}'));
  const bad = L.checkJSON('{"columns": 2, "showSocial": true,}');
  t.assert.strictEqual(bad.ok, false);
  t.assert.strictEqual(bad.hint, "Trailing comma?");
  t.assert.ok(bad.line >= 1);
  t.assert.ok(L.checkJSON('{"a":[1,2]}').ok);
});

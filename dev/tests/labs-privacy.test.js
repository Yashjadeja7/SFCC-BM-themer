/* Labs › Privacy blur */
"use strict";
const blurred = (p) => p.evaluate(() => Array.from(document.querySelectorAll("[data-sfcc-pv]")).map((e) => (e.value || e.textContent).trim()));
const on = (t, extra) => t.settings([t.SANDBOX], { settings: { labs: { privacy: true } } }).then(() => t.storage.set({ sfccThemerLabs: Object.assign({ privacy: true }, extra || {}) }));

test("experiment on but blur off: nothing is marked", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { privacy: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewCustomerList-List"));
  t.assert.deepStrictEqual(await blurred(t.page), []);
});

test("customers: personal columns and contact data are blurred, IDs are not", async (t) => {
  await on(t);
  await t.open(t.bm(t.SANDBOX, "ViewCustomerList-List"));
  const b = await blurred(t.page);
  for (const v of ["jane.doe@example.com", "+1 415 555 0134", "Jane Doe", "San Francisco", "(555) 010-9988"]) t.assert.ok(b.includes(v), v + " blurred: " + JSON.stringify(b));
  t.assert.ok(!b.includes("00001001"), "customer number stays readable");
  const f = await t.page.evaluate(() => getComputedStyle(document.querySelector("[data-sfcc-pv]")).filter);
  t.assert.match(f, /blur/);
});

test("orders: card numbers, IPs and secrets; masked cards and totals stay", async (t) => {
  await on(t);
  await t.open(t.bm(t.SANDBOX, "ViewOrderList-List"));
  const b = await blurred(t.page);
  for (const v of ["4111 1111 1111 1111", "5555-5555-5555-4444", "192.0.2.44", "2001:db8::17", "s3cr3t-Value-Do-Not-Share", "hunter22"]) t.assert.ok(b.some((x) => x.includes(v)), v + " blurred: " + JSON.stringify(b));
  for (const v of ["************4444", "73.00", "00012001"]) t.assert.ok(!b.includes(v), v + " readable");
});

test("content loaded later is blurred before it shows (script app)", async (t) => {
  await on(t);
  await t.open(t.bm(t.SANDBOX, "ViewCustomerGroups-Start"));
  await t.page.waitForSelector("#bm-root td.table_detail");
  const b = await blurred(t.page);
  t.assert.ok(b.some((x) => x.includes("jane.doe@example.com")), JSON.stringify(b));
});

test("turning it off removes every mark and wrapper; peek un-blurs for a moment", async (t) => {
  await on(t);
  await t.open(t.bm(t.SANDBOX, "ViewCustomerGroups-Start"));
  await t.page.waitForSelector("#bm-root td.table_detail");
  await t.storage.set({ sfccThemerLabs: { privacy: true, peekUntil: Date.now() + 3000 } });
  await t.page.waitForFunction(() => document.documentElement.hasAttribute("data-sfcc-peek"));
  await t.storage.set({ sfccThemerLabs: { privacy: false } });
  await t.page.waitForFunction(() => !document.querySelector("[data-sfcc-pv], [data-sfcc-pv-wrap]"));
  t.assert.strictEqual(await t.page.evaluate(() => localStorage.getItem("sfccThemer.boot.pv")), null);
});

test("the chip shows the count and turns it off", async (t) => {
  await on(t);
  await t.open(t.bm(t.SANDBOX, "ViewCustomerList-List"));
  const ui = await t.labsUI();
  await ui.wait(".pv-chip");
  t.assert.match(await ui.text(".pv-chip"), /Blurred \d+/);
  await ui.click(".pv-off");
  await t.page.waitForFunction(() => !document.querySelector("[data-sfcc-pv]"));
  t.assert.strictEqual((await t.storage.get("sfccThemerLabs")).sfccThemerLabs.privacy, false);
});

test("no flash: the next page starts blurred until the first pass", async (t) => {
  await on(t);
  await t.open(t.bm(t.SANDBOX, "ViewCustomerList-List"));
  t.assert.strictEqual(await t.page.evaluate(() => localStorage.getItem("sfccThemer.boot.pv")), "1");
  // The boot style is in the page before any script of BM's runs.
  await t.page.goto(t.bm(t.SANDBOX, "ViewOrderList-List"), { waitUntil: "commit" });
  await t.page.waitForSelector("#sfcc-labs-pv-boot, html[data-sfcc-pv-ready]", { state: "attached" });
  await t.page.waitForFunction(() => document.documentElement.hasAttribute("data-sfcc-pv-ready") && !document.getElementById("sfcc-labs-pv-boot"));
});

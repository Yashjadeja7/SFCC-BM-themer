/* Popup › Labs tab */
"use strict";

test("Labs tab: turn an experiment on, set this BM's type and name", async (t) => {
  await t.settings([t.SANDBOX]);
  await t.open(t.bm(t.SANDBOX));
  const pop = await t.popup();
  await pop.click("#tab-labs");
  t.assert.ok(await pop.isVisible("#panel-labs"));
  t.assert.strictEqual(await pop.locator("#labsList .lab").count(), 6);
  t.assert.strictEqual(await pop.locator("#labsList input[role=switch]:checked").count(), 0, "all off by default");
  await pop.click('label[for="lab-on-env"]');
  await pop.selectOption("#labsList .lab-opts select", "production");
  await pop.fill("#labsList .lab-opts input[type=text]", "ACME QA");
  await pop.waitForTimeout(150);
  const st = (await t.storage.get("sfccThemer")).sfccThemer;
  t.assert.deepStrictEqual([st.labs.env, st.domains[t.SANDBOX].env, st.domains[t.SANDBOX].label], [true, "production", "ACME QA"]);
  await t.page.waitForFunction(() => document.title.startsWith("ACME QA PROD · "));
  t.assert.strictEqual(await pop.textContent("#labsCount"), "1");
});

test("Labs tab: site time zones", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { clocks: true } } });
  await t.open(t.bm(t.SANDBOX));
  const pop = await t.popup();
  await pop.click("#tab-labs");
  const opts = pop.locator(".lab.on .lab-opts");
  await opts.locator("select").first().selectOption("Europe/Berlin");
  await opts.locator(".lab-add input").fill("RefArch");
  await opts.locator(".lab-add select").selectOption("America/New_York");
  await opts.locator(".lab-add button").click();
  t.assert.strictEqual(await opts.locator(".lab-site").count(), 1);
  await pop.waitForTimeout(150);
  const tz = (await t.storage.get("sfccThemer")).sfccThemer.domains[t.SANDBOX].tz;
  t.assert.deepStrictEqual(tz, { instance: "Europe/Berlin", sites: [{ name: "RefArch", tz: "America/New_York" }] });
});

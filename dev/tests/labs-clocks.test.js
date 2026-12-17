/* Labs › Clocks. "You" is Asia/Kolkata (UTC+5:30) in the test browser. */
"use strict";
const zones = { instance: "Etc/UTC", sites: [{ name: "RefArch", tz: "America/New_York" }, { name: "Acme Japan", tz: "Asia/Tokyo" }] };

test("chip shows the current site's time; panel lists every zone", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { clocks: true } }, domains: { [t.SANDBOX]: { tz: zones } } });
  await t.open(t.bm(t.SANDBOX));
  const ui = await t.labsUI();
  await ui.wait(".ck-chip");
  t.assert.match(await ui.text(".ck-chip"), /^RefArch \d{1,2}:\d{2}\s?[AP]M$/);
  await ui.click(".ck-chip");
  await ui.wait(".ck-panel");
  const txt = await ui.text(".ck-panel");
  for (const w of ["RefArch", "Acme Japan", "Instance", "You", "Kolkata", "Convert a time"]) t.assert.ok(txt.includes(w), w + " in: " + txt);
});

test("the header's site selector picks the site; jobs use the instance zone", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { clocks: true } }, domains: { [t.SANDBOX]: { tz: zones } } });
  await t.open(t.bm(t.SANDBOX, "ViewSiteSelect-Select?SiteID=AcmeJP"));
  const ui = await t.labsUI();
  await ui.wait(".ck-chip");
  t.assert.match(await ui.text(".ck-chip"), /^Acme Japan /);
  await t.open(t.bm(t.SANDBOX, "ViewJobList-List"));
  t.assert.match(await (await t.labsUI()).text(".ck-chip"), /^instance /);
});

test("hovering a BM date converts it from the site's zone", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { clocks: true } }, domains: { [t.SANDBOX]: { tz: zones } } });
  await t.open(t.bm(t.SANDBOX, "ViewCampaignList-List"));
  await t.page.hover("text=12/24/2026 9:00 AM");
  const ui = await t.labsUI();
  await ui.wait(".ck-tip:not([hidden])");
  const txt = await ui.text(".ck-tip");
  t.assert.ok(/In RefArch time \(New York\)/.test(txt), txt);
  t.assert.ok(/You: .*Dec 24.*7:30\s?PM/.test(txt), txt);          // 09:00 EST = 14:00 UTC = 19:30 IST
  t.assert.ok(/UTC: .*2:00\s?PM/.test(txt), txt);
});

test("a date that falls in a DST gap is flagged", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { clocks: true } }, domains: { [t.SANDBOX]: { tz: { instance: "", sites: [{ name: "RefArch Global", tz: "Europe/Berlin" }] } } } });
  await t.open(t.bm(t.SANDBOX, "ViewSiteSelect-Select?SiteID=RefArchGlobal"));
  await t.open(t.bm(t.SANDBOX, "ViewCampaign-Edit?CampaignID=spring-de"));
  await t.page.focus("input[name=startDate]");
  const ui = await t.labsUI();
  await ui.wait(".ck-tip:not([hidden])");
  t.assert.ok(/doesn't exist/.test(await ui.text(".ck-tip")));
});

test("offers to save the zone a settings page shows, only when asked", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { clocks: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewSite-Edit?SiteID=RefArch"));
  let ui = await t.labsUI();
  await ui.wait(".ck-chip .dot");
  let st = (await t.storage.get("sfccThemer")).sfccThemer;
  const before = st.domains[t.SANDBOX].tz;
  t.assert.ok(!before || (!before.instance && !before.sites.length), "nothing saved by itself");
  await ui.click(".ck-chip");
  await ui.wait(".ck-learn");
  t.assert.ok(/America\/New York/.test(await ui.text(".ck-learn")));
  await ui.click(".ck-learn .btn.primary");
  await t.page.waitForTimeout(200);
  st = (await t.storage.get("sfccThemer")).sfccThemer;
  t.assert.deepStrictEqual(st.domains[t.SANDBOX].tz.sites, [{ name: "RefArch", tz: "America/New_York" }]);
  await t.open(t.bm(t.SANDBOX, "ViewGlobalPreferences-Show"));
  ui = await t.labsUI();
  await ui.click(".ck-chip");
  await ui.wait(".ck-learn");
  await ui.click(".ck-learn .btn.primary");
  await t.page.waitForTimeout(200);
  st = (await t.storage.get("sfccThemer")).sfccThemer;
  t.assert.strictEqual(st.domains[t.SANDBOX].tz.instance, "Etc/UTC");
  t.assert.strictEqual(await ui.exists(".ck-chip .dot"), false);
});

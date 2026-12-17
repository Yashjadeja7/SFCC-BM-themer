/* Labs › Where am I */
"use strict";
const look = (p) => p.evaluate(() => ({
  title: document.title,
  icon: (document.querySelector('link[rel~="icon"]') || {}).href || "",
  ui: !!document.querySelector("sfcc-labs-ui")
}));

test("off by default: no title change, no on-page UI", async (t) => {
  await t.settings([t.PROD]);
  await t.open(t.bm(t.PROD));
  const r = await look(t.page);
  t.assert.strictEqual(r.title, "Welcome | Business Manager");
  t.assert.strictEqual(r.ui, false);
});

test("production: title prefix, tinted icon, and it follows title changes", async (t) => {
  await t.settings([t.PROD], { settings: { labs: { env: true } } });
  await t.open(t.bm(t.PROD, "ViewOrderList-List"));
  await t.page.waitForFunction(() => /^data:image\/png/.test((document.querySelector('link[rel~="icon"]') || {}).href || ""));
  let r = await look(t.page);
  t.assert.strictEqual(r.title, "PROD · Orders | Business Manager");
  t.assert.ok(r.ui);
  await t.page.evaluate(() => { document.title = "Changed by BM"; });
  await t.page.waitForTimeout(50);
  t.assert.strictEqual((await look(t.page)).title, "PROD · Changed by BM");
});

test("a label and a manual type; turning it off restores everything", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { env: true } }, domains: { [t.SANDBOX]: { label: "ACME EU", env: "staging" } } });
  await t.open(t.bm(t.SANDBOX));
  await t.page.waitForFunction(() => /^data:/.test((document.querySelector('link[rel~="icon"]') || {}).href || ""));
  t.assert.strictEqual((await look(t.page)).title, "ACME EU STG · Welcome | Business Manager");
  const st = (await t.storage.get("sfccThemer")).sfccThemer;
  st.labs = {};
  await t.storage.set({ sfccThemer: st });
  await t.page.waitForTimeout(150);
  const r = await look(t.page);
  t.assert.strictEqual(r.title, "Welcome | Business Manager");
  t.assert.ok(/favicon\.svg$/.test(r.icon), "original icon back: " + r.icon);
});

test("never on storefront pages", async (t) => {
  await t.settings([t.PROD], { settings: { labs: { env: true } } });
  await t.open("https://" + t.PROD + "/s/RefArch/home");
  const r = await look(t.page);
  t.assert.ok(!/PROD/.test(r.title) && !r.ui);
});

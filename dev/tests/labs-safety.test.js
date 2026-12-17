/* Labs › Safety net */
"use strict";
const products = async (t, host) => (await t.sim(host, "state")).state.products.map((p) => p.id);

test("production: Delete asks once more; Cancel stops it, confirming runs BM's own handler", async (t) => {
  await t.settings([t.PROD], { settings: { labs: { safety: true } }, domains: { [t.PROD]: { label: "ACME EU" } } });
  await t.open(t.bm(t.PROD, "ViewProduct-Edit?ProductID=P-1002"));
  const bmConfirms = [];
  t.page.on("dialog", (d) => { bmConfirms.push(d.message()); d.accept(); });
  await t.page.click("button[name=delete]");
  const ui = await t.labsUI();
  await ui.wait(".sf-dlg");
  t.assert.match(await ui.text(".sf-dlg h2"), /^Delete on Production · ACME EU\?$/);
  t.assert.strictEqual(bmConfirms.length, 0, "BM's confirm waits for ours");
  await ui.click(".sf-cancel");
  await t.page.waitForTimeout(200);
  t.assert.ok((await products(t, t.PROD)).includes("P-1002"), "cancel keeps the product");
  await t.page.click("button[name=delete]");
  await ui.wait(".sf-dlg");
  await Promise.all([t.page.waitForURL(/ViewProductList-List/), ui.click(".sf-ok")]);
  t.assert.deepStrictEqual(bmConfirms, ["Do you really want to delete this product?"]);
  t.assert.ok(!(await products(t, t.PROD)).includes("P-1002"), "deleted");
});

test("not on a sandbox, and not for harmless buttons on production", async (t) => {
  await t.settings([t.SANDBOX, t.PROD], { settings: { labs: { safety: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewProduct-Edit?ProductID=P-1002"));
  t.page.on("dialog", (d) => d.accept());
  await Promise.all([t.page.waitForURL(/ViewProductList-List/), t.page.click("button[name=delete]")]);
  await t.open(t.bm(t.PROD, "ViewProduct-Edit?ProductID=P-1001"));
  await t.page.fill("input[name=name]", "Linen Shirt 2");
  await Promise.all([t.page.waitForNavigation(), t.page.click("button[name=apply]")]);
  t.assert.strictEqual((await t.sim(t.PROD, "state")).state.products[0].name, "Linen Shirt 2");
});

test("leaving a changed form warns; saving it doesn't", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { safety: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewContentAsset-Edit?ContentID=home-hero"));
  await t.page.fill("#bg", "#123456");
  let asked = 0;
  t.page.on("dialog", (d) => { if (d.type() === "beforeunload") asked++; d.dismiss(); });
  await t.page.click("text=Products");
  await t.page.waitForTimeout(400);
  t.assert.strictEqual(asked, 1, "warned");
  t.assert.match(t.page.url(), /ViewContentAsset-Edit/, "stayed");
  await Promise.all([t.page.waitForNavigation(), t.page.click("button[name=save]")]);
  await t.page.click("text=Products");
  await t.page.waitForURL(/ViewProductList-List/);
  t.assert.strictEqual(asked, 1);
});

test("typing in a search box or changing a field back doesn't count", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { safety: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewProduct-Edit?ProductID=P-1001"));
  let asked = 0;
  t.page.on("dialog", (d) => { asked++; d.dismiss(); });
  await t.page.fill("input[name=name]", "Something");
  await t.page.fill("input[name=name]", "Linen Shirt");
  await t.page.fill(".sim-search input", "orders");
  await t.page.click("text=Customers");
  await t.page.waitForURL(/ViewCustomerList-List/);
  t.assert.strictEqual(asked, 0);
});

test("logout timer appears in the last 5 minutes", async (t) => {
  // Content scripts keep the real clock, so use the debug skew instead of page.clock.
  await t.settings([t.SANDBOX], { settings: { labs: { safety: true } } });
  await t.open(t.bm(t.SANDBOX));
  let ui = await t.labsUI();
  t.assert.strictEqual(await ui.exists(".sf-chip"), false, "not yet");
  const skew = async (min) => {
    await t.page.evaluate((m) => { localStorage.setItem("sfccThemer.debug", "1"); localStorage.setItem("sfccThemer.debugSkewMin", String(m)); }, min);
    // Another tab of the same BM saw a request long ago: no newer activity.
    await t.page.evaluate(() => localStorage.setItem("sfccThemer.lastReq", String(Date.now() - 60000)));
    await t.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  };
  await skew(11);
  await ui.wait(".sf-chip");
  t.assert.match(await ui.text(".sf-chip"), /BM logout in about [45] min/);
  await skew(16);
  await t.page.waitForTimeout(100);
  t.assert.match(await ui.text(".sf-chip"), /Probably logged out/);
  await ui.click(".sf-chip");
  t.assert.match(await ui.text(".sf-tip"), /probably logged you out/);
});

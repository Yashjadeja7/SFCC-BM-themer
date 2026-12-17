/* Labs › Calm mode */
"use strict";
const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none"; }, sel);

test("pick a banner and hide it; it stays hidden on every page; the chip brings it back", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { calm: true } } });
  await t.open(t.bm(t.SANDBOX));
  const ui = await t.labsUI();
  t.assert.strictEqual(await ui.exists(".cm-chip"), false, "calm: no chip while nothing is hidden");
  // Start the picker the way the popup does.
  const pop = await t.popup();
  await pop.click("#tab-labs");
  await pop.click("#labCalmPick");
  await ui.wait(".cm-bar");
  await t.page.click(".whats-new b");             // the bold text inside the banner
  await ui.wait(".cm-parent");
  await ui.click(".cm-parent");                     // bigger: the whole banner
  t.assert.match(await ui.text(".cm-bar .what"), /What's new in 26\.12/);
  await ui.click(".cm-hide");
  await t.page.waitForFunction(() => getComputedStyle(document.querySelector(".whats-new")).display === "none");
  const saved = (await t.storage.get("sfccThemerHide")).sfccThemerHide[t.SANDBOX];
  t.assert.strictEqual(saved.length, 1);
  t.assert.ok(!/26\.12.*@/.test(saved[0].label));
  await t.open(t.bm(t.SANDBOX));
  t.assert.strictEqual(await visible(t.page, ".whats-new"), false, "still hidden after reload");
  const ui2 = await t.labsUI();
  await ui2.wait(".cm-chip");
  t.assert.strictEqual(await ui2.text(".cm-chip"), "1 hidden");
  await ui2.click(".cm-chip");
  await ui2.click(".cm-peek");
  t.assert.strictEqual(await visible(t.page, ".whats-new"), true, "peek shows it");
  await ui2.click(".cm-unhide");
  await t.page.waitForTimeout(150);
  t.assert.deepStrictEqual((await t.storage.get("sfccThemerHide")).sfccThemerHide, {});
});

test("a menu entry is hidden by the screen it opens, not by its shared classes", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { calm: true } } });
  await t.storage.set({ sfccThemerHide: {} });
  await t.open(t.bm(t.SANDBOX));
  const pop = await t.popup();
  await pop.click("#tab-labs");
  await pop.click("#labCalmPick");
  const ui = await t.labsUI();
  await ui.wait(".cm-bar");
  await t.page.click(".uda-leftside >> text=Code Deployment");
  await ui.wait(".cm-hide");
  t.assert.match(await ui.html(".cm-bar .what"), /ViewCodeDeployment-List/);
  await ui.click(".cm-hide");
  await t.page.waitForTimeout(150);
  t.assert.strictEqual(await visible(t.page, ".uda-leftside a[href*='ViewCodeDeployment-List']"), false);
  t.assert.strictEqual(await visible(t.page, ".uda-leftside a[href*='ViewJobList-List']"), true, "other entries stay");
});

test("turning the experiment off shows everything again", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { calm: true } } });
  await t.storage.set({ sfccThemerHide: { [t.SANDBOX]: [{ s: ".whats-new", label: "What's new" }] } });
  await t.open(t.bm(t.SANDBOX));
  t.assert.strictEqual(await visible(t.page, ".whats-new"), false);
  const st = (await t.storage.get("sfccThemer")).sfccThemer;
  st.labs = {};
  await t.storage.set({ sfccThemer: st });
  await t.page.waitForTimeout(150);
  t.assert.strictEqual(await visible(t.page, ".whats-new"), true);
});

test("unsafe selectors from storage are ignored", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { calm: true } } });
  await t.storage.set({ sfccThemerHide: { [t.SANDBOX]: [{ s: "body}html{display:none", label: "x" }, { s: ".whats-new", label: "ok" }] } });
  await t.open(t.bm(t.SANDBOX));
  t.assert.strictEqual(await visible(t.page, "body"), true);
  t.assert.strictEqual(await visible(t.page, ".whats-new"), false);
});

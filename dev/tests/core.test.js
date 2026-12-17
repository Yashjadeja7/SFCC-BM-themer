/* Theming basics on the simulator: what the extension did before Labs. */
"use strict";
const styled = (p) => p.evaluate(() => {
  const st = document.getElementById("sfcc-bm-themer-style");
  return { on: !!st, bg: getComputedStyle(document.body).backgroundColor, nav: document.documentElement.getAttribute("data-sfcc-nav") };
});

test("a host that isn't added is left alone", async (t) => {
  await t.settings([]);
  await t.open(t.bm(t.SANDBOX));
  t.assert.strictEqual((await styled(t.page)).on, false);
});

test("an added host gets the theme (Cosmos and classic)", async (t) => {
  await t.settings([t.SANDBOX]);
  await t.open(t.bm(t.SANDBOX));
  let r = await styled(t.page);
  t.assert.ok(r.on, "style element");
  t.assert.strictEqual(r.nav, "go", "page-change fade released");
  t.assert.notStrictEqual(r.bg, "rgb(243, 243, 243)", "dark background");
  await t.open(t.bm(t.SANDBOX, "ViewUserPreferences-SetUI?ui=classic"));
  r = await styled(t.page);
  t.assert.ok(r.on && r.bg !== "rgb(255, 255, 255)", "classic UI themed too");
});

test("storefront pages and the Page Designer canvas keep their own look", async (t) => {
  await t.settings([t.SANDBOX]);
  await t.open("https://" + t.SANDBOX + "/s/RefArch/home");
  t.assert.strictEqual((await styled(t.page)).on, false, "/s/<site>/");
  await t.open("https://" + t.SANDBOX + "/on/demandware.store/Sites-RefArch-Site/en_US/Page-Show?cid=x");
  t.assert.strictEqual((await styled(t.page)).on, false, "Sites-<site>-Site");
  await t.open(t.bm(t.SANDBOX, "PageDesigner-Edit"));
  t.assert.ok((await styled(t.page)).on, "Page Designer itself is BM");
  const frame = t.page.frames().find((f) => /Page-Show/.test(f.url()));
  t.assert.ok(frame, "canvas frame");
  t.assert.strictEqual(await frame.evaluate(() => !!document.getElementById("sfcc-bm-themer-style")), false, "canvas untouched");
});

test("redirect-only pages are followed to the app screen, which waits for its rows", async (t) => {
  await t.settings([t.SANDBOX]);
  await t.open(t.bm(t.SANDBOX));
  await t.page.click("text=Customer Groups");
  await t.page.waitForURL(/ViewApplication-BM/);
  await t.page.waitForSelector("#bm-root td.table_detail");
  t.assert.strictEqual(await t.page.getAttribute("html", "data-sfcc-nav"), "go");
});

test("the popup offers to theme a simulator tab", async (t) => {
  await t.settings([]);
  await t.open(t.bm(t.SANDBOX));
  const pop = await t.popup();
  t.assert.ok(await pop.isVisible("#heroAdd"), "add prompt");
  await pop.click("#addCurrentBtn");
  await t.page.waitForTimeout(300);
  const st = await t.storage.get("sfccThemer");
  t.assert.ok(st.sfccThemer.domains[t.SANDBOX], "host added");
  t.assert.ok(await t.page.evaluate(() => !!document.getElementById("sfcc-bm-themer-style")), "themed without reload");
});

test("a native dropdown in the header bar stays readable (light, gradient header)", async (t) => {
  await t.settings([t.SANDBOX], { domain: { theme: { mode: "light", headerGradient: true } } });
  await t.open(t.bm(t.SANDBOX));
  const c = await t.page.evaluate(() => { const cs = getComputedStyle(document.querySelector(".sim-site-select")); return [cs.color, cs.backgroundColor]; });
  t.assert.notStrictEqual(c[0], c[1]);
});

/* Labs › Quick preview */
"use strict";
const srcdoc = (html) => { const m = /srcdoc="([^"]*)"/.exec(html); return m ? m[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&") : ""; };

test("badges: HTML preview with notes, JSON check, colour swatch", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { preview: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewContentAsset-Edit?ContentID=footer-links"));
  const ui = await t.labsUI();
  await ui.wait(".pq-badge.err");
  const txt = await ui.text(".wrap");
  t.assert.match(txt, /Preview/);
  t.assert.match(txt, /JSON ✗ line 1/);
  t.assert.ok(await ui.exists(".pq-sw"), "swatch for #ffffff");
  await ui.click(".pq-badge.err");
  await ui.wait(".pq-json");
  t.assert.match(await ui.text(".pq-json"), /Trailing comma\?/);
});

test("the preview is sandboxed, cleaned, follows typing, and requests nothing until asked", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { preview: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewContentAsset-Edit?ContentID=home-hero"));
  const ui = await t.labsUI();
  await ui.wait(".pq-badge");
  t.assert.match(await ui.text(".pq-badge:not(.ok)"), /Preview · 3 notes/);
  await ui.click(".pq-badge:not(.ok)");
  await ui.wait(".pq-drawer iframe");
  let html = await ui.html(".pq-drawer iframe");
  t.assert.match(html, /sandbox=""/);
  let doc = srcdoc(html);
  t.assert.match(doc, /Holiday sale/);
  t.assert.match(doc, /img-src data:;|img-src data:"/);
  t.assert.ok(!/\$url\(/.test(doc) && /href="#"/.test(doc), "link functions and links neutralised");
  const notes = await ui.text(".pq-notes");
  for (const w of ["no alt text", "http:// link", "isn't closed", "$url()$ ×1", "$staticlink$ ×1"]) t.assert.ok(notes.includes(w), w + " in " + notes);

  const asked = [];
  t.page.on("request", (r) => { if (r.url().includes("tracker.example")) asked.push(r.url()); });
  await t.page.fill("#body", '<h2>Typed</h2><img alt="x" src="https://tracker.example/p.gif"><img alt="y" srcset="https://tracker.example/s.gif 2x">' +
    '<div style="background:url(https://tracker.example/bg.gif)">bg</div><style>@import url(https://tracker.example/i.css); p{background:url(//tracker.example/c.gif)}</style>' +
    '<link rel="stylesheet" href="https://tracker.example/l.css"><video poster="https://tracker.example/v.gif"></video>' +
    '<script>parent.document.title="pwned"</script><a href="javascript:alert(1)" onclick="alert(2)">x</a>');
  await t.page.waitForTimeout(500);
  doc = srcdoc(await ui.html(".pq-drawer iframe"));
  t.assert.match(doc, /Typed/);
  t.assert.ok(!/<script|onclick|javascript:|tracker\.example/i.test(doc), "cleaned: " + doc);
  t.assert.deepStrictEqual(asked, [], "no request before Load images");
  t.assert.ok(!/pwned/.test(await t.page.title()));
  await ui.click(".pq-images");
  await t.page.waitForTimeout(600);
  t.assert.ok(asked.length >= 1, "image requested after Load images");
});

test("Format indents valid JSON in the field, only when pressed", async (t) => {
  await t.settings([t.SANDBOX], { settings: { labs: { preview: true } } });
  await t.open(t.bm(t.SANDBOX, "ViewContentAsset-Edit?ContentID=home-hero"));
  const before = await t.page.inputValue("#config");
  const ui = await t.labsUI();
  await ui.wait(".pq-badge.ok");
  t.assert.strictEqual(await t.page.inputValue("#config"), before, "untouched");
  await ui.click(".pq-badge.ok");
  await ui.wait(".pq-format");
  await ui.click(".pq-format");
  t.assert.strictEqual(await t.page.inputValue("#config"), JSON.stringify(JSON.parse(before), null, 2));
});

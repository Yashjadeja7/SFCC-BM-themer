#!/usr/bin/env node
/* Runs dev/tests/*.test.js against the BM simulator in a headless Chromium
   with the extension loaded.

     node dev/test.js              # all tests
     node dev/test.js labs         # files or test names containing "labs"
     HEADED=1 node dev/test.js     # watch it happen

   A test file calls test(name, async (t) => { ... }) where t has:
     t.page       a fresh tab           t.storage   chrome.storage.local (set/get/clear)
     t.open(url)  goto + settle         t.bm(host, pipeline)  BM URL on a simulator host
     t.settings(hosts, extra)           t.popup(page)  open the popup for that tab
     t.sim(host, action)                simulator control (reset, age?sec=, state)
   plus the shared t.s (browser session) and node's assert as t.assert. */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const B = require("./browser");

const filter = process.argv[2] || "";
const files = fs.readdirSync(path.join(__dirname, "tests")).filter((f) => f.endsWith(".test.js")).sort();
const all = [];
for (const f of files) {
  global.test = (name, fn) => all.push({ file: f, name, fn });
  require(path.join(__dirname, "tests", f));
}
delete global.test;
const chosen = all.filter((x) => !filter || x.file.includes(filter) || x.name.includes(filter));

// The extension's on-page UI is in a CLOSED shadow root, out of reach of
// page scripts and normal selectors. DevTools' DOM domain can pierce it.
async function labsUI(page) {
  const cdp = await page.context().newCDPSession(page);
  const find = async () => {
    const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
    const walk = (n) => {
      if (n.nodeName === "SFCC-LABS-UI" && n.shadowRoots && n.shadowRoots[0]) return n.shadowRoots[0].nodeId;
      for (const k of (n.children || []).concat(n.shadowRoots || [])) { const r = walk(k); if (r) return r; }
      return 0;
    };
    return walk(root);
  };
  const node = async (sel) => {
    const sr = await find();
    if (!sr) return 0;
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: sr, selector: sel });
    return nodeId;
  };
  const api = {
    exists: async (sel) => !!(await node(sel)),
    html: async (sel) => { const id = await node(sel || ".wrap"); return id ? (await cdp.send("DOM.getOuterHTML", { nodeId: id })).outerHTML : ""; },
    text: async (sel) => (await api.html(sel)).replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ").trim(),
    click: async (sel) => {
      const id = await node(sel); if (!id) throw new Error("no " + sel + " in the Labs UI");
      const { model } = await cdp.send("DOM.getBoxModel", { nodeId: id });
      const q = model.border; const x = (q[0] + q[4]) / 2, y = (q[1] + q[5]) / 2;
      await page.mouse.click(x, y);
    },
    focus: async (sel) => { const id = await node(sel); if (!id) throw new Error("no " + sel); await cdp.send("DOM.focus", { nodeId: id }); },
    wait: async (sel, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await api.exists(sel)) return true; await new Promise((r) => setTimeout(r, 50)); } throw new Error("timed out waiting for " + sel + " in the Labs UI"); }
  };
  return api;
}

(async () => {
  // A half-hour zone for "you", so conversions can't pass by accident.
  const s = await B.open({ headless: !process.env.HEADED, timezoneId: "Asia/Kolkata" });
  const ctx = s.ctx;
  // Simulator control goes through a plain HTTPS request from the browser so
  // the host mapping applies.
  const ctl = await ctx.newPage();
  const sim = async (host, action) => {
    const url = "https://" + host + "/__sim/" + action;
    return ctl.evaluate((u) => fetch(u).then((r) => r.json()), url).catch(async () => {
      await ctl.goto(url); return JSON.parse(await ctl.innerText("body"));
    });
  };
  await ctl.goto("https://" + B.SANDBOX + "/__sim/state");

  let pass = 0, fail = 0;
  const t0 = Date.now();
  for (const tc of chosen) {
    await s.storage.clear();
    for (const h of B.HOSTS) await sim(h, "reset");
    await ctx.clearCookies();   // the reset dropped the simulator's sessions
    const page = await ctx.newPage();
    const t = {
      s, page, storage: s.storage, assert, sim,
      bm: (host, pipe) => B.bmUrl(host || B.SANDBOX, pipe),
      settings: (hosts, extra) => s.storage.set({ sfccThemer: B.settingsFor(hosts, extra) }),
      open: async (url, p) => { p = p || page; await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(250); return p; },
      popup: async (forPage) => {
        const id = await s.sw.evaluate((u) => new Promise((r) => chrome.tabs.query({}, (tabs) => r((tabs.find((x) => x.url === u) || {}).id))), (forPage || page).url());
        const p = await ctx.newPage();
        await p.setViewportSize({ width: 360, height: 600 });
        await p.goto(s.popupUrl + "?tab=" + id);
        await p.waitForTimeout(200);
        return p;
      },
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      labsUI: (p) => labsUI(p || page),
      HOSTS: B.HOSTS, SANDBOX: B.SANDBOX, PROD: B.PROD
    };
    const label = tc.file.replace(".test.js", "") + " › " + tc.name;
    try {
      await tc.fn(t);
      pass++; console.log("  \u2713 " + label);
    } catch (e) {
      fail++; console.log("  \u2717 " + label + "\n      " + String(e && e.stack || e).split("\n").slice(0, 4).join("\n      "));
      try { fs.mkdirSync(path.join(__dirname, ".failures"), { recursive: true }); await page.screenshot({ path: path.join(__dirname, ".failures", label.replace(/\W+/g, "_") + ".png") }); } catch (x) {}
    }
    for (const p of ctx.pages()) if (p !== ctl) await p.close().catch(() => {});
  }
  console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  await s.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

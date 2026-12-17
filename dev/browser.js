/* Starts the BM simulator and a Chromium with the unpacked extension, the
   simulator's hosts mapped to it. Used by launch.js (for people) and test.js. */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const sim = require("./simulator/server");

const EXT = path.resolve(__dirname, "..");
const HOSTS = Object.keys(sim.HOSTS);
const SANDBOX = HOSTS[0];
const PROD = HOSTS.find((h) => h.startsWith("production-"));
const bmUrl = (host, pipe) => "https://" + host + sim.BM + (pipe || "ViewApplication-DisplayWelcomePage");

function loadPlaywright() {
  try { return require("playwright"); } catch (e) {}
  try { return require(require.resolve("playwright", { paths: [path.join(__dirname, "node_modules")] })); } catch (e) {}
  return null;
}

function chromeArgs(port) {
  return [
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    "--host-resolver-rules=" + HOSTS.map((h) => `MAP ${h} 127.0.0.1:${port}`).join(", "),
    "--ignore-certificate-errors",
    "--no-proxy-server",
    "--no-first-run",
    "--no-default-browser-check"
  ];
}

// opts: { headless, port, viewport, settings, slowMo, timezoneId }
async function open(opts = {}) {
  const pw = loadPlaywright();
  if (!pw) throw new Error("Playwright is not installed. Run: cd dev && npm install");
  const port = opts.port || 8443 + Math.floor(Math.random() * 500);
  const server = await sim.start(port);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bm-sim-profile-"));
  const ctx = await pw.chromium.launchPersistentContext(dir, {
    channel: "chromium",              // full Chromium: headless shell can't load extensions
    headless: opts.headless !== false,
    ignoreHTTPSErrors: true,
    viewport: opts.viewport === null ? null : opts.viewport || { width: 1280, height: 800 },
    slowMo: opts.slowMo || 0,
    timezoneId: opts.timezoneId,
    args: chromeArgs(port)
  });
  let sw = ctx.serviceWorkers()[0];
  if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 15000 });
  const extId = sw.url().split("/")[2];
  const storage = {
    set: (obj) => sw.evaluate((o) => new Promise((r) => chrome.storage.local.set(o, r)), obj),
    get: (k) => sw.evaluate((k) => new Promise((r) => chrome.storage.local.get(k, r)), k || null),
    clear: () => sw.evaluate(() => new Promise((r) => chrome.storage.local.clear(r)))
  };
  if (opts.settings) await storage.set({ sfccThemer: opts.settings });
  const close = async () => { try { await ctx.close(); } catch (e) {} server.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} };
  return { ctx, sw, extId, storage, port, close, popupUrl: `chrome-extension://${extId}/popup.html` };
}

// Settings with the given hosts added (dark theme unless told otherwise).
function settingsFor(hosts, extra = {}) {
  const domains = {};
  for (const h of hosts) domains[h] = Object.assign({ theme: { mode: "dark", accent: "#0176d3" }, autoContrast: false, label: "", presetId: null, original: false }, extra.domain || {}, (extra.domains || {})[h] || {});
  return Object.assign({ version: 2, enabled: true, domains, customThemes: [], rulePack: false, smoothNav: true }, extra.settings || {});
}

module.exports = { open, settingsFor, chromeArgs, HOSTS, SANDBOX, PROD, bmUrl, EXT, sim };

#!/usr/bin/env node
/* Opens the BM simulator in a Chromium window with this extension loaded.
   Click the extension icon on a simulator tab to add it, as on a real BM.

     node dev/launch.js                 # sandbox host
     node dev/launch.js production      # a host whose name starts with "production"
     node dev/launch.js --fresh-settings
*/
"use strict";
const B = require("./browser");

(async () => {
  const want = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const host = (want && B.HOSTS.find((h) => h.startsWith(want))) || B.SANDBOX;
  let s;
  try {
    s = await B.open({ headless: false, viewport: null, port: 8443 });
  } catch (e) {
    console.error(e.message);
    console.error("\nOr start the simulator (node dev/simulator/server.js) and run Chrome yourself with:\n  chrome " +
      B.chromeArgs(8443).map((a) => JSON.stringify(a)).join(" ") + " --user-data-dir=/tmp/bm-sim-profile");
    process.exit(1);
  }
  if (process.argv.includes("--fresh-settings")) await s.storage.clear();
  const page = s.ctx.pages()[0] || (await s.ctx.newPage());
  await page.goto(B.bmUrl(host));
  console.log("Simulator hosts (all on this machine):\n  " + B.HOSTS.map((h) => B.bmUrl(h)).join("\n  "));
  console.log("Popup: " + s.popupUrl + "\nClose the browser window to stop.");
  s.ctx.on("close", () => process.exit(0));
})();

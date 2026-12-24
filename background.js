/* SFCC BM Companion — background service worker.
   Chrome only runs content scripts in pages loaded after the extension was
   installed or updated, so Business Manager tabs that were already open would
   need a refresh before the theme shows. Inject the content scripts into those
   tabs instead. */
"use strict";
importScripts("labs/keep.js");

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason !== "install" && details.reason !== "update") return;
  chrome.storage.local.remove("sfccThemerHide");   // from an experiment that was dropped
  for (const cs of chrome.runtime.getManifest().content_scripts || []) {
    let tabs = [];
    try { tabs = await chrome.tabs.query({ url: cs.matches }); } catch (e) { continue; }
    for (const tab of tabs) {
      if (tab.discarded || tab.status === "unloaded") continue;
      chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: !!cs.all_frames },
        files: cs.js
      }).catch(() => {});   // e.g. an error page or a frame we can't access
    }
  }
});

// Tools › Search everything keeps BM's lists in memory only (storage.session,
// gone when the browser closes). Let our page scripts use it; this has to be
// said again each time the browser starts.
const shareMemory = () => { try { chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS" }).catch(() => {}); } catch (e) {} };
shareMemory();
chrome.runtime.onStartup.addListener(shareMemory);

// Open it from a frame inside BM (Page Designer), or with a shortcut the user
// set at chrome://extensions/shortcuts. The page ignores it when it's off.
const openSearch = (tabId) => chrome.tabs.sendMessage(tabId, { sfccLabs: 1, id: "search", type: "open" }, { frameId: 0 }).catch(() => {});
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (sender.id === chrome.runtime.id && msg && msg.sfccSearch === "open" && sender.tab) openSearch(sender.tab.id);
});
// The same for the shortcuts of the other tools (labs/core.js).
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (sender.id === chrome.runtime.id && msg && typeof msg.sfccKey === "string" && sender.tab) chrome.tabs.sendMessage(sender.tab.id, { sfccLabs: 1, key: msg.sfccKey }, { frameId: 0 }).catch(() => {});
});
// Tools › Code: the copies on this computer. A BM that's taken off the list takes
// its copies along, and the notes and ticks.
chrome.runtime.onMessage.addListener((msg, sender, answer) => {
  if (sender.id !== chrome.runtime.id || !msg || typeof msg.sfccKeep !== "string") return;
  self.SFCCKEEP.handle(msg).then((v) => answer({ v }), (e) => answer({ bad: String(e && e.message || e) }));
  return true;
});
chrome.storage.onChanged.addListener((ch, area) => {
  const x = area === "local" && ch.sfccThemer; if (!x || !x.oldValue || !x.oldValue.domains) return;
  const now = x.newValue && x.newValue.domains || {};
  const gone = Object.keys(x.oldValue.domains).filter((host) => !now[host]); if (!gone.length) return;
  gone.forEach((host) => self.SFCCKEEP.handle({ sfccKeep: "drop", host }).catch(() => {}));
  chrome.storage.local.get("sfccCodeReview", (r) => { const all = Object.assign({}, r && r.sfccCodeReview); if (!gone.some((host) => all[host])) return; gone.forEach((host) => { delete all[host]; }); chrome.storage.local.set({ sfccCodeReview: all }); });
});
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "open-search" && tab && tab.id) openSearch(tab.id);
});

// Tools › Privacy blur: the keyboard shortcut (chrome://extensions/shortcuts).
// Does nothing unless the experiment is on in the popup.
chrome.commands.onCommand.addListener((command) => {
  if (command !== "toggle-privacy") return;
  chrome.storage.local.get(["sfccThemer", "sfccThemerLabs"], (r) => {
    const s = r && r.sfccThemer;
    if (!s || !s.labs || s.labs.privacy !== true) return;
    const state = Object.assign({}, r.sfccThemerLabs || {});
    state.privacy = !state.privacy;
    state.peekUntil = 0;
    chrome.storage.local.set({ sfccThemerLabs: state });
  });
});

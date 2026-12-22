/* SFCC BM Companion — background service worker.
   Chrome only runs content scripts in pages loaded after the extension was
   installed or updated, so Business Manager tabs that were already open would
   need a refresh before the theme shows. Inject the content scripts into those
   tabs instead. */
"use strict";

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

// Tools › Privacy blur: the keyboard shortcut (chrome://extensions/shortcuts).
// Does nothing unless the experiment is on in the popup's Tools tab.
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

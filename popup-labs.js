/* SFCC BM Companion — popup, Tools tab: what you had open, a button for each
   tool that opens on the page and a switch for the others. Then the page with
   all tools, one page for each with its shortcuts and options, and "When BM
   changes". It all comes from EXPERIMENTS in labs/lib.js: a new tool is one
   entry there and one in TOOLS here. */
(function () {
  "use strict";
  const P = window.SFCCPOPUP, L = window.SFCCLABS, ENGINE = window.SFCCTHEMER;
  if (!P || !L) return;
  const { $, h, show } = P;
  const MAC = /mac/i.test(navigator.platform);

  let labsState = {};
  try {
    chrome.storage.local.get("sfccThemerLabs", (r) => { labsState = (r && r.sfccThemerLabs) || {}; render(); redraw(); });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch.sfccThemerLabs) { labsState = ch.sfccThemerLabs.newValue || {}; render(); renderPrivacy(); }
      if (area === "local" && ch.sfccThemer) takeZones(ch.sfccThemer.newValue);
    });
  } catch (e) {}
  function setState(patch) {
    labsState = Object.assign({}, labsState, patch);
    try { chrome.storage.local.set({ sfccThemerLabs: labsState }); } catch (e) {}
  }

  // The page of the tool that's open, if one is.
  const redraw = () => { if (P.page && /^tools?$/.test(P.page.name)) P.drawPage(); };

  let zones = null;
  function zoneSelect(value, label, emptyText) {
    zones = zones || L.allZones();
    const sel = h("select", { class: "lab-select", "aria-label": label });
    if (emptyText) sel.appendChild(h("option", { value: "", text: emptyText }));
    const now = Date.now();
    zones.forEach((z) => {
      const o = h("option", { value: z, text: z.replace(/_/g, " ") + "  (" + L.offsetText(L.offsetMin(z, now)) + ")" });
      if (z === value) o.selected = true;
      sel.appendChild(o);
    });
    if (value && zones.indexOf(value) < 0) sel.insertBefore(h("option", { value: value, text: value, selected: "" }), sel.firstChild);
    return sel;
  }
  /* ---------- the tools' options ---------- */
  const askPage = (msg, cb) => {
    try { chrome.tabs.sendMessage(P.tabId, Object.assign({ sfccLabs: 1 }, msg), { frameId: 0 }, (r) => { void chrome.runtime.lastError; cb(!!(r && r.ok)); }); } catch (e) { cb(false); }
  };

  // Clocks reads the zones from BM while the popup is open: keep them, or the
  // popup's next save would put the old ones back.
  function takeZones(raw) {
    const c = P.cfg(), d = raw && ENGINE.normalizeSettings(raw).settings.domains[P.host];
    if (!c || !d || JSON.stringify(d.tz) === JSON.stringify(c.tz)) return;
    c.tz = d.tz;
    redraw();
  }
  let zonesOpen = false;
  function clockOptions(c) {
    const list = h("div", { class: "lab-sites" });
    const row = (name, tz, onRemove) => {
      const x = h("button", { type: "button", class: "icon-btn danger", title: "Remove " + name, "aria-label": "Remove " + name }, [P.icon("i-x")]);
      x.addEventListener("click", () => { onRemove(); P.save(); redraw(); });
      return h("div", { class: "lab-site" }, [
        h("span", { class: "lab-site-name", text: name }),
        h("span", { class: "lab-site-tz", text: L.zoneName(tz) + " · " + L.offsetText(L.offsetMin(tz, Date.now())) }), x]);
    };
    if (c.tz.instance) list.appendChild(row("Instance", c.tz.instance, () => { c.tz.instance = ""; }));
    c.tz.sites.forEach((s, i) => list.appendChild(row(s.name, s.tz, () => { c.tz.sites.splice(i, 1); })));

    const read = h("button", { type: "button", class: "btn", id: "labReadZones", text: c.tz.at ? "Read them again" : "Read them from BM" });
    read.addEventListener("click", () => {
      read.disabled = true; read.textContent = "Reading…";
      askPage({ id: "clocks", type: "read" }, (ok) => {
        if (!ok) P.toast(P.NO_PAGE);
        setTimeout(() => { if (read.isConnected) redraw(); }, ok ? 6000 : 0);
      });
    });

    // By hand, for BM users who can't open the time zone settings.
    const nm = h("input", { type: "text", class: "text-input", maxlength: "60", placeholder: "Site ID", "aria-label": "Site ID, or empty for the instance", spellcheck: "false" });
    const tz = zoneSelect("", "Time zone", "Time zone…");
    const add = h("button", { type: "button", class: "icon-btn boxed", title: "Add", "aria-label": "Add time zone" }, [P.icon("i-plus")]);
    const msg = h("div", { class: "form-msg", role: "status" });
    add.addEventListener("click", () => {
      const n = nm.value.trim();
      if (!tz.value) { msg.textContent = "Pick a time zone."; msg.className = "form-msg err"; return; }
      if (!n) c.tz.instance = tz.value;
      else {
        c.tz.sites = c.tz.sites.filter((s) => (s.id || s.name).toLowerCase() !== n.toLowerCase());
        c.tz.sites.push({ id: n, name: n, tz: tz.value });
      }
      P.save(); redraw();
    });
    const fold = h("details", { class: "lab-more" }, [h("summary", { text: "Set one by hand" }),
      h("div", { class: "lab-add" }, [nm, tz, add]), msg,
      h("div", { class: "lab-hint", text: "Leave the site empty for the instance's zone." })]);
    fold.open = zonesOpen;
    fold.addEventListener("toggle", () => { zonesOpen = fold.open; });
    return [
      h("div", { class: "lab-opt" }, [h("span", { class: "lab-opt-label", text: "Time zones on this BM" }), list, h("div", {}, [read])]), fold];
  }

  function tabOptions() {
    const copy = h("button", { type: "button", class: "btn", id: "labCopyLink", text: "Copy a link to this screen" });
    copy.addEventListener("click", () => {
      chrome.tabs.get(P.tabId, (t) => {
        void chrome.runtime.lastError;
        const link = t && t.url ? L.cleanLink(t.url) : "";
        if (!link) { P.toast("Couldn't read this tab's address."); return; }
        navigator.clipboard.writeText(link).then(() => P.toast("Link copied, without the security token"), () => P.toast("Couldn't copy the link."));
      });
    });
    return [h("div", {}, [copy]), h("p", { class: "lab-hint", text: "BM puts a security token in every address. This leaves it out, so the link is safe to share." })];
  }

  let privacySwitch = null;
  function privacyOptions() {
    const rules = L.normalizePrivacy(labsState.privacyRules);
    const setRules = (r) => { setState({ privacyRules: r }); redraw(); };
    const sw = h("input", { type: "checkbox", role: "switch", id: "labPrivacyNow" });
    sw.checked = !!labsState.privacy;
    sw.addEventListener("change", () => setState({ privacy: sw.checked }));
    privacySwitch = sw;
    const groups = L.PRIVACY_GROUPS.map((g) => {
      const id = "lab-pv-" + g.id, box = h("input", { type: "checkbox", id: id });
      box.checked = rules.off.indexOf(g.id) < 0;
      box.addEventListener("change", () => setRules(Object.assign(rules, { off: box.checked ? rules.off.filter((x) => x !== g.id) : rules.off.concat(g.id) })));
      return h("label", { class: "lab-check", for: id }, [box, h("span", {}, [h("span", { text: g.name }), h("small", { text: g.eg })])]);
    });
    const chips = (key, title) => !rules[key].length ? null : h("div", { class: "lab-opt" }, [
      h("span", { class: "lab-opt-label", text: title }),
      h("div", { class: "lab-chips" }, rules[key].map((l) => {
        const b = h("button", { type: "button", class: "lab-chip", title: "Remove", "aria-label": "Remove " + l }, [h("span", { text: l }), P.icon("i-x")]);
        b.addEventListener("click", () => setRules(Object.assign(rules, { [key]: rules[key].filter((x) => x !== l) })));
        return b;
      }))]);
    return [h("div", { class: "lab-opt lab-inline" }, [
      h("label", { class: "lab-opt-label", for: "labPrivacyNow", text: "Blur now, on every BM" }),
      h("label", { class: "switch small" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])
    ]), h("div", { class: "lab-checks" }, groups), chips("add", "Also blurred"), chips("skip", "Never blurred"),
    h("p", { class: "lab-hint", text: "To add or remove something, press Choose on the page and click it." })];
  }
  function renderPrivacy() { if (privacySwitch) privacySwitch.checked = !!labsState.privacy; }

  function searchOptions() {
    const clear = h("button", { type: "button", class: "btn", id: "labSearchClear", text: "Forget recent items" });
    // The items you opened, and in memory: the last search and what was found.
    clear.addEventListener("click", () => { try {
      chrome.storage.session.get(null, (r) => { const keys = Object.keys(r || {}).filter((k) => k.startsWith("sfccSearch")); if (keys.length) chrome.storage.session.remove(keys); });
      chrome.storage.local.remove("sfccThemerRecent", () => P.toast("Recent items forgotten"));
    } catch (e) {} });
    return [h("div", {}, [clear])];
  }

  // Open a tool on the BM page and get out of its way. One that's off is
  // switched on first; the page needs a moment to start it.
  let opening = false;
  async function openTool(id) {
    if (opening) return;
    opening = true;
    const off = !isOn(id);
    if (off) toggle(id, true);
    let r = null;
    for (let i = 0; i < (off ? 12 : 1) && !(r && r.ok); i++) {
      if (off) await new Promise((ok) => setTimeout(ok, 100));
      r = await P.sendToPage({ sfccLabs: 1, id: id, type: "open" });
    }
    opening = false;
    if (r && r.ok) { P.leave(); return; }
    if (off) toggle(id, false);
    P.toast(P.NO_PAGE);
  }

  // about: what it's for. keys: its shortcuts. open: it opens on the page, and
  // what the button says. more(c): its options, shown while it's on.
  // icon, short, hint: its button or switch on the first screen.
  const TOOLS = {
    search: {
      about: "Finds screens, site preferences, promotions, coupons, products and more. Type “new promotion” to start one. Ctrl+K takes the place of BM's app launcher.",
      keys: [["Ctrl K", "Open the search"], ["Tab", "Search one kind, like attributes"], ["Ctrl D", "Keep a result as a favourite"]],
      open: "Open the search", more: searchOptions
    },
    fields: {
      about: "A search box at the top of long forms: products, categories, content, customers, site preferences, Page Designer components. Tick the fields you need and save them under a name, like a ticket number. Other fields are only hidden from view.",
      keys: [["Alt Shift F", "Jump to the box"]], icon: "i-field", hint: "In long forms"
    },
    logs: {
      about: "The errors from all log files in one list, new ones first. Each job with its last run, its log, and the Impex files that changed while it ran. It only reads.",
      keys: [["Ctrl J", "Open the logs"]], open: "Open the logs", icon: "i-logs", short: "Logs"
    },
    images: {
      about: "All online products of the site you're on, as pictures. Find the ones with no image or a missing file, and download images of one product or all. Open a product to crop, replace, add or reorder its images, or drop new ones for many products into the image pool. Nothing changes in BM until you press Save there.",
      open: "Open product images", icon: "i-image", short: "Images"
    },
    export: {
      about: "Metadata: tick attributes or whole object types and download them as one XML file, with the groups they're in. Orders: the Orders list has a button that exports the whole list, the orders you ticked, or the one you have open. The orders stay as they are.",
      open: "Open metadata export", icon: "i-export", short: "Export"
    },
    clocks: { about: "Click the instance name in BM's header for every time zone and a converter. Date fields and lists have your time under them.", more: clockOptions, icon: "i-clock", hint: "Dates in your time" },
    tabs: { about: "Browser tabs say which screen they're on, instead of “Business Manager” on every one.", more: tabOptions, icon: "i-tab", hint: "Named by screen" },
    preview: { about: "Text boxes that hold HTML, such as a content asset's body, get a Preview button. It uses the site's own stylesheet and images. Text boxes with JSON are checked too.", icon: "i-code", hint: "HTML as shoppers see it" },
    privacy: { about: "Blurs customer data on the page while you share your screen or take a screenshot.", keys: [["Alt Shift B", "Turn the blur on or off"]], more: privacyOptions, icon: "i-hide", hint: "Hide customer data" }
  };
  const keyText = (k) => MAC ? k.replace("Ctrl", "⌘").replace("Alt", "⌥").replace("Shift", "⇧") : k;

  /* ---------- the list ---------- */
  const isOn = (id) => !!(P.settings.labs && P.settings.labs[id]);
  function toggle(id, on) {
    // Whoever switches this on is about to share their screen: blur at once.
    if (id === "privacy" && on) setState({ privacy: true, peekUntil: 0 });
    P.settings.labs = Object.assign({}, P.settings.labs, { [id]: on });
    P.save(); render(); redraw();
  }
  function switchFor(x, describedBy) {
    const sw = h("input", { type: "checkbox", role: "switch", "aria-label": x.name, "data-key": "switch:" + x.id });
    if (describedBy) sw.setAttribute("aria-describedby", describedBy);
    sw.checked = isOn(x.id);
    sw.addEventListener("change", () => toggle(x.id, sw.checked));
    return h("label", { class: "switch" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })]);
  }
  // The blur can be paused while its tool is on. The list has to say so.
  function subOf(x, on) {
    if (x.id !== "privacy" || !on) return x.sub;
    const keys = keyText("Alt Shift B").split(" ").join(MAC ? "" : "+");
    return labsState.privacy ? "Blurring now. " + keys + " pauses it" : "Paused, nothing is blurred. " + keys + " starts it";
  }
  function toolRow(x) {
    const on = isOn(x.id), id = "tool-sub-" + x.id, sub = subOf(x, on);
    const go = h("button", { type: "button", class: "tool-go", "data-key": "tool:" + x.id }, [
      h("span", { class: "row-title" }, [x.name, P.icon("i-next")]),
      h("span", { class: "row-sub", id: id, text: sub, title: sub })]);
    go.addEventListener("click", () => P.openPage("tool", x.id));
    return h("div", { class: "row" }, [go, switchFor(x, id)]);
  }
  P.pages.tools = {
    title: () => "All tools",
    draw({ body }) {
      body.append(...L.TOOL_GROUPS.map((g) => h("div", { class: "tool-group" },
        [h("div", { class: "head" }, [h("h2", { text: g.name })])].concat(L.EXPERIMENTS.filter((x) => x.group === g.id).map(toolRow)))));
    }
  };

  /* ---------- the first screen ---------- */
  // What you starred or opened in the search. The page has the list: it knows
  // the site you're on and what's in your menu.
  let items = [];
  function load() {
    items = [];
    if (!P.settings.enabled || !P.cfg() || !isOn("search")) return Promise.resolve();
    const asked = P.sendToPage({ sfccLabs: 1, id: "search", type: "recent" }).then((r) => { items = (r && r.ok && r.items) || []; });
    return Promise.race([asked, new Promise((ok) => setTimeout(ok, 200))]);
  }
  function recentRow(it) {
    const b = h("button", { type: "button", class: "recent-row", title: it.s ? it.t + ", " + it.s : it.t, "data-key": "item:" + it.k + ":" + it.id }, [
      h("span", { class: "recent-name", text: it.t }), it.fav && P.icon("i-star"), h("span", { class: "recent-kind", text: it.one })]);
    b.addEventListener("click", async () => {
      const r = await P.sendToPage({ sfccLabs: 1, id: "search", type: "go", item: { k: it.k, id: it.id, g: it.g, site: it.site } });
      if (!r || !r.ok) { P.toast(P.NO_PAGE); return; }
      if (r.url) chrome.tabs.create({ url: r.url });
      P.leave();
    });
    return b;
  }
  function opener(x) {
    const t = TOOLS[x.id], b = h("button", { type: "button", class: "opener", title: t.open, "aria-label": t.open, "data-key": "open:" + x.id }, [P.icon(t.icon), h("span", { text: t.short })]);
    b.addEventListener("click", () => openTool(x.id));
    return b;
  }
  // A switch the size of a button. options: opens that tool's page.
  function tile(o) {
    const b = h("button", { type: "button", class: "tile-go", role: "switch", "aria-checked": o.on ? "true" : "false", title: o.title, "data-key": "tile:" + o.id }, [
      h("span", { class: "tile-icon" }, [P.icon(o.icon)]),
      h("span", { class: "tile-text" }, [h("span", { class: "tile-name", text: o.name }), h("span", { class: "tile-sub", text: o.sub })])]);
    b.addEventListener("click", () => { o.flip(!o.on); });
    let more = null;
    if (o.options) {
      more = h("button", { type: "button", class: "tile-more", title: o.name + ": options", "aria-label": o.name + ": options", "data-key": "opts:" + o.id }, [P.icon("i-next")]);
      more.addEventListener("click", () => P.openPage("tool", o.id));
    }
    return h("div", { class: "tile" + (o.on ? " on" : "") }, [b, more]);
  }
  const darkTile = () => {
    const c = P.cfg(), auto = !!c && !c.original && c.theme.mode === "auto";
    return { id: "dark", name: "Dark mode", icon: "i-moon", on: P.theme.isDark(), sub: auto ? "Follows your system" : "On this BM", title: "Dark mode for this Business Manager", flip: P.theme.setDark };
  };
  // The blur's switch says whether something is blurred now, not whether the
  // tool is ready: people share their screen on the strength of it.
  const toolTile = (x) => {
    const t = TOOLS[x.id], blur = x.id === "privacy", on = isOn(x.id) && (!blur || !!labsState.privacy);
    return { id: x.id, name: x.name, icon: t.icon, on: on, sub: blur && on ? "Blurring now" : t.hint, title: x.sub, options: !!t.more,
      flip: (next) => { if (blur && !next) setState({ privacy: false, peekUntil: 0 }); else toggle(x.id, next); render(); } };
  };
  function render() {
    if (!P.settings || !P.cfg()) return;
    const had = $("panel-tools").contains(document.activeElement) ? document.activeElement.dataset.key : "";
    show("searchBtn", isOn("search"));
    show("recentBox", isOn("search") && items.length > 0);
    $("recent").replaceChildren(...items.map(recentRow));
    const rest = L.EXPERIMENTS.filter((x) => x.id !== "search");
    $("openers").replaceChildren(...rest.filter((x) => TOOLS[x.id].open).map(opener));
    const switches = rest.filter((x) => !TOOLS[x.id].open).sort((a, b) => (b.id === "privacy") - (a.id === "privacy")).map(toolTile);
    switches.splice(1, 0, darkTile());
    $("tiles").replaceChildren(...switches.map(tile));
    if (had) P.focusKey(had);
  }

  /* ---------- one tool's page ---------- */
  const tool = (id) => L.EXPERIMENTS.find((x) => x.id === id);
  P.pages.tool = {
    title: (id) => tool(id).name,
    closed: () => { privacySwitch = null; },
    draw({ body, slot }, id) {
      const t = TOOLS[id], on = !!P.settings.labs[id], c = P.cfg();
      privacySwitch = null;
      slot.append(switchFor(tool(id)));
      let go = null;
      if (on && t.open) {
        go = h("button", { type: "button", class: "btn primary", text: t.open });
        go.addEventListener("click", () => openTool(id));
      }
      const keys = t.keys && h("dl", { class: "keys" }, [].concat(...t.keys.map(([k, what]) =>
        [h("dt", {}, keyText(k).split(" ").map((x) => h("kbd", { text: x }))), h("dd", { text: what })])));
      body.append(h("div", { class: "tool" }, [h("p", { class: "lab-hint", text: t.about }), keys, go && h("div", {}, [go])]
        .concat(on && c && t.more ? t.more(c) : []).filter(Boolean)));
    }
  };

  /* ---------- When BM changes ----------
     The places in BM's pages our tools depend on (lib.js, BM_PARTS): how many
     are on the open screen, and a selector of your own for each. */
  const PARTS = "sfccThemerParts";
  let parts = {}, packParts = {};
  function readParts() {
    try {
      chrome.storage.local.get([PARTS, "sfccThemerPack"], (r) => {
        parts = ENGINE.normalizeParts(r && r[PARTS]);
        const p = ENGINE.normalizePack(r && r.sfccThemerPack);
        packParts = p ? p.parts : {};
        drawParts();
      });
    } catch (e) {}
  }
  function saveParts(next) {
    parts = ENGINE.normalizeParts(next);
    try { chrome.storage.local.set({ [PARTS]: parts }, () => setTimeout(drawParts, 150)); } catch (e) {}
  }
  function drawParts() {
    const list = $("partsList");
    if (!list) return;
    const usePack = P.settings && P.settings.rulePack;
    list.replaceChildren(...L.BM_PARTS.map((p) => {
      const base = (usePack && packParts[p.id]) || p.s, mine = parts[p.id];
      const found = h("span", { class: "part-n", role: "status" });
      const input = h("input", { type: "text", class: "text-input", spellcheck: "false", autocomplete: "off", "aria-label": "Selector for " + p.name });
      input.value = mine || base;
      const msg = h("div", { class: "form-msg", role: "status" });
      const keep = () => {
        const v = input.value.trim();
        if (v === (mine || base)) return;
        const next = Object.assign({}, parts);
        if (!v || v === base) delete next[p.id];
        else {
          let ok = !!ENGINE.safeSelector(v);
          if (ok) try { document.createDocumentFragment().querySelector(v); } catch (e) { ok = false; }
          if (!ok) { msg.textContent = "Not a CSS selector we can use."; msg.className = "form-msg err"; return; }
          next[p.id] = v;
        }
        saveParts(next);
      };
      input.addEventListener("change", keep);
      const reset = mine ? h("button", { type: "button", class: "icon-btn", title: "Back to the original", "aria-label": "Reset " + p.name }, [P.icon("i-undo")]) : null;
      if (reset) reset.addEventListener("click", () => { const next = Object.assign({}, parts); delete next[p.id]; saveParts(next); });
      const el = h("div", { class: "part" + (mine ? " mine" : "") }, [
        h("div", { class: "part-head" }, [h("span", { class: "part-name", text: p.name }), found]),
        h("div", { class: "part-edit" }, [input, reset].filter(Boolean)), msg]);
      el.show = (n) => {
        // Only what every screen has can be called missing.
        const gone = !n && p.on === "any screen";
        found.textContent = n > 0 ? n + " here" : gone ? "Not found" : "None here";
        found.title = n > 0 ? "" : "Look for it on " + p.on;
        found.className = "part-n" + (n > 0 ? " ok" : gone ? " err" : "");
      };
      el.dataset.part = p.id;
      return el;
    }));
    show("subFoot", !!Object.keys(parts).length);
    try {
      chrome.tabs.sendMessage(P.tabId, { sfccLabs: 1, id: "parts" }, { frameId: 0 }, (r) => {
        void chrome.runtime.lastError;
        if (r && r.ok) for (const el of list.children) el.show(r.found[el.dataset.part]);
      });
    } catch (e) {}
  }
  P.pages.parts = {
    title: () => "When BM changes",
    draw({ body, foot }) {
      body.append(h("p", { class: "lab-hint", text: "Our tools look for these things in BM's pages. If a Salesforce release moves one, a tool stops working. Open that screen, then type the new CSS selector here. No need to wait for us." }),
        h("div", { class: "parts", id: "partsList" }));
      const share = h("button", { type: "button", class: "btn primary", text: "Share my changes", title: "Opens a GitHub issue with your changes filled in. No host, site or page text." });
      share.addEventListener("click", () => {
        const text = "BM moved something, and this fixes it for me (SFCC BM Companion " + P.appVersion() + "):\n\n```json\n" +
          JSON.stringify({ parts }, null, 2) + "\n```\n\nWhat stopped working, and on which screen:\n";
        chrome.tabs.create({ url: P.NEW_ISSUE_URL + "?title=" + encodeURIComponent("BM changed: new selectors") + "&body=" + encodeURIComponent(text) });
      });
      const reset = h("button", { type: "button", class: "btn", text: "Reset all" });
      reset.addEventListener("click", () => {
        const was = parts;
        saveParts({});
        P.toast("Back to the originals", () => saveParts(was));
      });
      foot.append(share, reset);
      readParts();
    }
  };

  function wire() {
    $("searchKey").textContent = keyText("Ctrl K");
    $("searchBtn").addEventListener("click", () => openTool("search"));
    $("allToolsBtn").addEventListener("click", () => P.openPage("tools"));
    $("partsBtn").addEventListener("click", () => P.openPage("parts"));
  }

  P.tools = { load, render, wire };
})();

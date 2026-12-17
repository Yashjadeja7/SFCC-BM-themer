/* SFCC BM Themer — popup, Labs tab: switch experiments on and off, and set
   this BM's options (environment, name, time zones, privacy blur). */
(function () {
  "use strict";
  const P = window.SFCCPOPUP, L = window.SFCCLABS, ENGINE = window.SFCCTHEMER;
  if (!P || !L) return;
  const $ = (id) => document.getElementById(id);
  const h = P.h;

  let labsState = {};
  try {
    chrome.storage.local.get("sfccThemerLabs", (r) => { labsState = (r && r.sfccThemerLabs) || {}; render(); });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch.sfccThemerLabs) { labsState = ch.sfccThemerLabs.newValue || {}; renderPrivacy(); }
    });
  } catch (e) {}
  function setState(patch) {
    labsState = Object.assign({}, labsState, patch);
    try { chrome.storage.local.set({ sfccThemerLabs: labsState }); } catch (e) {}
  }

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
  function optRow(labelText, control, hint) {
    const id = "lab-" + Math.random().toString(36).slice(2, 8);
    control.id = id;
    return h("div", { class: "lab-opt" }, [
      h("label", { class: "lab-opt-label", for: id, text: labelText }), control,
      hint ? h("div", { class: "lab-hint", text: hint }) : null
    ]);
  }

  /* ---------- per experiment options ---------- */
  function envOptions(c) {
    const detected = L.detectEnv(P.host);
    const sel = h("select", { class: "lab-select" });
    const autoText = "Auto" + (detected ? " · " + L.ENVS[detected].name : " · can't tell from the host");
    [["auto", autoText]].concat(Object.keys(L.ENVS).map((k) => [k, L.ENVS[k].name])).forEach(([v, t]) => {
      const o = h("option", { value: v, text: t }); if ((c.env || "auto") === v) o.selected = true; sel.appendChild(o);
    });
    sel.addEventListener("change", () => { c.env = sel.value; P.save(); P.renderDomainList(); });
    const name = h("input", { type: "text", class: "text-input", maxlength: "40", placeholder: "e.g. ACME EU", spellcheck: "false", autocomplete: "off" });
    name.value = c.label || "";
    name.addEventListener("input", () => { c.label = name.value.replace(/[\u0000-\u001f]/g, "").slice(0, 40); P.save(); P.renderDomainList(); });
    return [optRow("This Business Manager is", sel), optRow("Short name", name, "Shown in the tab title and the Domains list.")];
  }

  function clockOptions(c) {
    c.tz = c.tz || { instance: "", sites: [] };
    const inst = zoneSelect(c.tz.instance, "Instance time zone", "Not set (jobs use it)");
    inst.addEventListener("change", () => { c.tz.instance = inst.value; P.save(); });
    const list = h("div", { class: "lab-sites" });
    const draw = () => {
      list.replaceChildren();
      c.tz.sites.forEach((s, i) => {
        const x = h("button", { type: "button", class: "icon-btn danger", title: "Remove " + s.name, "aria-label": "Remove site " + s.name }, [P.icon("i-x")]);
        x.addEventListener("click", () => { c.tz.sites.splice(i, 1); P.save(); draw(); });
        list.appendChild(h("div", { class: "lab-site" }, [
          h("span", { class: "lab-site-name", text: s.name }),
          h("span", { class: "lab-site-tz", text: L.zoneName(s.tz) + " · " + L.offsetText(L.offsetMin(s.tz, Date.now())) }), x
        ]));
      });
    };
    draw();
    const nm = h("input", { type: "text", class: "text-input", maxlength: "40", placeholder: "Site, e.g. RefArch", "aria-label": "Site name", spellcheck: "false" });
    const tz = zoneSelect("", "Site time zone", "Time zone…");
    const add = h("button", { type: "button", class: "icon-btn boxed", title: "Add site", "aria-label": "Add site" }, [P.icon("i-plus")]);
    const msg = h("div", { class: "form-msg", role: "status" });
    add.addEventListener("click", () => {
      const n = nm.value.trim();
      if (!n || !tz.value) { msg.textContent = "Type a site name and pick its time zone."; msg.className = "form-msg err"; return; }
      if (c.tz.sites.some((s) => s.name.toLowerCase() === n.toLowerCase())) { msg.textContent = n + " is already there."; msg.className = "form-msg err"; return; }
      c.tz.sites.push({ name: n.slice(0, 40), tz: tz.value });
      P.save(); nm.value = ""; tz.value = ""; msg.textContent = ""; draw();
    });
    return [
      optRow("Instance time zone", inst),
      h("div", { class: "lab-opt" }, [h("span", { class: "lab-opt-label", text: "Site time zones" }), list,
        h("div", { class: "lab-add" }, [nm, tz, add]), msg,
        h("div", { class: "lab-hint", text: "Or open Global Preferences or a site's settings in BM: the clock offers to save the zone it sees there." })])
    ];
  }

  let privacySwitch = null;
  function privacyOptions() {
    const sw = h("input", { type: "checkbox", role: "switch", id: "labPrivacyNow" });
    sw.checked = !!labsState.privacy;
    sw.addEventListener("change", () => setState({ privacy: sw.checked }));
    privacySwitch = sw;
    return [h("div", { class: "lab-opt lab-inline" }, [
      h("label", { class: "lab-opt-label", for: "labPrivacyNow", text: "Blur now, on every BM" }),
      h("label", { class: "switch small" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])
    ]), h("div", { class: "lab-hint", text: "Shortcut Alt+Shift+B (change it in chrome://extensions/shortcuts). The chip on the page peeks for 5 seconds." })];
  }
  function renderPrivacy() { if (privacySwitch) privacySwitch.checked = !!labsState.privacy; }

  const OPTIONS = {
    env: envOptions,
    clocks: clockOptions,
    privacy: privacyOptions,
    safety: () => [h("div", { class: "lab-hint", text: "Production only: Delete, Replicate, Activate, Run, Invalidate and similar buttons ask once more. Everywhere: a warning before leaving a form you changed, and a timer before BM's 15-minute logout." })],
    preview: () => [h("div", { class: "lab-hint", text: "A Preview button appears on text boxes that hold HTML or JSON. Nothing runs: scripts are off and images load only when you ask." })],
    calm: () => [h("div", { class: "lab-hint", text: "In the Fix tab, Pick an element and choose Hide. Hidden parts come back with Show hidden at the bottom of the page." })]
  };

  /* ---------- the list ---------- */
  function render() {
    const s = P.settings, list = $("labsList");
    if (!s || !list) return;
    const c = P.cfg();
    const n = Object.keys(s.labs || {}).length;
    $("labsCount").textContent = String(n);
    $("labsCount").classList.toggle("hidden", !n);
    const focusedId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.lab : null;
    list.replaceChildren();
    privacySwitch = null;
    L.EXPERIMENTS.forEach((x) => {
      const on = !!(s.labs && s.labs[x.id]);
      const id = "lab-on-" + x.id;
      const sw = h("input", { type: "checkbox", id: id, role: "switch", "data-lab": x.id, "aria-describedby": id + "-sub" });
      sw.checked = on;
      sw.addEventListener("change", () => {
        s.labs = Object.assign({}, s.labs);
        if (sw.checked) s.labs[x.id] = true; else delete s.labs[x.id];
        P.save(); render();
      });
      const row = h("div", { class: "lab" + (on ? " on" : "") }, [
        h("div", { class: "list-row" }, [
          h("div", { class: "lr-main" }, [
            h("label", { for: id, class: "lr-title", text: x.name }),
            h("span", { class: "lr-sub", id: id + "-sub", text: x.sub, title: x.sub })
          ]),
          h("label", { class: "switch small" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])
        ])
      ]);
      if (on && c && OPTIONS[x.id]) row.appendChild(h("div", { class: "lab-opts" }, OPTIONS[x.id](c)));
      list.appendChild(row);
    });
    if (focusedId) { const b = list.querySelector('[data-lab="' + focusedId + '"]'); if (b) b.focus(); }
  }

  window.SFCCPOPUP_LABS = { render };
})();

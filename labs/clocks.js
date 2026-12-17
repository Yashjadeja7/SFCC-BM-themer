/* Labs › Clocks: BM shows times without saying which zone they're in.
   Promotions, campaigns and Page Designer use the SITE time zone, jobs the
   INSTANCE time zone, logs GMT (see docs/bm-notes.md). This puts a clock
   chip in the corner (the current site's time), a panel with every zone and a
   converter that warns about daylight-saving gaps and overlaps, and a hint on
   BM dates that converts them to your time. When a page shows a time-zone
   dropdown (Global Preferences, a site's settings), it offers to save that
   zone; it never saves on its own. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  const CSS = `
    .ck-chip svg { width: 14px; height: 14px; flex: none; }
    .ck-chip .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--acc); }
    .ck-panel h2 small { font-weight: 400; color: var(--mut); }
    .ck-rows { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
    .ck-row { display: grid; grid-template-columns: 1fr auto 52px; align-items: center; gap: 8px; padding: 6px 10px; }
    .ck-row + .ck-row { border-top: 1px solid var(--line); }
    .ck-row.here { background: var(--bg2); }
    .ck-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
    .ck-name small, .ck-time small { display: block; font-weight: 400; font-size: 11px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; }
    .ck-time { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .ck-diff { text-align: right; color: var(--mut); font-size: 11.5px; font-variant-numeric: tabular-nums; }
    .ck-sec { margin-top: 12px; }
    .ck-h { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--mut); margin-bottom: 6px; }
    .ck-conv { display: flex; gap: 6px; }
    .ck-conv input { flex: 1; min-width: 0; }
    .ck-conv select { max-width: 45%; }
    .ck-out { margin-top: 6px; display: flex; flex-direction: column; gap: 2px; font-variant-numeric: tabular-nums; }
    .ck-out div { display: flex; justify-content: space-between; gap: 8px; }
    .ck-out b { font-weight: 600; }
    .ck-warn { margin-top: 6px; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--warn); color: var(--fg); font-size: 12px; }
    .ck-learn { padding: 8px; border: 1px solid var(--acc); border-radius: 8px; }
    .ck-learn .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; align-items: center; }
    .ck-learn input { width: 110px; }
    .ck-foot { margin-top: 12px; font-size: 11px; }
    .ck-tip { position: fixed; pointer-events: none; max-width: 320px; background: var(--bg); color: var(--fg); border: 1px solid var(--line);
      border-radius: 8px; box-shadow: var(--shadow); padding: 6px 9px; font-size: 12px; line-height: 1.45; }
    .ck-tip b { font-weight: 600; }
    .ck-tip .w { color: var(--warn); }
  `;
  const CLOCK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.4 1.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const HERE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } })();
  const isJobPage = () => /job|schedul/i.test(location.pathname);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  L.register({
    id: "clocks",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      const u = ctx.ui;
      const style = u.css(CSS);
      let tz = ctx.dcfg.tz || { instance: "", sites: [] };
      let pinned = null;   // site chosen in the panel for this tab
      try { pinned = sessionStorage.getItem("sfccThemer.clockSite"); } catch (e) {}
      let found = null;    // { tz, kind, name } from a time-zone dropdown on this page
      let dismissed = {};

      /* ---------- zones ---------- */
      function currentSite() {
        const sites = tz.sites;
        if (!sites.length) return null;
        if (pinned) { const p = sites.find((s) => s.name === pinned); if (p) return p; }
        // A site selector in BM's header whose selected text matches a saved site.
        const texts = [];
        document.querySelectorAll(".slds-global-header select, table.top_bar select, header select").forEach((s) => {
          const o = s.options && s.options[s.selectedIndex]; if (o) texts.push(o.textContent.trim().toLowerCase(), String(o.value).toLowerCase());
        });
        const bar = document.querySelector(".slds-global-header, table.top_bar");
        const barText = bar ? " " + bar.textContent.toLowerCase().replace(/\s+/g, " ") + " " : "";
        return sites.find((s) => texts.indexOf(s.name.toLowerCase()) >= 0) ||
          sites.find((s) => barText.indexOf(" " + s.name.toLowerCase() + " ") >= 0) || sites[0];
      }
      function zones() {
        const site = currentSite();
        const out = [];
        tz.sites.forEach((s) => out.push({ key: "site:" + s.name, name: s.name, sub: L.zoneName(s.tz) + (s === site ? " · this site" : " · site"), tz: s.tz, here: s === site }));
        if (tz.instance) out.push({ key: "instance", name: "Instance", sub: L.zoneName(tz.instance) + " · jobs", tz: tz.instance });
        out.push({ key: "you", name: "You", sub: L.zoneName(HERE), tz: HERE });
        if (!out.some((z) => /^(Etc\/)?UTC$/.test(z.tz))) out.push({ key: "utc", name: "UTC", sub: "logs, APIs", tz: "UTC" });
        return out;
      }
      // The zone BM's dates on this page are in.
      function pageZone() {
        if (isJobPage()) return tz.instance ? { name: "instance", tz: tz.instance } : null;
        const s = currentSite();
        return s ? { name: s.name, tz: s.tz } : null;
      }

      /* ---------- chip ---------- */
      const chip = el("button", "chip ck-chip");
      chip.type = "button";
      chip.setAttribute("aria-haspopup", "dialog");
      chip.setAttribute("aria-expanded", "false");
      u.dock.appendChild(chip);
      function drawChip() {
        const now = Date.now(), z = pageZone() || (tz.instance ? { name: "Instance", tz: tz.instance } : null);
        chip.innerHTML = CLOCK_SVG;
        if (z) {
          chip.appendChild(el("span", "k", z.name));
          chip.appendChild(el("span", "", L.fmt(now, z.tz, "time")));
          chip.title = z.name + " (" + L.zoneName(z.tz) + ") " + L.fmt(now, z.tz, "full") + " · You " + L.fmt(now, HERE, "time");
        } else {
          chip.appendChild(el("span", "", "Time zones"));
          chip.title = "Clocks: set this BM's time zones";
        }
        if (found && !dismissed[found.tz + found.kind]) chip.appendChild(el("span", "dot"));
        chip.setAttribute("aria-label", "Clocks. " + chip.title);
      }
      chip.addEventListener("click", () => (panel ? closePanel() : openPanel()));

      /* ---------- panel ---------- */
      let panel = null, convIn = null, convZone = null;
      function openPanel() {
        panel = el("div", "panel ck-panel");
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "Clocks");
        u.layer.appendChild(panel);
        chip.setAttribute("aria-expanded", "true");
        drawPanel(true);
        const f = panel.querySelector("input, select, button.x"); if (f) f.focus();
      }
      function closePanel(refocus) {
        if (!panel) return;
        panel.remove(); panel = null; convIn = convZone = null;
        chip.setAttribute("aria-expanded", "false");
        if (refocus !== false) chip.focus();
      }
      function zoneRows(list, now) {
        const rows = el("div", "ck-rows");
        list.forEach((z) => {
          const r = el("div", "ck-row" + (z.here ? " here" : ""));
          const n = el("div", "ck-name", z.name); n.appendChild(el("small", "", z.sub));
          const t = el("div", "ck-time", L.fmt(now, z.tz, "time"));
          const dd = L.dayDelta(now, z.tz, HERE);
          t.appendChild(el("small", "", L.fmt(now, z.tz, "day") + (dd > 0 ? " · tomorrow" : dd < 0 ? " · yesterday" : "")));
          const diff = L.offsetMin(z.tz, now) - L.offsetMin(HERE, now);
          r.append(n, t, el("div", "ck-diff", z.key === "you" ? "" : L.diffText(diff)));
          r.title = z.tz + " · " + L.offsetText(L.offsetMin(z.tz, now));
          rows.appendChild(r);
        });
        return rows;
      }
      function drawPanel(first) {
        if (!panel) return;
        const keepConv = convIn ? { v: convIn.value, z: convZone.value } : null;
        const now = Date.now(), list = zones();
        panel.replaceChildren();
        const head = el("h2", "", "Clocks ");
        const x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Close");
        x.addEventListener("click", () => closePanel());
        head.appendChild(x);
        panel.appendChild(head);
        panel.appendChild(zoneRows(list, now));

        if (tz.sites.length > 1) {
          const sec = el("div", "ck-sec"), sel = document.createElement("select");
          sel.setAttribute("aria-label", "Site this tab works on");
          [["", "Site: from BM's header"]].concat(tz.sites.map((s) => [s.name, "Site: " + s.name])).forEach(([v, t]) => {
            const o = el("option", "", t); o.value = v; if ((pinned || "") === v) o.selected = true; sel.appendChild(o);
          });
          sel.addEventListener("change", () => {
            pinned = sel.value || null;
            try { if (pinned) sessionStorage.setItem("sfccThemer.clockSite", pinned); else sessionStorage.removeItem("sfccThemer.clockSite"); } catch (e) {}
            drawChip(); drawPanel();
          });
          sec.appendChild(sel);
          panel.appendChild(sec);
        }

        // Converter
        const conv = el("div", "ck-sec");
        conv.appendChild(el("div", "ck-h", "Convert a time"));
        const row = el("div", "ck-conv");
        convIn = document.createElement("input"); convIn.type = "datetime-local"; convIn.setAttribute("aria-label", "Date and time");
        convZone = document.createElement("select"); convZone.setAttribute("aria-label", "In which time zone");
        list.forEach((z) => { const o = el("option", "", "in " + z.name); o.value = z.tz; convZone.appendChild(o); });
        const pz = pageZone();
        convZone.value = keepConv ? keepConv.z : (pz ? pz.tz : list[0].tz);
        if (convZone.selectedIndex < 0) convZone.selectedIndex = 0;
        const w = L.wallOf(now, convZone.value);
        const pad = (n) => String(n).padStart(2, "0");
        convIn.value = keepConv ? keepConv.v : `${w.y}-${pad(w.mo)}-${pad(w.d)}T${pad(w.h)}:${pad(w.mi)}`;
        row.append(convIn, convZone);
        conv.appendChild(row);
        const out = el("div", "ck-out");
        conv.appendChild(out);
        const warn = el("div", "ck-warn"); warn.hidden = true; conv.appendChild(warn);
        const run = () => {
          out.replaceChildren(); warn.hidden = true;
          const p = L.parseDateText(convIn.value);
          if (!p) return;
          const from = list.find((z) => z.tz === convZone.value) || list[0];
          const r = L.wallToUtc(p, from.tz);
          list.forEach((z) => {
            if (z.tz === from.tz && z.key === from.key) return;
            const d = el("div"); d.append(el("span", "", z.name), el("b", "", L.fmt(r.ms, z.tz, "full")));
            out.appendChild(d);
          });
          if (r.status === "gap") { warn.hidden = false; warn.textContent = convIn.value.slice(11) + " doesn't exist in " + from.name + " that day: the clocks jump forward. Pick another time."; }
          if (r.status === "overlap") { warn.hidden = false; warn.textContent = "Happens twice in " + from.name + " (the clocks go back). The first one is shown; the second is " + L.fmt(r.later, HERE, "full") + " your time."; }
        };
        convIn.addEventListener("input", run); convZone.addEventListener("change", run);
        run();
        panel.appendChild(conv);

        // Clock changes in the next 3 weeks
        const soon = [];
        const seenTz = {};
        list.forEach((z) => {
          if (seenTz[z.tz]) return; seenTz[z.tz] = 1;
          L.transitions(z.tz, now, 21).forEach((t) => soon.push({ z, t }));
        });
        if (soon.length) {
          const sec = el("div", "ck-sec");
          sec.appendChild(el("div", "ck-h", "Clocks change soon"));
          soon.slice(0, 4).forEach(({ z, t }) => {
            const step = t.to - t.from;
            sec.appendChild(el("div", "", z.name + " (" + L.zoneName(z.tz) + "): " + (step > 0 ? "forward " : "back ") + Math.abs(step / 60) + " h on " + L.fmt(t.at, z.tz, "full")));
          });
          panel.appendChild(sec);
        }

        // A time-zone dropdown on this page
        if (found) panel.appendChild(learnBox());

        if (!tz.sites.length && !tz.instance) {
          panel.appendChild(el("div", "ck-sec mut", "Add this BM's time zones in the extension's Labs tab, or open Global Preferences or a site's settings here and save the zone it shows."));
        }
        const foot = el("div", "ck-foot mut", "Site zone: promotions, campaigns, Page Designer. Instance zone: jobs. Logs and APIs: UTC.");
        panel.appendChild(foot);
        if (first) panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closePanel(); } });
      }

      /* ---------- learn a zone from the page ---------- */
      function scanForZone() {
        let best = null;
        document.querySelectorAll("select").forEach((s) => {
          if (best || s.options.length < 20) return;
          let ok = 0; const n = Math.min(s.options.length, 40);
          for (let i = 0; i < n; i++) if (L.zoneValid(s.options[i].value)) ok++;
          if (ok / n < 0.6) return;
          const v = s.value;
          if (!L.zoneValid(v)) return;
          const hint = (s.name + " " + s.id + " " + document.title).toLowerCase();
          const kind = /instance|global/.test(hint) ? "instance" : "site";
          let name = "";
          if (kind === "site") {
            const q = new URLSearchParams(location.search);
            name = q.get("SiteID") || q.get("ChannelID") || q.get("siteId") || "";
            if (!name) { const m = /\bsite\s+([\w.-]{2,40})/i.exec(document.title); if (m) name = m[1]; }
            if (!name) { const cs = currentSite(); name = cs ? cs.name : ""; }
          }
          best = { tz: v, kind, name, sel: s };
        });
        const known = best && (best.kind === "instance" ? tz.instance === best.tz : tz.sites.some((x) => x.name.toLowerCase() === best.name.toLowerCase() && x.tz === best.tz));
        const next = best && !known ? best : null;
        const changed = (next && next.tz + next.kind + next.name) !== (found && found.tz + found.kind + found.name);
        found = next;
        if (changed) { drawChip(); if (panel) drawPanel(); }
        if (best && best.sel && !best.sel.__sfccWatch) {
          best.sel.__sfccWatch = true;
          best.sel.addEventListener("change", () => setTimeout(scanForZone, 0), { signal });
        }
      }
      function learnBox() {
        const box = el("div", "ck-sec ck-learn");
        box.appendChild(el("div", "", "This page sets a time zone: " + found.tz.replace(/_/g, " ") + "."));
        const acts = el("div", "acts");
        const save = (patch, what) => {
          ctx.saveDomain({ tz: patch });
          tz = patch; found = null; drawChip(); drawPanel();
          announce("Saved " + what);
        };
        const instBtn = el("button", "btn" + (found.kind === "instance" ? " primary" : ""), "Save as instance zone");
        instBtn.type = "button";
        instBtn.addEventListener("click", () => save({ instance: found.tz, sites: tz.sites.slice() }, "the instance time zone"));
        const nm = document.createElement("input"); nm.type = "text"; nm.value = found.name; nm.placeholder = "Site"; nm.setAttribute("aria-label", "Site name");
        const siteBtn = el("button", "btn" + (found.kind === "site" ? " primary" : ""), "Save for site");
        siteBtn.type = "button";
        siteBtn.addEventListener("click", () => {
          const n = nm.value.trim().slice(0, 40); if (!n) { nm.focus(); return; }
          const sites = tz.sites.filter((x) => x.name.toLowerCase() !== n.toLowerCase());
          sites.push({ name: n, tz: found.tz });
          save({ instance: tz.instance, sites: sites.slice(0, 20) }, n + "'s time zone");
        });
        const no = el("button", "btn", "Not now"); no.type = "button";
        no.addEventListener("click", () => { dismissed[found.tz + found.kind] = 1; found = null; drawChip(); drawPanel(); });
        if (found.kind === "site") acts.append(nm, siteBtn, instBtn, no); else acts.append(instBtn, nm, siteBtn, no);
        box.appendChild(acts);
        return box;
      }
      let live = null;
      function announce(text) {
        if (!live) { live = el("div"); live.setAttribute("role", "status"); live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"; u.layer.appendChild(live); }
        live.textContent = text;
      }

      /* ---------- hints on BM dates ---------- */
      const tip = el("div", "ck-tip"); tip.hidden = true; u.layer.appendChild(tip);
      let tipFor = null;
      function dateAt(target) {
        if (!target || target.nodeType !== 1 || target.localName === "sfcc-labs-ui") return null;
        let text = "";
        if (target.localName === "input") {
          if (target.type === "datetime-local") text = target.value;
          else if (target.type === "text" || target.type === "") {
            text = target.value;
            const next = target.nextElementSibling;
            if (L.parseDateText(text) && !/\d:\d/.test(text) && next && next.localName === "input" && L.parseTimeText(next.value)) text += " " + next.value;
          }
        } else if (target.childElementCount === 0) text = target.textContent;
        else return null;
        const p = L.parseDateText(text.trim());
        return p && p.time ? p : null;
      }
      function showTip(target) {
        const p = dateAt(target), z = p && pageZone();
        if (!p || !z) { hideTip(); return; }
        tipFor = target;
        const r = L.wallToUtc(p, z.tz);
        tip.replaceChildren();
        tip.appendChild(el("div", "", "In " + z.name + " time (" + L.zoneName(z.tz) + ")"));
        const you = el("div"); you.append("You: ", el("b", "", L.fmt(r.ms, HERE, "full"))); tip.appendChild(you);
        if (!/^(Etc\/)?UTC$/.test(z.tz)) { const utc = el("div"); utc.append("UTC: ", el("b", "", L.fmt(r.ms, "UTC", "full"))); tip.appendChild(utc); }
        if (r.status === "gap") tip.appendChild(el("div", "w", "This time doesn't exist that day (clocks jump forward)."));
        if (r.status === "overlap") tip.appendChild(el("div", "w", "This time happens twice that day (clocks go back)."));
        tip.hidden = false;
        const rc = target.getBoundingClientRect();
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = Math.min(Math.max(8, rc.left), innerWidth - tw - 8);
        let top = rc.bottom + 6;
        if (top + th > innerHeight - 8) top = rc.top - th - 6;
        tip.style.left = left + "px"; tip.style.top = Math.max(8, top) + "px";
      }
      function hideTip() { tip.hidden = true; tipFor = null; }
      let hoverTimer = 0;
      document.addEventListener("mouseover", (e) => {
        clearTimeout(hoverTimer);
        const t = e.target;
        if (t === tipFor) return;
        hoverTimer = setTimeout(() => { if (document.activeElement !== tipFor || !tipFor) showTip(t); }, 250);
      }, { passive: true, signal });
      document.addEventListener("focusin", (e) => { if (dateAt(e.target)) showTip(e.target); }, { signal });
      document.addEventListener("focusout", () => hideTip(), { signal });
      document.addEventListener("input", (e) => { if (e.target === tipFor || (tipFor && e.target === tipFor.nextElementSibling)) showTip(tipFor); }, { signal });
      window.addEventListener("scroll", hideTip, { passive: true, capture: true, signal });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !tip.hidden) hideTip(); }, { signal });

      /* ---------- ticking ---------- */
      let timer = 0;
      const tick = () => { drawChip(); if (panel && !panel.contains(u.root.activeElement)) drawPanel(); timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50); };
      tick();
      ctx.ready(() => {
        scanForZone(); drawChip();
        let mt = 0;
        const mo = new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(scanForZone, 400); });
        mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
        signal.addEventListener("abort", () => mo.disconnect(), { once: true });
      });
      document.addEventListener("pointerdown", (e) => { if (panel && e.target !== u.host) closePanel(false); }, { signal });

      return {
        update(c) { ctx = c; tz = c.dcfg.tz || { instance: "", sites: [] }; drawChip(); if (panel && !panel.contains(u.root.activeElement)) drawPanel(); scanForZone(); },
        stop() { clearTimeout(timer); clearTimeout(hoverTimer); chip.remove(); if (panel) panel.remove(); tip.remove(); if (live) live.remove(); style.remove(); },
        ask() { return { ok: true, found: found && { tz: found.tz, kind: found.kind, name: found.name } }; }
      };
    }
  });
})();

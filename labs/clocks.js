/* Tools › Clocks: BM writes times without saying which zone they're in, and
   which zone it is depends on the screen (docs/bm-notes.md): merchant screens
   use the SITE's zone, administration screens the INSTANCE's, orders name it.

   - The instance badge in BM's header ("Development - abcd (CST GMT-06:00)")
     also shows the time there. Clicking it opens a panel with every zone and a
     converter. Without that badge (classic UI) a chip in the corner does it.
   - Pointing at a BM date shows it in your time and in UTC. Date and time
     fields say it in a line below them, where BM's pickers can't collide.
   - Schedules say what they mean now: "Ended 21 days ago", "Ends in 3 days".
     In lists (jobs, orders) the first time in each row says when that was for
     you: "15:15 for you · 4 min ago".

   The zones come from BM itself: the first time, this reads the same two
   settings screens you could open (Instance Time Zone, and the current site
   under Manage Sites) with plain GET requests to that BM, and remembers the
   answer. Without access to them, zones can be set in the popup. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  const DAY = 864e5;
  const WHEN = "data-sfcc-when", NOW = "data-sfcc-now", FIELD = "data-sfcc-field";
  const HERE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } })();

  const pageCSS = (dark) => `
    ${L.part("header.instance")}[${NOW}]{cursor:pointer}
    ${L.part("header.instance")}[${NOW}]::after{content:"\\00a0· " attr(${NOW});font-variant-numeric:tabular-nums}
    [${WHEN}]::after{content:attr(${WHEN});display:block;font-size:11px;font-weight:400;font-style:normal;line-height:1.45;opacity:.75}
    [${WHEN}^="Ended"]::after{opacity:1;color:${dark ? "#f0c070" : "#8a5300"}}
    [${FIELD}]::after{content:attr(${FIELD});display:block;white-space:pre-line;margin:2px 0 6px;font-size:12px;font-weight:400;line-height:1.5;opacity:.8}`;
  const CSS = `
    .ck-chip svg { width: 14px; height: 14px; flex: none; }
    .ck-panel { width: 330px; }
    .ck-rows { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
    .ck-row { display: grid; grid-template-columns: 1fr auto 52px; align-items: center; gap: 8px; padding: 6px 10px; }
    .ck-row + .ck-row { border-top: 1px solid var(--line); }
    .ck-row.here { background: var(--bg2); }
    .ck-name { min-width: 0; font-weight: 600; }
    .ck-name, .ck-name small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ck-name small, .ck-time small { display: block; font-weight: 400; font-size: 11px; color: var(--mut); }
    .ck-time { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .ck-diff { text-align: right; color: var(--mut); font-size: 11.5px; font-variant-numeric: tabular-nums; }
    .ck-sec { margin-top: 12px; }
    .ck-h { font-weight: 600; margin-bottom: 6px; }
    .ck-conv { position: relative; }
    .ck-conv input { width: 100%; box-sizing: border-box; }
    .ck-conv input.ck-text { padding-right: 34px; }
    .ck-conv .ck-cal { position: absolute; right: 3px; top: 3px; bottom: 3px; width: 28px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--mut); cursor: pointer; display: grid; place-items: center; }
    .ck-conv .ck-cal:hover { background: var(--bg2); color: var(--fg); }
    .ck-conv .ck-cal svg { width: 15px; height: 15px; }
    .ck-conv input.ck-pick { position: absolute; right: 0; bottom: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; padding: 0; border: 0; }
    .ck-as { display: flex; align-items: center; gap: 6px; margin-top: 6px; color: var(--mut); }
    .ck-as select { flex: 1; min-width: 0; }
    .ck-out { margin-top: 8px; font-variant-numeric: tabular-nums; }
    .ck-out div { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
    .ck-out b { font-weight: 600; }
    .ck-out p { margin: 0 0 4px; color: var(--mut); }
    .ck-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 8px; }
    .ck-warn { margin-top: 6px; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--warn); font-size: 12px; }
    .ck-ask { margin-bottom: 10px; }
    .ck-ask p { margin: 0 0 6px; }
    .ck-foot { margin-top: 12px; font-size: 11px; display: flex; gap: 8px; align-items: baseline; justify-content: space-between; }
    .ck-link { border: 0; background: none; color: var(--acc); font: inherit; padding: 0; cursor: pointer; white-space: nowrap; }
    .ck-link:hover { text-decoration: underline; }
    .ck-tip { position: fixed; pointer-events: none; max-width: 420px; background: var(--bg); color: var(--fg); border: 1px solid var(--line);
      border-radius: 8px; box-shadow: var(--shadow); padding: 7px 10px; font-size: 12px; line-height: 1.5; }
    .ck-tip table { border-collapse: collapse; }
    .ck-tip th, .ck-tip td { padding: 0 14px 0 0; text-align: left; font-weight: 400; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .ck-tip th { color: var(--mut); }
    .ck-tip .you td { font-weight: 600; }
    .ck-tip p { margin: 3px 0 0; }
    .ck-tip .w { color: var(--warn); }
    [hidden] { display: none !important; }
  `;
  const CLOCK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.4 1.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const CAL_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1zM2.5 6.8h11M5.3 2v2.6M10.7 2v2.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; };

  /* ---------- reading the zones from BM ---------- */
  // The value BM has saved: not a choice someone is making on the page now.
  function savedValue(sel) {
    const o = sel && (sel.querySelector("option[selected]") || sel.options[sel.selectedIndex]);
    return o && L.zoneValid(o.value) ? o.value : "";
  }
  async function getDoc(url) {
    const r = await fetch(url, { credentials: "same-origin" });
    if (!r.ok || new URL(r.url).host !== location.host) throw new Error("HTTP " + r.status);
    return new DOMParser().parseFromString(await r.text(), "text/html");
  }
  const menuLink = (screen) => { const a = document.querySelector('a[href*="/' + screen + '?"]'); return a ? a.href : ""; };
  // Which rows of Manage Sites lead to these site IDs: [{ id, name, url }]
  function siteRows(doc, base, ids) {
    const want = ids.map((x) => x.toLowerCase()), out = [];
    doc.querySelectorAll('a[href*="ViewChannel-Edit"]').forEach((a) => {
      const tr = a.closest("tr"), name = a.textContent.trim();
      if (!tr || !name) return;
      const id = Array.from(tr.cells, (c) => c.textContent.trim()).find((t) => want.indexOf(t.toLowerCase()) >= 0 && t !== name) ||
        (want.indexOf(name.toLowerCase()) >= 0 ? name : "");
      if (id && !out.some((x) => x.id === id)) out.push({ id: id, name: name.slice(0, 60), url: new URL(a.getAttribute("href"), base).href });
    });
    return out;
  }

  L.register({
    id: "clocks",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal, u = ctx.ui, style = u.css(CSS);
      const admin = ctx.place.app === "admin", siteId = ctx.place.site;
      let tz = ctx.dcfg.tz, order = "", reading = null, readFailed = "";

      /* ---------- zones ---------- */
      const mySite = () => siteId ? tz.sites.find((s) => s.id.toLowerCase() === siteId.toLowerCase()) || tz.sites.find((s) => !s.id && s.name.toLowerCase() === ctx.siteName().toLowerCase()) : null;
      // The zone of the times on this screen.
      function pageZone() {
        if (admin) return tz.instance ? { name: "Instance", tz: tz.instance } : null;
        const s = mySite();
        return s ? { name: s.name, tz: s.tz } : null;
      }
      // One row per zone: "RefArch, instance" when they're the same.
      function zones() {
        const out = [], cur = pageZone();
        const add = (name, z) => {
          const same = out.find((x) => x.tz === z);
          if (same) { if (same.names.indexOf(name) < 0) same.names.push(name); } else out.push({ names: [name], tz: z, here: !!cur && cur.tz === z });
        };
        const s = mySite();
        if (s) add(s.name, s.tz);
        if (tz.instance) add("Instance", tz.instance);
        add("You", HERE);
        if (!out.some((x) => L.isUTC(x.tz))) add("UTC", "UTC"); else out.find((x) => L.isUTC(x.tz)).names.push("UTC");
        tz.sites.forEach((x) => { if (x !== s) add(x.name, x.tz); });
        out.forEach((x) => { x.name = x.names.length > 3 ? x.names.slice(0, 2).join(", ") + " and " + (x.names.length - 2) + " more" : x.names.join(", "); });
        return out;
      }

      // Merge what was found into the stored zones.
      function remember(found) {
        ctx.saveDomain((d) => {
          if (found.instance) d.tz.instance = found.instance;
          (found.sites || []).forEach((n) => {
            d.tz.sites = d.tz.sites.filter((x) => x.id ? x.id.toLowerCase() !== n.id.toLowerCase() : x.name.toLowerCase() !== n.name.toLowerCase());
            d.tz.sites.push({ id: n.id, name: n.name, tz: n.tz });
          });
          d.tz.at = Date.now();
        });
      }
      async function readFromBM() {
        const inst = menuLink("ViewInstanceTimeZone-Show"), list = menuLink("ViewChannelList-ListAll");
        if (!inst && !list) return "Your BM user can't open the time zone settings. Set the zones in the extension: Tools, Clocks.";
        const found = { instance: "", sites: [] };
        const ids = tz.sites.map((s) => s.id).concat(siteId).filter((x, i, a) => x && a.indexOf(x) === i);
        const jobs = [];
        if (inst) jobs.push(getDoc(inst).then((d) => { found.instance = savedValue(d.querySelector(L.part("zone.instance"))); }));
        if (list && ids.length) jobs.push(getDoc(list).then((d) => Promise.all(siteRows(d, list, ids).map((s) =>
          getDoc(s.url).then((e) => { const z = savedValue(e.querySelector(L.part("zone.site"))); if (z) found.sites.push({ id: s.id, name: s.name, tz: z }); })))));
        await Promise.allSettled(jobs);
        if (signal.aborted) return "";
        if (found.instance || found.sites.length) remember(found);
        return found.instance || found.sites.length ? "" : "BM didn't show its time zones. Try again, or set them in the extension: Tools, Clocks.";
      }
      function read() {
        if (reading) return;
        ctx.setState({ tzTried: Object.assign({}, ctx.state.tzTried, { [ctx.host + "|" + siteId]: Date.now() }) });
        reading = readFromBM().catch(() => "BM didn't answer. Try again.").then((err) => { reading = null; readFailed = err; if (!signal.aborted) { draw(); drawPanel(); } });
        drawPanel();
      }
      // Read when something is missing, when BM's header disagrees with what's
      // stored, or once a month; at most once a day for each site.
      function readIfNeeded() {
        const tried = (ctx.state.tzTried || {})[ctx.host + "|" + siteId] || 0;
        if (Date.now() - tried < DAY) return;
        const badge = document.querySelector(L.part("header.instance")), head = badge ? L.headerOffset(badge.textContent) : null;
        const moved = head != null && tz.instance && L.offsetMin(tz.instance, Date.now()) !== head;
        if (!tz.instance || (siteId && !mySite()) || moved || Date.now() - tz.at > 30 * DAY) read();
      }
      // Someone opened one of those screens: take what it shows as saved.
      function learnFromPage() {
        const i = savedValue(document.querySelector(L.part("zone.instance")));
        if (i && i !== tz.instance) remember({ instance: i });
        const s = document.querySelector(L.part("zone.site")), z = savedValue(s);
        if (!z) return;
        const field = (label) => {
          const td = Array.from(s.form ? s.form.querySelectorAll("td") : []).find((c) => !c.querySelector("td, input") && L.normLabel(c.textContent) === label);
          const inp = td && td.parentElement.querySelector("input");
          return inp ? inp.value.trim() : "";
        };
        const id = field("id"), name = field("name") || id;
        if (id && !tz.sites.some((x) => x.id === id && x.tz === z && x.name === name)) remember({ sites: [{ id, name, tz: z }] });
      }

      /* ---------- the badge in BM's header, or a chip ---------- */
      let chip = null, badge = null;
      function dropBadge() {
        if (!badge) return;
        ["role", "tabindex", "aria-haspopup", NOW].forEach((a) => badge.removeAttribute(a));
        badge = null;
      }
      function drawEntry() {
        const z = pageZone(), now = Date.now();
        const b = document.querySelector(L.part("header.instance"));
        if (b !== badge) dropBadge();
        if (b && b.offsetWidth) {
          if (chip) { chip.remove(); chip = null; }
          badge = b;
          const text = z ? (!admin && tz.instance && L.offsetMin(tz.instance, now) !== L.offsetMin(z.tz, now) ? z.name + " " : "") + L.fmt(now, z.tz, "time") : "time zones";
          if (b.getAttribute(NOW) !== text) b.setAttribute(NOW, text);
          if (!b.hasAttribute("role")) { b.setAttribute("role", "button"); b.setAttribute("tabindex", "0"); b.setAttribute("aria-haspopup", "dialog"); }
          return;
        }
        if (document.readyState === "loading") return;
        if (!chip) {
          chip = button("chip ck-chip", "", () => togglePanel());
          chip.setAttribute("aria-haspopup", "dialog");
          u.dock.appendChild(chip);
        }
        chip.innerHTML = CLOCK_SVG;
        if (z) chip.append(el("span", "k", z.name), el("span", "", L.fmt(now, z.tz, "time"))); else chip.append(el("span", "", "Time zones"));
      }
      const onBadge = (e) => badge && e.composedPath().indexOf(badge) >= 0;
      document.addEventListener("click", (e) => { if (onBadge(e)) { e.preventDefault(); togglePanel(); } }, { capture: true, signal });
      document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && onBadge(e)) { e.preventDefault(); togglePanel(); } }, { capture: true, signal });

      /* ---------- panel ---------- */
      let panel = null, convIn = null, convZone = null;
      function togglePanel() {
        if (panel) { closePanel(true); return; }
        panel = el("div", "panel ck-panel");
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "Clocks");
        panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closePanel(true); } });
        u.layer.appendChild(panel);
        if (badge) {
          const r = badge.getBoundingClientRect();
          panel.style.cssText = `top:${r.bottom + 6}px;bottom:auto;right:auto;left:${Math.max(8, Math.min(r.left, innerWidth - 340))}px;max-height:${innerHeight - r.bottom - 20}px`;
        }
        drawPanel();
        panel.querySelector("button, input").focus();
      }
      function closePanel(refocus) {
        if (!panel) return;
        panel.remove(); panel = convIn = convZone = null;
        const back = badge || chip;
        if (refocus && back) back.focus();
      }
      function drawPanel() {
        if (!panel) return;
        const keep = convIn && { v: convIn.value, z: convZone.value, from: convIn.selectionStart, to: convIn.selectionEnd, on: panel.getRootNode().activeElement === convIn };
        const now = Date.now(), list = zones(), cur = pageZone();
        const head = el("h2", "", "Clocks ");
        const x = button("x", "×", () => closePanel(true)); x.setAttribute("aria-label", "Close");
        head.appendChild(x);
        panel.replaceChildren(head);

        if (!cur || readFailed) {
          const ask = el("div", "ck-ask");
          ask.appendChild(el("p", "", reading ? "Reading the time zones from BM…" : readFailed || (admin ? "The instance's time zone isn't known yet." : siteId ? "The time zone of " + ctx.siteName() + " isn't known yet." : "Pick a site in BM to see its time.")));
          if (!reading && (admin || siteId)) ask.appendChild(button("btn primary", "Read it from BM", read));
          panel.appendChild(ask);
        }

        const rows = el("div", "ck-rows");
        list.forEach((z) => {
          const r = el("div", "ck-row" + (z.here ? " here" : ""));
          const n = el("div", "ck-name", z.name); n.title = z.names.join(", ");
          if (L.zoneName(z.tz) !== "UTC") n.appendChild(el("small", "", L.zoneName(z.tz) + (z.here ? " · times on this screen" : "")));
          const t = el("div", "ck-time", L.fmt(now, z.tz, "time")), dd = L.dayDelta(now, z.tz, HERE);
          t.appendChild(el("small", "", dd > 0 ? "tomorrow" : dd < 0 ? "yesterday" : L.fmt(now, z.tz, "day")));
          r.append(n, t, el("div", "ck-diff", z.tz === HERE ? "" : L.diffText(L.offsetMin(z.tz, now) - L.offsetMin(HERE, now))));
          r.title = L.offsetText(L.offsetMin(z.tz, now));
          rows.appendChild(r);
        });
        panel.appendChild(rows);

        // Any time, however it's written: a line of a log, an order's date, seconds since 1970.
        const conv = el("div", "ck-sec"), row = el("div", "ck-conv"), as = el("label", "ck-as"), out = el("div", "ck-out"), warn = el("div", "ck-warn"), acts = el("div", "ck-acts");
        conv.append(el("div", "ck-h", "What time is that?"), row, as, out, warn, acts);
        convIn = document.createElement("input"); convIn.type = "text"; convIn.className = "ck-text"; convIn.maxLength = 400; convIn.autocomplete = "off"; convIn.spellcheck = false;
        convIn.placeholder = "Paste a time, or a line of a log"; convIn.setAttribute("aria-label", "A time, in any form");
        const pick = document.createElement("input"); pick.type = "datetime-local"; pick.className = "ck-pick"; pick.tabIndex = -1; pick.setAttribute("aria-hidden", "true");
        const cal = button("ck-cal", "", () => { const w = L.wallOf(Date.now(), convZone.value), pad = (n) => String(n).padStart(2, "0"); if (!pick.value) pick.value = `${w.y}-${pad(w.mo)}-${pad(w.d)}T${pad(w.h)}:${pad(w.mi)}`; try { pick.showPicker(); } catch (e) { convIn.focus(); } });
        cal.innerHTML = CAL_SVG; cal.title = "Pick a date and time"; cal.setAttribute("aria-label", cal.title);
        pick.addEventListener("input", () => { if (pick.value) { convIn.value = pick.value.replace("T", " "); run(); } });
        convZone = document.createElement("select"); convZone.setAttribute("aria-label", "In which time zone");
        list.forEach((z) => { const o = el("option", "", z.name); o.value = z.tz; convZone.appendChild(o); });
        convZone.value = keep ? keep.z : (cur ? cur.tz : HERE);
        if (convZone.selectedIndex < 0) convZone.selectedIndex = 0;
        convIn.value = keep ? keep.v : "";
        row.append(convIn, pick, cal); as.append(el("span", "", "It's the time of"), convZone);
        const run = () => {
          out.replaceChildren(); acts.replaceChildren(); warn.hidden = true;
          const text = convIn.value.trim(), m = text ? L.readMoment(text, convZone.value, Date.now(), order) : null, from = list.find((z) => z.tz === convZone.value);
          // It names its own zone, so there's nothing to choose.
          as.hidden = !!(m && m.zone) || !text;
          if (!text) return;
          if (!m) { out.append(el("p", "", "There's no time in that. For example: 2026-12-24 03:12:45 GMT, 12/24/2026 3:12 pm, 15:12 or 1798081965.")); return; }
          const rel = L.relText(m.ms, Date.now()); out.append(el("p", "", rel.charAt(0).toUpperCase() + rel.slice(1) + (m.how === "count" ? ", counted from 1970" : m.zone ? ", the text says " + L.zoneName(m.zone) : "")));
          list.forEach((z) => { const d = el("div"); d.append(el("span", "", z.name), el("b", "", L.fmt(m.ms, z.tz, "full"))); out.appendChild(d); });
          if (m.unsure) { warn.hidden = false; warn.textContent = m.unsure + " can mean different time zones. Here it's read as the time of " + from.name + ": choose another one if that isn't it."; }
          if (m.status) {
            const n = m.zone ? L.zoneName(m.zone) : from.name; warn.hidden = false;
            warn.textContent = m.status === "gap" ? "This time doesn't exist in " + n + ": the clocks jump forward that day."
              : "This happens twice in " + n + ": the clocks go back that day. The first is shown; the second is " + L.fmt(m.later, HERE, "full") + " for you.";
          }
          const iso = new Date(m.ms).toISOString(), copy = (t, v) => { const b = button("ck-link", t, () => navigator.clipboard.writeText(v).then(() => { b.textContent = "Copied"; setTimeout(() => { b.textContent = t; }, 1200); }, () => { b.textContent = "Couldn't copy"; })); b.title = v; return b; };
          acts.append(el("span", "mut", "Copy as"), copy("ISO", iso), copy("log time", iso.slice(0, 23).replace("T", " ") + " GMT"), copy("seconds", String(Math.floor(m.ms / 1000))));
          const logs = L.tools && L.tools.logs, ago = Date.now() - m.ms;
          if (logs && logs.at && ago > 0 && ago < 30 * DAY) { const b = button("btn", "Errors at that time", () => { closePanel(); logs.at(m.ms); }); b.style.flexBasis = "100%"; acts.append(b); }
        };
        convIn.addEventListener("input", run); convZone.addEventListener("change", run);
        run();
        panel.appendChild(conv);
        if (keep && keep.on) { convIn.focus({ preventScroll: true }); try { convIn.setSelectionRange(keep.from, keep.to); } catch (e) {} }

        const soon = [];
        list.forEach((z) => L.transitions(z.tz, now, 21).forEach((t) => soon.push({ z, t })));
        if (soon.length) {
          const sec = el("div", "ck-sec");
          sec.appendChild(el("div", "ck-h", "Clocks change soon"));
          soon.slice(0, 4).forEach(({ z, t }) => sec.appendChild(el("div", "", z.name + ": " + (t.to > t.from ? "forward " : "back ") + Math.abs(t.to - t.from) / 60 + " h on " + L.fmt(t.at - 60000, z.tz, "day"))));
          panel.appendChild(sec);
        }
        const foot = el("div", "ck-foot mut");
        foot.appendChild(el("span", "", "Zones read from BM" + (tz.at ? " " + L.relText(tz.at, now) : "") + "."));
        if (cur && tz.at) foot.appendChild(reading ? el("span", "", "Reading…") : button("ck-link", "Read again", read));
        if (tz.at) panel.appendChild(foot);
      }

      /* ---------- what a schedule means now ---------- */
      const marked = new Set();
      function whenText(ms, zone, now) {
        const rel = L.relText(ms, now);
        if (L.offsetMin(HERE, ms) === L.offsetMin(zone, ms)) return rel;
        return L.fmt(ms, HERE, L.dayDelta(ms, HERE, zone) ? "full" : "time") + " for you · " + rel;
      }
      function markSchedules() {
        const now = Date.now(), z = pageZone(), seen = new Set();
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) => n.data.length < 120 && /\d:\d/.test(n.data) && n.parentElement && !/^(script|style|option|textarea)$/.test(n.parentElement.localName) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
        });
        const nodes = [];
        while (w.nextNode()) { nodes.push(w.currentNode); if (!order && L.dayFirst(w.currentNode.data)) order = "dmy"; }
        const rows = new Set();
        const put = (p, t) => { if (p.getAttribute(WHEN) !== t) p.setAttribute(WHEN, t); marked.add(p); seen.add(p); };
        nodes.forEach((n) => {
          const p = n.parentElement;
          if (p.childElementCount) return;
          const sch = L.parseSchedule(p.textContent, order);
          if (!sch) {
            const row = p.closest("td, [role=gridcell]") && p.closest("tr, [role=row]");
            if (!row || rows.has(row)) return;
            const text = p.textContent.trim(), d = L.findDates(text, order)[0];
            if (!d || d.index || d.end !== text.length || (!z && !d.zone)) return;
            rows.add(row);
            put(p, whenText(L.wallToUtc(d, d.zone || z.tz).ms, d.zone || z.tz, now));
            return;
          }
          const own = (sch.start || sch.end).zone;
          if (!z && !own) return;
          const t = L.scheduleState(sch, z ? z.tz : own, now).text;
          put(p, t);
        });
        marked.forEach((e) => { if (!seen.has(e)) { e.removeAttribute(WHEN); marked.delete(e); } });
      }

      /* ---------- date and time fields ----------
         BM splits a moment over a date field and a time field, in the new UI
         deep in nested shadow roots. Find the smallest part of the form with
         one of each, and write what they mean under it. */
      const noted = new Set();
      const outer = (e) => { const r = e.getRootNode(); return e.parentElement || (r instanceof ShadowRoot ? r.host : null); };
      function inputsIn(root, out) {
        root.querySelectorAll("*").forEach((e) => {
          if (e.localName === "input") { if (/^(text|date|time|datetime-local)$/.test(e.type)) out.push(e); }
          else if (e.shadowRoot && e !== u.host) inputsIn(e.shadowRoot, out);
        });
        return out;
      }
      function within(input, scope) { for (let e = input; e; e = outer(e)) if (e === scope) return true; return false; }
      function noteFields() {
        const seen = new Set(), now = Date.now(), z = pageZone();
        const all = z ? inputsIn(document.body, []).filter((i) => i.value) : [];
        const put = (from, p) => {
          // The line goes in the page itself (its CSS doesn't reach into shadow
          // roots), in a box that lays out its content top to bottom.
          let box = from;
          while (box && box !== document.body && (box.getRootNode() !== document || !/^(block|table-cell|list-item|inline-block|flow-root)$/.test(getComputedStyle(box).display))) box = outer(box);
          if (!box || box === document.body || seen.has(box)) return;
          const r = L.wallToUtc(p, z.tz), utc = L.wallOf(r.ms, "UTC");
          const same = L.offsetMin(HERE, r.ms) === L.offsetMin(z.tz, r.ms);
          let t = L.zoneName(z.tz) + " time" + (same ? ", same as yours" : " · " + L.fmt(r.ms, HERE, "full") + " for you") + " · " + L.relText(r.ms, now);
          if (!utc.h && !utc.mi && (p.h || p.mi)) t += "\nMidnight UTC. Meant as " + L.fmt(r.ms, "UTC", "day") + "?";
          if (r.status === "gap") t += "\nThis time doesn't exist: the clocks jump forward that day.";
          if (r.status === "overlap") t += "\nThis time happens twice: the clocks go back that day.";
          if (box.getAttribute(FIELD) !== t) box.setAttribute(FIELD, t);
          noted.add(box); seen.add(box);
        };
        const dates = [], times = [];
        all.forEach((i) => {
          const whole = L.findDates(i.value, order);
          if (whole.length === 1) { put(outer(i), whole[0]); return; }
          const d = L.parseDate(i.value, order); if (d) { dates.push({ i, v: d }); return; }
          const t = L.parseTime(i.value); if (t) times.push({ i, v: t });
        });
        dates.forEach((d) => {
          for (let e = outer(d.i); e && !/^(body|form|article|main|table|tbody)$/.test(e.localName); e = outer(e)) {
            const ts = times.filter((t) => within(t.i, e));
            if (!ts.length) continue;
            if (ts.length === 1 && dates.filter((x) => within(x.i, e)).length === 1) put(e, Object.assign({ zone: "" }, d.v, ts[0].v));
            return;
          }
        });
        noted.forEach((e) => { if (!seen.has(e)) { e.removeAttribute(FIELD); noted.delete(e); } });
      }
      // Picking from BM's calendar or time list sets the field without an event
      // that gets out of its shadow root, so look again after any interaction.
      let ft = 0;
      const fieldsSoon = () => { clearTimeout(ft); ft = setTimeout(noteFields, 150); };
      ["input", "change", "click", "keyup", "focusout"].forEach((t) => document.addEventListener(t, fieldsSoon, { capture: true, passive: true, signal }));

      /* ---------- a BM date in your time ---------- */
      const tip = el("div", "ck-tip"); tip.hidden = true; tip.setAttribute("role", "tooltip"); u.layer.appendChild(tip);
      let tipFor = null;
      function datesAt(e) {
        const path = e.composedPath(), t = path[0];
        if (!t || t.nodeType !== 1 || path.indexOf(u.host) >= 0) return null;
        if (/^(html|body|table|tbody|tr|form|input|select|textarea)$/.test(t.localName) || t.childElementCount > 3) return null;
        const text = t.textContent || "";
        if (text.length > 160) return null;
        const d = L.findDates(text, order);
        return d.length ? { el: t, dates: d.slice(0, 2), plan: L.parseSchedule(text, order) } : null;
      }
      function showTip(e) {
        const hit = datesAt(e), z = pageZone();
        if (!hit || (!z && !hit.dates[0].zone)) { hideTip(); return; }
        tipFor = hit.el;
        const now = Date.now(), zone = hit.dates[0].zone || z.tz;
        const at = hit.dates.map((p) => Object.assign({ p }, L.wallToUtc(p, p.zone || zone)));
        const tb = el("table");
        const line = (name, cells, cls) => { const tr = el("tr", cls || ""); tr.append(el("th", "", name), ...cells.map((c) => el("td", "", c))); tb.appendChild(tr); };
        if (hit.plan && at.length === 2) line("", ["Start", "End"], "mut");
        line(L.zoneName(zone), at.map((x) => L.fmt(x.ms, zone, "full")));
        line("You", at.map((x) => L.offsetMin(HERE, x.ms) === L.offsetMin(zone, x.ms) ? "same time" : L.fmt(x.ms, HERE, "full")), "you");
        if (!L.isUTC(zone)) line("UTC", at.map((x) => L.fmt(x.ms, "UTC", "full")));
        line("", at.map((x) => L.relText(x.ms, now)), "mut");
        tip.replaceChildren(tb);
        const mid = at.filter((x) => { const w = L.wallOf(x.ms, "UTC"); return !w.h && !w.mi && (x.p.h || x.p.mi); });
        if (hit.plan && mid.length) tip.appendChild(el("p", "w", "Midnight UTC. Meant as " + mid.map((x) => L.fmt(x.ms, "UTC", "day")).join(" and ") + "?"));
        if (at.some((x) => x.status === "gap")) tip.appendChild(el("p", "w", "This time doesn't exist: the clocks jump forward that day."));
        if (at.some((x) => x.status === "overlap")) tip.appendChild(el("p", "w", "This time happens twice: the clocks go back that day."));
        tip.hidden = false;
        const rc = hit.el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
        const below = rc.bottom + 6;
        tip.style.left = Math.min(Math.max(8, rc.left), innerWidth - tw - 8) + "px";
        tip.style.top = Math.max(8, below + th < innerHeight - 8 ? below : rc.top - th - 6) + "px";
      }
      function hideTip() { tip.hidden = true; tipFor = null; }
      let hoverTimer = 0;
      document.addEventListener("mouseover", (e) => {
        clearTimeout(hoverTimer);
        if (e.composedPath()[0] === tipFor) return;
        if (tipFor) hideTip();
        hoverTimer = setTimeout(showTip, 400, { composedPath: ((p) => () => p)(e.composedPath()) });
      }, { passive: true, signal });
      window.addEventListener("scroll", () => { if (!tip.hidden) hideTip(); }, { passive: true, capture: true, signal });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !tip.hidden) hideTip(); }, { signal });
      document.addEventListener("pointerdown", (e) => { clearTimeout(hoverTimer); hideTip(); if (panel && e.target !== u.host && !onBadge(e)) closePanel(false); }, { signal });

      /* ---------- keeping up ---------- */
      let timer = 0, mt = 0;
      function draw() {
        ctx.pageCSS("sfcc-labs-ck", pageCSS(ctx.dark));
        drawEntry();
        if (document.body && document.readyState !== "loading") { markSchedules(); noteFields(); }
      }
      const tick = () => { draw(); if (panel && !panel.contains(u.root.activeElement)) drawPanel(); timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50); };
      ctx.ready(() => {
        learnFromPage(); tick();
        const mo = new MutationObserver(() => { if (!mt) mt = setTimeout(() => { mt = 0; draw(); }, 200); });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
        signal.addEventListener("abort", () => mo.disconnect(), { once: true });
        setTimeout(() => { if (!signal.aborted) readIfNeeded(); }, 1500);   // after BM's own work
      });

      return {
        update(c) { ctx = c; tz = c.dcfg.tz; if (document.body) draw(); if (panel && !panel.contains(u.root.activeElement)) drawPanel(); },
        stop() {
          clearTimeout(timer); clearTimeout(mt); clearTimeout(ft); clearTimeout(hoverTimer);
          dropBadge(); marked.forEach((e) => e.removeAttribute(WHEN)); noted.forEach((e) => e.removeAttribute(FIELD));
          if (chip) chip.remove(); if (panel) panel.remove(); tip.remove(); style.remove();
        },
        ask(msg) { if (msg.type === "read") read(); else if (msg.type === "toggle" || msg.type === "open" && !panel) ctx.ready(togglePanel); return { ok: true }; }
      };
    }
  });
})();

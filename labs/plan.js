/* Tools › Campaign calendar: what runs when, on one screen. BM has a list of
   campaigns and one of promotions, but no view of both over time, and it doesn't
   say why a promotion isn't shown.

   Opened with Alt+Shift+K, from the popup or from the search. Campaigns,
   promotions and content slots each have their own bars; press one for its
   details, press a day to see only what runs then. Dates are in the site's time
   zone when Clocks knows it, else in yours, and it says which.

   Read: campaigns, promotions, slot configurations and their assignments, from
   BM's API. The answers stay in the browser's memory for five minutes. It
   changes nothing. The thinking is in labs/plan-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.plan || !L.api) return;
  const P = L.plan, DAY = P.DAY, DATA = "data/v99_9/", enc = encodeURIComponent, FRESH = 5 * 60e3, SOON = 14 * DAY;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const ICONS = { lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7" };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };

  const STYLE = `
    .cc { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: flex; flex-direction: column; font-size: 13px; line-height: 18px; --name: 290px; --hatch: repeating-linear-gradient(135deg, var(--mut) 0 1.5px, transparent 1.5px 6px); }
    .cc [hidden] { display: none !important; }
    .cc svg.i { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .cc button { font: inherit; }
    .cc .btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; box-sizing: border-box; padding: 0 11px; border-radius: 7px; text-decoration: none; white-space: nowrap; }
    .cc .btn.only { width: 32px; padding: 0; justify-content: center; }
    .cc .flat { border-color: transparent; background: transparent; } .cc .flat:hover:not(:disabled) { background: var(--bg2); }
    .cc-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-align: left; overflow-wrap: anywhere; } .cc-link:hover { text-decoration: underline; }
    .cc-top { flex: none; background: var(--bg); border-bottom: 1px solid var(--line); padding: 0 12px 0 20px; }
    .cc-row { display: flex; align-items: center; gap: 10px; min-height: 56px; }
    .cc-row h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
    .cc-find { position: relative; flex: 0 1 380px; margin: 0 auto 0 18px; } .cc-find svg { position: absolute; left: 10px; top: 8px; color: var(--mut); }
    .cc-find input { width: 100%; box-sizing: border-box; height: 34px; padding: 0 12px 0 35px; border-radius: 8px; background: var(--bg0); }
    .cc-say { color: var(--mut); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cc-say.bad { color: var(--warn); }
    .cc-what { display: flex; align-items: center; gap: 22px; min-height: 38px; }
    .cc-what > [data-k] { align-self: stretch; border: 0; border-bottom: 2px solid transparent; border-top: 2px solid transparent; background: none; padding: 0; color: var(--mut); cursor: pointer; white-space: nowrap; }
    .cc-what > [data-k]:hover { color: var(--fg); } .cc-what > [data-k][aria-pressed=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); }
    .cc-what > [data-k] b { margin-left: 5px; font-weight: 400; color: var(--mut); font-variant-numeric: tabular-nums; }
    .cc-time { margin-left: auto; display: flex; align-items: center; gap: 4px; } .cc-time select { height: 28px; margin-right: 6px; } .cc-time .btn { height: 28px; } .cc-time .only { width: 28px; }
    .cc-main { flex: 1; min-height: 0; display: flex; }
    .cc-list { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; outline: none; }
    .cc-only { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; padding: 12px 20px 10px 11px; }
    .cc-only button { border: 0; background: none; color: var(--mut); padding: 4px 9px; border-radius: 6px; cursor: pointer; } .cc-only button:hover { color: var(--fg); background: var(--bg2); }
    .cc-only button[aria-pressed=true] { color: var(--fg); background: var(--bg2); font-weight: 600; } .cc-only button b { font-weight: 400; margin-left: 4px; font-variant-numeric: tabular-nums; }
    .cc-key { margin-left: auto; display: flex; gap: 14px; color: var(--mut); font-size: 12px; } .cc-key span { display: inline-flex; align-items: center; gap: 6px; } .cc-key i { width: 18px; height: 8px; box-sizing: border-box; border-radius: 3px; }
    .cc-note { margin: 0; padding: 0 20px 12px; color: var(--mut); max-width: 78ch; }
    /* The names, and beside them the days. Everything on the days is placed in %. */
    .cc-days, .cc-r { display: grid; grid-template-columns: var(--name) minmax(420px, 1fr); }
    .cc-days { position: sticky; top: 0; z-index: 3; background: var(--bg0); border-bottom: 1px solid var(--line); }
    .cc-days > span { padding: 5px 12px 5px 20px; color: var(--mut); font-size: 12px; align-self: end; }
    .cc-ax { position: relative; height: 40px; overflow: hidden; }
    .cc-ax b { position: absolute; top: 3px; padding-left: 6px; font-weight: 600; white-space: nowrap; }
    .cc-ax button { position: absolute; bottom: 0; height: 20px; border: 0; background: none; padding: 0 0 0 6px; text-align: left; color: var(--mut); font-size: 12px; line-height: 20px; cursor: pointer; white-space: nowrap; overflow: hidden; font-variant-numeric: tabular-nums; }
    .cc-ax button:hover, .cc-ax button[aria-pressed=true] { background: var(--tint); color: var(--fg); }
    .cc-body { position: relative; padding-bottom: 40px; }
    .cc-grid { position: absolute; inset: 0 0 0 var(--name); pointer-events: none; overflow: hidden; }
    .cc-grid i { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--line); opacity: .55; } .cc-grid i.m { opacity: 1; }
    .cc-grid i.now { width: 2px; margin-left: -1px; background: var(--fg); opacity: .75; } .cc-grid i.day { background: var(--tint); opacity: 1; }
    .cc-r { position: relative; min-height: 40px; border-bottom: 1px solid var(--line); } .cc-r:hover { background: var(--bg2); } .cc-r[data-sel] { background: var(--tint); }
    .cc-n { min-width: 0; border: 0; background: none; color: inherit; text-align: left; padding: 6px 12px 6px 20px; cursor: pointer; }
    .cc-n span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cc-n small { display: block; font-size: 12px; line-height: 16px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cc-n small.warn { color: var(--warn); }
    .cc-t { position: relative; overflow: hidden; }
    .cc-b { position: absolute; top: 0; bottom: 0; border: 0; padding: 0; background: none; cursor: pointer; min-width: 10px; } .cc-b::before { content: ""; position: absolute; inset: calc(50% - 7px) 1px; border-radius: 4px; box-sizing: border-box; }
    .cc .is-on::before, .cc-key .is-on { background: var(--acc); } .cc .is-soon::before, .cc-key .is-soon { background: var(--bg); border: 2px solid var(--acc); }
    .cc .is-ended::before, .cc-key .is-ended { background: var(--mut); opacity: .45; } .cc .is-off::before, .cc-key .is-off { background: var(--hatch), var(--bg); border: 1px solid var(--mut); }
    .cc-b.l::before { border-top-left-radius: 0; border-bottom-left-radius: 0; left: 0; } .cc-b.r::before { border-top-right-radius: 0; border-bottom-right-radius: 0; right: 0; }
    .cc-b:focus-visible, .cc-n:focus-visible { outline: 2px solid var(--acc); outline-offset: -2px; }
    .cc-gap { position: absolute; top: 50%; transform: translateY(-50%); color: var(--mut); font-size: 12px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-bottom: 1px dashed var(--mut); }
    .cc-r.gaps { min-height: 30px; } .cc-r.gaps:hover { background: none; } .cc-r.gaps > span { padding: 6px 12px 6px 20px; color: var(--mut); }
    .cc-none { color: var(--mut); padding: 26px 20px; max-width: 62ch; } .cc-none h3 { margin: 0 0 6px; color: var(--fg); font-size: 16px; line-height: 22px; font-weight: 600; } .cc-none p { margin: 0 0 12px; }
    .cc-tip { position: absolute; z-index: 6; pointer-events: none; max-width: 320px; padding: 8px 11px; border-radius: 8px; background: var(--bg); box-shadow: var(--shadow); border: 1px solid var(--line); } .cc-tip b { display: block; font-weight: 600; overflow-wrap: anywhere; } .cc-tip span { display: block; color: var(--mut); }
    .cc-side { flex: none; width: min(400px, 42vw); display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); min-height: 0; }
    .cc-head { display: flex; align-items: flex-start; gap: 4px; padding: 14px 10px 10px 18px; } .cc-head > div { flex: 1; min-width: 0; } .cc-head h3 { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; overflow-wrap: anywhere; } .cc-head p { margin: 2px 0 0; color: var(--mut); overflow-wrap: anywhere; }
    .cc-in { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 0 18px 24px; scrollbar-width: thin; }
    .cc-in h4 { margin: 20px 0 4px; font-size: 14px; font-weight: 600; } .cc-verdict { margin: 0 0 12px; font-size: 14px; line-height: 20px; } .cc-in ul { list-style: none; margin: 0 0 14px; padding: 0; } .cc-in li { padding: 8px 0; border-top: 1px solid var(--line); } .cc-in li small { display: block; color: var(--mut); font-size: 12px; line-height: 17px; } .cc-in li small.warn { color: var(--warn); }
    .cc-facts { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 0; } .cc-facts dt { color: var(--mut); } .cc-facts dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
    @media (max-width: 1000px) { .cc { --name: 200px; } .cc-side { position: absolute; inset: 0 0 0 auto; width: min(400px, 100%); z-index: 4; box-shadow: var(--shadow); } }
  `;

  L.register({
    id: "plan",
    frames: "top",
    start(ctx) {
      const KINDS = [["camps", "Campaigns", "campaign"], ["promos", "Promotions", "promotion"], ["slots", "Content slots", "slot configuration"]];
      const SPANS = [[35, "5 weeks"], [91, "3 months"], [182, "6 months"], [364, "A year"]];
      const SAY = { on: "Running", soon: "Planned", ended: "Ended", off: "Switched off", none: "In no campaign", never: "Can never run" };
      let box = null, style = null, els = {}, back = null, work = null, frame = 0, apps = {}, site = "", tz = "", mine = true;
      let world = null, readAt = 0, reading = false, problem = "", missing = [], kind = "camps", how = "view", span = 91, start = 0, dayAt = 0, sel = "", last = "";

      /* ---------- reading ---------- */
      const bad = (e) => e.status === 401 ? "BM says you're signed out." : e.status === 403 ? "You don't have access to campaigns in BM." : "BM didn't answer as expected" + (e.status ? " (" + e.status + ")" : "") + ".";
      // A search, all of it. The first answer says how many there are.
      async function whole(path, sort, go, select) {
        const ask = (start) => L.api(DATA + "sites/" + enc(site) + "/" + path, { query: { match_all_query: {} }, start, count: 200, sorts: [{ field: sort, sort_order: "asc" }], select: "(total,hits.(" + (select || "**") + "))" }, go);
        const one = await ask(0), out = (one.hits || []).slice(), more = [];
        for (let s = 200; s < Math.min(one.total || 0, 10000); s += 200) more.push(ask(s));
        (await Promise.all(more)).forEach((j) => out.push(...(j.hits || [])));
        return out;
      }
      const memory = () => ["sfccPlan", ctx.host, L.who(), site].join("|");
      async function read(again) {
        if (work) work.abort();
        const go = (work = new AbortController()).signal;
        reading = true; problem = ""; paint();
        const had = again ? null : await L.mem.get(memory()); if (go.aborted) return;
        if (had && Date.now() - had.at < FRESH) { missing = had.missing; readAt = had.at; use(had.raw); return; }
        const raw = {}, lost = [], fail = [];
        const get = (name, what, job) => job.then((l) => { raw[name] = l; }, (e) => { raw[name] = null; fail.push([name, e]); lost.push(what); });
        await Promise.all([
          get("camps", "campaigns", whole("campaign_search", "campaign_id", go, "campaign_id,description,enabled,start_date,end_date,coupons,customer_groups,source_code_groups")),
          get("promos", "promotions", whole("promotion_search", "id", go, "id,name,enabled,archived,promotion_class,exclusivity")),
          get("uses", "which promotions are in which campaign", whole("promotion_campaign_assignment_search", "campaign_id", go, "campaign_id,promotion_id,enabled,schedule,rank,required_qualifier,coupons,coupons_based,customer_groups,customer_groups_based,source_code_groups,source_code_based")),
          get("slots", "content slots", whole("slot_configuration_campaign_assignment_search", "campaign_id", go, "campaign_id,slot_configuration_id,slot_configuration_uuid,slot_id,slot_context_id,description,enabled,schedule,rank,customer_groups"))]);
        if (go.aborted) return;
        const first = fail.find((f) => f[0] === "camps"), out = fail.find((f) => f[1].status === 401);
        if (first || out) { reading = false; problem = bad((out || first)[1]); paint(); return; }
        missing = lost; readAt = Date.now(); use(raw);
        const v = { at: readAt, raw, missing }; if (JSON.stringify(v).length < 3e6) L.mem.set(memory(), v);
      }
      function use(raw) { reading = false; problem = ""; world = P.look(raw); if (!world.knowsUses && kind === "promos" || !world.slots.length && kind === "slots") kind = "camps"; if (sel && !item()) sel = ""; paint(); }

      /* ---------- days ---------- */
      const wall = (t) => { const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz || undefined, year: "numeric", month: "numeric", day: "numeric", weekday: "short" }).formatToParts(new Date(t)), v = (n) => +f.find((x) => x.type === n).value; return { y: v("year"), m: v("month"), d: v("day"), w: f.find((x) => x.type === "weekday").value }; };
      const midnight = (y, m, d) => { const u = new Date(Date.UTC(y, m - 1, d)); y = u.getUTCFullYear(); m = u.getUTCMonth() + 1; d = u.getUTCDate(); return tz ? L.wallToUtc({ y, mo: m, d, h: 0, mi: 0 }, tz).ms : new Date(y, m - 1, d).getTime(); };
      const dayOf = (t) => { const w = wall(t); return midnight(w.y, w.m, w.d); };
      const plus = (t, n) => { const w = wall(t); return midnight(w.y, w.m, w.d + n); };
      const end = () => plus(start, span);
      const at = (t, how) => L.fmt(t, tz || undefined, how || "full");
      // An end at midnight means the day before was the last one.
      const until = (t) => dayOf(t) === t ? at(t - 1, "day") + ", midnight" : at(t);
      const when = (s) => s.from === -Infinity ? (s.to === Infinity ? "Always" : "Until " + until(s.to)) : s.to === Infinity ? "From " + at(s.from) + ", without an end" : at(s.from) + " to " + until(s.to);

      /* ---------- what's shown ---------- */
      const item = () => world && ["camps", "promos", "slots"].reduce((f, k) => f || world[k].find((x) => x.kind + x.id === sel), null);
      const base = () => world ? world[kind] : [];
      const HOWS = () => {
        const now = Date.now(), run = (x) => P.state(x, now), next = (x) => { const s = P.main(x, now); return s; };
        const l = [["view", dayAt ? "On " + at(dayAt, "day") : "In these " + SPANS.find((s) => s[0] === span)[1].replace(/^\w+ (?=year)/, "").replace("year", "12 months"), dayAt ? (x) => x.spans.some((s) => s.on && s.from < plus(dayAt, 1) && s.to > dayAt) : (x) => P.inside(x, start, end())],
          ["on", "Running now", (x) => run(x) === "on"],
          ["ending", "Ends in 2 weeks", (x) => run(x) === "on" && next(x).to - now < SOON],
          ["soon", "Starts in 2 weeks", (x) => x.spans.some((s) => s.on && s.from > now && s.from - now < SOON)]];
        if (kind === "camps") { if (world && world.knowsUses) l.push(["odd", "Something in it is off", (x) => P.odd(x, now, !missing.length).length > 0, "These campaigns run now, but something in them is switched off or its own dates never meet the campaign's, or nothing is in them."]); }
        else if (kind === "promos" && world && world.knowsUses) l.push(["none", "In no campaign", (x) => x.on && !x.old && !x.uses.length, "They're switched on, but a promotion only runs as part of a campaign."]);
        if (kind !== "camps") l.push(["never", "Can never run", (x) => run(x) === "never", "Their own dates and their campaign's never meet."]);
        l.push(["endless", "No end", (x) => run(x) === "on" && next(x).to === Infinity, "They run now and nobody has set an end."]);
        if (kind !== "slots") l.push(["off", "Switched off", (x) => run(x) === "off"]);
        return l;
      };
      function list() { const q = els.find.value.trim(), f = HOWS().find((x) => x[0] === how) || HOWS()[0]; return P.sorted(base().filter((x) => (q ? P.find(x, q) : f[2](x))), Date.now()); }

      /* ---------- words ---------- */
      const WHY = { off: "It's switched off.", archived: "It's archived.", homeless: "It's in no campaign, and only runs as part of one.", "camp-off": "The campaign is switched off.", "use-off": "It's switched off in this campaign.", never: "Its own dates here and the campaign's never meet.",
        "camp-ended": (t) => "The campaign ended " + at(t) + ".", "camp-soon": (t) => "The campaign starts " + at(t) + ".", ended: (t) => "Its own dates here ended " + at(t) + ".", soon: (t) => "Its own dates here start " + at(t) + "." };
      const whyText = (r) => typeof WHY[r.what] === "function" ? WHY[r.what](r.at) : WHY[r.what];
      const CLASS = { product: "Product promotion", order: "Order promotion", shipping: "Shipping promotion" };
      function under(x) {
        const now = Date.now(), st = P.state(x, now), s = P.main(x, now);
        if (x.kind === "camp") { const o = world.knowsUses ? P.odd(x, now, !missing.length) : []; if (o.length) return [o[0].what === "empty" ? "Runs, with nothing in it" : many(o.length, "part") + " of it " + (o.length === 1 ? "doesn't" : "don't") + " run", true]; }
        if (st === "none") return [SAY.none, true];
        if (st === "never") return [SAY.never, true];
        if (st === "off") return [x.old ? "Archived" : SAY.off, false];
        if (st === "on") return [s.use && s.use.only ? s.use.only[0].toUpperCase() + s.use.only.slice(1) : s.to === Infinity ? "No end" : "Ends " + L.relText(s.to, now), false];
        if (st === "soon") return ["Starts " + L.relText(s.from, now), false];
        return ["Ended " + L.relText(s.to, now), false];
      }

      /* ---------- drawing ---------- */
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
      const button = (text, fn, cls, tip) => { const b = h("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; if (tip) { b.title = tip; if (!text) b.setAttribute("aria-label", tip); } b.addEventListener("click", fn); return b; };
      const link = (text, fn) => { const b = h("button", "cc-link", text); b.type = "button"; b.addEventListener("click", fn); return b; };
      const spanState = (s, t) => !s.on ? "off" : s.to <= t ? "ended" : s.from > t ? "soon" : "on";
      function draw() {
        if (!box) return;
        const age = Date.now() - readAt;
        els.say.className = "cc-say" + (problem || missing.length ? " bad" : "");
        els.say.textContent = reading ? "Reading campaigns…" : world ? problem || (missing.length ? "BM didn't let you read " + missing.join(" and ") + "." : age > 6e4 ? "As of " + L.relText(readAt, Date.now()) : "") : "";
        els.say.title = els.say.textContent;
        els.again.hidden = !world || reading;
        els.kinds.forEach((b) => { const k = b.dataset.k, [, name] = KINDS.find((y) => y[0] === k); b.setAttribute("aria-pressed", String(k === kind)); b.replaceChildren(name); if (world) b.append(h("b", "", world[k].length.toLocaleString("en"))); b.hidden = !!world && (k === "slots" && !world.slots.length || k === "promos" && !world.knowsUses); });
        els.save.hidden = !world; els.time.hidden = !world;
        const top = els.list.scrollTop, had = els.list.contains(box.getRootNode().activeElement) ? box.getRootNode().activeElement.dataset.f : "";
        els.tip.hidden = true;
        const root = box.getRootNode(), inside = box.contains(root.activeElement);
        els.list.replaceChildren(...body()); els.list.scrollTop = top;
        if (had) { const f = [...els.list.querySelectorAll("[data-f]")].find((y) => y.dataset.f === had); if (f) f.focus({ preventScroll: true }); }
        side();
        // What had the focus may be gone: without it, the keys wouldn't work any more.
        if (inside && !root.activeElement) (els.side.hidden ? [...els.list.querySelectorAll(".cc-n")].find((y) => y.dataset.f === "n:" + last) || els.list : els.side).focus({ preventScroll: true });
        last = sel || last;
      }
      function body() {
        const none = h("div", "cc-none");
        if (!world) { if (problem) none.append(h("h3", "", "Your campaigns can't be shown"), h("p", "", problem), ...(mine && site !== "Site" ? [button("Try again", () => read(true))] : [])); else none.append("Reading campaigns, promotions and slots…"); return [none]; }
        const hows = HOWS(), q = els.find.value.trim(), l = list(), only = h("div", "cc-only"), f = hows.find((x) => x[0] === how) || hows[0];
        hows.forEach(([k, name, is]) => { const n = base().filter(is).length; if (!n && k !== "view" && k !== how) return; const b = h("button", "", name); b.type = "button"; b.dataset.f = "how:" + k; b.setAttribute("aria-pressed", String(!q && f[0] === k)); b.append(h("b", "", n.toLocaleString("en"))); b.addEventListener("click", () => { how = k; els.find.value = ""; els.list.scrollTop = 0; paint(); }); only.append(b); });
        if (dayAt) only.append(link("Show all days", () => { dayAt = 0; paint(); }));
        const key = h("div", "cc-key"); [["on", "Running"], ["soon", "Planned"], ["ended", "Ended"], ["off", "Switched off"]].forEach(([k, t]) => { const s = h("span"); s.append(h("i", "is-" + k), t); key.append(s); }); only.append(key);
        const out = [only]; if (!q && f[3]) out.push(h("p", "cc-note", f[3]));
        if (!l.length) { none.append(h("h3", "", q ? "Nothing found" : "Nothing here"), h("p", "", q ? "No " + KINDS.find((x) => x[0] === kind)[2] + " has these words in its name, ID, campaign or coupons." : how === "view" ? "Nothing runs in this time. Go to another time with the arrows above." : "")); out.push(none); return out; }
        out.push(axis(), rows(l, !q && f[0] === "view" && !dayAt));
        return out;
      }
      const pos = (t) => (t - start) / (end() - start) * 100;
      function axis() {
        const top = h("div", "cc-days"), ax = h("div", "cc-ax"), e = end(), step = span <= 35 ? 1 : 7; top.append(h("span", "", tz ? "Times in " + tz.replace(/_/g, " ") : "Times on your computer"), ax);
        for (let t = start, i = 0; t < e; t = plus(t, 1), i++) {
          const w = wall(t);
          if (!i || w.d === 1) { const left = pos(t); if (i || w.d < (span > 200 ? 5 : 24)) { const b = h("b", "", new Intl.DateTimeFormat("en-GB", { timeZone: tz || undefined, month: span > 200 ? "short" : "long", year: w.m === 1 || !i ? "numeric" : undefined }).format(new Date(t))); b.style.left = left + "%"; ax.append(b); } }
          if (span <= 182 ? i % step === 0 : false) { const b = h("button", "", step === 1 ? String(w.d) : String(w.d)), to = Math.min(plus(t, step), e); b.type = "button"; b.dataset.f = "day:" + t; b.style.left = pos(t) + "%"; b.style.width = pos(to) - pos(t) + "%"; b.title = "What runs on " + at(t, "day"); b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(dayAt === t)); b.addEventListener("click", () => { dayAt = dayAt === t ? 0 : t; how = "view"; els.find.value = ""; paint(); }); ax.append(b); }
        }
        return top;
      }
      function rows(l, full) {
        const b = h("div", "cc-body"), g = h("div", "cc-grid"), now = Date.now(), e = end(), rule = (t, cls) => { const i = h("i", cls); i.style.left = pos(t) + "%"; g.append(i); return i; };
        for (let t = start, i = 0; t < e; t = plus(t, 1), i++) { const w = wall(t); if (w.d === 1) rule(t, "m"); else if (i && span <= 182 && i % 7 === 0) rule(t); }
        if (dayAt >= start && dayAt < e) rule(dayAt, "day").style.width = Math.max(.4, pos(plus(dayAt, 1)) - pos(dayAt)) + "%";
        if (now >= start && now < e) rule(now, "now");
        b.append(g);
        // Times in which no promotion runs at all, from now on.
        if (full && kind !== "slots" && world.knowsUses && world.promos.length) {
          const from = Math.max(start, now), gaps = from < e ? P.gaps(world.promos, from, e, DAY) : [];
          if (gaps.length) { const r = h("div", "cc-r gaps"), t = h("div", "cc-t"); gaps.forEach((s) => { const x = h("div", "cc-gap", "Nothing"); x.style.left = pos(s.from) + "%"; x.style.width = pos(s.to) - pos(s.from) + "%"; tip(x, "No promotion runs", [when(s)]); t.append(x); }); r.append(h("span", "", "No promotion at all"), t); b.append(r); }
        }
        l.slice(0, 500).forEach((x) => b.append(row(x, now, e)));
        if (l.length > 500) b.append(h("p", "cc-none", "and " + many(l.length - 500, "more", "more") + ". Search, or choose a shorter time."));
        return b;
      }
      function row(x, now, e) {
        const r = h("div", "cc-r"), n = h("button", "cc-n"), t = h("div", "cc-t"), key = x.kind + x.id, [say, warn] = under(x), go = () => { sel = sel === key ? "" : key; paint(); };
        if (sel === key) r.dataset.sel = "";
        n.type = "button"; n.dataset.f = "n:" + key; n.append(h("span", "", x.name), h("small", warn ? "warn" : "", say)); n.title = x.name; n.addEventListener("click", go); r.append(n, t);
        const seen = new Set(), show = P.lanes(x.spans.filter((s) => s.from < e && s.to > start)), tall = Math.max(...show.map((y) => y.lane + 1), 1);
        if (tall > 2) r.style.minHeight = tall * 18 + 10 + "px";
        show.forEach(({ span: s, lane }) => {
          const st = spanState(s, now), a = Math.max(s.from, start), z = Math.min(s.to, e), id = a + "|" + z + st; if (seen.has(id)) return; seen.add(id);
          const b = h("button", "cc-b is-" + st + (s.from < start ? " l" : "") + (s.to > e ? " r" : "")); b.type = "button"; b.tabIndex = -1; b.style.left = pos(a) + "%"; b.style.width = pos(z) - pos(a) + "%"; if (tall > 1) { b.style.top = "calc(50% - " + (tall * 18 / 2 - lane * 18) + "px)"; b.style.height = "18px"; b.style.bottom = "auto"; } b.setAttribute("aria-label", SAY[st] + ", " + when(s));
          b.addEventListener("click", go); tip(b, x.name, [SAY[st] + (x.kind !== "camp" && s.camp ? ", in " + s.camp : ""), when(s)]); t.append(b);
        });
        if (!t.childNodes.length && x.spans.length) { const s = P.main(x, now), left = s.to <= start; const w = h("button", "cc-gap cc-link", left ? "‹ " + at(s.to, "day") : at(s.from, "day") + " ›"); w.type = "button"; w.style.cssText = "border:0;" + (left ? "left:8px" : "right:8px"); w.title = "Go there"; w.addEventListener("click", () => { start = plus(dayOf(left ? s.to : s.from), -7); paint(); }); t.append(w); }
        return r;
      }
      function tip(el, title, lines) {
        el.addEventListener("pointermove", (ev) => { const r = box.getBoundingClientRect(); els.tip.replaceChildren(h("b", "", title), ...lines.map((t) => h("span", "", t))); els.tip.hidden = false; const w = els.tip.offsetWidth, hh = els.tip.offsetHeight; els.tip.style.left = Math.max(8, Math.min(ev.clientX - r.left + 12, r.width - w - 8)) + "px"; els.tip.style.top = (ev.clientY - r.top + 18 + hh > r.height ? ev.clientY - r.top - hh - 10 : ev.clientY - r.top + 18) + "px"; });
        el.addEventListener("pointerleave", () => { els.tip.hidden = true; });
      }

      /* ---------- one of them ---------- */
      function side() {
        const x = item(); els.side.hidden = !x; if (!x) return;
        const now = Date.now(), st = P.state(x, now), head = h("div", "cc-head"), words = h("div"), b = h("div", "cc-in"), s = P.main(x, now);
        words.append(h("h3", "", x.name), h("p", "", x.kind === "camp" ? x.note : x.kind === "promo" ? [x.id !== x.name ? x.id : "", CLASS[x.type] || ""].filter(Boolean).join(" · ") : x.note));
        const shut = button("", () => { sel = ""; paint(); }, "only flat", "Close details"); shut.append(icon("x")); head.append(words, shut);
        b.append(h("p", "cc-verdict", st === "on" && s.use && s.use.only ? "It runs in this time, but only " + s.use.only + "." : st === "on" ? "It runs now" + (s.to === Infinity ? ", and has no end." : ", until " + until(s.to) + ".") : st === "soon" ? "It starts " + L.relText(s.from, now) + ", " + at(s.from) + "." : st === "ended" ? "It ended " + until(s.to) + "." : "It doesn't run."));
        if (x.unread) b.append(h("p", "mut", "BM didn't let you read whether the promotion itself is switched on."));
        const go = L.search && x.kind !== "slot" ? L.search.address({ k: x.kind === "camp" ? "campaign" : "promo", id: x.id }) : null, to = go && apps[go.app];
        if (to) { const a = h("a", "btn", "Open in BM"); a.href = to + go.path; b.append(a); }
        if (x.kind === "camp") campaign(x, b, now); else member(x, b, now, st);
        els.side.replaceChildren(head, b);
      }
      const facts = (b, l, name) => { const dl = h("dl", "cc-facts"); l.forEach(([k, v]) => { if (v) dl.append(h("dt", "", k), h("dd", "", v)); }); if (dl.childNodes.length) b.append(h("h4", "", name || "Who gets it"), dl); };
      const jump = (x) => link(x.name, () => { sel = x.kind + x.id; paint(); });
      function campaign(x, b, now) {
        facts(b, [["Coupons", x.coupons.join(", ")], ["Customer groups", x.groups.join(", ")], ["Source codes", x.sources.join(", ")]]);
        const odd = new Map(P.odd(x, now, false).map((o) => [o.use, o.what]));
        [["promo", "Promotions"], ["slot", "Content slots"]].forEach(([k, name]) => {
          const l = x.uses.filter((u) => u.item.kind === k); if (!l.length) return;
          const ul = h("ul"); l.sort((a, c) => (a.rank == null) - (c.rank == null) || a.rank - c.rank || a.item.name.localeCompare(c.item.name)).forEach((u) => {
            const li = h("li"), no = odd.get(u) || (!u.item.on ? "off" : !u.on ? "use-off" : u.never ? "never" : ""); li.append(jump(u.item)); if (k === "slot") li.append(h("small", "", u.item.note)); if (u.own && !u.never) li.append(h("small", "", "Its own dates: " + when(u))); if (no) li.append(h("small", "warn", WHY[no])); ul.append(li);
          });
          b.append(h("h4", "", name), ul);
        });
        if (!x.uses.length && !missing.length) b.append(h("p", "", "No promotion and no content slot is in it. Page Designer pages and sorting rules may still use it."));
      }
      function member(x, b, now, st) {
        const w = st === "on" ? [] : P.why(x, now), general = w.filter((r) => !r.camp), t = P.terms(x, now);
        if (general.length && world.knowsUses) { const ul = h("ul"); general.forEach((r) => ul.append(h("li", "", whyText(r)))); b.append(h("h4", "", "Why it doesn't run"), ul); }
        t.forEach((o) => { const n = [o.coupons, o.groups, o.sources].filter((l) => l.length).length; facts(b, [["Only with coupon", o.coupons.join(", ")], ["Only for", o.groups.join(", ")], ["Only from source code", o.sources.join(", ")], ["Conditions", n > 1 ? (o.all ? "All of these" : "One of these is enough") : ""], ["For", !n && t.length > 1 ? "Everyone" : ""]], t.length > 1 ? "Who gets it in " + o.camps.join(", ") : ""); });
        if (x.uses.length) { const ul = h("ul"); x.uses.forEach((u) => { const li = h("li"); li.append(u.camp ? jump(u.camp) : h("span", "", u.campId)); if (!u.never) li.append(h("small", "", when(u) + (u.only ? ", only " + u.only : ""))); w.filter((r) => r.camp === u.campId).forEach((r) => li.append(h("small", "warn", whyText(r)))); ul.append(li); }); b.append(h("h4", "", "In " + many(x.uses.length, "campaign")), ul); }
        if (x.kind !== "promo") return;
        const r = P.rivals(x, world.promos, now);
        if (r.length) {
          const ul = h("ul"); r.slice(0, 12).forEach((y) => { const li = h("li"); li.append(jump(y.item), h("small", "", y.from <= now ? "Both run now" + (y.to === Infinity ? "" : ", until " + until(y.to)) : "Both run from " + at(y.from)), x.alone !== "global" && y.item.alone === "global" ? h("small", "", "It goes with no other promotion") : ""); ul.append(li); }); if (r.length > 12) ul.append(h("li", "", "and " + (r.length - 12) + " more"));
          const kin = r.some((y) => y.item.alone !== "global");
          b.append(h("h4", "", "Can't be combined with"), ul); if (x.alone === "global" || kin) b.append(h("p", "mut", x.alone === "global" ? "This promotion is set to go with no other." : "One of the two is set to go with no other " + x.type + " promotion."));
        }
      }

      /* ---------- the list as a file ---------- */
      const cell = (v) => { v = String(v == null ? "" : v).replace(/\s+/g, " "); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      function download() {
        const now = Date.now(), d = (t) => { if (!Number.isFinite(t)) return ""; const p = new Intl.DateTimeFormat("sv-SE", { timeZone: tz || undefined, dateStyle: "short", timeStyle: "short" }).format(new Date(t)); return p; };
        const lines = [["Name", "ID", "State", "Campaign", "Starts", "Ends", "Coupons", "Customer groups", "In it"]];
        list().forEach((x) => { const l = x.spans.length ? x.spans : [null]; l.forEach((s) => { const u = s && s.use || x; lines.push([x.name, x.kind === "slot" ? x.conf : x.id, s ? SAY[spanState(s, now)] : SAY[P.state(x, now)], s ? s.camp : "", s ? d(s.from) : "", s ? d(s.to) : "", (u.coupons || []).join(" | "), (u.groups || []).join(" | "), x.kind === "camp" ? x.uses.map((y) => y.item.name).join(" | ") : ""]); }); });
        const a = h("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" })); a.download = KINDS.find((k) => k[0] === kind)[1].toLowerCase().replace(" ", "-") + ".csv"; box.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
      }

      /* ---------- opening and closing ---------- */
      function today() { const t = dayOf(Date.now()); start = plus(t, -Math.round(span / 5)); start = plus(start, -["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(wall(start).w)); }
      function build() {
        style = style || ctx.ui.css(STYLE);
        box = h("div", "cc"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Campaign calendar");
        const head = h("div", "cc-top"), row = h("div", "cc-row"), what = h("div", "cc-what"), find = h("div", "cc-find"), main = h("div", "cc-main");
        els = { kinds: KINDS.map(([k]) => { const b = h("button"); b.type = "button"; b.dataset.k = k; b.addEventListener("click", () => { kind = k; if (how !== "view" && how !== "on") how = "view"; els.list.scrollTop = 0; paint(); }); return b; }) };
        els.find = h("input"); els.find.type = "text"; els.find.placeholder = "Find by name, ID, campaign or coupon"; els.find.spellcheck = false; els.find.autocomplete = "off"; els.find.maxLength = 120; els.find.setAttribute("aria-label", els.find.placeholder); els.find.addEventListener("input", () => { els.list.scrollTop = 0; paint(); }); find.append(icon("lens"), els.find);
        els.say = h("span", "cc-say"); els.say.setAttribute("role", "status"); els.again = button("Read again", () => read(true), "flat", "Ask BM for it anew"); const x = button("", close, "only flat", "Close"); x.append(icon("x"));
        row.append(L.title("plan", "Campaign calendar"), find, els.say, els.again, x);
        els.time = h("div", "cc-time"); const s = h("select"); s.setAttribute("aria-label", "How much time to show"); SPANS.forEach(([n, t]) => { const o = h("option", "", t); o.value = n; s.append(o); }); s.value = String(span); s.addEventListener("change", () => { span = +s.value; today(); paint(); });
        const move = (n) => () => { start = plus(start, n * Math.max(7, Math.round(span / 7 / 2) * 7)); if (how !== "view") how = "view"; dayAt = 0; paint(); }, prev = button("", move(-1), "only", "Earlier"), next = button("", move(1), "only", "Later"); prev.append(icon("back")); next.append(icon("next"));
        els.save = button("Download as list", download, "flat", "What's shown below, for Excel"); els.time.append(els.save, s, prev, button("Today", () => { today(); dayAt = 0; paint(); }), next); what.append(...els.kinds, els.time); head.append(row, what);
        els.list = h("div", "cc-list"); els.list.tabIndex = -1; els.side = h("aside", "cc-side"); els.side.hidden = true; els.side.tabIndex = -1; els.side.style.outline = "none"; els.side.setAttribute("aria-label", "Details"); els.tip = h("div", "cc-tip"); els.tip.hidden = true; main.append(els.list, els.side); box.append(head, main, els.tip);
        els.list.addEventListener("scroll", () => { els.tip.hidden = true; }, { passive: true });
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => {
          if (t === "keydown" && e.key === "Escape") { e.preventDefault(); if (sel) { sel = ""; paint(); } else if (els.find.value) { els.find.value = ""; paint(); } else close(); }
          if (t === "keydown" && /^Arrow(Up|Down)$/.test(e.key) && e.target.classList.contains("cc-n")) { const l = [...els.list.querySelectorAll(".cc-n")], n = l[l.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1)]; if (n) { e.preventDefault(); n.focus(); if (sel) n.click(); } }
          if (t === "keydown" && e.key === "Tab") { const f = [...box.querySelectorAll("button, select, input, a[href]")].filter((y) => !y.disabled && y.tabIndex >= 0 && y.getClientRects().length); if (f.length && e.target === f[e.shiftKey ? 0 : f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
          e.stopPropagation();
        }));
        ctx.ui.layer.append(box);
      }
      // The site's time zone: as Clocks read it, else as BM's page says it.
      function zone() {
        const known = clocksZone(); if (known) return known;
        try { const s = JSON.parse(document.querySelector(L.part("page.state")).textContent), k = Object.keys(s).find((y) => /^site.*time_?zone/i.test(y)); return k && typeof s[k] === "string" && L.zoneValid(s[k]) ? s[k] : ""; } catch (e) { return ""; }
      }
      function clocksZone() { const l = (ctx.dcfg.tz && ctx.dcfg.tz.sites) || [], s = l.find((y) => y.id && y.id.toLowerCase() === String(site).toLowerCase()); return s && L.zoneValid(s.tz) ? s.tz : ""; }
      function open() {
        if (box) return;
        site = L.siteId(); tz = zone(); apps = L.bases(); back = document.activeElement; today();
        build(); ctx.ui.dock.style.visibility = "hidden";
        if (!site || site === "Site") { mine = false; problem = "Choose a site first, in the picker above BM's menu."; draw(); } else { mine = true; read(); }
        els.find.focus();
      }
      function close() {
        if (!box) return;
        if (work) work.abort();
        box.remove(); box = null; els = {}; world = null; missing = []; reading = false; problem = sel = last = ""; kind = "camps"; how = "view"; dayAt = 0;
        ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      L.tools.plan = { open, items: [{ id: "plan", t: "Campaign calendar", s: L.keyText("plan"), w: "campaigns promotions timeline schedule planning overlap conflict running today ends starts when why not showing content slots gantt" }] };
      ctx.signal.addEventListener("abort", close);
      return {
        update(c) { ctx = c; },
        busy: () => false,
        stop() { close(); if (style) style.remove(); delete L.tools.plan; },
        ask(msg) {
          if (msg.type === "toggle" && box) { close(); return { ok: true }; }
          if (msg.type === "open" || msg.type === "toggle") { open(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();

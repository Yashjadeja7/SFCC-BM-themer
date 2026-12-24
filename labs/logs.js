/* Tools › Logs, jobs and files: Ctrl+J (Cmd+J) opens a drawer at the bottom of
   any BM screen. BM keeps its logs as files, one for each server, day and
   level. This shows what's in them instead:

     Errors   from all log files together, the same error once, new ones first.
              Each says what it usually means, shows the lines of code it names
              (from the active code version) and whether it began with a release;
     Quotas   what BM counted against its limits, and what helps;
     Jobs     every job by its last run, failed ones first, with the run's
              steps, its log and the Impex files that changed while it ran;
     Files    BM's folders, in files.js.

   Errors and Jobs only read: BM's folders over WebDAV and its list of job runs,
   with the user's own session. Nothing that's read is stored on disk; what is kept is
   the time of the newest error you saw. While the drawer is open it looks again
   every ten seconds, but not when you've been away for five minutes, so it
   doesn't hold off BM's logout. The part without a page is in logs-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.logs || !L.api || !L.filesView) return;
  const G = L.logs, MIN = 60e3, HOUR = 60 * MIN, DATA = "data/v99_9/", enc = encodeURIComponent;
  const isKey = (e) => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === "KeyJ";
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const OPEN = "sfccThemer.logs";          // sessionStorage: this tab has the drawer open, on this view

  /* ---------- times, in the user's own zone ---------- */
  const two = (n) => String(n).padStart(2, "0");
  const clock = (t, sec) => { const d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()) + (sec ? ":" + two(d.getSeconds()) : ""); };
  const midnight = (back) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return d.getTime(); };
  function day(t) {
    if (t >= midnight(0)) return "Today";
    if (t >= midnight(1)) return "Yesterday";
    return new Date(t).toLocaleDateString(undefined, t >= midnight(6) ? { weekday: "short" } : Date.now() - t < 300 * 864e5 ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  }
  const stamp = (t, sec) => t ? (t >= midnight(0) ? "" : day(t) + " ") + clock(t, sec) : "";
  const mid = (t, sec) => stamp(t, sec).replace(/^Yesterday/, "yesterday");       // in the middle of a sentence
  const gmt = (t) => new Date(t).toISOString().slice(0, 19).replace("T", " ") + " GMT";

  const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z"/><path d="M20 20l-4-4"/></svg>', CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>';
  const ago = (t) => { const m = Math.floor((Date.now() - t) / MIN); return m < 1 ? "just now" : m < 60 ? m + " min ago" : stamp(t); };

  const STYLE = `
    .lg { position: absolute; left: 0; right: 0; bottom: 0; pointer-events: auto; display: flex; flex-direction: column; min-height: 220px; max-height: calc(100vh - 40px);
      background: var(--bg); color: var(--fg); border-top: 1px solid var(--line); box-shadow: 0 -8px 28px rgba(0,0,0,.22); font-size: 13px; line-height: 18px; }
    .lg [hidden] { display: none !important; }
    .lg button { font: inherit; }
    .lg svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; flex: none; }
    .lg-grip { position: absolute; left: 0; right: 0; top: -4px; height: 8px; cursor: ns-resize; touch-action: none; z-index: 1; }
    .lg-grip:hover, .lg-grip:focus-visible { background: var(--acc); opacity: .5; outline: none; }
    .lg-bar { display: flex; align-items: center; gap: 12px; flex: none; height: 50px; padding: 0 10px 0 20px; border-bottom: 1px solid var(--line); }
    .lg-tabs { display: flex; gap: 22px; align-self: stretch; margin-right: 10px; }
    .lg-tab { border: 0; border-bottom: 2px solid transparent; border-top: 2px solid transparent; background: none; padding: 0; color: var(--mut); cursor: pointer; white-space: nowrap; }
    .lg-tab:hover { color: var(--fg); }
    .lg-tab[aria-selected=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); }
    .lg-tab b { font-weight: 600; color: var(--bad); margin-left: 5px; }
    .lg-find { position: relative; flex: 0 1 280px; min-width: 120px; }
    .lg-find svg { position: absolute; left: 9px; top: 8px; color: var(--mut); }
    .lg-find input { width: 100%; box-sizing: border-box; height: 32px; padding: 0 10px 0 33px; border-radius: 8px; background: var(--bg0); }
    .lg-bar select { height: 32px; border-radius: 8px; max-width: 260px; }
    .lg-bar label { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; cursor: pointer; }
    .lg-bar input[type=checkbox] { margin: 0; accent-color: var(--acc); }
    .lg-say { flex: 1; min-width: 0; text-align: right; color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lg-say.bad { color: var(--warn); }
    .lg-x { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 0; border-radius: 7px; background: none; color: var(--mut); cursor: pointer; }
    .lg-x:hover { background: var(--bg2); color: var(--fg); }

    /* When it happened. */
    .lg-when { flex: none; display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 0 16px; padding: 9px 20px 6px; border-bottom: 1px solid var(--line); }
    .lg-when p { margin: 0; } .lg-when p small { display: block; font-size: 12px; color: var(--mut); }
    .lg-bars { display: flex; align-items: flex-end; height: 34px; border-bottom: 1px solid var(--line); border-radius: 2px; }
    .lg-bars:focus-visible { outline: 2px solid var(--acc); outline-offset: 3px; }
    .lg-b { flex: 1; align-self: stretch; display: flex; flex-direction: column; justify-content: flex-end; padding: 0 1px; min-width: 0; }
    .lg-b.any { cursor: pointer; }
    .lg-b i, .lg-b u { display: block; flex: none; background: var(--mut); opacity: .6; max-width: 16px; width: 100%; margin: 0 auto; }
    .lg-b u { background: var(--acc); opacity: 1; }
    .lg-b > :first-child { border-radius: 2px 2px 0 0; }
    .lg-b:hover, .lg-b.at { background: var(--bg2); }
    .lg-b.on { background: var(--tint); }
    .lg-axis { grid-column: 2; display: flex; justify-content: space-between; color: var(--mut); font-size: 11px; line-height: 15px; font-variant-numeric: tabular-nums; }

    .lg-main { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(320px, 40%) minmax(0, 1fr); }
    .lg-main.solo { grid-template-columns: 1fr; } .lg-main.solo .lg-detail { display: none; } .lg-main.solo .lg-list { border-right: 0; }
    .lg-list, .lg-detail { overflow: auto; overscroll-behavior: contain; min-height: 0; scrollbar-width: thin; }
    .lg-list { border-right: 1px solid var(--line); padding-bottom: 10px; }
    .lg-list:focus-visible { outline: 2px solid var(--acc); outline-offset: -2px; }
    .lg-h { position: sticky; top: 0; z-index: 1; background: var(--bg); padding: 11px 20px 5px; font-weight: 600; color: var(--mut); font-size: 12px; }
    .lg-h.new { color: var(--bad); }
    .lg-r { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 16px; padding: 7px 20px 8px 17px; border-left: 3px solid transparent; cursor: pointer; }
    .lg-r:hover { background: var(--bg2); }
    .lg-r[aria-selected=true] { background: var(--tint); border-left-color: var(--acc); }
    .lg-t, .lg-s { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lg-t { font-weight: 500; }
    .lg-s, .lg-r time { color: var(--mut); font-size: 12px; }
    .lg-r time, .lg-side { font-variant-numeric: tabular-nums; white-space: nowrap; text-align: right; }
    .lg-side { color: var(--mut); display: flex; justify-content: flex-end; align-items: flex-end; }
    .lg-bad { color: var(--bad) !important; } .lg-warn { color: var(--warn); }
    /* A job's last runs, oldest first: short is fine, tall and red failed. */
    .lg-past { display: inline-flex; align-items: flex-end; gap: 2px; height: 15px; }
    .lg-past i { width: 4px; height: 6px; border-radius: 1px; background: var(--mut); opacity: .55; }
    .lg-past i.f { height: 15px; background: var(--bad); opacity: 1; }
    .lg-none { padding: 18px 20px; color: var(--mut); }
    .lg-main.solo .lg-none { padding: 48px 20px; text-align: center; }
    .lg-none .btn { display: inline-block; margin-left: 10px; }
    .lg-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-align: left; text-decoration: none; }
    .lg-link:hover { text-decoration: underline; }

    .lg-detail { padding: 16px 24px 28px; }
    .lg-detail h2 { margin: 0; font-size: 16px; line-height: 23px; font-weight: 600; overflow-wrap: anywhere; }
    .lg-detail h3 { display: flex; gap: 8px; margin: 22px 0 8px; font-size: 13px; font-weight: 600; }
    .lg-detail h3 span { font-weight: 400; color: var(--mut); }
    .lg-detail p { margin: 5px 0; overflow-wrap: anywhere; }
    .lg-facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 18px; margin: 12px 0 0; }
    .lg-facts dt { color: var(--mut); } .lg-facts dd { margin: 0; overflow-wrap: anywhere; }
    .lg-do { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 14px 0; }
    .lg-do .btn { display: inline-flex; align-items: center; height: 32px; box-sizing: border-box; padding: 0 12px; border-radius: 7px; text-decoration: none; }
    .lg-code { font: 12.5px/18px Consolas, ui-monospace, Menlo, monospace; }
    .lg-pre { margin: 8px 0 0; padding: 12px 14px; border-radius: 8px; background: var(--bg0); font: 12px/18px Consolas, ui-monospace, Menlo, monospace; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; }
    .lg-pre .dim { color: var(--mut); } .lg-pre .mine { font-weight: 700; }
    .lg-pre .lg-link { font: inherit; color: inherit; } .lg-pre .lg-link:hover { color: var(--acc); }
    .lg-tell { margin: 0; padding: 0; list-style: none; max-width: 78ch; } .lg-tell li { position: relative; padding: 2px 0 2px 16px; } .lg-tell li::before { content: ""; position: absolute; left: 3px; top: 10px; width: 4px; height: 4px; border-radius: 50%; background: var(--mut); }
    .lg-src { border-radius: 8px; background: var(--bg0); padding: 8px 0; font: 12.5px/19px Consolas, ui-monospace, Menlo, monospace; tab-size: 4; overflow: hidden; }
    .lg-src div { display: grid; grid-template-columns: 48px minmax(0, 1fr); padding-right: 14px; } .lg-src div > span { white-space: pre-wrap; overflow-wrap: anywhere; }
    .lg-src i { font-style: normal; color: var(--mut); text-align: right; padding-right: 14px; user-select: none; } .lg-src .at { background: var(--tint); box-shadow: inset 3px 0 0 var(--bad); }
    /* How near to the limit. */
    .lg-meter { position: relative; height: 10px; border-radius: 3px; background: var(--bg0); margin: 16px 0 4px; max-width: 460px; overflow: hidden; } .lg-meter i { position: absolute; inset: 0 auto 0 0; border-radius: 3px; background: var(--mut); opacity: .75; } .lg-meter.over i { background: var(--bad); opacity: 1; } .lg-meter u { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--fg); }
    .lg-scale { display: flex; justify-content: space-between; max-width: 460px; color: var(--mut); font-size: 12px; }
    .lg-go { display: block; width: 100%; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--acc); padding: 10px 20px; text-align: left; cursor: pointer; } .lg-go:hover { background: var(--bg2); } .lg-go kbd { font: inherit; color: var(--mut); margin-left: 8px; }
    .lg-b.live { box-shadow: inset 2px 0 0 var(--fg); }
    .lg-rows { display: grid; grid-template-columns: max-content minmax(0, 1fr) max-content; gap: 5px 18px; }
    .lg-rows > * { overflow: hidden; text-overflow: ellipsis; }
    .lg-rows > :nth-child(3n) { text-align: right; color: var(--mut); font-variant-numeric: tabular-nums; }
    .lg-rows > :nth-child(3n + 1) { font-variant-numeric: tabular-nums; }
    /* Which step took the time. */
    .lg-steps { display: grid; grid-template-columns: minmax(90px, max-content) minmax(60px, 1fr) max-content; gap: 7px 18px; align-items: center; }
    .lg-steps > span { overflow-wrap: anywhere; }
    .lg-steps > div { position: relative; height: 10px; border-radius: 3px; background: var(--bg0); }
    .lg-steps > div i { position: absolute; top: 0; bottom: 0; min-width: 3px; border-radius: 3px; background: var(--mut); opacity: .7; }
    .lg-steps > div i.f { background: var(--bad); opacity: 1; }
    .lg-runs { display: flex; align-items: flex-end; gap: 3px; }
    .lg-run { width: 26px; height: 58px; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 2px; border: 0; border-radius: 5px; padding: 3px 0 4px; background: none; color: var(--bad); font-size: 11px; line-height: 12px; cursor: pointer; }
    .lg-run:hover { background: var(--bg2); }
    .lg-run i { width: 12px; border-radius: 2px 2px 0 0; background: var(--mut); opacity: .6; }
    .lg-run.f i { background: var(--bad); opacity: 1; }
    .lg-run[aria-pressed=true] { background: var(--tint); box-shadow: inset 0 -2px 0 var(--acc); }
    @media (max-width: 760px) { .lg-main { grid-template-columns: 1fr; grid-template-rows: 45% 55%; } .lg-list { border-right: 0; border-bottom: 1px solid var(--line); } .lg-say { display: none; } .lg-when { grid-template-columns: 1fr; } .lg-axis { grid-column: 1; } }
  `;

  L.register({
    id: "logs",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      const TABS = [["errors", "Errors"], ["quotas", "Quotas"], ["jobs", "Jobs"], ["files", "Files"]];
      let box = null, style = null, chip = null, back = null, els = {}, view = "errors", timer = 0, turn = 0, note = null, away = false, hand = Date.now();
      let drawn = "", detailOf = "", rows = [];
      const q = { errors: "", quotas: "", jobs: "", files: "" }, sel = { errors: "", quotas: "", jobs: "", files: "" };
      const trouble = {}, busy = {}, more = {};          // for each view
      const save = (patch) => ctx.setState(patch);
      const seenAt = () => { const s = ctx.state.logsSeen; return s && typeof s[ctx.host] === "number" ? s[ctx.host] : 0; };
      let since = seenAt();                              // "new" is after this, for as long as the drawer is open

      /* ---------- what's wrong, in words ---------- */
      function why(e, what) {
        if (e && e.name === "AbortError") return "";
        if (e && e.status === 401) return "BM says you're signed out.";
        if (e && (e.status === 403 || e.status === 404)) return "You don't have access to " + what + " on this BM.";
        return "Couldn't read " + what + ".";
      }
      async function load(v, fn, what) {
        if (busy[v]) { more[v] = true; return; }           // asked again meanwhile: once more after this
        busy[v] = true; say();
        do { more[v] = false; try { await fn(); trouble[v] = ""; } catch (e) { trouble[v] = why(e, what); } } while (more[v] && !signal.aborted);
        busy[v] = false;
        if (!signal.aborted) draw();
      }

      /* ---------- errors ---------- */
      const E = { files: new Map(), hours: 24, warn: false, max: 512e3, at: 0, slot: 0 };
      const SLOT = { 1: MIN, 24: 30 * MIN, 72: 60 * MIN };   // one bar, for each period
      const worthy = (e) => G.isError(e) || e.level === "WARN";
      // Only what's new in each file is asked for: its size says whether, and
      // from where on.
      // into: where they're kept. The drawer has its own, the look when a page opens too.
      // counted: the quota files instead, and every line of them.
      async function readErrors(from, max, into = E.files, counted = false) {
        const l = await L.dav.list("Logs/", false, signal), want = counted ? G.pickQuotas(l, from) : G.pickLogs(l, from, E.warn), worth = counted ? () => true : worthy;
        let bad = null, good = 0;
        await Promise.all(want.map(async (f) => {
          const was = into.get(f.path);
          if (was && was.size === f.size) { good++; return; }
          const more = was && f.size > was.size, at = more ? was.size : Math.max(0, f.size - max);
          try {
            const r = await L.dav.read(f.path, at, f.size, signal), on = more && !r.whole;
            const p = G.parseLog(on ? was.rest + r.text : r.text), last = p.entries.pop() || (on ? was.last : null);
            into.set(f.path, { size: f.size, start: on ? was.start : r.whole ? 0 : at, first: on ? was.first : p.entries.length ? p.entries[0].t : last ? last.t : 0,
              rest: p.rest || (on ? was.rest : ""), last, done: (on ? was.done : []).concat(p.entries.filter(worth)) });
            good++;
          } catch (e) { bad = e; }
        }));
        if (bad && !good) throw bad;
      }
      const errors = (from, of = E.files) => [...of.values()].flatMap((f) => f.last && worthy(f.last) ? f.done.concat(f.last) : f.done).filter((e) => e.t >= from && (E.warn || G.isError(e)));
      const loadErrors = () => load("errors", async () => {
        await readErrors(Date.now() - E.hours * HOUR, E.max); E.at = Date.now(); wentLive();
        // They're on the screen now: next time they aren't new any more.
        const newest = Math.max(0, ...errors(0).filter(G.isError).map((e) => e.t));
        if (box && view === "errors" && newest > seenAt()) { save({ logsSeen: Object.assign({}, ctx.state.logsSeen, { [ctx.host]: newest }) }); L.mem.drop(CHECK); }
      }, "the log files");
      // When the active code version went live, if BM says so. Asked once in five minutes.
      let live = null, liveAt = 0;
      function wentLive() {
        if (!L.source || Date.now() - liveAt < 5 * MIN) return;
        liveAt = Date.now();
        L.source.versions().then((v) => { const was = JSON.stringify(live), x = v.list[0]; live = v.sure && x && x.at ? x : null; if (!v.sure) liveAt = Infinity; if (box && was !== JSON.stringify(live)) { detailOf = ""; els.when.dataset.is = ""; draw(); } }, () => { liveAt = Infinity; });
      }
      // How far back everything was read: a long file only from its end.
      const readTo = () => Math.max(Date.now() - E.hours * HOUR, ...[...E.files.values()].filter((f) => f.start > 0).map((f) => f.first));
      // A time in the filter box, as anybody may have it: what happened then?
      const moment = (s) => { const m = /\d:\d\d|^\d{10}(\d{3})?$/.test(s) && L.readMoment(s, Intl.DateTimeFormat().resolvedOptions().timeZone); return m ? m.ms : 0; };
      function around(t) {
        const age = Date.now() - t; if (age > 72 * HOUR || age < -MIN) return false;
        E.hours = age < HOUR ? 1 : age < 24 * HOUR ? 24 : 72; E.slot = Math.floor(t / SLOT[E.hours]) * SLOT[E.hours]; els.hours.value = E.hours; els.find.value = q.errors = ""; els.list.scrollTop = 0; sel.errors = "";
        draw(); loadErrors(); return true;
      }
      function errorRows() {
        const every = errors(Date.now() - E.hours * HOUR), all = G.group(E.slot ? every.filter((e) => e.t >= E.slot && e.t < E.slot + SLOT[E.hours]) : every, since);
        const list = all.filter((g) => G.has(q.errors, [g.title, g.cause, g.code, g.where.join(" "), g.sites.join(" "), g.all[0].cat]));
        const row = (g) => ({ key: g.key, g, t: g.last, title: g.cause || g.title, sub: [g.where[0] + (g.where.length > 1 ? " and " + (g.where.length - 1) + " more" : ""), g.code, g.sites.join(", ")].filter((x) => x && !/^undefined/.test(x)).join(" · ") || g.all[0].cat,
          side: g.count > 1 ? g.count + " times" : "", level: g.level === "WARN" ? "Warning" : "" });
        const fresh = list.filter((g) => g.fresh), old = list.filter((g) => !g.fresh);
        const out = [], then = moment(q.errors);
        if (then) out.push({ go: then });
        if (fresh.length) out.push({ head: "New since " + stamp(since), fresh: true }, ...fresh.map(row));
        if (old.length) { if (fresh.length) out.push({ head: "Before that" }); out.push(...old.map(row)); }
        return { rows: out, count: fresh.filter((g) => g.level !== "WARN").length, total: every.length, kinds: all.length,
          none: then ? " " : q.errors && all.length ? "No error matches “" + q.errors + "”." : E.slot && E.at ? "No errors from " + stamp(E.slot) + " to " + clock(E.slot + SLOT[E.hours]) + "." : E.at ? "No errors in the last " + (E.hours === 1 ? "hour" : E.hours + " hours") + "." : "" };
      }
      // Bars over the period. What the chosen error has of them is coloured.
      function whenRow(got, key) {
        const step = SLOT[E.hours], to = Date.now(), from = to - E.hours * HOUR, bars = G.slots(errors(from), from, to, step, key), top = Math.max(1, ...bars.map((b) => b.n));
        els.when.hidden = view !== "errors" || !got.total;
        if (els.when.hidden) return;
        const words = (n) => n === 1 ? "1 error" : n + (E.warn ? " errors and warnings" : " errors");
        const range = (b) => stamp(b.t) + " to " + clock(b.t + step), tell = (b) => { els.whenSay.replaceChildren(b ? words(b.n) : words(got.total), h("small", "", b ? range(b) + (b.live ? ". " + live.id + " went live " + clock(live.at) : b.mine ? ", " + b.mine + " like the chosen one" : "") : E.slot ? "Only " + range({ t: E.slot }) + " is listed" : got.kinds + (got.kinds === 1 ? " kind" : " different ones") + ", " + (E.hours === 1 ? "last hour" : "last " + E.hours + " hours"))); };
        if (live) bars.forEach((b) => { b.live = b.t <= live.at && live.at < b.t + step; });
        const now = JSON.stringify([bars, E.slot, got.total, got.kinds, key]);
        if (els.when.dataset.is === now) return;
        els.when.dataset.is = now;
        els.whenTell = tell; els.whenBars = bars; tell(E.slot && bars.find((b) => b.t === E.slot));
        els.bars.replaceChildren(...bars.map((b) => {
          const e = h("div", "lg-b" + (b.n ? " any" : "") + (b.live ? " live" : "") + (b.t === E.slot ? " on" : ""));
          const part = (tag, n) => { const x = h(tag); x.style.height = Math.max(2, Math.round(n / top * 32)) + "px"; return x; };
          if (b.n - b.mine) e.append(part("i", b.n - b.mine)); if (b.mine) e.append(part("u", b.mine));
          return e;
        }));
        const mid = bars[Math.floor(bars.length / 2)];
        els.axis.replaceChildren(h("span", "", stamp(bars[0].t)), h("span", "", stamp(mid.t)), h("span", "", "Now"));
      }
      function pickSlot(b) { E.slot = !b || !b.n || E.slot === b.t ? 0 : b.t; els.list.scrollTop = 0; draw(); }
      // Long files are read from the end. Say so when that leaves a gap.
      function gap() {
        const from = Date.now() - E.hours * HOUR, cut = [...E.files.values()].filter((f) => f.start > 0 && f.first > from);
        if (!cut.length) return null;
        const p = h("div", "lg-none", (cut.length === 1 ? "One long file was" : cut.length + " long files were") + " only read back to " + stamp(Math.max(...cut.map((f) => f.first))) + ". "), b = h("button", "lg-link", "Read further back"); b.type = "button";
        b.addEventListener("click", () => { E.max *= 4; E.files.clear(); loadErrors(); });
        p.append(b);
        return p;
      }
      function errorDetail(d, r) {
        const g = r.g, i = Math.min(d.n || 0, g.all.length - 1), e = g.all[i];
        d.el.append(h("h2", "", clean(e.text || g.title)));
        if (g.cause) d.el.append(h("p", "lg-bad", clean(g.cause)));
        const when = h("span", "", stamp(e.t, true) + (g.count > 1 ? ", " + g.count + " times since " + mid(g.first) : "")); when.title = gmt(e.t);
        const since = live && !E.slot && G.sinceLive(g, live.at, readTo());
        d.el.append(facts([["When", when], ["Where", e.where], ["Site", e.site], ["Code", g.code && h("span", "lg-code", g.code)],
          ["New since", since && live.id + " went live " + mid(live.at) + ". It began " + G.took(Math.round(since.after / MIN) * MIN || MIN) + " later, and didn't happen in the " + G.took(Math.floor(since.quiet / (since.quiet > 2 * HOUR ? HOUR : MIN)) * (since.quiet > 2 * HOUR ? HOUR : MIN)) + " before."]]));
        const pub = G.publicLines(e), lines = d.all ? e.more : pub.lines, known = L.errors && L.errors.explain(e, g.cause, pub.lines);
        const acts = [action("Copy", (b) => copy(G.report(g, e), b))];
        if (e.job) acts.push(action("Runs of this job", () => go("jobs", e.job)));
        acts.push(action("Jobs at that time", () => { d.ran = d.ran && d.ran.t === e.t ? null : { t: e.t }; d.draw(); }));
        if (!d.all && pub.hidden) acts.push(action("Show request and session", () => { d.all = true; d.draw(); }));
        if (g.all.length > 1) {
          const older = action("Older", () => { d.n = i + 1; d.all = false; d.draw(); }), newer = action("Newer", () => { d.n = i - 1; d.all = false; d.draw(); });
          older.disabled = i >= g.all.length - 1; newer.disabled = i <= 0;
          acts.push(newer, older, h("span", "mut", (i + 1) + " of " + g.count));
        }
        d.el.append(bar(acts));
        if (d.ran && d.ran.t === e.t) jobsThen(d);
        meaning(d.el, known);
        const at = d.at && lines.some((x) => G.placeIn(x) === d.at) ? d.at : e.code;
        if (L.source && /:\d+$/.test(at)) codeOf(d, e, at);
        if (lines.length) d.el.append(h("h3", "", "In the log"), pre(lines, L.source && ((p) => { d.at = p; d.draw(); })));
      }
      function meaning(el, known) {
        if (!known) return;
        const l = h("ul", "lg-tell"), more = [], on = (id) => L.tools && L.tools[id]; known.check.forEach((c) => l.append(h("li", "", c)));
        if (known.code && on("code")) more.push(action("Look for it in Code", () => on("code").open(known.code)));
        if (known.meta && on("export")) more.push(action("Look for it in this BM's attributes", () => on("export").open("metadata", known.meta)));
        if (known.quota) more.push(action("Open Quotas", () => go("quotas")));
        el.append(h("h3", "", "What this usually means"), h("p", "", clean(known.what)), l); if (more.length) el.append(bar(more));
      }
      // The lines that the error names, as they are now.
      function codeOf(d, e, at) {
        const title = h("h3", "", "Code"), el = h("div"); title.append(h("span", "", at)); d.el.append(title, el);
        const show = (x) => {
          if (!el.isConnected) return;
          if (x.e) { el.replaceChildren(h("p", "mut", x.e.said || (x.e.status === 401 ? "BM says you're signed out." : x.e.status === 403 || x.e.status === 404 ? "BM doesn't let you read the code." : "Couldn't read the code."))); return; }
          const src = h("div", "lg-src"), open = L.tools && L.tools.code, late = x.sure && x.live && e.t < x.live;
          x.lines.forEach(([n, s]) => { const r = h("div", n === x.line ? "at" : ""); r.append(h("i", "", String(n)), h("span", "", s)); src.append(r); });
          el.replaceChildren(x.lines.length ? src : h("p", "mut", "The file is shorter than that now, so it has changed since."),
            h("p", "mut", late ? "As it is in " + x.version + ". That went live after this error, so the line may be another one." : x.sure ? "From " + x.version + ", the active version." : "From " + x.version + ". BM doesn't say whether that's the active version."));
          if (open) el.append(bar([action("Open in Code", () => open.open(at))]));
        };
        const had = d.code && d.code.at === at && d.code.x; if (had) { show(had); return; }
        el.append(h("p", "mut", "Reading the code…"));
        L.source.lines(at, 4).then((x) => x, (e) => ({ e })).then((x) => { d.code = { at, x }; show(x); });
      }
      // The jobs that were running then, or had ended in the ten minutes before.
      function jobsThen(d) {
        const r = d.ran, el = h("div"); d.el.append(h("h3", "", "Jobs at that time"), el);
        if (!r.list && !r.bad) {
          el.append(h("p", "mut", "Looking for them…")); if (r.asking) return; r.asking = true;
          askRuns({ bool_query: { must: [term("start_time", "less", [new Date(r.t + MIN).toISOString()]), term("start_time", "greater", [new Date(r.t - 12 * HOUR).toISOString()])] } }, 0, 50)
            .then((l) => { r.list = G.during(l, r.t - 10 * MIN, r.t + MIN); }, (e) => { r.bad = why(e, "the job runs"); }).then(() => { if (d.ran === r) d.draw(); });
          return;
        }
        el.append(r.bad ? h("p", "mut", r.bad) : r.list.length ? runList(r.list) : h("p", "mut", "No job was running."));
      }
      function runList(list) {
        const t = h("div", "lg-rows");
        list.slice(0, 40).forEach((x) => { const b = h("button", "lg-link", x.job); b.type = "button"; b.addEventListener("click", () => { J.picked[x.job] = x.id; go("jobs", x.job); }); t.append(h("span", "mut", clock(x.start, true)), b, h("span", x.state === "failed" ? "lg-bad" : "", x.state === "failed" ? "failed" : x.state === "running" ? "still running" : G.took(x.ms))); });
        return t;
      }

      /* ---------- quotas ---------- */
      const Q = { files: new Map(), at: 0 };
      const LEVELS = [["BM stopped the script", "BM stopped the script when it went over this limit."], ["Over the limit", "This went over the limit. BM doesn't stop it, but it slows the site down, and may be stopped one day."], ["Close to the limit", "Nothing has been stopped yet. BM writes this down when it comes close to the limit."], ["BM's own, only for its information", "BM counts this for itself. There's nothing you have to do about it."]];
      const PLACES = { SF: "On the storefront", JOB: "In jobs", BM: "In Business Manager" };
      const loadQuotas = () => load("quotas", async () => { await readErrors(Date.now() - E.hours * HOUR, 512e3, Q.files, true); Q.at = Date.now(); }, "the log files");
      function quotaRows() {
        const from = Date.now() - E.hours * HOUR, all = L.errors.quotas([...Q.files.values()].flatMap((f) => f.last ? f.done.concat(f.last) : f.done).filter((e) => e.t >= from)), out = [];
        const list = all.filter((x) => G.has(q.quotas, [x.name, x.what, x.scope, ...x.spots.map((s) => s[0])]));
        LEVELS.forEach(([head], n) => { const l = list.filter((x) => x.level === n); if (l.length) out.push({ head }, ...l.map((x) => ({ key: x.key, x, t: x.last, is: x.times, title: x.what || x.name, sub: [x.what && x.name, x.spots[0] && x.spots[0][0] + (x.spots.length > 1 ? " and " + (x.spots.length - 1) + " more" : "")].filter(Boolean).join(" · "), side: n < 3 && x.max !== null && x.limit ? x.max.toLocaleString("en") + " of " + x.limit.toLocaleString("en") : x.times.toLocaleString("en") + (x.times === 1 ? " time" : " times") }))); });
        return { rows: out, count: 0, none: q.quotas && all.length ? "No quota matches “" + q.quotas + "”." : Q.at ? "Nothing came close to one of BM's limits in the last " + (E.hours === 1 ? "hour" : E.hours + " hours") + "." : "" };
      }
      function quotaDetail(d, r) {
        const x = r.x, n = (v) => v.toLocaleString("en"), when = h("span", "", stamp(x.last) + (x.first < x.last ? ", first " + mid(x.first) : "")); when.title = gmt(x.last);
        d.el.append(h("h2", "", x.what || x.name), h("p", x.level === 0 ? "lg-bad" : "", LEVELS[x.level][1]));
        if (x.level < 3 && x.limit && x.max !== null) {
          const top = Math.max(x.limit, x.max), m = h("div", "lg-meter" + (x.max > x.limit ? " over" : "")), i = h("i"), s = h("div", "lg-scale"); i.style.width = x.max / top * 100 + "%"; m.append(i);
          if (x.max > x.limit || x.warn) { const u = h("u"); u.style.left = (x.max > x.limit ? x.limit : x.warn) / top * 100 + "%"; u.title = x.max > x.limit ? "The limit" : "BM warns from here"; m.append(u); }
          s.append(h("span", "", "Highest: " + n(x.max)), h("span", "", "Limit: " + n(x.limit))); d.el.append(m, s);
        }
        d.el.append(facts([["Quota", h("span", "lg-code", x.name)], ["Counted", PLACES[x.scope] || x.scope], ["Times", n(x.times)], ["Last", when]]));
        if (x.help && x.level < 3) d.el.append(h("h3", "", "What helps"), h("p", "", x.help));
        if (x.spots.length) { const t = h("div", "lg-rows"); x.spots.slice(0, 40).forEach(([where, times]) => t.append(h("span", "", clean(where)), h("span"), h("span", "", n(times) + (times === 1 ? " time" : " times")))); d.el.append(h("h3", "", "Where"), t); }
        const known = x.spots[0] && /^([\w]+)-\w+$/.exec(x.spots[0][0]), acts = [action("Copy", (b) => copy(G.mask([x.what, x.name + (x.scope ? "@" + x.scope : ""), x.limit !== null && "Limit " + n(x.limit) + (x.max !== null ? ", highest " + n(x.max) : ""), ...x.spots.slice(0, 20).map((s) => s[0] + ": " + s[1] + " times")].filter(Boolean).join("\n")) + "\n", b))];
        if (known && L.tools && L.tools.code) acts.push(action("Open " + known[1] + ".js in Code", () => L.tools.code.open("controllers/" + known[1] + ".js")));
        d.el.append(bar(acts));
      }

      /* ---------- jobs ---------- */
      const J = { runs: new Map(), names: null, from: 0, to: 0, full: new Map(), picked: {}, asked: new Map() };      // from, to: all runs that started between them are here. asked: job -> how many of its runs were asked for
      const RUN = "id,job_id,start_time,end_time,duration,status,execution_status,exit_status.(**),log_file_path,is_log_file_existing";
      const askRuns = async (query, start, count) => ((await L.api(DATA + "job_execution_search", { query, sorts: [{ field: "start_time", sort_order: "desc" }], start, count, select: "(total,hits.(" + RUN + "))" }, signal)).hits || [])
        .map(G.run).filter((r) => { if (r.id) J.runs.set(r.id, r); return r.id; });
      const term = (field, operator, values) => ({ term_query: { fields: [field], operator, values } });
      const ofJob = (job, count) => askRuns(term("job_id", "is", [job]), 0, count).then((l) => { J.asked.set(job, Math.max(count, J.asked.get(job) || 0)); return l; });
      const failedSince = (t) => askRuns({ bool_query: { must: [term("status", "one_of", ["ERROR"]), term("start_time", "greater", [new Date(t).toISOString()])] } }, 0, 50);
      // A run that's still waiting has no start.
      const starts = (l) => l.map((r) => r.start).filter(Boolean), newest = (l) => Math.max(0, ...starts(l)), oldest = (l) => Math.min(...starts(l));
      // What started since the last look, and how the runs ended that were going on
      // then. After a long break there can be too many: then at least what failed.
      async function newRuns(show) {
        const got = [], to = J.to, open = [...J.runs.values()].filter((r) => r.state === "running").map((r) => r.id);
        for (let page, n = 0; n < 200; n += 25) {
          page = await askRuns({ match_all_query: {} }, n, 25).then(show);
          got.push(...page);
          if (!page.length || oldest(page) <= to) break;
          if (n === 175) await failedSince(to).then(show);
        }
        const seen = new Set(got.map((r) => r.id)), jobs = new Set(open.filter((id) => !seen.has(id)).map((id) => J.runs.get(id).job));
        await Promise.all([...jobs].slice(0, 10).map((job) => ofJob(job, 12).then(show, () => {})));
        J.to = Math.max(to, newest(got));
      }
      // BM needs about 70 ms for each run it lists: ask for what matters first,
      // in small parts, and show each part when it's there.
      const loadJobs = () => load("jobs", async () => {
        const show = (x) => { if (!signal.aborted) draw(); return x; };
        if (J.from) { await newRuns(show); return; }
        const pages = [0, 25, 50, 75].map((n) => askRuns({ match_all_query: {} }, n, 25).then(show));
        const failed = failedSince(Date.now() - 7 * 24 * HOUR).then(show);
        L.api(DATA + "job_search", { query: { match_all_query: {} }, count: 200, select: "(total,hits.(id,configuration_name,configuration_target_domain))" }, signal)
          .then((j) => { J.names = new Map((j.hits || []).map((x) => [String(x.id), { c: x.configuration_name, g: x.configuration_target_domain }])); draw(); }, () => {});
        const latest = (await Promise.all(pages)).flat();
        await failed;
        J.to = newest(latest); J.from = Math.min(oldest(latest), Date.now());
        // It failed on Monday, but did it run since? Only the job's own list tells.
        await Promise.all(G.jobs([...J.runs.values()]).filter((j) => j.last.state === "failed" && j.last.start < J.from).slice(0, 15).map((j) => ofJob(j.job, 5).catch(() => {})));
      }, "the job runs");
      function jobRows() {
        const all = G.jobs([...J.runs.values()]), list = all.filter((j) => G.has(q.jobs, [j.job]));
        const row = (j) => {
          const ok = j.runs.findIndex((r) => r.state !== "failed"), inRow = ok < 0 ? j.runs.length : ok;
          const on = j.runs.find((r) => r.id === J.picked[j.job]) || j.last, usual = j.last.state === "failed" ? 0 : G.slower(j.runs, j.last);
          return { key: j.job, t: j.last.start, title: j.job, is: [j.last.id, j.last.state, on.state].join(),
            sub: j.last.state === "failed" ? (inRow > 1 ? "Failed " + inRow + " times in a row" : "Failed") + (j.last.code ? " · " + j.last.code : "") : (j.last.state === "running" ? "Running" + (usual ? " for " + G.took(G.lasted(j.last)) : "") : "Took " + G.took(j.last.ms)) + (usual ? ", usually " + G.took(usual) : "") + (j.last.state !== "running" && j.fails ? " · " + j.fails + " of the last " + j.runs.length + " failed" : ""),
            subBad: j.last.state === "failed", subWarn: !!usual, past: j.runs.slice(0, 12).reverse().map((r) => r.state === "failed") };
        };
        const part = (head, state) => { const l = list.filter((j) => j.last.state === state); return l.length ? [{ head }, ...l.map(row)] : []; };
        const out = [...part("Last run failed", "failed"), ...part("Running", "running"), ...part("Finished", "ok")];
        const idle = q.jobs && J.names ? [...J.names.keys()].filter((n) => !all.some((j) => j.job === n) && G.has(q.jobs, [n])) : [];
        if (idle.length) out.push({ head: "Not run lately" }, ...idle.slice(0, 50).map((n) => ({ key: n, title: n, sub: "" })));
        return { rows: out, count: 0, none: q.jobs && (all.length || J.names) ? "No job matches “" + q.jobs + "”." : J.from ? "No job has run." : "" };
      }
      function jobDetail(d, r) {
        const job = r.key, mine = G.jobs([...J.runs.values()].filter((x) => x.job === job))[0];
        if (!d.asking && !d.failed && !(J.asked.get(job) >= 12)) {
          d.asking = true;
          ofJob(job, 12).then(() => {}, () => { d.failed = true; }).then(() => { d.asking = false; d.draw(); });
        }
        const noRuns = () => { const p = h("p", "mut", mine ? "Couldn't read all of its runs. " : "Couldn't read its runs. "), b = h("button", "lg-link", "Try again"); b.type = "button"; b.addEventListener("click", () => { d.failed = false; d.draw(); }); p.append(b); return p; };
        d.el.append(h("h2", "", job));
        const acts = [], to = jobLink(job);
        if (to) acts.push(link("Open job", to));
        if (!mine) { d.el.append(d.failed ? noRuns() : h("p", "mut", d.asking ? "Looking for its runs…" : "No runs found.")); if (acts.length) d.el.append(bar(acts)); return; }
        const run = mine.runs.find((x) => x.id === J.picked[job]) || mine.last, usual = run.state === "failed" ? 0 : G.slower(mine.runs, run), end = (run.state === "running" ? "still running" + (usual ? " after " + G.took(G.lasted(run)) : "") : "took " + G.took(run.ms)) + (usual ? ". It usually takes " + G.took(usual) : "");
        const when = h("span", "", stamp(run.start, true) + ", " + end); when.title = gmt(run.start);
        d.el.append(facts([["Run", h("span", run.state === "failed" ? "lg-bad" : "", run.state === "failed" ? "Failed" : run.state === "running" ? "Running" : "Finished")], ["Started", when], ["Exit code", run.code && h("span", "lg-code", run.code)]]));
        if (run.log) acts.push(link("Open log file", L.dav.url(run.log), true));
        acts.push(action("Errors of this job", () => { q.errors = job; go("errors"); }));
        d.el.append(bar(acts));
        if (mine.runs.length > 1) {
          // How long each took, oldest first.
          const list = h("div", "lg-runs"), past = mine.runs.slice(0, 20), top = Math.max(1, ...past.map((x) => x.ms || 0)), bad = past.filter((x) => x.state === "failed").length;
          past.slice().reverse().forEach((x) => {
            const b = h("button", "lg-run" + (x.state === "failed" ? " f" : "")), i = h("i"); b.type = "button";
            i.style.height = Math.max(3, Math.round((x.ms || 0) / top * 34)) + "px";
            b.title = stamp(x.start) + ", " + (x.state === "failed" ? "failed after " + G.took(x.ms) : x.state === "running" ? "running" : "took " + G.took(x.ms)); b.setAttribute("aria-label", b.title);
            b.setAttribute("aria-pressed", String(x === run));
            b.append(...(x.state === "failed" ? ["×"] : []), i);
            b.addEventListener("click", () => { J.picked[job] = x.id; d.draw(); });
            list.append(b);
          });
          const title = h("h3", "", "Last " + past.length + " runs"); title.append(h("span", "", bad ? bad + " failed" : "none failed"));
          d.el.append(title, list);
        }
        if (d.failed) d.el.append(noRuns());
        const others = J.from && run.start >= J.from ? G.during([...J.runs.values()], run.start, run.end || Date.now(), job) : [];
        if (others.length) d.el.append(h("h3", "", "Ran at the same time"), runList(others));
        const parts = h("div"); d.el.append(parts);
        const got = J.full.get(run.id);
        if (got) runParts(parts, run, got); else {
          parts.append(h("p", "mut", "Reading this run…"));
          readRun(run).then((x) => { if (run.state !== "running") J.full.set(run.id, x); if (parts.isConnected) { parts.replaceChildren(); runParts(parts, run, x); } });
        }
      }
      // A run's steps, its log, and what it left in Impex. Each may be missing.
      async function readRun(run) {
        const out = { steps: [], log: "", cut: false, files: null };
        const none = () => {};
        await Promise.all([
          L.api(DATA + "jobs/" + enc(run.job) + "/executions/" + enc(run.id) + "?select=" + enc("(**)"), null, signal).then((x) => { const full = G.run(x); out.steps = full.steps; run.log = run.log || full.log; }, none)
            .then(async () => { if (run.log) { const t = await tail(run.log); out.log = t.text; out.cut = t.cut; } }).catch(none),
          files(run.state === "running" || !F.at || F.at < run.end + 5000).then((all) => { out.files = G.filesOf(all, run); }, none)
        ]);
        return out;
      }
      function runParts(el, run, x) {
        const first = x.log && run.state === "failed" ? G.parseLog(x.log).entries.find(G.isError) : null;
        if (first) {
          const g = G.group([first], 0)[0];
          el.append(h("h3", "", "First error"), h("p", "", clean(g.title)));
          if (g.cause) el.append(h("p", "lg-bad", clean(g.cause)));
          if (g.code) el.append(h("p", "lg-code", g.code));
          el.append(bar([action("Copy", (b) => copy(run.job + "\n\n" + G.report(g), b))]));
          meaning(el, L.errors.explain(first, g.cause, G.publicLines(first).lines));
        }
        if (x.steps.length) {
          const t = h("div", "lg-steps"), from = Math.min(...x.steps.map((s) => s.start || Infinity)), len = Math.max(1, ...x.steps.map((s) => s.start + s.ms - from));
          x.steps.forEach((s) => {
            const line = h("div"), i = h("i", s.state === "failed" ? "f" : ""); i.style.left = Math.min(98, Math.max(0, (s.start - from) / len * 100)) + "%"; i.style.width = Math.min(100, s.ms / len * 100) + "%"; line.append(i);
            const name = h("span", s.state === "failed" ? "lg-bad" : "", s.id + (s.scope ? " (" + s.scope + ")" : "") + (s.state === "failed" ? ", failed" : "")); name.title = "Started " + clock(s.start, true);
            t.append(name, line, h("span", "mut", s.state === "running" ? "running" : G.took(s.ms)));
          });
          el.append(h("h3", "", "Steps"), t);
        }
        if (x.files) {
          el.append(h("h3", "", "Changed in Impex during this run"));
          if (x.files.length) {
            const t = h("div", "lg-rows");
            x.files.slice(0, 100).forEach((f) => { const b = h("button", "lg-link", f.path.replace(/^Impex\//, "")); b.type = "button"; b.addEventListener("click", () => go("files", f.path)); t.append(h("span", "mut", clock(f.at, true)), b, h("span", "", G.size(f.size))); });
            el.append(t);
          } else el.append(h("p", "mut", "No files."));
        }
        el.append(h("h3", "", "Log"));
        if (!x.log) { el.append(h("p", "mut", run.log ? "Couldn't read the log." : "This run wrote no log.")); return; }
        if (x.cut) el.append(h("p", "mut", "The last " + G.size(TAIL) + ". The whole log is behind “Open log file”."));
        el.append(pre(x.log.split("\n")));
      }
      let apps = null;
      function jobLink(job) {
        apps = apps || L.bases();
        const n = J.names && J.names.get(job);
        if (!apps.admin || !n || !L.search) return "";
        const a = L.search.address({ k: "job", id: job, c: n.c, g: n.g });
        return a ? apps.admin + a.path : "";
      }

      /* ---------- files ---------- */
      // All of Impex, for what changed during a job and for finding a file.
      const F = { list: null, at: 0, asking: null };
      const files = (again) => !again && F.list ? Promise.resolve(F.list) : F.asking = F.asking || L.dav.list("Impex/", true, signal)
        .then((l) => { F.at = Date.now(); return F.list = l.filter((f) => !f.dir).sort((a, b) => b.at - a.at); }).finally(() => { F.asking = null; });
      const TAIL = 200e3;
      async function tail(path) {
        const dir = path.split("/").slice(0, -1).join("/") + "/", name = path.split("/").pop();
        // Its size now: a log grows, and what went wrong is at its end.
        const f = (await L.dav.list(dir, false, signal)).find((x) => x.name === name);
        if (!f) throw Object.assign(new Error("gone"), { status: 404 });
        if (!f.size) return { text: "", cut: false };
        const from = Math.max(0, f.size - TAIL), r = await L.dav.read(path, from, f.size, signal);
        return { text: from && !r.whole ? r.text.slice(r.text.indexOf("\n") + 1) : r.text.slice(-TAIL), cut: from > 0 };
      }
      const fv = L.filesView({ signal, host: ctx.host, files, known: () => F.list, tail, why, stamp, gmt, clean: (t) => clean(t), pre: (l) => pre(l), facts: (l) => facts(l), copy: (t, b) => copy(t, b),
        at: (name) => { VIEWS.files.find = name; if (view === "files" && els.find) { els.find.value = q.files = ""; findName(); } }, changed: () => { if (F.list) files(true).then(() => fv.draw(), () => {}); } });

      /* ---------- pieces ---------- */
      const priv = () => !!(ctx.settings.labs.privacy && ctx.state.privacy);
      const clean = (s) => { s = String(s); if (s.length > 3000) s = s.slice(0, 3000) + "…"; return priv() ? G.mask(s) : s; };
      function action(text, fn) { const b = h("button", "btn", text); b.type = "button"; b.addEventListener("click", () => fn(b)); return b; }
      function link(text, url, tab) { const a = h("a", "btn", text); a.href = url; if (tab) { a.target = "_blank"; a.rel = "noopener"; } return a; }
      const facts = (list) => { const d = h("dl", "lg-facts"); list.forEach(([name, v]) => { if (!v) return; const x = h("dd"); x.append(v); d.append(h("dt", "", name), x); }); return d; };
      const bar = (list) => { const d = h("div", "lg-do"); d.append(...list); return d; };
      async function copy(text, b) {
        const was = b.textContent;
        try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch (e) { b.textContent = "Couldn't copy"; }
        setTimeout(() => { b.textContent = was; }, 1500);
      }
      // Errors stand out, the site's own code is bold, BM's inner workings step back.
      // to: what happens when a place in the site's code is pressed.
      function pre(lines, to) {
        const el = h("pre", "lg-pre"), MAX = 3000;
        lines.slice(-MAX).forEach((l) => {
          const cls = /^\[[^\]]+\] (ERROR|FATAL) |^(Caused by: )?[\w$.]*(Exception|Error): /.test(l) ? "lg-bad" : /^\[[^\]]+\] WARN /.test(l) ? "lg-warn" : /\/cartridge\//.test(l) ? "mine" : /^\s+at |^-+$|^\[[^\]]+\] (INFO|DEBUG|TRACE) /.test(l) ? "dim" : "";
          const place = to && cls === "mine" && G.placeIn(l);
          if (/:\d+$/.test(place || "")) { const b = h("button", "lg-link mine", clean(l)); b.type = "button"; b.title = "Show these lines of the code"; b.addEventListener("click", () => to(place)); el.append(b, "\n"); return; }
          el.append(cls ? h("span", cls, clean(l)) : clean(l), "\n");
        });
        return el;
      }

      /* ---------- the drawer ---------- */
      const VIEWS = { errors: { rows: errorRows, detail: errorDetail, load: loadErrors, find: "Filter errors, or paste a time" }, quotas: { rows: quotaRows, detail: quotaDetail, load: loadQuotas, find: "Find a quota" }, jobs: { rows: jobRows, detail: jobDetail, load: loadJobs, find: "Find a job" }, files: { load: () => load("files", fv.load, "BM's folders"), find: "Find a file in Impex" } };
      function draw() {
        if (!box) return;
        const inFiles = view === "files", n = errorRows().count;
        els.main.classList.toggle("files", inFiles);
        els.tabs.forEach((b) => { const on = b.dataset.v === view; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
        els.count.textContent = n ? String(n) : ""; els.count.hidden = !n; els.count.title = n + " new";
        els.hours.hidden = view !== "errors" && view !== "quotas"; els.warn.hidden = view !== "errors";
        if (inFiles) { els.main.classList.remove("solo"); els.when.hidden = true; fv.draw(); say(); return; }
        const v = VIEWS[view], got = v.rows();
        rows = got.rows.filter((r) => r.key);
        // The top one is what people came for.
        if (rows.length && (!sel[view] || !busy[view] && !rows.some((r) => r.key === sel[view]))) sel[view] = rows[0].key;
        const cur = rows.find((r) => r.key === sel[view]);
        els.main.classList.toggle("solo", !rows.length);
        whenRow(got, cur && cur.g ? cur.g.key : "");
        const now = JSON.stringify([view, q[view], got.none, trouble[view], got.rows.map((r) => r.head || r.go || [r.key, r.t && ago(r.t), r.title, r.sub, r.side, r.past]), busy[view] && !rows.length]);
        if (now !== drawn) {
          drawn = now;
          const top = els.list.scrollTop, g = view === "errors" ? gap() : null;
          els.list.replaceChildren(...got.rows.map((r, i) => {
            if (r.head) return h("div", "lg-h" + (r.fresh ? " new" : ""), r.head);
            if (r.go) { const old = Date.now() - r.go > 72 * HOUR; if (old || r.go > Date.now() + MIN) return h("div", "lg-none", old ? stamp(r.go) + " is more than 3 days ago. BM packs older logs into the folder Logs/log_archive." : stamp(r.go) + " is still to come."); const b = h("button", "lg-go", "Show what happened around " + mid(r.go)); b.type = "button"; b.append(h("kbd", "", "Enter")); b.addEventListener("click", () => around(r.go)); return b; }
            const e = h("div", "lg-r"), t = h("time", "", r.t ? r.short ? clock(r.t) : ago(r.t) : ""), s = h("div", "lg-s" + (r.subBad ? " lg-bad" : r.subWarn ? " lg-warn" : ""), clean(r.sub || "")), side = h("span", "lg-side", r.side || "");
            if (r.t) t.title = gmt(r.t);
            if (r.level) s.prepend(h("span", "lg-warn", r.level + (r.sub ? " · " : "")));
            if (r.past && r.past.length > 1) { const p = h("span", "lg-past"), bad = r.past.filter(Boolean).length; p.append(...r.past.map((f) => h("i", f ? "f" : ""))); p.title = (bad || "None") + " of the last " + r.past.length + " runs failed"; side.append(p); }
            e.append(h("div", "lg-t", clean(r.title)), t);
            if (s.textContent || side.childNodes.length) e.append(s, side);
            e.id = "lg-" + i; e.dataset.key = r.key; e.setAttribute("role", "option");
            return e;
          }), ...(rows.length ? [] : [nothing(got)]), ...(g ? [g] : []));
          els.list.scrollTop = top;
        }
        mark();
        // Leave the right side alone while it's being read, unless there's more.
        const id = view + "|" + (cur ? cur.key + "|" + (cur.g ? cur.g.count : view === "jobs" ? cur.is + "|" + !!J.names : cur.is || "") : "");
        if (id !== detailOf) { detailOf = id; detail(cur); }
        say();
      }
      function nothing(got) {
        const t = trouble[view], e = h("div", "lg-none", t || (busy[view] || !got.none ? "Reading…" : got.none));
        if (t) e.append(action("Try again", () => VIEWS[view].load()));
        else if (view === "errors" && E.slot) e.append(action("Show all", () => pickSlot(null)));
        return e;
      }
      let last = null;
      function detail(r) {
        const same = last && r && last.key === view + r.key;
        const top = same ? els.detail.scrollTop : 0;
        const d = same ? last : last = { key: r ? view + r.key : "", n: 0, all: false };
        d.el = els.detail;
        d.draw = () => {
          if (!box || last !== d) return;
          els.detail.replaceChildren();
          const cur = rows.find((x) => view + x.key === d.key);
          if (cur) VIEWS[view].detail(d, cur);
        };
        d.draw();
        els.detail.scrollTop = top;
      }
      function mark() {
        let on = null;
        els.list.querySelectorAll(".lg-r").forEach((e) => { const is = e.dataset.key === sel[view]; e.setAttribute("aria-selected", String(is)); if (is) on = e; });
        if (on) els.list.setAttribute("aria-activedescendant", on.id); else els.list.removeAttribute("aria-activedescendant");
        return on;
      }
      function pick(key, scroll) { sel[view] = key; const e = mark(); if (e && scroll) e.scrollIntoView({ block: "nearest" }); draw(); }
      function step(d) {
        if (!rows.length) return;
        const i = rows.findIndex((r) => r.key === sel[view]);
        pick(rows[i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + d))].key, true);
      }
      // The line in the bar: only what's out of the ordinary.
      function say() {
        if (!box) return;
        const t = trouble[view];
        els.say.classList.toggle("bad", !!t);
        els.say.textContent = t && rows.length && view !== "files" ? t : away ? "Paused while you're away" : note || "";
      }
      function findName() { els.find.placeholder = VIEWS[view].find; els.find.setAttribute("aria-label", VIEWS[view].find); }
      function go(v, key) {
        view = v; note = null;
        if (key) { sel[v] = key; if (v === "errors") E.slot = 0; else q[v] = ""; }
        try { sessionStorage.setItem(OPEN, v); } catch (e) {}
        els.find.value = q[v]; findName();
        drawn = detailOf = ""; els.list.scrollTop = 0; if (v === "files") rows = [];
        draw();
        if (v === "files" && key) { fv.show(key); return; }
        const e = mark(); if (e) e.scrollIntoView({ block: "center" });
        VIEWS[v].load();
      }
      function build() {
        const ui = ctx.ui;
        style = style || ui.css(STYLE + L.filesView.STYLE);
        box = h("section", "lg"); box.setAttribute("aria-label", "Logs, jobs and files");
        const grip = h("div", "lg-grip"), top = h("div", "lg-bar"), tabs = h("div", "lg-tabs"), main = h("div", "lg-main");
        els = {};
        tabs.setAttribute("role", "tablist");
        els.tabs = TABS.map(([id, name]) => { const b = h("button", "lg-tab", name); b.type = "button"; b.dataset.v = id; b.setAttribute("role", "tab"); b.addEventListener("click", () => go(id)); return b; });
        els.count = h("b"); els.tabs[0].append(els.count);
        tabs.append(...els.tabs);
        tabs.addEventListener("keydown", (e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; const i = (TABS.findIndex((t) => t[0] === view) + d + TABS.length) % TABS.length; go(TABS[i][0]); els.tabs[i].focus(); });
        els.find = h("input"); els.find.type = "text"; els.find.spellcheck = false; els.find.autocomplete = "off"; els.find.maxLength = 120;
        const find = h("div", "lg-find"); find.innerHTML = LENS; find.append(els.find);
        els.find.addEventListener("input", () => { q[view] = els.find.value.trim(); if (view === "files") { fv.find(q.files); return; } els.list.scrollTop = 0; draw(); });
        els.hours = h("select"); els.hours.setAttribute("aria-label", "How far back");
        [[1, "Last hour"], [24, "Last 24 hours"], [72, "Last 3 days"]].forEach(([n, t]) => { const o = h("option", "", t); o.value = n; o.selected = n === E.hours; els.hours.append(o); });
        els.hours.addEventListener("change", () => { E.hours = +els.hours.value; E.slot = 0; draw(); VIEWS[view].load(); });
        els.when = h("div", "lg-when"); els.whenSay = h("p"); els.bars = h("div", "lg-bars"); els.axis = h("div", "lg-axis"); els.when.append(els.whenSay, els.bars, els.axis); els.when.hidden = true;
        els.bars.tabIndex = 0; els.bars.setAttribute("role", "group"); els.bars.setAttribute("aria-label", "When it happened. Left and right arrows go through the bars, Enter lists one of them only."); els.whenSay.setAttribute("aria-live", "polite");
        let on = -1;
        const point = (i) => { on = i; [...els.bars.children].forEach((b, n) => b.classList.toggle("at", n === i)); els.whenTell(els.whenBars[i] || E.slot && els.whenBars.find((b) => b.t === E.slot)); };
        const under = (e) => [...els.bars.children].indexOf(e.target.closest(".lg-b"));
        els.bars.addEventListener("pointermove", (e) => { const i = under(e); if (i !== on) point(i); });
        els.bars.addEventListener("pointerleave", () => point(-1)); els.bars.addEventListener("blur", () => point(-1));
        els.bars.addEventListener("click", (e) => pickSlot(els.whenBars[under(e)]));
        els.bars.addEventListener("keydown", (e) => {
          const n = els.whenBars.length, d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (d) point(on < 0 ? n - 1 : Math.max(0, Math.min(n - 1, on + d))); else if (e.key === "Enter" && on >= 0) { const i = on; pickSlot(els.whenBars[i]); point(i); } else return;
          e.preventDefault();
        });
        els.warn = h("label"); const w = h("input"); w.type = "checkbox"; w.checked = E.warn; w.addEventListener("change", () => { E.warn = w.checked; draw(); loadErrors(); }); els.warn.append(w, "Warnings too");
        els.say = h("span", "lg-say"); els.say.setAttribute("role", "status");
        const x = h("button", "lg-x"); x.innerHTML = CROSS; x.type = "button"; x.title = "Close (Esc)"; x.setAttribute("aria-label", "Close"); x.addEventListener("click", close);
        top.append(tabs, find, els.hours, els.warn, els.say, x);
        els.list = h("div", "lg-list"); els.list.tabIndex = 0; els.list.setAttribute("role", "listbox"); els.list.setAttribute("aria-label", "Results");
        els.list.addEventListener("click", (e) => { const r = e.target.closest(".lg-r"); if (r) pick(r.dataset.key); });
        els.detail = h("div", "lg-detail"); els.detail.tabIndex = 0;
        els.main = main; main.append(els.list, els.detail, fv.mount());
        box.append(grip, top, els.when, main);
        // A file dropped next to the folders: the browser would open it and leave BM.
        ["dragover", "drop"].forEach((t) => box.addEventListener(t, (e) => { if (![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); e.dataTransfer.dropEffect = "none"; }));
        // BM's and other extensions' shortcuts stay out of it.
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => { if (t === "keydown") key(e); e.stopPropagation(); }));
        size(ctx.state.logsHeight || Math.round(innerHeight * 0.58));
        grip.tabIndex = 0; grip.setAttribute("role", "separator"); grip.setAttribute("aria-label", "Height");
        grip.addEventListener("keydown", (e) => { const d = e.key === "ArrowUp" ? 40 : e.key === "ArrowDown" ? -40 : 0; if (d) { e.preventDefault(); size(box.offsetHeight + d); save({ logsHeight: box.offsetHeight }); } });
        grip.addEventListener("pointerdown", (e) => {
          e.preventDefault(); grip.setPointerCapture(e.pointerId);
          const move = (m) => size(innerHeight - m.clientY), up = () => { grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); save({ logsHeight: box.offsetHeight }); };
          grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
        });
        ui.layer.append(box);
        lift();
      }
      function size(px) { box.style.height = Math.max(220, Math.min(innerHeight - 40, Math.round(px))) + "px"; lift(); }
      // The other tools' chips sit on top of the drawer, not under it.
      function lift() { const d = ctx.ui.dock; d.style.bottom = box && box.isConnected ? box.offsetHeight + 10 + "px" : ""; }
      function key(e) {
        if (e.isComposing) return;
        const inList = view !== "files" && (e.target === els.list || e.target === els.find);
        if (view === "files") {
          if (e.target === els.find && e.key === "ArrowDown") e.fromFind = true;
          if (fv.key(e)) { e.preventDefault(); return; }
        }
        if (e.key === "Escape") { if (els.find.value && (e.target === els.find || view === "files")) { els.find.value = q[view] = ""; if (view === "files") fv.find(""); else draw(); } else close(); }
        else if (inList && e.key === "ArrowDown") step(1);
        else if (inList && e.key === "ArrowUp") step(-1);
        else if (view === "errors" && e.target === els.find && e.key === "Enter" && moment(q.errors)) around(moment(q.errors));
        else if (inList && e.target === els.find && e.key === "Enter") { if (!rows.some((r) => r.key === sel[view])) step(1); }
        else return;
        e.preventDefault();
      }

      /* ---------- opening it ---------- */
      const thisJob = () => G.jobIn(location.hash) || G.jobIn(new URLSearchParams(location.search).get("screen"));
      const importScreen = () => /Impex|BatchProc|ProcessList/i.test(L.bmPath(location.pathname).screen);
      const suited = () => thisJob() ? "jobs" : importScreen() ? "files" : "errors";
      function open(v, quiet) {
        if (!box) {
          back = quiet ? null : document.activeElement;
          since = seenAt(); away = false; hand = Date.now(); E.slot = 0; drawn = detailOf = ""; last = null; apps = null;
          live = null; liveAt = 0; build();
        }
        v = v || suited();
        const job = v === "jobs" && thisJob();
        go(v, job || "");
        if (!quiet) els.find.focus();
        clearInterval(timer); timer = setInterval(tick, 10e3);
        name();
      }
      function close() {
        if (!box) return;
        if (fv.busy()) { note = "Still uploading. You can close this when it's done."; say(); return; }
        clearInterval(timer); timer = 0;
        box.remove(); box = null; last = null;
        try { sessionStorage.removeItem(OPEN); } catch (e) {}
        lift(); fresh = 0; name();
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      // Look again while someone's there. Files and jobs change less often.
      function tick() {
        if (!box || document.hidden) return;
        if (Date.now() - hand > 5 * MIN) { if (!away) { away = true; say(); } return; }
        turn++;
        if (trouble[view] && turn % 6) return;
        if (view === "errors" || turn % 3 === 0) VIEWS[view].load();
      }
      const here = () => { hand = Date.now(); if (away) { away = false; say(); VIEWS[view].load(); } };
      ["pointermove", "keydown", "wheel"].forEach((t) => window.addEventListener(t, here, { capture: true, passive: true, signal }));

      /* ---------- the chip ---------- */
      const CHECK = "sfccLogsNew|" + ctx.host;
      let fresh = 0;
      function name() {
        if (!chip) return;
        chip.hidden = !!box; chip.style.display = box ? "none" : "";
        const job = thisJob();
        chip.replaceChildren(job ? "Runs of this job" : importScreen() ? "Files" : "Logs");
        if (fresh && !job) { const n = h("span", "", fresh === 1 ? "1 new error" : fresh + " new errors"); n.style.color = "var(--bad)"; chip.append(n); }
      }
      // Anything new since you last looked? Once when a page opens, and not
      // again for two minutes.
      async function check() {
        const was = await L.mem.get(CHECK);
        if (was && Date.now() - was.at < 2 * MIN) { fresh = was.n; name(); return; }
        const from = seenAt();
        if (!from || box || document.hidden || signal.aborted) return;
        let n = 0; const files = new Map();              // not the drawer's: it reads further back
        try { await readErrors(Math.max(from, Date.now() - 24 * HOUR), 128e3, files); n = G.group(errors(from + 1, files), from).length; } catch (e) {}
        L.mem.set(CHECK, { at: Date.now(), n });
        if (!signal.aborted && !box) { fresh = n; name(); }
      }
      // Leaving the page in the middle of an upload would cut it off.
      window.addEventListener("beforeunload", (e) => { if (fv.busy()) { e.preventDefault(); e.returnValue = ""; } }, { signal });
      ctx.ready(() => {
        chip = h("button", "chip"); chip.type = "button"; chip.title = "Logs, jobs and files (" + L.keyText("logs") + ")";
        chip.addEventListener("click", () => open());
        ctx.ui.dock.append(chip); name();
        window.addEventListener("hashchange", name, { signal });
        let was = ""; try { was = sessionStorage.getItem(OPEN) || ""; } catch (e) {}
        if (VIEWS[was]) open(was, true); else setTimeout(() => { if (!signal.aborted) check(); }, 1500);
      });
      window.addEventListener("keydown", (e) => {
        if (!isKey(e)) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (box) close(); else open();
      }, { capture: true, signal });
      // at: the errors around a moment, for Clocks.
      L.tools.logs = { open, at: (t) => { open("errors"); return around(t); }, items: [
        { id: "errors", t: "New errors in the logs", s: L.keyText("logs"), w: "log exception warning trace" },
        { id: "quotas", t: "Quotas that are close to their limit", w: "quota limit exceeded api governance performance" },
        { id: "jobs", t: "Job runs and their logs", w: "failed history execution log" },
        { id: "files", t: "BM's folders and files", w: "webdav impex folder import export xml feed download upload drag drop cartridge catalog temp" }] };

      return {
        update(c) { ctx = c; name(); },
        busy: () => fv.busy() || !!box && fv.waiting(),
        stop() { clearInterval(timer); if (box) { box.remove(); box = null; } lift(); if (chip) chip.remove(); if (style) style.remove(); delete L.tools.logs; },
        ask(msg) { if (msg.type === "open") { open(); return { ok: true }; } return { ok: false }; }
      };
    }
  });
})();

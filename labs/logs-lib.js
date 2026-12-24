/* Logs, jobs and files: the part without a page. Reads BM's folder lists and
   log files, puts the same error together however often it happened, and says
   which files changed during a job. No side effects; tested by
   test/logs.test.js. Exposes window.SFCCLABS.logs. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.logs) return;

  /* ---------- folders ---------- */
  const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  const unxml = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] !== "#") return NAMED[e] || m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
  });
  const tag = (t) => new RegExp("<(?:\\w+:)?" + t + "(?:\\s[^>]*)?>([^<]*)<");
  const HREF = tag("href"), SIZE = tag("getcontentlength"), AT = tag("getlastmodified");
  // A PROPFIND answer -> [{ path: "Logs/x.log", name, dir, size, at }].
  function parseDav(xml) {
    return String(xml).split(/<(?:\w+:)?response[\s>]/).slice(1).map((r) => {
      const get = (re) => { const m = re.exec(r); return m ? unxml(m[1]).trim() : ""; };
      let path = get(HREF);
      try { path = decodeURIComponent(path); } catch (e) {}
      path = path.replace(/^.*?\/webdav\/Sites\//, "").replace(/\/+$/, "");
      return { path, name: path.split("/").pop(), dir: /<(?:\w+:)?collection\b/.test(r), size: +get(SIZE) || 0, at: Date.parse(get(AT)) || 0 };
    }).filter((f) => f.path);
  }

  // BM's top folders. false: only BM writes there.
  const ROOTS = [["Impex/", "Impex", true], ["Temp/", "Temp", true], ["Catalogs/", "Catalogs", true], ["Libraries/", "Libraries", true], ["Static/", "Static", true],
    ["Cartridges/", "Cartridges", true], ["Realmdata/", "Realm data", true], ["Logs/", "Logs", false], ["Securitylogs/", "Security logs", false]];
  const rootOf = (path) => ROOTS.find(([p]) => (path + "/").startsWith(p));
  const writable = (dir) => { const r = rootOf(dir); return !!r && r[2]; };
  // What's in "Impex/src/": BM's answer has the folder itself in it too.
  const inside = (list, dir) => list.filter((f) => f.path + "/" !== dir && f.path.startsWith(dir));
  // "Impex/src/feeds/" -> [{ name: "Impex", path: "Impex/" }, { name: "src", … }, …]
  function crumbs(dir) {
    const p = dir.split("/").filter(Boolean), r = rootOf(dir);
    return p.map((name, i) => ({ name: !i && r ? r[1] : name, path: p.slice(0, i + 1).join("/") + "/" }));
  }
  // As the script API's File class has it: "IMPEX/src/feed.xml".
  const apiPath = (path) => path.replace(/^(Impex|Temp|Catalogs|Libraries|Static)(?=\/)/, (m) => m.toUpperCase());
  const ABC = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  // Folders first, and by name unless it's by time. by: "name", "at", "size".
  function sorted(list, by, up) {
    const d = up ? 1 : -1, name = (a, b) => ABC.compare(a.name, b.name);
    return list.slice().sort((a, b) => (b.dir - a.dir) || (a.dir && by === "size" ? name(a, b) : by === "name" ? d * name(a, b) : d * (a[by] - b[by]) || name(a, b)));
  }
  const sameFile = (a, b) => !a && !b || !!a && !!b && a.size === b.size && a.at === b.at;
  // What an upload would do: each file with the one it replaces. The same name
  // twice: the last one counts. A folder with that name: it can't.
  function plan(items, there) {
    const by = new Map();
    items.forEach((x) => { if (x.name && !/[\\/]/.test(x.name) && !/^\.{1,2}$/.test(x.name)) by.set(x.name, x); });
    return [...by.values()].map((x) => ({ name: x.name, file: x.file, old: there.find((f) => f.name === x.name) || null })).filter((x) => !(x.old && x.old.dir));
  }

  // The ones whose old contents don't fit in what we keep for Undo.
  function tooBig(items, max) {
    let sum = 0;
    return items.filter((x) => {
      if (!x.old) return false;
      if (sum + x.old.size > max) return true;
      sum += x.old.size;
      return false;
    }).map((x) => x.name);
  }

  /* ---------- which log files ---------- */
  // "customerror-<server>-appserver-20261223.log" -> only errors in it.
  // "service-Tax-<server>-….log", "custom-feed-<server>-….log" have every level.
  function logFile(name) {
    const m = /^(?:custom)?(fatal|error|warn)-(.+?)(?:-appserver)?-\d{8}\.log$/.exec(name);
    if (m) return { level: m[1] === "warn" ? "warn" : "error", server: m[2] };
    return /^(custom|service)-.+\.log$/.test(name) ? { level: "any", server: "" } : null;
  }
  const pickLogs = (files, since, warn) => files.filter((f) => {
    const k = !f.dir && f.size > 0 && f.at >= since && logFile(f.name);
    return !!k && (warn || k.level !== "warn");
  });

  // What BM counted: "quota-<server>-appserver-20261223.log".
  const pickQuotas = (files, since) => files.filter((f) => !f.dir && f.size > 0 && f.at >= since && /^quota-.+\.log$/.test(f.name));

  /* ---------- what's in a log file ---------- */
  const HEAD = /^\[(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)\.(\d{3}) GMT\] ?/;
  const LEVEL = /^(TRACE|DEBUG|INFO|WARN|ERROR|FATAL)\s+/;
  // thread|…|… category [] message (a site's own logging)
  const OWN = /^([A-Za-z]+(?:\|[^|]*?){2,6}) (\S+) \[(.*?)\] ?/;
  // thread class site type a b n - message (BM's own)
  const SYSTEM = /^(.+?) ([\w$]+(?:\.[\w$-]+)+) (\S+) (\S+) (\S+) (\S+) (\S+) - ?/;
  const siteOf = (s) => { const m = /^Sites-(.+)-Site$/.exec(s || ""); return m ? m[1] : ""; };
  // Where it happened. The thread's last part is a session ID: never kept.
  function place(thread) {
    const p = thread.split("|"), site = p.map(siteOf).find(Boolean) || "";
    if (/JobThread$/.test(p[0])) return { site, job: p[2] || "", where: [p[2], p[3]].filter(Boolean).join(" › ") };
    if (p.length > 3) return { site, job: "", where: p[3] || "" };
    return { site, job: "", where: p.length > 1 ? p[0] : "" };
  }
  function entry(line, m) {
    const e = { t: Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6], +m[7]), level: "", cat: "", site: "", job: "", where: "", text: "", more: [] };
    // A message can be one line of a megabyte: only its beginning is taken apart.
    let rest = line.slice(m[0].length), head = rest.slice(0, 700), x = LEVEL.exec(head);
    const cut = (n) => { rest = rest.slice(n); head = head.slice(n); };
    if (x) { e.level = x[1]; cut(x[0].length); }
    if ((x = OWN.exec(head))) { Object.assign(e, place(x[1])); e.cat = x[2]; cut(x[0].length); }
    else if ((x = SYSTEM.exec(head))) { Object.assign(e, place(x[1])); e.cat = x[2].split(".").pop(); e.site = e.site || siteOf(x[3]); cut(x[0].length); }
    e.text = rest.trim();
    return e;
  }
  const MAX_LINES = 400;
  // -> { entries, rest }. What comes before the first dated line is skipped (the
  // text may start halfway). rest: the last entry as text, for when the file
  // has grown and that entry turns out to be longer.
  function parseLog(text) {
    const entries = []; let at = 0, last = -1, cur = null;
    text = String(text);
    while (at < text.length) {
      let end = text.indexOf("\n", at); if (end < 0) end = text.length;
      const line = text.slice(at, end).replace(/\r$/, ""), m = line[0] === "[" && HEAD.exec(line);
      if (m) { cur = entry(line, m); entries.push(cur); last = at; }
      else if (cur && cur.more.length < MAX_LINES) cur.more.push(line);
      at = end + 1;
    }
    entries.forEach((e) => { while (e.more.length && !e.more[e.more.length - 1].trim()) e.more.pop(); });
    return { entries, rest: last < 0 ? "" : text.slice(last) };
  }

  /* ---------- the same error, once ---------- */
  const THROWN = /^(?:Caused by: |Wrapped )?((?:[\w$]+\.)*[\w$]*(?:Exception|Error)\b(?::.*)?)$/;
  // BM's own errors begin with "Exception occurred …"; what it was comes later.
  function causeOf(e) {
    let first = "", deepest = "";
    for (const l of e.more) {
      const m = THROWN.exec(l.trim());
      if (!m) continue;
      if (/^Caused by: /.test(l.trim())) deepest = m[1]; else first = first || m[1];
    }
    const c = (deepest || first).replace(/^(?:[\w$]+\.)+(?=[\w$]*(?:Exception|Error)\b)/, "").replace(/^ScriptException: (?=\w*Error: )/, "").slice(0, 300);
    return c && !e.text.includes(c) ? c : "";
  }
  // The first line that's the site's own code: "app_x/cartridge/scripts/a.js:12".
  const CODE = /([\w.-]+\/cartridge\/[\w./-]+?\.(?:js|ds|isml|xml))(?:[:#](\d+))?/;
  function codeOf(e) {
    for (const l of [e.text.slice(0, 2000)].concat(e.more)) { const m = CODE.exec(l); if (m) return m[1] + (m[2] ? ":" + m[2] : ""); }
    return "";
  }
  // The place a line of a stack trace names, or "".
  const placeIn = (line) => { const m = CODE.exec(line); return m ? m[1] + (m[2] ? ":" + m[2] : "") : ""; };
  // Did this error begin after the code went live? -> { after, quiet }: how long
  // after, and for how long before that it didn't happen. from: how far back the
  // logs were read. Less than a quarter of an hour before says nothing.
  function sinceLive(g, live, from) {
    if (!live || g.first <= live || live - from < 15 * 60e3) return null;
    return { after: g.first - live, quiet: live - from };
  }
  // "Order 00012 failed" and "Order 00013 failed" are the same error.
  const norm = (s) => String(s).slice(0, 400).toLowerCase().replace(/[\w-]*\d[\w-]*/g, "#").replace(/\s+/g, " ").trim();
  function prep(e) {
    if (e.key) return e;
    e.cause = causeOf(e); e.code = codeOf(e);
    if (!e.where) {                       // BM's own errors: from the request's address
      const u = e.more.slice(0, 40).map((l) => /^\s*(?:URI|PathInfo):\s*([^\s?]+)/.exec(l)).find(Boolean), last = u && u[1].split("/").pop();
      if (u) { e.where = /^[\w%.]+-[\w%.]+$/.test(last) ? last : ""; e.site = e.site || u[1].split("/").map(siteOf).find(Boolean) || ""; }
    }
    e.key = [e.level, e.cat, norm(e.text), norm(e.cause)].join("|");
    return e;
  }
  // -> newest first: { key, level, title, cause, code, count, first, last,
  // where, sites, jobs, all: [entries, newest first], fresh }.
  // seen: when the user last looked; 0 = never, then nothing is called new.
  function group(entries, seen) {
    const by = new Map();
    entries.slice().sort((a, b) => b.t - a.t).forEach((e) => {
      prep(e);
      let g = by.get(e.key);
      if (!g) by.set(e.key, g = { key: e.key, level: e.level, title: e.text || e.cause || "(no message)", cause: e.cause, code: e.code, count: 0, last: e.t, where: [], sites: [], all: [], fresh: !!seen && e.t > seen });
      g.count++; g.first = e.t; g.code = g.code || e.code;
      if (g.all.length < 200) g.all.push(e);
      if (e.where && g.where.length < 20 && !g.where.includes(e.where)) g.where.push(e.where);
      if (e.site && !g.sites.includes(e.site)) g.sites.push(e.site);
    });
    return [...by.values()];
  }
  // How many in each stretch of time: [{ t, n, mine }]. The stretches begin at
  // round times. mine: those of the group with this key.
  function slots(entries, from, to, step, key) {
    const out = []; for (let t = Math.floor(from / step) * step; t <= to; t += step) out.push({ t, n: 0, mine: 0 });
    entries.forEach((e) => { const s = out[Math.floor((e.t - out[0].t) / step)]; if (!s) return; s.n++; if (key && prep(e).key === key) s.mine++; });
    return out;
  }
  const isError = (e) => e.level === "ERROR" || e.level === "FATAL";

  /* ---------- what's private in it ---------- */
  // BM adds the request and the shopper's session to an error. That is left out
  // until it's asked for, and never copied.
  const BLOCK = /^(System Information|Request Information|Request Parameters|Request Headers|Request Cookies|Stack ?trace)\b/i;
  const HIDE_BLOCK = /^Request (Parameters|Headers|Cookies)\b/i;
  const HIDE_LINE = /^\s*(Truncated Session ?ID|Session ?ID|Remote (Address|User|Host)|Customer \w+|QueryString|Cookie|Authorization)\s*:/i;
  function publicLines(e) {
    const out = []; let hidden = 0, inside = false;
    e.more.forEach((l) => {
      const t = l.trim();
      if (BLOCK.test(t)) { inside = HIDE_BLOCK.test(t); if (inside) return; }
      if (inside || HIDE_LINE.test(l)) { if (t && !/^-+$/.test(t)) hidden++; return; }
      if (!t && (!out.length || !out[out.length - 1].trim())) return;
      out.push(l);
    });
    return { lines: out, hidden };
  }
  // Values that can be someone's: emails, long numbers, what follows "?" in a link.
  const mask = (s) => String(s)
    .replace(/[\w.+-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/gi, "(email)")
    .replace(/((?:https?:\/)?\/[^\s?"'<>]+)\?[^\s"'<>)\]]+/g, "$1?(…)")
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g, "(number)");
  const gmt = (t) => new Date(t).toISOString().replace("T", " ").slice(0, 19);
  // For a ticket or a chat.
  function report(g, e) {
    e = e || g.all[0];
    const top = [e.text, g.cause], about = [
      (g.count > 1 ? g.count + " times, " + gmt(g.first) + " to " + gmt(g.last) : gmt(g.last)) + " GMT",
      e.where ? "Where: " + e.where + (e.site ? " (" + e.site + ")" : "") : e.site && "Site: " + e.site,
      g.code && "Code: " + g.code];
    const more = publicLines(e).lines.join("\n").slice(0, 8000).trim();
    return mask([top, about, [more]].map((x) => x.filter(Boolean).join("\n")).filter(Boolean).join("\n\n")) + "\n";
  }

  /* ---------- jobs ---------- */
  const when = (v) => v ? Date.parse(v) || 0 : 0;
  function run(h) {
    const st = String(h.status || "").toUpperCase(), ex = String(h.execution_status || "").toLowerCase();
    const code = h.exit_status && h.exit_status.code || "";
    const path = String(h.log_file_path || "").replace(/^\/?Sites\//i, "").replace(/^LOGS\//i, "Logs/");
    return {
      id: String(h.id || ""), job: String(h.job_id || ""), start: when(h.start_time), end: when(h.end_time), ms: h.duration || 0,
      state: /running|pending|started|resum/.test(ex) && !h.end_time ? "running" : st === "ERROR" || /abort/.test(ex) ? "failed" : "ok",
      code: /^(ok|error|finished)$/i.test(code) ? "" : String(code).slice(0, 60),
      log: h.is_log_file_existing !== false && /^Logs\/[^?#]+$/.test(path) && !/(^|\/)\.\.(\/|$)/.test(path) ? path : "",
      steps: (h.step_executions || []).map((s) => ({ id: String(s.step_id || s.id || ""), start: when(s.start_time), ms: s.duration || 0,
        state: String(s.status || "").toUpperCase() === "ERROR" ? "failed" : !s.end_time && s.start_time ? "running" : "ok", scope: siteOf(s.execution_scope) || (/^(sites|organization|sites-site)$/i.test(s.execution_scope || "") ? "" : String(s.execution_scope || "").slice(0, 60)) }))
    };
  }
  // One line for each job, by its newest run. failed: that run failed.
  function jobs(runs) {
    const by = new Map(), seen = new Set();
    runs.slice().sort((a, b) => b.start - a.start).forEach((r) => {
      if (!r.job || seen.has(r.id)) return;
      seen.add(r.id);
      const j = by.get(r.job);
      if (j) { j.runs.push(r); if (r.state === "failed") j.fails++; }
      else by.set(r.job, { key: r.job, job: r.job, last: r, runs: [r], fails: r.state === "failed" ? 1 : 0 });
    });
    return [...by.values()];
  }
  // How long the job usually takes, when this run took at least twice that and a
  // minute more; else 0. Four good runs before it say what's usual.
  const lasted = (r, now) => r.end || r.state !== "running" ? r.ms : Math.max(r.ms, (now || Date.now()) - r.start);
  function slower(runs, r, now) {
    const ok = runs.filter((x) => x !== r && x.state === "ok" && x.ms).map((x) => x.ms).sort((a, b) => a - b), usual = ok.length >= 4 ? ok[Math.floor(ok.length / 2)] : 0, ms = lasted(r, now);
    return usual && ms >= 2 * usual && ms - usual >= 60e3 ? usual : 0;
  }
  // The other jobs' runs that were going on between two moments.
  const during = (runs, from, to, job) => runs.filter((r) => r.start && r.job !== job && r.start <= to && (r.end || Infinity) >= from).sort((a, b) => a.start - b.start);
  // What changed in a folder while a job ran. File times are whole seconds,
  // and the last file is closed a moment after the last step.
  function filesOf(files, r, now) {
    if (!r || !r.start) return [];
    const from = Math.floor(r.start / 1000) * 1000 - 1000, to = (r.end || now || Date.now()) + 5000;
    return files.filter((f) => !f.dir && f.at >= from && f.at <= to).sort((a, b) => b.at - a.at);
  }

  /* ---------- words for people ---------- */
  function size(n) { return n < 1000 ? n + " B" : n < 1e6 ? Math.round(n / 1000) + " KB" : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " MB"; }
  function took(ms) {
    const s = Math.round(ms / 1000);
    return ms < 1000 ? "under a second" : s < 60 ? s + " s" : s < 3600 ? Math.floor(s / 60) + " min" + (s % 60 ? " " + s % 60 + " s" : "") : Math.floor(s / 3600) + " h" + (Math.floor(s % 3600 / 60) ? " " + Math.floor(s % 3600 / 60) + " min" : "");
  }
  // Every word has to be in one of the texts.
  function has(q, texts) {
    const all = texts.filter(Boolean).join(" ").toLowerCase();
    return String(q).toLowerCase().split(/\s+/).filter(Boolean).every((w) => all.includes(w));
  }
  // The job on this screen: "job#editor!id!<id>!config!…", where a slash comes
  // before a separator that's part of the ID.
  function jobIn(route) {
    let s = String(route || ""); try { s = decodeURIComponent(s); } catch (e) {}
    const m = /\bjob#[\w-]+!id!((?:\/.|[^!/])+)/.exec(s);
    if (!m) return "";
    const id = m[1].replace(/\/(.)/g, "$1");
    try { return decodeURIComponent(id); } catch (e) { return id; }
  }

  L.logs = { parseDav, ROOTS, writable, inside, crumbs, apiPath, sorted, sameFile, plan, tooBig, logFile, pickLogs, pickQuotas, placeIn, sinceLive, slower, lasted, during, parseLog, group, slots, isError, publicLines, mask, report, run, jobs, filesOf, size, took, has, jobIn };
})(typeof window !== "undefined" ? window : globalThis);

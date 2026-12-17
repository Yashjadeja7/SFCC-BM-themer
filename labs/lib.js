/* SFCC BM Themer — Labs: shared, side-effect-free helpers used by the page
   (labs/*.js) and the popup. Experiments are opt-in and off by default.
   Exposes window.SFCCLABS. */
(function (root) {
  "use strict";
  if (root.SFCCLABS && root.SFCCLABS.lib) return;

  /* ---------- the experiments ---------- */
  const EXPERIMENTS = [
    { id: "env", name: "Where am I", sub: "Production in red: tab title, icon, top line" },
    { id: "clocks", name: "Clocks", sub: "Site, instance and your time; convert dates" },
    { id: "safety", name: "Safety net", sub: "Confirm twice on production, logout timer" },
    { id: "privacy", name: "Privacy blur", sub: "Blur personal data for screen sharing" },
    { id: "preview", name: "Quick preview", sub: "Preview HTML, check JSON, show colours" },
    { id: "calm", name: "Calm mode", sub: "Hide parts of BM you never use (Pick → Hide)" }
  ];
  const EXP_IDS = EXPERIMENTS.map((e) => e.id);

  /* ---------- environments ---------- */
  const ENVS = {
    production: { name: "Production", short: "PROD", color: "#c62828" },
    staging: { name: "Staging", short: "STG", color: "#b25e00" },
    development: { name: "Development", short: "DEV", color: "#1565c0" },
    sandbox: { name: "Sandbox", short: "SBX", color: "#2e7d32" }
  };
  // From the host name alone. "" when it can't tell (e.g. a vanity domain).
  function detectEnv(host) {
    host = String(host || "").toLowerCase();
    if (/^production[-.]/.test(host)) return "production";
    if (/^staging[-.]/.test(host)) return "staging";
    if (/^development[-.]/.test(host) || /^dev\d{2}[-.]/.test(host)) return "development";
    if (/\.dx\.commercecloud\.salesforce\.com$/.test(host) || /^[a-z]{4}-\d{3}\./.test(host) || /\.sandbox\./.test(host)) return "sandbox";
    return "";
  }
  // The chosen environment of a BM: its own setting, else what the host says.
  function envOf(host, dcfg) {
    const v = dcfg && dcfg.env;
    return v && v !== "auto" && ENVS[v] ? v : detectEnv(host);
  }
  // "ACME EU", "PROD" … what the tab title and the pill say.
  function envTag(env, label) {
    const e = ENVS[env];
    const l = String(label || "").trim();
    if (!e) return l;
    return l ? l + " " + e.short : e.short;
  }

  /* ---------- time zones ---------- */
  const zoneCache = {};
  function zoneValid(tz) {
    if (typeof tz !== "string" || !tz || tz.length > 64) return false;
    if (tz in zoneCache) return zoneCache[tz];
    let ok = false;
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); ok = true; } catch (e) {}
    return (zoneCache[tz] = ok);
  }
  function allZones() {
    let z = [];
    try { z = Intl.supportedValuesOf("timeZone"); } catch (e) {}
    if (z.indexOf("UTC") < 0 && z.indexOf("Etc/UTC") < 0) z = ["UTC"].concat(z);
    return z;
  }
  const partsFmt = {};
  function wallOf(ms, tz) {
    const f = partsFmt[tz] || (partsFmt[tz] = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"
    }));
    const o = {};
    f.formatToParts(new Date(ms)).forEach((p) => { if (p.type !== "literal") o[p.type] = +p.value; });
    return { y: o.year, mo: o.month, d: o.day, h: o.hour === 24 ? 0 : o.hour, mi: o.minute, s: o.second };
  }
  // Minutes east of UTC in `tz` at instant `ms`.
  function offsetMin(tz, ms) {
    const w = wallOf(ms, tz);
    return Math.round((Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s) - Math.floor(ms / 1000) * 1000) / 60000);
  }
  // Wall-clock time in `tz` -> instant. status: "ok", "gap" (doesn't exist:
  // clocks jumped forward; the instant uses the offset before the jump) or
  // "overlap" (happens twice: clocks went back; the first one is returned,
  // `later` holds the second).
  function wallToUtc(w, tz) {
    const t = Date.UTC(w.y, w.mo - 1, w.d, w.h || 0, w.mi || 0);
    const offs = [offsetMin(tz, t - 864e5), offsetMin(tz, t + 864e5)];
    const hits = [];
    offs.forEach((o) => {
      const u = t - o * 60000;
      const b = wallOf(u, tz);
      if (b.y === w.y && b.mo === w.mo && b.d === w.d && b.h === (w.h || 0) && b.mi === (w.mi || 0) && hits.indexOf(u) < 0) hits.push(u);
    });
    hits.sort((a, b) => a - b);
    if (!hits.length) return { ms: t - offs[0] * 60000, status: "gap" };
    if (hits.length > 1) return { ms: hits[0], later: hits[1], status: "overlap" };
    return { ms: hits[0], status: "ok" };
  }
  // Offset changes in `tz` within `days` from `fromMs`: [{ at, from, to }].
  function transitions(tz, fromMs, days) {
    const out = [], step = 6 * 3600e3, end = fromMs + days * 864e5;
    let a = fromMs, oa = offsetMin(tz, a);
    while (a < end && out.length < 6) {
      const b = Math.min(a + step, end), ob = offsetMin(tz, b);
      if (ob !== oa) {
        let lo = a, hi = b;
        while (hi - lo > 60000) { const mid = Math.floor((lo + hi) / 2 / 60000) * 60000; if (offsetMin(tz, mid) === oa) lo = mid; else hi = mid; }
        out.push({ at: hi, from: oa, to: ob });
      }
      a = b; oa = ob;
    }
    return out;
  }
  // Old names that browsers still report (Chromium says Asia/Calcutta).
  const RENAMED = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh", Katmandu: "Kathmandu", Rangoon: "Yangon", Kiev: "Kyiv",
    Uzhgorod: "Uzhhorod", Zaporozhye: "Zaporizhzhia", Godthab: "Nuuk", Ulan_Bator: "Ulaanbaatar", Dacca: "Dhaka", Thimbu: "Thimphu" };
  function zoneName(tz) {
    if (!tz) return "";
    if (/^(Etc\/)?(UTC|GMT|Universal|Zulu|UCT)$/i.test(tz)) return "UTC";
    const city = tz.split("/").pop();
    return (RENAMED[city] || city).replace(/_/g, " ");
  }
  function offsetText(min) {
    const s = min < 0 ? "−" : "+", a = Math.abs(min);
    return "UTC" + s + Math.floor(a / 60) + (a % 60 ? ":" + String(a % 60).padStart(2, "0") : "");
  }
  // Difference between two zones now, e.g. "+5 h", "−9:30 h", "same time".
  function diffText(min) {
    if (!min) return "same time";
    const s = min < 0 ? "−" : "+", a = Math.abs(min);
    return s + Math.floor(a / 60) + (a % 60 ? ":" + String(a % 60).padStart(2, "0") : "") + " h";
  }
  const fmtCache = {};
  // kind: "time", "day" or "full". Dates outside this year show the year.
  function fmt(ms, tz, kind) {
    const yr = kind !== "time" && wallOf(ms, tz || "UTC").y !== new Date().getFullYear();
    const key = tz + "|" + kind + (yr ? "|y" : "");
    const opts = kind === "time" ? { hour: "numeric", minute: "2-digit" }
      : kind === "day" ? { weekday: "short", month: "short", day: "numeric" }
      : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
    if (yr) opts.year = "numeric";
    const f = fmtCache[key] || (fmtCache[key] = new Intl.DateTimeFormat(undefined, Object.assign({ timeZone: tz || undefined }, opts)));
    return f.format(new Date(ms));
  }
  // Same calendar day in both zones? Returns -1, 0 or 1 (day of a vs b).
  function dayDelta(ms, tzA, tzB) {
    const a = wallOf(ms, tzA), b = wallOf(ms, tzB);
    const da = Date.UTC(a.y, a.mo - 1, a.d), db = Date.UTC(b.y, b.mo - 1, b.d);
    return Math.sign(da - db);
  }

  // Dates as BM shows and takes them. Returns { y, mo, d, h, mi, time } or null.
  //   12/24/2026 9:00 AM · 12/24/2026 · 2026-12-24T09:00 · 2026-12-24 09:00 · 24.12.2026 09:00
  function parseDateText(s) {
    s = String(s || "").trim();
    if (s.length > 40) return null;
    let m, y, mo, d, rest;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](.*))?$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4]; }
    else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(.*))?$/.exec(s))) { mo = +m[1]; d = +m[2]; y = +m[3]; rest = m[4]; }
    else if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:,?\s+(.*))?$/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; rest = m[4]; }
    else return null;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1970 || y > 2200) return null;
    let h = 0, mi = 0, time = false;
    if (rest) {
      const t = parseTimeText(rest);
      if (!t) return null;
      h = t.h; mi = t.mi; time = true;
    }
    return { y, mo, d, h, mi, time };
  }
  function parseTimeText(s) {
    const t = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([AaPp]\.?[Mm]\.?)?$/.exec(String(s || "").trim());
    if (!t) return null;
    let h = +t[1]; const mi = +t[2];
    if (t[3]) { if (h < 1 || h > 12) return null; h = h % 12 + (/^p/i.test(t[3]) ? 12 : 0); }
    if (h > 23 || mi > 59) return null;
    return { h, mi };
  }

  /* ---------- privacy ---------- */
  const RE_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  const RE_IPV4 = /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/;
  const RE_IPV6 = /\b(?:[0-9a-f]{1,4}:){2,7}(?::|[0-9a-f]{1,4})(?::[0-9a-f]{1,4})*\b/i;
  const RE_PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?)?\d{2,5}(?:[\s.-]\d{2,5}){1,4}/g;
  const RE_CARD = /\b\d(?:[ -]?\d){12,18}\b/g;
  function luhn(digits) {
    let sum = 0, alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = +digits[i];
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n; alt = !alt;
    }
    return sum % 10 === 0;
  }
  function looksLikePhone(m, s, at) {
    const digits = m.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) return false;
    if (!/^\+|[\s.()-]/.test(m)) return false;                         // a bare number is an ID
    if (/^\d{4}-\d{2}-\d{2}$/.test(m.trim())) return false;            // ISO date
    if (/^\d{1,3}(\.\d{1,3}){2,3}$/.test(m.trim())) return false;      // IP / version
    if (/^\d{1,3}([ ,.]\d{3})+([.,]\d{2})?$/.test(m.trim())) return false; // 1,234,567.00
    const before = s.charAt(at - 1);
    if (/[\w/:@.$€£¥-]/.test(before)) return false;                    // part of an ID, URL or price
    return true;
  }
  // What kind of personal data a piece of text holds: "email", "card",
  // "phone", "ip" or "".
  function sensitiveKind(s) {
    s = String(s || "");
    if (!s || s.length > 4000) return "";
    if (RE_EMAIL.test(s)) return "email";
    let m;
    RE_CARD.lastIndex = 0;
    while ((m = RE_CARD.exec(s))) { const d = m[0].replace(/\D/g, ""); if (d.length >= 13 && d.length <= 19 && luhn(d)) return "card"; }
    if (RE_IPV4.test(s) || (RE_IPV6.test(s) && /::|(?:[0-9a-f]{1,4}:){3}/i.test(s))) return "ip";
    RE_PHONE.lastIndex = 0;
    while ((m = RE_PHONE.exec(s))) if (looksLikePhone(m[0], s, m.index)) return "phone";
    return "";
  }
  // Fields whose label, name or id says they hold a secret.
  const RE_SECRET = /secret|passw(or)?d|api[\s_-]?key|access[\s_-]?key|private[\s_-]?key|token|credential|\bpin\b/i;
  // Table columns that hold personal data; NAMEISH only counts next to one.
  const RE_PII_COL = /e-?mail|phone|mobile|\bfax\b|address|street|postal|\bzip\b|birth|\bip\b|ip address/i;
  const RE_NAMEISH_COL = /^(first |last |full |customer |billing |shipping )?name$|^customer$|^city$|^login$/i;

  /* ---------- HTML / JSON ---------- */
  const LINK_FN_RE = /\$(url|httpUrl|httpsUrl|staticlink|include|urlstatic|httpsUrlStatic)\b(\([^$]*\))?\$/g;
  function linkFunctions(html) {
    const out = {};
    String(html || "").replace(LINK_FN_RE, (m, name) => { out[name] = (out[name] || 0) + 1; return m; });
    return out;
  }
  function looksLikeHTML(s) {
    s = String(s || "");
    return s.length >= 6 && s.length < 500000 && /<([a-z][a-z0-9-]*)\b[^>]*>/i.test(s) && !/^\s*[{[]/.test(s);
  }
  function looksLikeJSON(s) {
    s = String(s || "").trim();
    return s.length >= 2 && s.length < 500000 && /^[{[]/.test(s) && /[}\]]$/.test(s);
  }
  const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|param|keygen)$/i;
  const AUTO_CLOSE = /^(p|li|dt|dd|tr|td|th|thead|tbody|tfoot|option|optgroup|colgroup|caption|rt|rp)$/i;
  // Quick checks for HTML a merchant pastes into a content asset.
  function lintHTML(html) {
    html = String(html || "");
    const issues = [];
    const stripped = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "");
    const stack = [];
    const tagRe = /<\/?([a-zA-Z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
    let m, imgNoAlt = 0;
    while ((m = tagRe.exec(stripped))) {
      const name = m[1].toLowerCase(), closing = m[0][1] === "/", selfClosed = /\/\s*>$/.test(m[0]);
      if (name === "img" && !closing && !/\balt\s*=/i.test(m[2])) imgNoAlt++;
      if (closing) {
        const i = stack.lastIndexOf(name);
        if (i < 0) { if (!AUTO_CLOSE.test(name)) issues.push({ kind: "stray", text: "</" + name + "> closes nothing" }); continue; }
        stack.splice(i).slice(1).forEach((x) => { if (!AUTO_CLOSE.test(x)) issues.push({ kind: "unclosed", text: "<" + x + "> isn't closed" }); });
      } else if (!VOID.test(name) && !selfClosed) stack.push(name);
    }
    stack.forEach((x) => { if (!AUTO_CLOSE.test(x)) issues.push({ kind: "unclosed", text: "<" + x + "> isn't closed" }); });
    if (imgNoAlt) issues.push({ kind: "alt", text: imgNoAlt + (imgNoAlt === 1 ? " image has" : " images have") + " no alt text" });
    const insecure = (html.match(/\b(?:src|href)\s*=\s*["']?http:\/\//gi) || []).length;
    if (insecure) issues.push({ kind: "http", text: insecure + " http:// link" + (insecure === 1 ? "" : "s") + " (use https://)" });
    if (/<script\b/i.test(html)) issues.push({ kind: "script", text: "Contains <script>; it won't run in the preview" });
    return issues;
  }
  // JSON.parse with a line and column for the error.
  function checkJSON(s) {
    s = String(s || "");
    try { return { ok: true, value: JSON.parse(s) }; }
    catch (e) {
      const msg = String(e && e.message || "Invalid JSON");
      let pos = -1;
      const p = /position (\d+)/i.exec(msg);
      if (p) pos = +p[1];
      const lc = /line (\d+) column (\d+)/i.exec(msg);
      let line = 0, col = 0;
      if (lc) { line = +lc[1]; col = +lc[2]; }
      else if (pos >= 0) { const before = s.slice(0, pos); line = before.split("\n").length; col = pos - before.lastIndexOf("\n"); }
      const hint = /,\s*[}\]]/.test(s) ? "Trailing comma?" : /'[^']*'\s*:/.test(s) ? "Use double quotes" : "";
      return { ok: false, line, col, error: msg.replace(/^JSON\.parse: /, "").replace(/ in JSON at.*$/, ""), hint };
    }
  }
  const RE_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

  root.SFCCLABS = Object.assign(root.SFCCLABS || {}, {
    lib: true,
    EXPERIMENTS, EXP_IDS, ENVS, detectEnv, envOf, envTag,
    zoneValid, allZones, wallOf, offsetMin, wallToUtc, transitions, zoneName, offsetText, diffText, fmt, dayDelta,
    parseDateText, parseTimeText,
    sensitiveKind, luhn, RE_SECRET, RE_PII_COL, RE_NAMEISH_COL,
    linkFunctions, looksLikeHTML, looksLikeJSON, lintHTML, checkJSON, RE_HEX
  });
})(typeof window !== "undefined" ? window : this);

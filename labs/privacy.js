/* Labs › Privacy blur: for sharing your screen in a call. While it's on,
   emails, phone numbers, card numbers, IP addresses, secret fields (password,
   client secret, API key, token …) and personal columns of tables (email,
   phone, address, and the name next to them) are blurred on every BM page,
   in every frame, as they appear. Turn it on or off in the popup or with the
   keyboard shortcut (Alt+Shift+B by default); the chip in the corner peeks
   for 5 seconds or turns it off.

   The page is only marked with an attribute (data-sfcc-pv); nothing is read
   out of it or stored. A text that is part of a large block is wrapped in a
   <span> so the block itself isn't blurred. To avoid a flash of unblurred
   data on page load, the site's localStorage keeps a flag while blurring is
   on ("sfccThemer.boot.pv") and the page starts blurred until the first pass. */
(function () {
  "use strict";
  const L = window.SFCCLABS, E = window.SFCCTHEMER;
  if (!L || !L.register || !E || E.isStorefrontPath(location.pathname)) return;

  const ATTR = "data-sfcc-pv", WRAP = "data-sfcc-pv-wrap", PEEK = "data-sfcc-peek", BOOT_KEY = "sfccThemer.boot.pv";
  const BOOT_ID = "sfcc-labs-pv-boot", STYLE_ID = "sfcc-labs-pv";
  const isTop = window.top === window;

  // Early: blur the whole page until the first pass has marked it.
  let bootStyle = null;
  try {
    if (localStorage.getItem(BOOT_KEY) === "1") {
      bootStyle = document.createElement("style");
      bootStyle.id = BOOT_ID;
      bootStyle.textContent = "html:not([data-sfcc-pv-ready]) body{filter:blur(8px)!important}";
      (document.head || document.documentElement).appendChild(bootStyle);
      setTimeout(dropBoot, 4000);   // never leave a page blurred by mistake
    }
  } catch (e) {}
  function dropBoot() { if (bootStyle) { bootStyle.remove(); bootStyle = null; } }
  function setBootFlag(on) { try { if (on) localStorage.setItem(BOOT_KEY, "1"); else localStorage.removeItem(BOOT_KEY); } catch (e) {} }

  const PAGE_CSS = `
    [${ATTR}]{filter:blur(5px)!important;transition:filter .12s ease!important}
    html[${PEEK}] [${ATTR}]{filter:none!important}
    input[${ATTR}],textarea[${ATTR}],select[${ATTR}]{filter:blur(4px)!important}`;
  const CHIP_CSS = `
    .pv-chip { gap: 4px; padding: 0 4px 0 10px; }
    .pv-chip svg { width: 14px; height: 14px; flex: none; }
    .pv-chip .pv-btn { border: 0; background: transparent; color: var(--fg); font: inherit; padding: 3px 7px; border-radius: 10px; cursor: pointer; }
    .pv-chip .pv-btn:hover { background: var(--bg2); }
    .pv-chip { cursor: default; }
  `;
  const EYE_OFF = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" fill="currentColor"/><path d="M2.5 13.5 13.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const SKIP = /^(script|style|noscript|template|svg|math|sfcc-labs-ui)$/i;
  const BIG = /^(html|body|ccbm|main|form|table|tbody|thead|tr|ul|ol)$/i;

  L.register({
    id: "privacy",
    frames: "all",
    off() { dropBoot(); setBootFlag(false); },
    start(ctx) {
      const signal = ctx.signal;
      let active = false, count = 0, mo = null, peekTimer = 0, chip = null, chipStyle = null;

      function mark(el, kind) {
        if (!el || el.nodeType !== 1 || el.hasAttribute(ATTR)) return;
        el.setAttribute(ATTR, kind);
        count++;
      }
      function blurTextNode(n, kind) {
        const p = n.parentElement;
        if (!p) return;
        // A short text in its own element: blur the element. Inside a big
        // block (a table cell is fine): wrap just this text.
        if (!BIG.test(p.localName) && (p.textContent || "").length <= 300 && p.childElementCount <= 3) { mark(p, kind); return; }
        const span = document.createElement("span");
        span.setAttribute(WRAP, "");
        p.insertBefore(span, n);
        span.appendChild(n);
        mark(span, kind);
      }
      function checkField(el) {
        if (el.hasAttribute(ATTR)) return;
        const t = (el.type || "").toLowerCase();
        if (t === "hidden" || t === "checkbox" || t === "radio" || t === "submit" || t === "button" || t === "search") return;
        const label = (el.labels && el.labels[0] ? el.labels[0].textContent : "") + " " + (el.name || "") + " " + (el.id || "") + " " + (el.getAttribute("aria-label") || "") + " " + (el.placeholder || "");
        if (t === "password" || L.RE_SECRET.test(label)) { mark(el, "secret"); return; }
        const v = el.localName === "select" ? (el.selectedOptions && el.selectedOptions[0] ? el.selectedOptions[0].textContent : "") : el.value;
        const k = L.sensitiveKind(v);
        if (k) mark(el, k);
      }
      function scanTables(root) {
        const tables = root.localName === "table" ? [root] : root.querySelectorAll ? root.querySelectorAll("table") : [];
        for (const tb of tables) {
          const rows = tb.rows;
          if (!rows || !rows.length) continue;
          // Header: <th> cells or BM's classic td.table_header.
          let hi = -1;
          for (let i = 0; i < Math.min(rows.length, 3); i++) {
            if (rows[i].querySelector("th, td.table_header")) { hi = i; break; }
          }
          if (hi >= 0) {
            const cells = Array.from(rows[hi].cells).map((c) => (c.textContent || "").trim());
            const pii = cells.map((t) => L.RE_PII_COL.test(t));
            if (pii.some(Boolean)) {
              cells.forEach((t, i) => { if (L.RE_NAMEISH_COL.test(t)) pii[i] = true; });
              for (let r = hi + 1; r < rows.length; r++) {
                Array.from(rows[r].cells).forEach((c, i) => { if (pii[i] && (c.textContent || "").trim()) mark(c, "column"); });
              }
            }
          }
          // Label / value rows: "Client secret | value".
          for (const row of rows) {
            const c = row.cells;
            if (c.length >= 2 && c[0].childElementCount <= 2 && L.RE_SECRET.test((c[0].textContent || "").trim().slice(0, 60))) {
              for (let i = 1; i < c.length; i++) mark(c[i], "secret");
            }
          }
        }
      }
      function scan(root) {
        if (!root || !active) return;
        if (root.nodeType === 3) { const k = L.sensitiveKind(root.data); if (k && !(root.parentElement && root.parentElement.closest("[" + ATTR + "]"))) blurTextNode(root, k); return; }
        if (root.nodeType !== 1 || SKIP.test(root.localName) || root.closest("[" + ATTR + "]")) return;
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
          acceptNode(n) {
            if (n.nodeType === 1) return SKIP.test(n.localName) || n.hasAttribute(ATTR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
            return n.data.length > 4 && /[@\d]/.test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          }
        });
        const hits = [];
        let n;
        while ((n = w.nextNode())) { const k = L.sensitiveKind(n.data); if (k) hits.push([n, k]); }
        hits.forEach(([t, k]) => { if (!(t.parentElement && t.parentElement.closest("[" + ATTR + "]"))) blurTextNode(t, k); });
        const fields = root.matches && root.matches("input, textarea, select") ? [root] : root.querySelectorAll("input, textarea, select");
        fields.forEach(checkField);
        scanTables(root);
      }
      function clearAll() {
        document.querySelectorAll("[" + WRAP + "]").forEach((s) => {
          const p = s.parentNode; if (!p) return;
          while (s.firstChild) p.insertBefore(s.firstChild, s);
          s.remove();
        });
        document.querySelectorAll("[" + ATTR + "]").forEach((e) => e.removeAttribute(ATTR));
        count = 0;
      }

      function setActive(on) {
        if (on === active) { drawChip(); return; }
        active = on;
        setBootFlag(on);
        if (on) {
          ctx.pageCSS(STYLE_ID, PAGE_CSS);
          ctx.ready(() => {
            if (!active) return;
            scan(document.body);
            document.documentElement.setAttribute("data-sfcc-pv-ready", "");
            dropBoot();
            // Mark new content before it's painted: observer callbacks run
            // before the next frame.
            mo = new MutationObserver((list) => {
              if (!active) return;
              for (const m of list) {
                if (m.type === "characterData") scan(m.target);
                else m.addedNodes.forEach((x) => scan(x));
              }
              drawChip();
            });
            mo.observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
            drawChip();
          });
        } else {
          if (mo) { mo.disconnect(); mo = null; }
          clearAll();
          const s = document.getElementById(STYLE_ID); if (s) s.remove();
          document.documentElement.removeAttribute("data-sfcc-pv-ready");
          dropBoot();
          drawChip();
        }
      }
      // Field values change without DOM mutations.
      document.addEventListener("input", (e) => { if (active && e.target && /^(input|textarea|select)$/.test(e.target.localName)) { e.target.removeAttribute(ATTR); checkField(e.target); } }, { capture: true, signal });
      document.addEventListener("change", (e) => { if (active && e.target && e.target.localName === "select") { e.target.removeAttribute(ATTR); checkField(e.target); } }, { capture: true, signal });

      /* peek: every frame un-blurs until state.peekUntil */
      function applyPeek(until) {
        clearTimeout(peekTimer);
        const left = (until || 0) - Date.now();
        if (left > 0 && left < 60000) {
          document.documentElement.setAttribute(PEEK, "");
          peekTimer = setTimeout(() => { document.documentElement.removeAttribute(PEEK); drawChip(); }, left);
        } else document.documentElement.removeAttribute(PEEK);
        drawChip();
      }

      /* chip (top frame) */
      function drawChip() {
        if (!isTop) return;
        if (!active) { if (chip) { chip.remove(); chip = null; } return; }
        const u = ctx.ui;
        if (!chipStyle) chipStyle = u.css(CHIP_CSS);
        if (!chip) {
          chip = document.createElement("div");
          chip.className = "chip pv-chip";
          chip.setAttribute("role", "group");
          chip.setAttribute("aria-label", "Privacy blur");
          const label = document.createElement("span"); label.className = "pv-label";
          const peek = document.createElement("button"); peek.type = "button"; peek.className = "pv-btn pv-peek"; peek.textContent = "Peek 5 s";
          peek.title = "Show everything for 5 seconds";
          peek.addEventListener("click", () => ctx.setState({ peekUntil: Date.now() + 5000 }));
          const off = document.createElement("button"); off.type = "button"; off.className = "pv-btn pv-off"; off.textContent = "Off";
          off.title = "Stop blurring (on every BM)";
          off.addEventListener("click", () => ctx.setState({ privacy: false, peekUntil: 0 }));
          chip.innerHTML = EYE_OFF;
          chip.append(label, peek, off);
          u.dock.appendChild(chip);
        }
        const peeking = document.documentElement.hasAttribute(PEEK);
        chip.querySelector(".pv-label").textContent = peeking ? "Showing" : "Blurred " + count;
        chip.title = "Privacy blur is on: " + count + " item" + (count === 1 ? "" : "s") + " blurred on this page (frames not counted).";
      }

      function apply(c) {
        ctx = c;
        setActive(!!(c.state && c.state.privacy));
        applyPeek(c.state && c.state.peekUntil);
      }
      apply(ctx);
      return {
        update: apply,
        stop() { setActive(false); clearTimeout(peekTimer); document.documentElement.removeAttribute(PEEK); if (chip) chip.remove(); if (chipStyle) chipStyle.remove(); },
        ask() { return { ok: true, active, count }; }
      };
    }
  });
})();

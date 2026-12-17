/* Labs › Where am I: makes the instance type impossible to miss.
   Tab title "PROD · Orders", a coloured dot on the tab icon, a thin line in
   the environment's colour along the top, and on production a small label.
   The type comes from the host (production-…, staging-…, sandboxes) or from
   the BM's setting in the popup; the label is the BM's own name. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  const CSS = `
    .env-line { position: absolute; left: 0; right: 0; top: 0; height: 3px; }
    .env-pill { position: absolute; top: 0; left: 50%; transform: translateX(-50%); padding: 1px 10px 2px; border-radius: 0 0 7px 7px;
      color: #fff; font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; white-space: nowrap;
      transition: opacity .15s; box-shadow: 0 1px 3px rgba(0,0,0,.25); }
    .env-pill.near { opacity: .12; }
  `;

  L.register({
    id: "env",
    frames: "top",
    start(ctx) {
      let env = "", tag = "", color = "", pillOn = false;
      let line = null, pill = null, styleEl = null;
      let prefix = "";            // what we put in front of the title
      let iconUrl = null, iconFor = "";
      const signal = ctx.signal;

      function compute(c) {
        env = c.env;
        const info = L.ENVS[env];
        tag = L.envTag(env, c.dcfg.label);
        color = info ? info.color : "";
        pillOn = env === "production";
      }

      /* tab title */
      function fixTitle() {
        const want = tag ? tag + " · " : "";
        let t = document.title;
        if (prefix && t.startsWith(prefix)) t = t.slice(prefix.length);
        prefix = want;
        if (want && document.title !== want + t) document.title = want + t;
        else if (!want && document.title !== t) document.title = t;
      }
      let titleObs = null;
      function watchTitle() {
        if (titleObs || !document.head) return;
        titleObs = new MutationObserver(() => { if (prefix && !document.title.startsWith(prefix)) fixTitle(); fixIcon(); });
        titleObs.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href", "rel"] });
      }

      /* tab icon: BM's own icon with a coloured dot, or a coloured tile */
      const ORIG = "data-sfcc-labs-href";
      function iconLinks() { return Array.from(document.querySelectorAll('link[rel~="icon" i]')); }
      function drawIcon(src, cb) {
        const size = 32, cv = document.createElement("canvas");
        cv.width = cv.height = size;
        const g = cv.getContext("2d");
        const badge = () => {
          g.beginPath(); g.arc(23, 23, 8.5, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
          g.beginPath(); g.arc(23, 23, 6.5, 0, Math.PI * 2); g.fillStyle = color; g.fill();
          try { cb(cv.toDataURL("image/png")); } catch (e) { cb(null); }
        };
        const tile = () => {
          g.clearRect(0, 0, size, size);
          g.fillStyle = color; g.beginPath();
          if (g.roundRect) g.roundRect(0, 0, size, size, 7); else g.rect(0, 0, size, size);
          g.fill();
          g.fillStyle = "#fff"; g.font = "bold 18px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText((L.ENVS[env] || { short: "?" }).short.charAt(0), 16, 17);
          try { cb(cv.toDataURL("image/png")); } catch (e) { cb(null); }
        };
        if (!src) { tile(); return; }
        const img = new Image();
        img.onload = () => { try { g.drawImage(img, 0, 0, size, size); badge(); } catch (e) { tile(); } };
        img.onerror = tile;
        img.src = src;
      }
      function fixIcon() {
        if (!color) { restoreIcon(); return; }
        const links = iconLinks();
        const orig = links.length ? (links[0].getAttribute(ORIG) || links[0].href) : location.origin + "/favicon.ico";
        const key = orig + "|" + color + "|" + env;
        if (iconUrl && iconFor === key) {
          links.forEach((l) => { if (l.href !== iconUrl) { if (!l.hasAttribute(ORIG)) l.setAttribute(ORIG, l.getAttribute("href") || ""); l.href = iconUrl; } });
          if (!links.length) addLink(iconUrl);
          return;
        }
        iconFor = key;
        drawIcon(/^data:image\/png/.test(orig) ? null : orig, (url) => {
          if (signal.aborted || iconFor !== key || !url) return;
          iconUrl = url;
          fixIcon();
        });
      }
      function addLink(url) {
        const l = document.createElement("link");
        l.rel = "icon"; l.href = url; l.setAttribute(ORIG, "");
        (document.head || document.documentElement).appendChild(l);
      }
      function restoreIcon() {
        iconLinks().forEach((l) => {
          if (!l.hasAttribute(ORIG)) return;
          const o = l.getAttribute(ORIG);
          l.removeAttribute(ORIG);
          if (o) l.setAttribute("href", o); else l.remove();
        });
        iconUrl = null; iconFor = "";
      }

      /* top line + production label */
      function fixBar() {
        const u = ctx.ui;
        if (!styleEl) styleEl = u.css(CSS);
        if (!color) { if (line) line.remove(); if (pill) pill.remove(); line = pill = null; return; }
        if (!line) { line = document.createElement("div"); line.className = "env-line"; u.top.appendChild(line); }
        line.style.background = color;
        if (pillOn) {
          if (!pill) { pill = document.createElement("div"); pill.className = "env-pill"; u.top.appendChild(pill); }
          pill.style.background = color;
          pill.textContent = (L.ENVS[env].name + (ctx.dcfg.label ? " · " + ctx.dcfg.label : "")).trim();
        } else if (pill) { pill.remove(); pill = null; }
      }
      // The label never takes clicks; it fades when the pointer comes near.
      let raf = 0, lx = -1, ly = -1;
      window.addEventListener("mousemove", (e) => {
        lx = e.clientX; ly = e.clientY;
        if (raf || !pill) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (!pill) return;
          const r = pill.getBoundingClientRect();
          pill.classList.toggle("near", lx > r.left - 40 && lx < r.right + 40 && ly < r.bottom + 30);
        });
      }, { passive: true, signal });

      function apply(c) {
        compute(c);
        fixBar();
        ctx.ready(() => { fixTitle(); fixIcon(); watchTitle(); });
      }
      apply(ctx);
      return {
        update(c) { ctx = c; apply(c); },
        stop() {
          if (titleObs) titleObs.disconnect();
          const t = document.title;
          if (prefix && t.startsWith(prefix)) document.title = t.slice(prefix.length);
          restoreIcon();
          if (line) line.remove(); if (pill) pill.remove(); if (styleEl) styleEl.remove();
        }
      };
    }
  });
})();

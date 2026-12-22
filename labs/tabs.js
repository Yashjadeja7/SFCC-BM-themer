/* Tools › Tab names: BM gives nearly every screen the same tab title
   ("Development • RefArch • Business Manager", sometimes even the wrong
   screen's name), so a row of BM tabs can't be told apart. This names the tab
   after what's on it: "Campaigns · RefArch · DEV".

   The name is the screen's own heading, else its entry in BM's menu. While
   Privacy blur is on, only the menu's name is used: a heading can be a
   customer's name. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  // Where BM's screens keep their heading: app screens, new detail screens,
  // classic screens, Lightning screens. The first one with text wins.
  const HEADINGS = [".screenTitle", "h2.slds-card__header-link", "td.table_title", "td.overview_title, h1.overview_title", "h1"];
  const text = (e) => (e.innerText || "").split("\n")[0].replace(/\s+/g, " ").trim();

  L.register({
    id: "tabs",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      let own = null, bm = document.title;   // the title we set, and BM's own

      // BM's menu marks the current entry, on detail screens too. While the menu
      // is collapsed, the address may still name it.
      function menuName() {
        const nav = document.querySelector("bm-navbar"), cur = nav && nav.shadowRoot && nav.shadowRoot.querySelector("a.ccbm-nav-link.selected");
        const name = (a) => a ? (a.getAttribute("title") || a.textContent || "").replace(/\s+/g, " ").trim() : "";
        if (name(cur)) return name(cur);
        const item = new URLSearchParams(location.search).get("SelectedMenuItem");
        if (!item || !/^[\w-]+$/.test(item)) return "";
        // textContent, not innerText: the menu's folded entries aren't rendered.
        return name(document.querySelector('.uda-leftside a[href*="SelectedMenuItem=' + item + '&"], .uda-leftside a[href$="SelectedMenuItem=' + item + '"]'));
      }
      function heading() {
        for (const sel of HEADINGS) {
          for (const e of document.querySelectorAll(sel)) {
            if (!e.offsetWidth || e.closest(".slds-global-header, [role=banner], .uda-leftside, [role=dialog], .slds-modal")) continue;
            const t = text(e);
            if (t && !/^welcome to/i.test(t)) return t;
          }
        }
        return "";
      }
      function pageName() {
        const screen = ctx.place.screen;
        if (screen === "ViewBM-Home") return "Home";
        if (screen === "ViewSetup-Home") return "Administration";
        const priv = ctx.settings.labs.privacy && ctx.state.privacy;
        return (priv ? "" : heading()) || menuName();
      }
      function fix() {
        const now = document.title;
        if (now !== own) bm = now;           // BM changed it
        const page = pageName();
        if (!page) { if (own && document.title === own) document.title = bm; own = null; return; }
        const site = ctx.place.app === "admin" ? "" : ctx.siteName();
        const want = L.tabTitle(page, site, ctx.dcfg.label || L.envShort(ctx.host));
        own = want;
        if (now !== want) document.title = want;
      }

      let t = 0;
      ctx.ready(() => {
        fix();
        const mo = new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; fix(); }, 250); });
        mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
        signal.addEventListener("abort", () => mo.disconnect(), { once: true });
      });
      return {
        update(c) { ctx = c; if (document.readyState !== "loading") fix(); },
        stop() { clearTimeout(t); if (own && document.title === own) document.title = bm; }
      };
    }
  });
})();

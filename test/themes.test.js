// Themes: the built-in set, the user's own, and the parts the editor changes.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
global.window = global.window || global;
require("../shared.js");
const E = window.SFCCTHEMER;
const HOST = "abcd-001.demandware.net";
const settings = (patch) => E.normalizeSettings(Object.assign({ version: 2 }, patch)).settings;

test("every built-in theme is readable in light and in dark", () => {
  for (const p of E.PRESETS) for (const mode of ["light", "dark"]) {
    const t = E.normalizeTheme(Object.assign({}, p, { mode })), T = E.themeTokens(t), k = T.tok, at = p.name + ", " + mode + ": ";
    for (const bg of ["page", "card", "raised"]) {
      assert.ok(E.contrast(k.text, k[bg]) >= 7, at + "text on " + bg);
      assert.ok(E.contrast(k.muted, k[bg]) >= 4, at + "faint text on " + bg);
    }
    for (const bg of ["page", "card"]) assert.ok(E.contrast(k.link, k[bg]) >= 4.5, at + "links on " + bg);
    assert.ok(E.contrast(E.readable(t.accent), t.accent) >= 4.5, at + "buttons");
    if (t.headerGradient) assert.ok(E.contrast(E.readableOnGradient(t.gradFrom, t.gradTo), t.gradFrom) >= 4.5, at + "header");
  }
});

test("built-in themes: own id and name, no id an old theme had, nothing lost in storage", () => {
  const ids = E.PRESETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(E.PRESETS.map((p) => p.name)).size, ids.length);
  for (const p of E.PRESETS) {
    assert.ok(!(p.id in E.OLD_PRESETS), p.id + " would take over the look of the old theme");
    assert.ok(E.sameLook(p, E.normalizeTheme(p)), p.name);
  }
});

test("a BM on a theme we no longer ship keeps its look and its name", () => {
  const theme = E.normalizeTheme({ accent: "#7c3aed", gradFrom: "#7c3aed", gradTo: "#db2777", surfaceTint: "#f7f5ff" });
  const s = settings({ domains: { [HOST]: { theme, presetId: "grape" }, "b.demandware.net": { theme, presetId: "grape" } } });
  assert.deepEqual(s.customThemes.map((t) => [t.id, t.name]), [["grape", "Grape Soda"]]);
  assert.ok(E.sameLook(s.customThemes[0], theme));
  assert.deepEqual(s.domains[HOST].theme, theme);
  assert.deepEqual(E.normalizeSettings(s).settings, s, "once, not at every start");
  // deleted since: it stays deleted
  s.customThemes = []; s.domains[HOST].presetId = s.domains["b.demandware.net"].presetId = null;
  assert.equal(E.normalizeSettings(s).settings.customThemes.length, 0);
  for (const id of ["ink", "constructor", 5, null]) assert.equal(settings({ domains: { [HOST]: { theme, presetId: id } } }).customThemes.length, 0);
});

test("built-in themes can be deleted; only known ones are remembered", () => {
  assert.deepEqual(settings({}).hiddenThemes, []);
  assert.deepEqual(settings({ hiddenThemes: ["pine", "ink", "pine", "nope", 3] }).hiddenThemes, ["ink", "pine"]);
  assert.deepEqual(settings({ hiddenThemes: "ink" }).hiddenThemes, []);
});

test("light or dark doesn't make it another theme", () => {
  const p = E.PRESETS[1];
  assert.ok(E.sameLook(p, Object.assign({}, p, { mode: "dark" })));
  assert.ok(!E.sameLook(p, Object.assign({}, p, { accent: "#123456" })));
  assert.ok(!E.sameLook(p, E.withPart(p, "menu", "#123456")));
  assert.ok(E.sameLook(p, E.withPart(E.withPart(p, "menu", "#123456"), "menu", null)), "changed and put back");
  assert.ok(E.sameLook(E.DEFAULT_SETTINGS.seedTheme, E.PRESETS.find((x) => x.id === "harbor")), "a new BM starts on a theme from the list");
});

test("parts: what's shown, and changing one leaves the others alone", () => {
  const t = E.normalizeTheme(E.PRESETS.find((p) => p.id === "harbor"));
  const look = (x) => Object.fromEntries(E.PARTS.map((p) => [p.key, E.partOf(x, p.key).color]));
  for (const mode of ["light", "dark"]) for (const p of E.PARTS) {
    const before = Object.assign({}, t, { mode }), after = E.withPart(before, p.key, "#336699");
    assert.deepEqual(E.partOf(after, p.key), { color: "#336699", to: "", own: true }, mode + " " + p.key);
    if (p.key === "accent" || p.key === "content") continue;          // others follow these two
    assert.deepEqual(look(after), Object.assign(look(before), { [p.key]: "#336699" }), mode + " " + p.key);
    const back = E.withPart(after, p.key, null);
    assert.equal(E.partOf(back, p.key).own, false, p.key + " follows the theme again");
  }
});

test("the page has a colour for light and one for dark", () => {
  const t = E.normalizeTheme(E.PRESETS[2]);
  const light = E.withPart(t, "content", "#fafafa"), dark = E.withPart(Object.assign({}, light, { mode: "dark" }), "content", "#101010");
  assert.equal(dark.surfaceTint, "#fafafa");
  assert.equal(dark.darkSurface, "#101010");
  // an old theme's page colour, the same in both, gives way to the new one
  const old = E.normalizeTheme({ sections: { content: { on: true, color: "#ffeeee" } } });
  assert.equal(E.partOf(old, "content").color, "#ffeeee");
  assert.equal(E.partOf(E.withPart(old, "content", "#ffffff"), "content").color, "#ffffff");
});

test("header: one colour, two, or none", () => {
  const t = E.normalizeTheme(E.PRESETS[2]);
  const two = E.withPart(t, "header", "#112233", "#445566");
  assert.deepEqual(E.partOf(two, "header"), { color: "#112233", to: "#445566", own: true });
  assert.equal(E.partOf(E.withPart(two, "header", "#112233"), "header").to, "");
  assert.equal(E.withPart(two, "header", null).headerGradient, false);
  const old = E.normalizeTheme({ sections: { header: { on: true, color: "#aa0000" } } });
  assert.equal(E.partOf(old, "header").color, "#aa0000");
  assert.equal(E.partOf(E.withPart(old, "header", "#00aa00"), "header").color, "#00aa00");
  assert.equal(E.partOf(E.withPart(t, "header", "red;}"), "header").own, false, "not a colour: none");
});

test("share code: your own themes, and nothing else", () => {
  const s = settings({ domains: { [HOST]: { theme: {} } }, customThemes: [Object.assign({ id: "a", name: "Night shift" }, E.withPart(E.PRESETS[3], "menu", "#123456"))] });
  const code = E.exportConfig(s);
  assert.ok(!code.includes(HOST));
  const to = settings({ customThemes: [{ name: "Night shift" }] });
  assert.deepEqual(E.importConfig(to, code), { ok: true, added: 1 });
  assert.equal(to.customThemes[1].name, "Night shift 2");
  assert.ok(E.sameLook(to.customThemes[1], s.customThemes[0]));
  assert.equal(E.importConfig(to, "hello").ok, false);
});

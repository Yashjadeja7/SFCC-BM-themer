# Contributing

Thanks for helping make Business Manager easier to work in. Issues and pull requests are
both welcome.

## Reporting a screen that looks wrong

BM has hundreds of screens and Salesforce changes them with every release, so this is the
most useful kind of report.

1. Open the screen, then the extension's popup, and go to **Theme → Fix a page that's hard to read → Scan page**.
2. Click **Report**. It copies the scan result and suggested fix rules to your clipboard.
   It includes the BM release and the screen's pipeline name, but no host name, site id,
   query string or page text.
3. Open a [broken screen issue](https://github.com/Yashjadeja7/SFCC-BM-themer/issues/new?template=broken-screen.yml)
   and paste it. A screenshot helps. **Please blur customer names, emails, order numbers
   and anything else from your instance before posting.**

Many fixes only need a line in [`rules/rules.json`](rules/README.md). Changes to that file
reach users who turned on *Rule updates* within a day, without a new release.

## Sharing a tool you made

A check or a report that only reads from BM can be one file in [`tools/`](tools/README.md), written by you or an AI.
Try it with *Your own tools* in the popup, then open a pull request with the file. That's the easiest way to add
something everybody can use.

## When a BM release breaks a tool

BM's pages change with Salesforce releases, so every selector our tools depend on is in one
list: `BM_PARTS` in [`labs/lib.js`](labs/lib.js).

1. Open the screen where the tool stopped working, then the popup: **Settings → When BM changes**.
   *None here* or *Not found* on a place that should be there is the broken one.
2. Find the new element with Chrome's DevTools and type its selector. The tool restarts on
   the open page.
3. Click **Share my changes**, or open a pull request that changes `BM_PARTS` and adds the
   selector to `parts` in [`rules/rules.json`](rules/README.md), so people get it without
   waiting for a release.

## Development

There is no build step and there are no dependencies.

1. Fork and clone the repository.
2. Open `chrome://extensions`, turn on **Developer mode** and **Load unpacked** the
   repository folder.
3. After changing a file, click the reload icon on the extension's card and reload the BM
   tab. Popup changes show the next time you open the popup.

Where things live:

- `shared.js`: colour maths, the built-in themes (`PRESETS`), the parts of BM a theme colours (`PARTS`)
  and the CSS generator (`buildModernCSS`). Most styling
  fixes go here.
- `content.js`: injects the style in every frame, the boot cache, smooth page changes,
  page scan and element picker.
- `labs/`: the tools, one file each. `core.js` starts and stops
  them; `lib.js` has the logic without side effects and the list of BM selectors. A tool's own logic is in its
  `*-lib.js`. `keep.js` runs in the background and holds the copies of code.
- `popup.html`, `popup.css`: the popup. `popup.js` has its pages and Settings; `popup-theme.js` the
  Theme page and the theme editor; `popup-labs.js` the Home page and the tools.
- `tools/`: tools that people made. `box.js` is the sealed box they run in.
- `test/`: `node --test` checks the logic. Node 20 or later, nothing to install.
- [`docs/bm-notes.md`](docs/bm-notes.md): what we know about how BM behaves.
- [`docs/next-steps.md`](docs/next-steps.md): what's still to check and decide before a release.

## Pull requests

- Keep each pull request to one change, and describe how you tested it (BM screen, light or
  dark mode, which theme).
- Test on a **sandbox or development** instance. Three tools can change things there (*Product
  images*, *Files* and *Category map*), so please don't test against production.
- Match the existing style: plain JavaScript, no frameworks, 2-space indentation.
- New colours should come from the theme (`fg`, `bg2`, `linkColor`, ...) rather than fixed
  values, so every preset keeps working.
- Add a line under an *Unreleased* heading in [CHANGELOG.md](CHANGELOG.md) for anything a
  user would notice.

## Releases

Maintainers bump `version` in `manifest.json`, move the changelog entries under the new
version, run `node --test`, and push a tag `vX.Y.Z`. The release workflow runs the tests again,
builds the zip and publishes it on the
[Releases](https://github.com/Yashjadeja7/SFCC-BM-themer/releases) page. If a test fails, nothing
is published.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).

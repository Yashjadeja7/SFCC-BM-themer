# Contributing

Thanks for helping make Business Manager easier on the eyes. Issues and pull requests are
both welcome.

## Reporting a screen that looks wrong

BM has hundreds of screens and Salesforce changes them with every release, so this is the
most useful kind of report.

1. Open the screen, then the extension's popup, and go to **Fix → Scan page**.
2. Click **Report**. It copies the scan result and suggested fix rules to your clipboard.
   It includes the BM release and the screen's pipeline name, but no host name, site id,
   query string or page text.
3. Open a [broken screen issue](https://github.com/Yashjadeja7/SFCC-BM-themer/issues/new?template=broken-screen.yml)
   and paste it. A screenshot helps. **Please blur customer names, emails, order numbers
   and anything else from your instance before posting.**

Many fixes only need a line in [`rules/rules.json`](rules/README.md). Changes to that file
reach users who turned on *Rule updates* within a day, without a new release.

## Development

There is no build step and there are no dependencies.

1. Fork and clone the repository.
2. Open `chrome://extensions`, turn on **Developer mode** and **Load unpacked** the
   repository folder.
3. After changing a file, click the reload icon on the extension's card and reload the BM
   tab. Popup changes show the next time you open the popup.

Where things live:

- `shared.js`: colour maths, presets and the CSS generator (`buildCSS`). Most styling
  fixes go here.
- `content.js`: injects the style in every frame, the boot cache, smooth page changes,
  page scan and element picker.
- `popup.html`, `popup.css`, `popup.js`: the control panel.

## Pull requests

- Keep each pull request to one change, and describe how you tested it (BM screen, light or
  dark mode, which theme).
- Test on a **sandbox or development** instance. The extension is cosmetic only, but please
  don't test against production.
- Match the existing style: plain JavaScript, no frameworks, 2-space indentation.
- New colours should come from the theme (`fg`, `bg2`, `linkColor`, ...) rather than fixed
  values, so every preset keeps working.
- Add a line under an *Unreleased* heading in [CHANGELOG.md](CHANGELOG.md) for anything a
  user would notice.

## Releases

Maintainers bump `version` in `manifest.json`, move the changelog entries under the new
version, and push a tag `vX.Y.Z`. The release workflow builds the zip and publishes it on
the [Releases](https://github.com/Yashjadeja7/SFCC-BM-themer/releases) page.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).

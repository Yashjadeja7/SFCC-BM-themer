# Changelog

All notable changes to SFCC BM Themer. This project follows
[Semantic Versioning](https://semver.org/).

## [2.0.0] — 2026-08-24

### Added
- **Per-domain themes.** Theming is now opt-in per Business Manager: add each BM
  you want styled, and each domain keeps its own theme profile. Domains you
  haven't added stay untouched.
- **Save custom themes**, including custom gradients with an adjustable **angle**
  and live preview. Saved themes sit alongside the built-in presets and can be
  applied to any domain or deleted.
- **Share with your team** — Copy your saved themes to the clipboard as a code
  and Import them elsewhere. Domain lists are not shared.
- **Manage domains** panel: list/remove added BMs, add one by host name.

### Changed
- Replaced the old blocklist ("disable on this site") with an allowlist model.
- On upgrade, the current BM is auto-added with the previous look so it keeps its
  theme; other BMs are unstyled until added.

## [1.2.0] — 2026-08-24

### Added
- **Auto-fix contrast** toggle: an opt-in DOM pass that repairs leftover
  low-contrast greyscale text and stray light backgrounds in dark mode, on any
  page — leaving links, status colours, and images alone.

### Fixed
- Header icon buttons (favourites star + dropdown) showing as blank white blobs
  on coloured/gradient headers.
- Legacy detail-table cells (`table_detail2/4/…`) staying white in dark mode;
  small sort/action arrow icons now inverted for visibility.

## [1.1.1] — 2026-08-24

### Fixed
- Light "section header" bands (Credentials, Profile Attributes, …) staying white
  on legacy form/detail pages in dark mode.
- Header icons/app-name dark-on-dark when the gradient header is off in dark mode.
- Dark-on-dark page titles, table sort headers, and legacy white buttons.
- Neutral/disabled buttons and legacy `table_header` / `aldi` tables.
- Text washed out on coloured status banners.

## [1.1.0] — 2026-08-24

### Added
- **Custom section colours**: per-region overrides for the header bar, icon rail,
  module menu, content background, cards, and primary buttons.

## [1.0.0] — 2026-08-24

### Added
- Initial release: accent recolouring, 13 presets, gradient header, corner
  rounding, dark mode, and a live-applying popup, built on SLDS 2 styling hooks.

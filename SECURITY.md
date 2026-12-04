# Security policy

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please don't open a public issue for a security problem. Use GitHub's
[private vulnerability reporting](https://github.com/Yashjadeja7/SFCC-BM-themer/security/advisories/new)
instead, with steps to reproduce and the extension version.

You can expect an answer within a week. Once a fix is released the advisory will be
published with credit, unless you'd rather stay anonymous.

## Scope

The extension only injects CSS into Business Manager pages and stores its settings in the
browser. Things worth reporting include:

- a way for a page, a shared theme code or the downloaded rule pack to inject arbitrary CSS
  or script, or to load remote resources;
- anything that sends data off the user's machine;
- the extension running on sites outside its declared host permissions.

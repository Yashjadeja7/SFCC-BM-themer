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

The extension works inside the Business Manager (BM) the user is signed in to, with their
session and their rights:

- **It changes how BM looks** and adds its own tools to the page.
- **It reads from BM**: names and IDs for the search, and in the tools the user opens also
  logs, folders, product images and exports. Logs and order exports can hold customer data.
- **Two tools change things in BM**, only when the user presses the button for it. *Product
  images* uploads images and saves a product's image list. *Files* uploads files, can replace
  existing ones, and its *Undo* deletes what it added. That includes the code in *Cartridges*,
  if the user's BM rights allow it, but never the log folders.
- ***Export* makes BM write a file** into its Impex folder, for what the user chose.

- **It can keep copies of the BM's code on the computer** (*Code*, off until switched on for a BM), in the
  extension's own storage, and write the code into a folder the user picks.
- **It can run tools that somebody else wrote** (*Your own tools*, off until switched on), in a sandboxed page
  without any connection. They only read, only the kinds of things the user agreed to, and never customers, orders,
  users, site preferences or jobs.

What it stores and requests is in [PRIVACY.md](PRIVACY.md). Things worth reporting include:

- anything that saves, uploads, replaces, deletes or exports in BM without the user pressing
  the button for it, or that touches more than they chose;
- anything that sends BM's data, the user's session or BM's access token anywhere but the BM
  they're signed in to;
- customer data, log text, access tokens or addresses with a `csrf_token` that end up stored
  on the computer, other than in a file the user downloaded;
- text or files from BM (a log line, a file name, a product name, the HTML in *Quick preview*)
  that run as script;
- a page or a file name from BM that reaches the copies of the code, or makes *Code* write outside the chosen folder or
  over a file it didn't write;
- a way for a tool in *Your own tools* to get out of its box: to send something anywhere, to reach BM's page or the
  user's session, to read what wasn't agreed to, or to change anything;
- a way for a page, a shared theme code or the downloaded rule pack to inject arbitrary CSS
  or script, or to load remote resources;
- the extension running on sites outside its declared host permissions, or changing a BM the
  user hasn't added.

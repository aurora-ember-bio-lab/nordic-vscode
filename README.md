# Nordic for VS Code

Third editor adapter for the Nordic local notebook. Same vault format as `nordic.el`, Obsidian and the CLI: `manifest.json`, BibTeX, review blocks and a local cache. Notes are Markdown in the editor; Org files made in Emacs map to the same manifest.

## Commands

- `Nordic: New study project`
- `Nordic: Search literature (paid)` — checks entitlements, saves results and BibTeX locally
- `Nordic: Prepare publication` — confidential guard, job submission, background polling, result file
- `Nordic: Show cached sources`
- `Nordic: Buy article pack` — Stripe Checkout for 20, 50 or 100 article credits

Settings: `nordic.apiBase`, `nordic.token`, `nordic.vaultFolder`.

Run `node test/core.test.js` for shared-format tests.

## Author and licence

Aurora Ember Cyber Bio Lab. MIT — see `LICENSE`.

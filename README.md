# Nordic for VS Code

Third editor adapter for the Nordic local notebook. Same vault format as `nordic.el`, Obsidian and the CLI: `manifest.json`, BibTeX, review blocks and a local cache. Notes are Markdown in the editor; Org files made in Emacs map to the same manifest.

## Commands

- `Nordic: New study project`
- `Nordic: Search literature (paid)` — checks entitlements, saves results and BibTeX locally
- `Nordic: Prepare publication` — confidential guard, job submission, background polling, result file
- `Nordic: Show cached sources`
- `Nordic: Buy article pack` — Stripe Checkout for 20, 50 or 100 article credits
- `Nordic: New note from free template` — one of 20 bundled free templates
- `Nordic: Buy and import premium template` — one of 200 updated server-hosted templates (1 credit)

Hybrid model: free templates are local and static; premium templates are hosted, updated and charged once.

Settings: `nordic.apiBase`, `nordic.token`, `nordic.vaultFolder`.

Run `node test/core.test.js` for shared-format tests.

## Author and licence

Aurora Ember Cyber Bio Lab. MIT — see `LICENSE`.

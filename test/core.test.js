const assert = require('node:assert/strict');
const core = require('../core');

assert.equal(core.slugify('VS Code Study!'), 'vs-code-study');
const files = core.initialFiles('vscode', 'VS Code');
assert.ok(files['projects/vscode/manifest.json']);
assert.equal(core.parseManifest(files['projects/vscode/manifest.json']).title, 'VS Code');
assert.ok(!core.stripReviews('A\n<!-- NORDIC_REVIEW -->\nB\n<!-- /NORDIC_REVIEW -->').includes('B'));
assert.equal(core.cacheKey('arxiv:2401.00001'), 'arxiv_2401.00001');
assert.equal(core.moduleActive({ modules: { publish: { active: true } } }, 'publish'), true);
assert.equal(core.isConfidential({ confidential: false }), false);
assert.equal(core.resultFileName('abc', 'docx'), 'result-abc.docx');
assert.equal(core.apiUrl('https://example.org', '/api/jobs'), 'https://example.org/api/jobs');
console.log('Nordic VS Code core tests: 8 assertions OK');

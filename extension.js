'use strict';

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const core = require('./core');

function vaultRoot() {
  const configured = vscode.workspace.getConfiguration('nordic').get('vaultFolder') || 'nordic';
  const workspace = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
  return path.join(workspace ? workspace.uri.fsPath : process.env.HOME || '', configured);
}

function apiBase() {
  return vscode.workspace.getConfiguration('nordic').get('apiBase') || 'https://www.nordiclab.app';
}

function token() {
  return vscode.workspace.getConfiguration('nordic').get('token') || '';
}

function writeFile(relative, content) {
  const full = path.join(vaultRoot(), relative);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  return full;
}

function readFile(relative) {
  const full = path.join(vaultRoot(), relative);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
}

function currentSlug() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return null;
  const relative = path.relative(vaultRoot(), editor.document.fileName).split(path.sep);
  const index = relative.indexOf('projects');
  return index >= 0 && relative[index + 1] ? relative[index + 1] : null;
}

function studies() {
  const dir = core.projectPath(vaultRoot(), '');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'manifest.json')))
    .map((entry) => entry.name);
}

async function api(method, endpoint, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token()) headers.Authorization = 'Bearer ' + token();
  const response = await fetch(core.apiUrl(apiBase(), endpoint), {
    method, headers, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const text = await response.text();
  try { return JSON.parse(text); } catch (e) { return { error: text.slice(0, 300) }; }
}

async function newStudy() {
  const slug = await vscode.window.showInputBox({ prompt: 'Study slug', value: 'my-study' });
  if (!slug) return;
  const title = await vscode.window.showInputBox({ prompt: 'Study title', value: slug });
  if (!title) return;
  for (const [file, content] of Object.entries(core.initialFiles(core.slugify(slug), title))) {
    writeFile(file, content);
  }
  vscode.window.showInformationMessage('Nordic: study ' + core.slugify(slug) + ' created');
}

async function search() {
  if (!token()) return vscode.window.showWarningMessage('Set nordic.token in settings');
  if (!core.moduleActive(await api('GET', '/api/me/entitlements'), 'search')) {
    return vscode.window.showWarningMessage('Search module is not active');
  }
  const query = await vscode.window.showInputBox({ prompt: 'Literature search query' });
  if (!query) return;
  const response = await api('POST', '/api/parser/search', { q: query, limit: 10 });
  if (!response || !response.results) {
    return vscode.window.showErrorMessage('Nordic: ' + (response && response.error || 'search failed'));
  }
  const slug = currentSlug() || studies()[0] || 'study';
  for (const item of response.results) {
    const key = core.cacheKey(item.doi || item.title || item.id || 'source');
    writeFile(path.join('projects', slug, 'sources', key + '.json'), JSON.stringify(item, null, 2));
    const bibPath = path.join('projects', slug, 'library.bib');
    writeFile(bibPath, readFile(bibPath) + core.bibtexFor(item));
  }
  vscode.window.showInformationMessage(`Nordic: ${response.results.length} result(s) saved`);
}

async function publish() {
  if (!token()) return vscode.window.showWarningMessage('Set nordic.token in settings');
  const slug = currentSlug() || studies()[0];
  if (!slug) return vscode.window.showWarningMessage('Open a study note first');
  const root = path.join('projects', slug);
  const manifest = core.parseManifest(readFile(path.join(root, 'manifest.json')));
  if (core.isConfidential(manifest)) {
    return vscode.window.showWarningMessage('Study is confidential; cloud publication blocked');
  }
  if (!core.moduleActive(await api('GET', '/api/me/entitlements'), 'publish')) {
    return vscode.window.showWarningMessage('Publication module is not active');
  }
  const format = await vscode.window.showQuickPick(['tex', 'docx', 'pptx'], { placeHolder: 'Format' });
  if (!format) return;
  const response = await api('POST', '/api/jobs', core.buildJobPayload({
    slug, title: manifest.title,
    draft: readFile(path.join(root, 'draft', 'manuscript.md')),
    bibtex: readFile(path.join(root, 'library.bib')), format,
  }));
  if (!response || !response.job_id) {
    return vscode.window.showErrorMessage('Nordic: job submission failed');
  }
  vscode.window.showInformationMessage('Nordic: job ' + response.job_id + ' queued');
  for (let attempt = 0; attempt < 24; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const status = await api('GET', '/api/jobs/' + encodeURIComponent(response.job_id));
    if (status.status === 'done') {
      const file = writeFile(path.join(root, 'draft', core.resultFileName(response.job_id, status.format)), status.result || '');
      vscode.window.showInformationMessage('Nordic: publication ready at ' + file);
      return;
    }
    if (status.status === 'failed') {
      return vscode.window.showErrorMessage('Nordic: ' + (status.error || 'job failed'));
    }
  }
}

async function newTemplate() {
  const id = await vscode.window.showQuickPick(core.freeTemplates().map((t) => t.id), {
    placeHolder: 'Free template (bundled, no updates)',
  });
  if (!id) return;
  const template = core.freeTemplates().find((t) => t.id === id);
  if (!template) return;
  const dir = path.join(vaultRoot(), 'projects', 'notes');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, core.cacheKey(id) + '.md');
  fs.writeFileSync(file, template.body, 'utf8');
  await vscode.window.showTextDocument(vscode.Uri.file(file));
}

async function buyTemplate() {
  if (!token()) return vscode.window.showWarningMessage('Set nordic.token in settings');
  const id = await vscode.window.showQuickPick(core.premiumTemplates().map((t) => t.id), {
    placeHolder: 'Premium template (1 credit, updated)',
  });
  if (!id) return;
  const response = await api('GET', '/api/template-store/' + encodeURIComponent(id) + '/download');
  if (!response || !response.body) return vscode.window.showErrorMessage('Nordic: purchase failed');
  const dir = path.join(vaultRoot(), 'projects', 'notes');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, core.cacheKey(id) + '.md');
  fs.writeFileSync(file, response.body, 'utf8');
  await vscode.window.showTextDocument(vscode.Uri.file(file));
  vscode.window.showInformationMessage('Nordic: imported template' + (response.charged ? ' (1 credit)' : ' (already owned)'));
}

async function buyPack() {
  if (!token()) return vscode.window.showWarningMessage('Set nordic.token in settings');
  const pack = await vscode.window.showQuickPick(['articles-20', 'articles-50', 'articles-100'], {
    placeHolder: 'Article pack',
  });
  if (!pack) return;
  const response = await api('POST', '/api/create-topup-session', { packId: pack });
  if (!response || !response.url) {
    return vscode.window.showErrorMessage('Nordic: checkout failed');
  }
  await vscode.env.openExternal(vscode.Uri.parse(response.url));
}

async function showCache() {
  const slug = currentSlug() || studies()[0];
  if (!slug) return vscode.window.showWarningMessage('Open a study note first');
  const dir = core.sourcesFolder(vaultRoot(), slug);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  if (!names.length) return vscode.window.showInformationMessage('No cached sources');
  const picked = await vscode.window.showQuickPick(names);
  if (picked) vscode.window.showInformationMessage('Cached source: ' + picked);
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('nordic.newStudy', newStudy),
    vscode.commands.registerCommand('nordic.search', search),
    vscode.commands.registerCommand('nordic.publish', publish),
    vscode.commands.registerCommand('nordic.showCache', showCache),
    vscode.commands.registerCommand('nordic.buyPack', buyPack),
    vscode.commands.registerCommand('nordic.newTemplate', newTemplate),
    vscode.commands.registerCommand('nordic.buyTemplate', buyTemplate),
  );
}

function deactivate() {}

module.exports = { activate, deactivate };

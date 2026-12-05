'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { validateMod, packMod, initMod } = require('../lib/project');
const { validateModManifest } = require('../lib/manifest');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bhmod-'));
const templates = path.join(__dirname, '..', 'templates');

test('both templates validate cleanly', () => {
  for (const t of fs.readdirSync(templates)) {
    const r = validateMod(path.join(templates, t));
    assert.deepStrictEqual(r.errors, [], t);
  }
});

test('all example mods validate', () => {
  const ex = path.join(__dirname, '..', 'examples');
  const dirs = fs.readdirSync(ex).flatMap((d) => (d === 'broken' ? fs.readdirSync(path.join(ex, d)).map((b) => path.join(d, b)) : [d]))
    .filter((d) => fs.existsSync(path.join(ex, d, 'blockhaven.mod.json')));
  assert.strictEqual(dirs.length, 8);
  for (const d of dirs) assert.deepStrictEqual(validateMod(path.join(ex, d)).errors, [], d);
});

test('init renames the mod and its namespaced references', () => {
  const dir = path.join(tmp(), 'Shiny Things');
  const r = initMod(dir, { template: 'scripted-mod' });
  assert.strictEqual(r.manifest.id, 'shiny_things');
  assert.strictEqual(r.manifest.name, 'Shiny Things');
  const content = fs.readFileSync(path.join(dir, 'content.json'), 'utf8');
  assert.ok(content.includes('shiny_things:ruby') && !content.includes('ruby_rush:'));
  assert.deepStrictEqual(validateMod(dir).errors, []);
  assert.throws(() => initMod(dir), /not empty/);
});

test('pack builds a .bhmod with the manifest at its root, skipping junk', () => {
  const dir = path.join(tmp(), 'packme');
  initMod(dir, { id: 'packme' });
  fs.writeFileSync(path.join(dir, '.DS_Store'), 'x');
  const r = packMod(dir);
  assert.strictEqual(path.basename(r.file), 'packme-0.1.0.bhmod');
  const names = new AdmZip(r.file).getEntries().map((e) => e.entryName).sort();
  assert.deepStrictEqual(names, ['blockhaven.mod.json', 'content.json']);
  // Packing again does not include the previous build.
  assert.deepStrictEqual(packMod(dir).files.sort(), ['blockhaven.mod.json', 'content.json']);
});

test('validate catches broken content and refuses to pack', () => {
  const dir = path.join(tmp(), 'broken');
  initMod(dir, { id: 'broken' });
  fs.writeFileSync(path.join(dir, 'content.json'), JSON.stringify({
    blocks: { 'Bad Key': {}, rock: { texture: 'missing.png', tool: 'spoon', light: 99 } },
    recipes: [{ output: ['NOT_A_THING', 1], inputs: [['STONE', 1]] }],
  }));
  const r = validateMod(dir);
  const text = r.errors.join('\n');
  for (const needle of ['key must be', 'texture file not found', 'tool must be', 'light must be', 'unknown vanilla']) assert.ok(text.includes(needle), `${needle}\n${text}`);
  assert.throws(() => packMod(dir), /Fix these problems/);
});

test('scripted mods must export an init function', () => {
  const dir = path.join(tmp(), 'noexport');
  initMod(dir, { id: 'noexport', template: 'scripted-mod' });
  fs.writeFileSync(path.join(dir, 'main.js'), 'console.log("hi")');
  assert.ok(validateMod(dir).errors.some((e) => e.includes('must export')));
});

test('manifest validation matches the launcher rules', () => {
  assert.deepStrictEqual(validateModManifest({ schemaVersion: 1, id: 'ok_mod', name: 'Ok', version: '1.0.0', modApi: '^1.0.0' }), []);
  assert.ok(validateModManifest({ schemaVersion: 1, id: 'launcher', name: 'x', version: '1.0.0' }).length);
  assert.ok(validateModManifest({ schemaVersion: 1, id: 'x_mod', name: 'x', version: '1.0', entrypoints: { main: '/abs.js' } }).length >= 2);
});

// ---------- mod API versions (docs/versions.md) ----------
function codeMod(manifest, main) {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify({ schemaVersion: 1, id: 'v_mod', name: 'V', version: '1.0.0', entrypoints: { main: 'main.js' }, ...manifest }));
  fs.writeFileSync(path.join(dir, 'main.js'), main);
  return validateMod(dir).warnings;
}

test('warns when code uses a newer API than modApi promises', () => {
  const w = codeMod({ modApi: '^1.0.0', gameVersions: '>=2.2.0' }, "export default (api) => { api.events.on('useItem', () => {}); api.isBlock(5); };");
  assert.ok(w.some((x) => /the useItem event \(mod API 1\.1, game 2\.3\.0\+\)/.test(x)), w.join('\n'));
  assert.ok(w.some((x) => /api\.isBlock \(mod API 1\.2, game 2\.4\.0\+\)/.test(x)), w.join('\n'));
});

test('no warning when the ranges match, or the code checks first', () => {
  assert.deepStrictEqual(codeMod({ modApi: '^1.2.0', gameVersions: '>=2.4.0' }, "export default (api) => { api.isBlock(5); api.world.getBlock(0, 0, 0); };"), []);
  assert.deepStrictEqual(codeMod({ modApi: '^1.0.0', gameVersions: '>=2.2.0' }, "export default (api) => { const isBlock = typeof api.isBlock === 'function' ? api.isBlock : (id) => id < 256; };"), []);
});

test('warns when gameVersions allows games older than modApi does', () => {
  const w = codeMod({ modApi: '^1.1.0', gameVersions: '>=2.2.0' }, 'export default () => {};');
  assert.ok(w.some((x) => /allows game 2\.2\.0, which only has mod API 1\.0/.test(x)), w.join('\n'));
});

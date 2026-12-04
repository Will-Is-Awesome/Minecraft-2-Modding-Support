'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const { packMod } = require('../lib/project');
const { publish, writeIndex } = require('../lib/repository');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bhrepo-'));
function modDir(id, version, extra = {}, content = '{}') {
  const dir = path.join(tmp(), id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify({
    schemaVersion: 1, id, name: id.toUpperCase(), version, description: `${id} ${version}`, gameVersions: '>=2.2.0', modApi: '^1.0.0',
    entrypoints: { content: 'content.json' }, ...extra,
  }));
  fs.writeFileSync(path.join(dir, 'content.json'), content);
  return dir;
}
const build = (dir) => packMod(dir, tmp()).file;

test('publish copies builds in, writes an index with checksums, newest version first', async () => {
  const repo = tmp();
  publish(repo, build(modDir('alpha', '1.0.0')));
  // Rebuilding the same version with the same files is fine (zip timestamps differ).
  await new Promise((r) => setTimeout(r, 1100));
  assert.strictEqual(publish(repo, build(modDir('alpha', '1.0.0'))).status, 'unchanged');
  publish(repo, build(modDir('alpha', '1.2.0')));
  publish(repo, build(modDir('alpha', '1.10.0-beta.1')));
  publish(repo, build(modDir('beta', '0.1.0', { dependencies: { alpha: '^1.0.0' } })));
  const pack = new AdmZip();
  pack.addFile('modpack.json', Buffer.from(JSON.stringify({ schemaVersion: 1, id: 'kit', name: 'Kit', version: '1.0.0', gameVersions: '>=2.3.0', mods: [{ id: 'alpha', version: '^1.0.0' }] })));
  const packFile = path.join(tmp(), 'kit-1.0.0.zip');
  pack.writeZip(packFile);
  publish(repo, packFile);

  const idx = writeIndex(repo, { name: 'Test repo' });
  assert.strictEqual(idx.name, 'Test repo');
  const alpha = idx.mods.find((m) => m.id === 'alpha');
  assert.deepStrictEqual(alpha.versions.map((v) => v.version), ['1.10.0-beta.1', '1.2.0', '1.0.0']);
  assert.strictEqual(alpha.name, 'ALPHA');
  const v = alpha.versions[1];
  assert.strictEqual(v.url, 'mods/alpha/alpha-1.2.0.bhmod');
  assert.strictEqual(v.sha256, crypto.createHash('sha256').update(fs.readFileSync(path.join(repo, v.url))).digest('hex'));
  assert.deepStrictEqual(idx.mods.find((m) => m.id === 'beta').versions[0].dependencies, { alpha: '^1.0.0' });
  assert.deepStrictEqual(idx.modpacks[0].versions[0].mods, [{ id: 'alpha', version: '^1.0.0' }]);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(repo, 'index.json'), 'utf8')), idx);
});

test('changing a published version without bumping it is refused', () => {
  const repo = tmp();
  publish(repo, build(modDir('alpha', '1.0.0')));
  assert.throws(() => publish(repo, build(modDir('alpha', '1.0.0', {}, '{"blocks":{}}'))), /already published with different contents/);
});

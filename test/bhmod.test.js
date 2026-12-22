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
  assert.strictEqual(dirs.length, 10);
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
  // The warning that a 1.x mod does not run on game 2.6 has its own test (mod API 2.0, below).
  return validateMod(dir).warnings.filter((w) => !OLD_API.test(w));
}
const OLD_API = /made for mod API 1\.x, which game 2\.6 and later do not run/;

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

// ---------- mod API 1.3 (game 2.5) ----------
const { oldestApi, gameFor } = require('../lib/api-versions');
const { checkContent } = require('../lib/content');
const NEEDS_13 = /needs mod API 1\.3 \(game 2\.5\.0\+\); see docs\/versions\.md$/;

test('1.3 is the API of game 2.5', () => {
  assert.strictEqual(oldestApi('^1.3.0'), '1.3.0');
  assert.strictEqual(gameFor('1.3.0'), '2.5.0');
});

test('code using a 1.3 member warns below 1.3, unless it checks first', () => {
  const src = "export default (api) => { api.crops.register('x', {}); };";
  const w = codeMod({ modApi: '^1.2.0', gameVersions: '>=2.4.0' }, src);
  assert.strictEqual(w.length, 1, w.join('\n'));
  assert.ok(w[0].includes('api.crops') && w[0].includes('^1.3.0'), w[0]);
  assert.deepStrictEqual(codeMod({ modApi: '^1.3.0', gameVersions: '>=2.5.0' }, src), []);
  assert.deepStrictEqual(codeMod({ modApi: '^1.2.0', gameVersions: '>=2.4.0' }, "export default (api) => { if (api.crops) api.crops.register('x', {}); };"), []);
  const smelt = codeMod({ modApi: '^1.2.0', gameVersions: '>=2.4.0' }, "export default (api) => { api.events.on('smelt', () => {}); };");
  assert.ok(smelt.some((x) => /the smelt event \(mod API 1\.3, game 2\.5\.0\+\)/.test(x)), smelt.join('\n'));
});

const content13 = () => ({
  blocks: {
    rock: { name: 'Rock', texture: '#777777' },
    rock_slab: { name: 'Rock Slab', texture: '#777777', shape: 'slab', full: 't_mod:rock' },
  },
  items: {
    cap: { name: 'Cap', texture: '#aa8844', armor: { slot: 'helmet', points: 2, durability: 90 } },
    seed: { name: 'Seed', texture: '#335533' },
    leaf: { name: 'Leaf', texture: '#55aa33' },
  },
  recipes: [{ output: ['t_mod:rock', 4], pattern: ['SS', 'SS'], key: { S: 'STONE' } }],
  smelting: [{ input: 't_mod:rock', output: 'STONE' }],
  fuels: [{ item: 't_mod:leaf', seconds: 5 }],
  crops: { herb: { name: 'Herb', stages: ['#224422', '#55aa33'], seed: 't_mod:seed', drops: [['t_mod:leaf', 1, 2]] } },
  achievements: { first: { name: 'First', hint: 'Do the thing.' } },
});
const check = (content, modApi) => checkContent(tmp(), 't_mod', content, new Set(), { modApi });

test('content.json takes the 1.3 sections, and warns about them below 1.3', () => {
  assert.deepStrictEqual(check(content13(), '^1.3.0'), { errors: [], warnings: [] });
  const r = check(content13(), '^1.2.0');
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.warnings.length, 7, r.warnings.join('\n'));
  for (const w of r.warnings) assert.match(w, NEEDS_13);
  for (const part of ['blocks.rock_slab', 'items.cap.armor', 'recipes[0]', 'smelting', 'fuels', 'crops', 'achievements']) {
    assert.ok(r.warnings.some((w) => w.startsWith(part)), `${part}\n${r.warnings.join('\n')}`);
  }
  assert.strictEqual(check(content13()).warnings.length, 7); // no modApi: read as before 1.3
});

test('names from game 2.5 are known; names in no version are errors', () => {
  const c = { recipes: [{ output: ['IRON_INGOT', 1], inputs: [['STONE', 1]] }] };
  assert.deepStrictEqual(check(c, '^1.3.0'), { errors: [], warnings: [] });
  const old = check(c, '^1.2.0');
  assert.deepStrictEqual(old.errors, []);
  assert.strictEqual(old.warnings.length, 1);
  assert.ok(old.warnings[0].includes('IRON_INGOT') && NEEDS_13.test(old.warnings[0]), old.warnings[0]);
  const bad = check({ recipes: [{ output: ['NOT_A_THING', 1], inputs: [['STONE', 1]] }] }, '^1.3.0');
  assert.ok(bad.errors.some((e) => e.includes('NOT_A_THING')), bad.errors.join('\n'));
});

test('1.3 limits are errors naming the field', () => {
  const cases = [
    [(c) => { c.recipes[0].pattern = ['SSSS']; }, 'recipes[0].pattern'],
    [(c) => { c.crops.herb.stages = ['#224422']; }, 'crops.herb.stages'],
    [(c) => { c.items.cap.armor.points = 11; }, 'items.cap.armor.points'],
    [(c) => { c.achievements.first.name = 'x'.repeat(41); }, 'achievements.first.name'],
  ];
  for (const [edit, field] of cases) {
    const c = content13();
    edit(c);
    const r = check(c, '^1.3.0');
    assert.strictEqual(r.errors.length, 1, `${field}\n${r.errors.join('\n')}`);
    assert.ok(r.errors[0].startsWith(`${field}: `), r.errors[0]);
  }
});

test('two shapeless recipes with the same ingredients warn', () => {
  const r = check({ items: { a: { name: 'A', texture: '#111111' }, b: { name: 'B', texture: '#222222' } },
    recipes: [{ output: ['t_mod:a', 1], inputs: [['COAL', 9]] }, { output: ['t_mod:b', 1], inputs: [['COAL', 9]] }] }, '^1.3.0');
  assert.deepStrictEqual(r.errors, []);
  assert.deepStrictEqual(r.warnings, ['recipes[0] and recipes[1] use the same ingredients: laid out by hand only the first can be made; give one a pattern']);
});

test('the vanilla name list comes from game 2.5', () => {
  const names = require('../lib/vanilla-names.json');
  assert.ok(names.blocks.includes('OAK_DOOR'));
  assert.ok(names.items.includes('BUCKET'));
  assert.match(names.game, /^2\.5\./);
});

// ---------- fix round 1: the game at e118c41 ----------
const { writtenBefore13 } = require('../lib/content');

test('an old mod\'s recipe with inputs and a pattern is shapeless: a warning, no errors', () => {
  const c = { items: { a: { name: 'A', texture: '#111111' } }, recipes: [{ output: ['t_mod:a', 1], inputs: [['STICK', 2]], pattern: ['SS'] }] };
  const r = check(c, '^1.2.0');
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.warnings.length, 1, r.warnings.join('\n'));
  assert.ok(r.warnings[0].startsWith('recipes[0].pattern: ignored') && NEEDS_13.test(r.warnings[0]), r.warnings[0]);
  // A 1.3 mod's recipe with a pattern is shaped (and here has no key).
  assert.ok(check(c, '^1.3.0').errors.some((e) => e.startsWith('recipes[0].key')));
});

test('an old mod\'s recipe naming air or a number warns that the game leaves it out', () => {
  const r = check({ recipes: [{ output: ['AIR', 1], inputs: [['STONE', 1]] }, { output: ['STONE', 1], inputs: [['air', 1]] }, { output: ['STONE', 2], inputs: [[999999, 1]] }] }, '^1.2.0');
  assert.deepStrictEqual(r.errors, []);
  assert.deepStrictEqual(r.warnings, [
    'recipes[0].output: names no block or item; the game leaves this recipe out',
    'recipes[1].inputs[0]: names no block or item; the game leaves this recipe out',
    'recipes[2].inputs[0]: numeric ids are not stable; use a name (if nothing has this id, the game leaves this recipe out)',
  ]);
  assert.ok(check({ recipes: [{ output: ['AIR', 1], inputs: [['STONE', 1]] }] }, '^1.3.0').errors.some((e) => e.startsWith('recipes[0].output: no such block or item')));
});

test('an old mod gets only warnings for a stray full, armor and a high tier', () => {
  const r = check({
    blocks: { rock: { name: 'Rock', texture: '#777777', full: 'STONE', tier: 6 } },
    items: {
      cap: { name: 'Cap', texture: '#aa8844', armor: { slot: 'hat', points: 99 } },
      pick: { name: 'Pick', texture: '#aa8844', tool: { type: 'pickaxe', tier: 9 } },
    },
  }, '^1.1.0');
  assert.deepStrictEqual(r.errors, []);
  for (const part of ['blocks.rock.full', 'blocks.rock.tier', 'items.cap.armor', 'items.pick.tool.tier']) {
    assert.ok(r.warnings.some((w) => w.startsWith(part)), `${part}\n${r.warnings.join('\n')}`);
  }
  const strict = check({ blocks: { rock: { name: 'Rock', texture: '#777777', full: 'STONE', tier: 9 } } }, '^1.3.0');
  assert.deepStrictEqual(strict.errors, ['blocks.rock.full: only slabs have a full block', 'blocks.rock.tier: must be a whole number from 0 to 7']);
});

test('a vanilla output above its stack limit is an error', () => {
  const r = check({ smelting: [{ input: 'GRAVEL', output: ['PICK_WOOD', 2] }] }, '^1.3.0');
  assert.deepStrictEqual(r.errors, ['smelting[0].output: must be a whole number from 1 to 1']);
  assert.deepStrictEqual(check({ smelting: [{ input: 'GRAVEL', output: ['COAL', 2] }] }, '^1.3.0').errors, []);
});

test('an old mod\'s bare-name output warns', () => {
  const r = check({ recipes: [{ output: 'STONE', inputs: [['DIRT', 1]] }] }, '^1.2.0');
  assert.deepStrictEqual(r.errors, []);
  assert.ok(r.warnings.length === 1 && r.warnings[0].startsWith('recipes[0].output: a bare name') && NEEDS_13.test(r.warnings[0]), r.warnings.join('\n'));
});

test('written for 1.3 is read as the game reads it: the first major.minor', () => {
  assert.strictEqual(writtenBefore13('^1.3.0'), false);
  assert.strictEqual(writtenBefore13('<1.4.0'), false);
  assert.strictEqual(writtenBefore13('>=1.2.0'), true);
  assert.strictEqual(writtenBefore13('^2.0.0'), false);
  assert.strictEqual(writtenBefore13(undefined), true);
  assert.strictEqual(writtenBefore13('*'), true);
});

// ---------- fix wave: the game's whole-branch review ----------
test('a 1.3 ore naming an item is an error; an old mod\'s is not', () => {
  const c = { items: { gem: { name: 'Gem', texture: '#33aa66' } }, ores: [{ block: 'COAL' }, { block: 't_mod:gem' }, { block: 'COAL_ORE' }] };
  assert.deepStrictEqual(check(c, '^1.3.0').errors, ['ores[0].block: must be a block', 'ores[1].block: must be a block']);
  assert.deepStrictEqual(check(c, '^1.1.0').errors, []);
});

test('a 1.3 shapeless recipe\'s counts are whole numbers 1-64; an old mod\'s stay lenient', () => {
  const c = { recipes: [
    { output: ['DIRT', -5], inputs: [['STONE', -1]] },
    { output: ['PICK_WOOD', 2], inputs: [['STONE', 1], ['SAND', 1.5]] },
    { output: 'DIRT', inputs: [['STONE'], ['SAND', 64]] },
  ] };
  assert.deepStrictEqual(check(c, '^1.3.0').errors, [
    'recipes[0].output: must be a whole number from 1 to 64',
    'recipes[0].inputs[0]: must be a whole number from 1 to 64',
    'recipes[1].output: must be a whole number from 1 to 1',
    'recipes[1].inputs[1]: must be a whole number from 1 to 64',
  ]);
  assert.deepStrictEqual(check(c, '^1.2.0').errors, []);
});

// ---------- mod API 1.4 ----------
const NEEDS_14 = /needs mod API 1\.4 \(game 2\.5\.1\+\)/;
const content14 = () => ({
  blocks: {
    rock: { name: 'Rock', texture: '#777777' },
    deep_rock: { name: 'Deep Rock', texture: '#555555' },
    column: { name: 'Column', shape: 'pillar', textures: { top: '#dddddd', side: '#bbbbbb' } },
    oven: { name: 'Oven', furnace: true, textures: { all: '#665544', front: '#332211', frontLit: '#ff9933' } },
    crate: { name: 'Crate', storage: true, texture: '#996633' },
    altar: { name: 'Altar', interactive: true, texture: '#7755aa' },
  },
  items: {
    stew: { name: 'Stew', texture: '#aa7744', food: 6, returns: 'BOWL' },
    seed: { name: 'Seed', texture: '#335533' },
    berry: { name: 'Berry', texture: '#cc3355' },
  },
  ores: [{ block: 't_mod:rock', deep: 't_mod:deep_rock', minY: 1, maxY: 300 }],
  crops: { bush: { name: 'Bush', stages: ['#224422', '#55aa33'], seed: 't_mod:seed', drops: [['t_mod:berry', 1, 2]], wild: '#66aa44', wildDrops: [['t_mod:berry', 1]] } },
});

test('content.json takes the 1.4 keys, and warns that the game ignores them below 1.4', () => {
  assert.deepStrictEqual(check(content14(), '^1.4.0'), { errors: [], warnings: [] });
  const r = check(content14(), '^1.3.0');
  assert.deepStrictEqual(r.errors, ['blocks.column.shape: must be cube, cross, slab or stairs (pillar needs mod API 1.4 (game 2.5.1+); see docs/versions.md)']);
  for (const part of ['blocks.oven.furnace', 'blocks.oven.textures.front', 'blocks.oven.textures.frontLit', 'blocks.crate.storage', 'blocks.altar.interactive',
    'items.stew.returns', 'ores[0].deep', 'crops.bush.wild', 'crops.bush.wildDrops']) {
    assert.ok(r.warnings.some((w) => w.startsWith(part) && NEEDS_14.test(w) && w.includes('ignored unless "modApi" starts at 1.4')), `${part}\n${r.warnings.join('\n')}`);
  }  // A front on a block that is neither a furnace nor storage is not used.
  const c = content14();
  c.blocks.altar.textures = { all: '#777777', front: '#aa0000', frontLit: '#ff0000' };
  assert.deepStrictEqual(check(c, '^1.4.0').warnings, ['blocks.altar.textures.front: only used by a furnace or storage block; ignored here', 'blocks.altar.textures.frontLit: only used by a furnace block; ignored here']);
});

test('1.4 keys checked as the game checks them', () => {
  const c = content14();
  c.blocks.oven.storage = true;
  c.blocks.crate.shape = 'slab';
  c.items.stew.returns = 'STONE';
  c.ores[0].deep = 'COAL';
  assert.deepStrictEqual(check(c, '^1.4.0').errors, [
    'blocks.oven.furnace: cannot be combined with storage or a shape other than cube',
    'blocks.crate.storage: cannot be combined with a shape other than cube',
    'items.stew.returns: must be an item',
    'ores[0].deep: must be a block',
  ]);
});

test('1.4 code features are known', () => {
  assert.strictEqual(gameFor('1.4.0'), '2.5.1');
  const src = "export default (api) => { api.ui.panel({ corner: 'top-left', width: 64, height: 64 }); }";
  const w = codeMod({ modApi: '^1.3.0', gameVersions: '>=2.5.0' }, src);
  assert.ok(w.length === 1 && w[0].includes('api.ui.panel') && w[0].includes('^1.4.0') && w[0].includes('>=2.5.1'), w.join('\n'));
  assert.deepStrictEqual(codeMod({ modApi: '^1.4.0', gameVersions: '>=2.5.1' }, src), []);
});

// ---------- mod API 2.0 (game 2.6) ----------
test('2.0 is the API of game 2.6', () => {
  assert.strictEqual(oldestApi('^2.0.0'), '2.0.0');
  assert.strictEqual(gameFor('2.0.0'), '2.6.0');
});

test('the two-sided example validates without warnings', () => {
  const r = validateMod(path.join(__dirname, '..', 'examples', 'two_sided'));
  assert.deepStrictEqual(r, { ...r, errors: [], warnings: [] });
});

test('a mod made for mod API 1.x warns that game 2.6 does not run it', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify({ schemaVersion: 1, id: 'old_mod', name: 'Old', version: '1.0.0', gameVersions: '>=2.5.1', modApi: '^1.4.0', entrypoints: {} }));
  const w = validateMod(dir).warnings;
  assert.ok(w.some((x) => OLD_API.test(x) && x.includes('^1.4.0') && x.includes('docs/moving-to-2.0.md')), w.join('\n'));
  const both = tmp();
  fs.writeFileSync(path.join(both, 'blockhaven.mod.json'), JSON.stringify({ schemaVersion: 1, id: 'new_mod', name: 'New', version: '1.0.0', gameVersions: '>=2.6.0', modApi: '^2.0.0', entrypoints: {} }));
  assert.ok(!validateMod(both).warnings.some((x) => OLD_API.test(x)));
});

test('environment is client, server or both', () => {
  const base = { schemaVersion: 1, id: 'env_mod', name: 'Env', version: '1.0.0', gameVersions: '>=2.6.0', modApi: '^2.0.0', entrypoints: {} };
  for (const environment of ['client', 'server', 'both']) assert.deepStrictEqual(validateModManifest({ ...base, environment }), [], environment);
  assert.deepStrictEqual(validateModManifest({ ...base, environment: 'everywhere' }), ['environment must be client, server or both']);
});

test('2.0 code features are known', () => {
  const src = "export default (api) => { if (api.side === 'server') api.net.on('x', () => {}); api.players; };";
  const w = codeMod({ modApi: '^1.4.0', gameVersions: '>=2.5.1' }, src);
  for (const f of ['api.net', 'api.players', 'api.side']) assert.ok(w.some((x) => x.includes(f) && x.includes('^2.0.0') && x.includes('>=2.6.0')), `${f}\n${w.join('\n')}`);
  assert.deepStrictEqual(codeMod({ modApi: '^2.0.0', gameVersions: '>=2.6.0' }, src), []);
});

test('a mod that runs on one side may not add content', () => {
  const make = (environment, content) => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify({ schemaVersion: 1, id: 'side_mod', name: 'Side', version: '1.0.0', gameVersions: '>=2.6.0', modApi: '^2.0.0', environment, entrypoints: { content: 'content.json' } }));
    fs.writeFileSync(path.join(dir, 'content.json'), JSON.stringify(content));
    return validateMod(dir);
  };
  const block = { blocks: { thing: { name: 'Thing', texture: '#808080' } } };
  for (const environment of ['client', 'server']) {
    const r = make(environment, block);
    assert.deepStrictEqual(r.errors, []);
    assert.ok(r.warnings.some((w) => w.includes(`"environment": "${environment}"`) && w.includes('blocks') && w.includes('"both"')), r.warnings.join('\n'));
  }
  assert.ok(!make('both', block).warnings.some((w) => w.includes('"environment"')));
  assert.ok(!make('client', {}).warnings.some((w) => w.includes('"environment"')));
});

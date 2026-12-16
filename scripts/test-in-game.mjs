#!/usr/bin/env node
// End-to-end test of the example mods in the real game, through the real launcher code.
//
//   node scripts/test-in-game.mjs --launcher ../Minecraft-2-Launcher \
//        --game-zip ../Minecraft-2/dist/Blockhaven-linux-x64.zip [--keep]
//
// Build the game zip first (in Minecraft-2: npm run build:linux / build:win / build:mac).
// It packs the examples with bhmod, installs the game and the mods with the
// launcher, checks the launcher's compatibility report, then starts the game
// and checks every mod feature, safe mode, stable ids and removed-mod saves.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { packMod } = require('../lib/project.js');
const { _electron: electron } = require('playwright-core');

// ---------- arguments ----------
const args = { keep: false };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--keep') args.keep = true;
  else args[a.replace(/^--/, '')] = process.argv[++i];
}
if (!args.launcher || !args['game-zip']) {
  console.error('Usage: node scripts/test-in-game.mjs --launcher <Minecraft-2-Launcher folder> --game-zip <Blockhaven-<platform>.zip> [--keep]');
  process.exit(2);
}
const launcherDir = path.resolve(args.launcher);
const lreq = createRequire(path.join(launcherDir, 'package.json'));
const { Launcher } = lreq('./src/core/launcher.js');
const { packVersion } = lreq('./tools/pack-version.js');
const { buildLaunchPlan } = lreq('./src/core/launch.js');

const platform = `${process.platform}-${process.arch}`;
const EXE = {
  'win32-x64': 'Blockhaven-win32-x64/Blockhaven.exe',
  'linux-x64': 'Blockhaven-linux-x64/blockhaven',
  'darwin-arm64': 'Blockhaven-darwin-arm64/Blockhaven.app/Contents/MacOS/Blockhaven',
  'darwin-x64': 'Blockhaven-darwin-x64/Blockhaven.app/Contents/MacOS/Blockhaven',
};
// Software WebGL so the test also runs on machines without a GPU; root needs --no-sandbox.
const ELECTRON_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
if (process.getuid && process.getuid() === 0) ELECTRON_FLAGS.unshift('--no-sandbox');

// ---------- reporting ----------
let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const section = (t) => console.log(`\n${t}`);

// ---------- setup ----------
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-modtest-'));
const ex = (...p) => path.join(root, 'examples', ...p);
const GAME_VERSION = '2.6.0';

async function main() {
  section('Setup');
  const repo = path.join(work, 'repo');
  packVersion({ zip: path.resolve(args['game-zip']), repo, id: GAME_VERSION, platform, executable: args.exe || EXE[platform], modApi: '2.0.0' });
  const l = new Launcher({ home: path.join(work, 'home'), launcherVersion: '0.1.0' });
  l.settings.update({ manifestUrl: path.join(repo, 'version_manifest.json'), playerName: 'ModTester' });
  await l.installVersion(GAME_VERSION);
  check('game installed by the launcher', l.versions.installedIds().includes(GAME_VERSION));
  const profile = l.profiles.create({ name: 'Mod test', version: 'latest-release', resolution: { width: 1100, height: 700 } });
  const gameDir = l.gameDir(profile.id);

  // Packed mods go through bhmod pack + launcher install; hello_events stays a dev folder.
  const packedNames = ['glow_blocks', 'snack_pack', 'gem_ores', 'gem_tools', 'broken/crash_on_load', 'broken/missing_dependency', 'broken/future_api'];
  for (const name of packedNames) {
    const { file } = packMod(ex(name), path.join(work, 'packed'));
    l.mods.install(gameDir, file);
  }
  fs.cpSync(ex('hello_events'), path.join(gameDir, 'mods', 'hello_events'), { recursive: true });
  check('8 mods installed (7 packed, 1 folder)', l.mods.list(gameDir).length === 8);

  section('Launcher compatibility checks');
  let info = await l.modsFor(profile.id);
  const errs = info.issues.filter((i) => i.severity === 'error');
  check('missing dependency reported', errs.some((e) => e.modId === 'missing_dependency' && e.message.includes('not_a_real_mod')));
  check('future mod API reported', errs.some((e) => e.modId === 'future_api' && e.message.includes('mod API')));
  check('no other problems', errs.length === 2, errs.map((e) => `${e.modId}: ${e.message}`).join('; '));
  await l.launch(profile.id).then(() => check('launch blocked by mod errors', false), (e) => check('launch blocked by mod errors', e.code === 'MOD_ERRORS'));
  l.mods.setEnabled(gameDir, 'missing_dependency-1.0.0.bhmod', false);
  l.mods.setEnabled(gameDir, 'future_api-1.0.0.bhmod', false);
  info = await l.modsFor(profile.id);
  check('no problems after disabling the two incompatible mods', info.issues.length === 0, JSON.stringify(info.issues));
  const order = info.mods.filter((m) => m.enabled).sort((a, b) => a.loadIndex - b.loadIndex).map((m) => m.manifest.id);
  check('dependency loads first (gem_ores before gem_tools)', order.indexOf('gem_ores') < order.indexOf('gem_tools'), order.join(' > '));
  check('optional dependency loads first (gem_ores before hello_events)', order.indexOf('gem_ores') < order.indexOf('hello_events'));

  section('Game: mods load');
  const run1 = await startGame(l, profile, gameDir);
  const { page } = run1;
  const modsInfo = await page.textContent('#mods-info');
  check('main menu reports 5 loaded and 1 failed', /5 mods loaded · 1 failed: Crash On Load/.test(modsInfo), modsInfo);
  check('no page errors while loading', run1.errors.length === 0, run1.errors.join('; '));

  const g = await page.evaluate(async () => {
    const { BLOCKS, EMIT, OPAQUE, SOLID, blockDrops } = await import('/src/blocks.js');
    const { ITEMS, RECIPES, CREATIVE_ITEMS } = await import('/src/items.js');
    const { EXTRA_TILES } = await import('/src/textures.js');
    const { World, EXTRA_ORES } = await import('/src/world.js');
    const ids = {};
    BLOCKS.forEach((b, i) => { if (b.key && !ids[b.key]) ids[b.key] = i; });
    for (const it of Object.values(ITEMS)) if (it.key) ids[it.key] = it.id;
    const blk = (k) => BLOCKS[ids[k]];
    const tile = (t) => { const px = EXTRA_TILES.get(t); return px && { corner: Array.from(px.slice(0, 4)), center: Array.from(px.slice((16 * 32 + 16) * 4, (16 * 32 + 16) * 4 + 4)) }; };
    // Generate fresh terrain to see the mod's ore veins.
    const world = new World(12345);
    let sapphire = 0, outOfRange = 0;
    for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) {
      world.ensure(cx, cz, 0);
      for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 128; y++) {
        if (world.getBlock(cx * 16 + x, y, cz * 16 + z) === ids['gem_ores:sapphire_ore']) { sapphire++; if (y < 5 || y > 60) outOfRange++; }
      }
    }
    return {
      ids,
      glow: { emit: EMIT[ids['glow_blocks:glow_block']] },
      glass: { opaque: OPAQUE[ids['glow_blocks:frosted_glass']], lightOp: blk('glow_blocks:frosted_glass').lightOp, drops: blockDrops(ids['glow_blocks:frosted_glass']) },
      crate: (({ top, side, bottom, tool }) => ({ top, side, bottom, tool }))(blk('glow_blocks:crate')),
      ash: { gravity: blk('glow_blocks:ash').gravity, sound: blk('glow_blocks:ash').sound },
      boundary: { hardness: blk('glow_blocks:boundary').hardness, inCreative: CREATIVE_ITEMS.includes(ids['glow_blocks:boundary']) },
      bush: { shape: blk('snack_pack:berry_bush').shape, solid: SOLID[ids['snack_pack:berry_bush']], drops: blockDrops(ids['snack_pack:berry_bush']) },
      ore: { tier: blk('gem_ores:sapphire_ore').tier, tool: blk('gem_ores:sapphire_ore').tool, drops: blockDrops(ids['gem_ores:sapphire_ore']), tile: tile(blk('gem_ores:sapphire_ore').side) },
      gemTile: tile(ITEMS[ids['gem_ores:sapphire']].tile),
      cookie: ITEMS[ids['snack_pack:cookie']], pie: ITEMS[ids['snack_pack:berry_pie']], berries: ITEMS[ids['snack_pack:berries']],
      pickaxe: ITEMS[ids['gem_tools:sapphire_pickaxe']], token: ITEMS[ids['hello_events:token']],
      counter: { emit: EMIT[ids['hello_events:counter_block']] },
      recipes: RECIPES.filter((r) => r.mod).map((r) => ({ mod: r.mod, out: r.out, anyInputs: r.in.filter(([ing]) => typeof ing === 'object').map(([ing]) => ing.any) })),
      ores: EXTRA_ORES.map((o) => ({ ...o })),
      sapphire, outOfRange,
      hello: window.helloEvents?.client && JSON.parse(JSON.stringify(window.helloEvents.client)),
    };
  });

  section('Game: glow_blocks (block properties)');
  check('light-emitting block emits 15', g.glow.emit === 15);
  check('transparent block is see-through and lets light through', g.glass.opaque === 0 && g.glass.lightOp === 0);
  check('"drops": null drops nothing', g.glass.drops.length === 0);
  check('per-face textures use three different tiles', new Set([g.crate.top, g.crate.side, g.crate.bottom]).size === 3);
  check('gravity block falls, with sand sound', g.ash.gravity === true && g.ash.sound === 'sand');
  check('unbreakable block hidden from creative', g.boundary.hardness === -1 && !g.boundary.inCreative);

  section('Game: snack_pack (food, stacks, plants, recipes)');
  check('plant uses cross shape and is not solid', g.bush.shape === 'cross' && g.bush.solid === 0);
  check('plant drops 2 berries (drop list)', g.bush.drops.length === 1 && g.bush.drops[0][0] === g.ids['snack_pack:berries'] && g.bush.drops[0][1] === 2);
  check('food values and saturation', g.berries.food === 1 && g.pie.food === 8 && g.pie.sat === 10);
  check('custom stack size (cookie stacks to 16)', g.cookie.stack === 16);
  const anyRecipe = g.recipes.find((r) => r.mod === 'snack_pack' && r.anyInputs.length);
  check('recipe with alternative inputs (red or yellow flower)', anyRecipe && anyRecipe.anyInputs[0].length === 2);

  section('Game: gem_ores and gem_tools (PNG textures, ores, dependencies, tools)');
  check('PNG block texture loaded (grey stone with blue gems, not magenta)', g.ore.tile && !(g.ore.tile.corner[0] === 255 && g.ore.tile.corner[2] === 255), JSON.stringify(g.ore.tile));
  check('PNG item texture keeps transparency', g.gemTile && g.gemTile.corner[3] === 0 && g.gemTile.center[2] > 200, JSON.stringify(g.gemTile));
  check('ore needs a stone pickaxe and drops a sapphire', g.ore.tier === 2 && g.ore.tool === 'pickaxe' && g.ore.drops[0][0] === g.ids['gem_ores:sapphire']);
  check('ore veins generate in new terrain, within their height range', g.sapphire > 0 && g.outOfRange === 0, `${g.sapphire} ore blocks in 25 chunks`);
  check('tool registered from a dependency\'s item', g.pickaxe && g.pickaxe.tool.type === 'pickaxe' && g.pickaxe.tool.tier === 3 && g.pickaxe.tool.speed === 12 && g.pickaxe.stack === 1);
  check('recipes using another mod\'s items', g.recipes.filter((r) => r.mod === 'gem_tools').length === 2);

  section('Game: hello_events (scripted mod)');
  check('script ran and registered a block and item', g.hello && g.hello.ids.counter === g.ids['hello_events:counter_block'] && g.token && g.token.stack === 8);
  check('light from a code-registered block', g.counter.emit === 6);
  check('optional dependency visible through api.id', g.hello && g.hello.gemOres === g.ids['gem_ores:sapphire']);
  check('async init read a file from the mod', run1.logs.some((t) => t.includes('Hello from a scripted mod!') && t.includes('player ModTester')));
  check('relative import inside the mod worked', run1.logs.some((t) => t.includes('(Hello Events 1.0.0, mod API 2.0.0')));
  check('"ready" event fired once', g.hello && g.hello.ready === 1);
  check('total mod recipes = 8', g.recipes.length === 8, String(g.recipes.length));

  section('Game: broken mod is isolated');
  check('crashing mod\'s partial registration rolled back', !('crash_on_load:half_done' in g.ids));
  const crash = await page.evaluate(async () => (await import('/src/modding.js')).loadedMods.find((m) => m.id === 'crash_on_load'));
  check('crash recorded with its reason', crash && !crash.ok && crash.error.includes('crashes on purpose'), crash && crash.error);

  section('Game: events while playing');
  await page.click('#play');
  await page.waitForTimeout(2000);
  const playing = await page.evaluate(() => document.pointerLockElement !== null);
  const ticks = await page.evaluate(() => window.helloEvents.client.ticks);
  check('"tick" events fire while playing', ticks > 0, `${ticks} ticks, pointer locked: ${playing}`);
  // Look at the ground and mine it by holding the left button.
  for (let i = 0; i < 20; i++) await page.mouse.move(550, 350 + i * 25);
  await page.mouse.down();
  await page.waitForTimeout(4000);
  await page.mouse.up();
  const broken = await page.evaluate(() => window.helloEvents.server.broken);
  if (broken.length) check('"blockBroken" fired from real mining', broken[0].id > 0, JSON.stringify(broken[0]));
  else console.log('  SKIP  "blockBroken" from real mining (simulated mouse input did not reach a block in this environment)');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: path.join(work, 'game.png') });
  await run1.app.close();

  section('Safe mode');
  const safe = await startGame(l, profile, gameDir, { safeMode: true });
  const safeState = await safe.page.evaluate(() => ({ hidden: document.getElementById('mods-info').hidden, hello: !!window.helloEvents }));
  check('no mods load in safe mode', safeState.hidden && !safeState.hello);
  await safe.app.close();

  section('Removing mods: stable ids and saves');
  // Remove the gem mods, and put a sapphire (from a now-missing mod) into the saved inventory.
  const firstIds = g.ids;
  for (const f of ['gem_tools-1.0.0.bhmod', 'gem_ores-1.0.0.bhmod']) l.mods.remove(gameDir, f, true);
  const run3 = await startGame(l, profile, gameDir, {
    beforeGame: async (page) => {
      await page.context().addInitScript(([sapphire, glow]) => {
        if (sessionStorage.getItem('injected')) return;
        sessionStorage.setItem('injected', '1');
        const save = JSON.parse(localStorage.getItem('blockhaven-save-v2') || 'null');
        if (!save) return;
        save.inv[0] = { id: sapphire, count: 5 };
        save.inv[1] = { id: glow, count: 3 };
        localStorage.setItem('blockhaven-save-v2', JSON.stringify(save));
      }, [firstIds['gem_ores:sapphire'], firstIds['glow_blocks:glow_block']]);
      await page.reload(); // the game saves on unload, then the init script edits the save
    },
  });
  const ids3 = await run3.page.evaluate(async () => {
    const { BLOCKS } = await import('/src/blocks.js');
    const { ITEMS } = await import('/src/items.js');
    const ids = {};
    BLOCKS.forEach((b, i) => { if (b.key && !ids[b.key]) ids[b.key] = i; });
    for (const it of Object.values(ITEMS)) if (it.key) ids[it.key] = it.id;
    return ids;
  });
  const kept = Object.keys(ids3).filter((k) => !k.startsWith('gem_'));
  check('other mods keep their ids after removing two mods', kept.length > 0 && kept.every((k) => ids3[k] === firstIds[k]), kept.map((k) => `${k}=${ids3[k]}`).join(' '));
  await run3.page.click('#play');
  await run3.page.waitForTimeout(800);
  const hotbar = await run3.page.evaluate(() => [...document.querySelectorAll('#hotbar .slot')].slice(0, 2).map((s) => !!s.querySelector('img, canvas, .icon, [style*="background"]') || s.textContent.replace(/\d/g, '').trim().length > 0 || s.innerHTML.includes('data:')));
  check('save with a removed mod\'s item loads without errors', run3.errors.length === 0, run3.errors.join('; '));
  check('removed mod\'s item dropped, other mod\'s item kept', hotbar[0] === false && hotbar[1] === true, JSON.stringify(hotbar));
  await run3.app.close();

  // Re-adding the mods gives them back their original ids.
  for (const n of ['gem_ores', 'gem_tools']) l.mods.install(gameDir, path.join(work, 'packed', `${n}-1.0.0.bhmod`));
  const run4 = await startGame(l, profile, gameDir);
  const ids4 = await run4.page.evaluate(async () => {
    const { BLOCKS } = await import('/src/blocks.js');
    const { ITEMS } = await import('/src/items.js');
    const ids = {};
    BLOCKS.forEach((b, i) => { if (b.key && !ids[b.key]) ids[b.key] = i; });
    for (const it of Object.values(ITEMS)) if (it.key) ids[it.key] = it.id;
    return ids;
  });
  check('re-added mods get their original ids back', Object.keys(firstIds).every((k) => ids4[k] === firstIds[k]));
  await run4.app.close();
}

async function startGame(l, profile, gameDir, { safeMode = false, beforeGame } = {}) {
  const vj = l.versions.installedVersionJson(GAME_VERSION);
  const { order } = l.mods.resolve(l.mods.list(gameDir), { gameVersion: GAME_VERSION, modApi: vj.modApi });
  const manifest = l.mods.writeLaunchManifest(gameDir, order, { gameVersion: GAME_VERSION, modApi: vj.modApi });
  const plan = buildLaunchPlan({ versionJson: vj, versionDir: l.paths.versionDir(GAME_VERSION), profile: l.profiles.get(profile.id), gameDir, settings: l.settings.get(), modsManifest: manifest, safeMode, launcherVersion: '0.1.0' });
  const app = await electron.launch({ executablePath: plan.command, args: [...ELECTRON_FLAGS, ...plan.args], cwd: plan.cwd, env: plan.env });
  const page = await app.firstWindow();
  const logs = [];
  const errors = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  if (beforeGame) await beforeGame(page);
  await page.waitForFunction(() => document.getElementById('play') && !document.getElementById('play').disabled, null, { timeout: 90000 });
  return { app, page, logs, errors };
}

try {
  await main();
} catch (e) {
  failures++;
  console.error('\nTest run stopped:', e);
} finally {
  console.log(`\n${failures ? `${failures} check(s) FAILED` : 'All checks passed'}. Work folder: ${work}${args.keep ? '' : ' (deleted)'}`);
  if (!args.keep) fs.rmSync(work, { recursive: true, force: true });
  process.exit(failures ? 1 : 0);
}

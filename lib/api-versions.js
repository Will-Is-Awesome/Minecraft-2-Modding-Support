'use strict';
// Which game version brought which mod API version, and what each API version added.
// `bhmod validate` uses this to warn when a mod uses something its modApi range doesn't promise.
const fs = require('fs');
const path = require('path');
const semver = require('semver');

/** Every mod API version, oldest first, with the first game version that has it. */
const API_VERSIONS = [
  { api: '1.0.0', game: '2.2.0' },
  { api: '1.1.0', game: '2.3.0' },
  { api: '1.2.0', game: '2.4.0' },
  { api: '1.3.0', game: '2.5.0' },
  { api: '1.4.0', game: '2.5.1' },
  // 2.0: sides, players as handles, messages between sides. Game 2.6 runs 2.x mods only.
  { api: '2.0.0', game: '2.6.0' },
];

// Code features newer than 1.0. `re` finds a use; a use is "guarded" (feature-detected, so it's
// fine on older games) when the mod also checks for it, e.g. `typeof api.isBlock === 'function'`.
const FEATURES = [
  { name: 'api.world', since: '1.1.0', re: /\bapi\.world\b/ },
  { name: 'api.player', since: '1.1.0', re: /\bapi\.player\b/ },
  { name: 'api.storage', since: '1.1.0', re: /\bapi\.storage\b/ },
  { name: 'api.ui', since: '1.1.0', re: /\bapi\.ui\b/ },
  { name: 'api.blocks.info', since: '1.1.0', re: /\bapi\.blocks\.info\b/ },
  { name: 'api.blocks.drops', since: '1.1.0', re: /\bapi\.blocks\.drops\b/ },
  { name: 'api.items.info', since: '1.1.0', re: /\bapi\.items\.info\b/ },
  { name: 'the useItem event', since: '1.1.0', re: /\bon\(\s*['"`]useItem['"`]/ },
  { name: 'the chunkGenerated event', since: '1.1.0', re: /\bon\(\s*['"`]chunkGenerated['"`]/ },
  { name: 'api.isBlock', since: '1.2.0', re: /\bapi\.isBlock\b/ },
  { name: 'api.achievements', since: '1.3.0', re: /\bapi\.achievements\b/ },
  { name: 'api.biomes', since: '1.3.0', re: /\bapi\.biomes\b/ },
  { name: 'api.crops', since: '1.3.0', re: /\bapi\.crops\b/ },
  { name: 'api.recipes.addSmelting', since: '1.3.0', re: /\bapi\.recipes\.addSmelting\b/ },
  { name: 'api.recipes.addFuel', since: '1.3.0', re: /\bapi\.recipes\.addFuel\b/ },
  { name: 'api.world.height', since: '1.3.0', re: /\bapi\.world\.height\b/ },
  { name: 'api.world.seaLevel', since: '1.3.0', re: /\bapi\.world\.seaLevel\b/ },
  { name: 'api.world.underBiome', since: '1.3.0', re: /\bapi\.world\.underBiome\b/ },
  { name: 'the craft event', since: '1.3.0', re: /\bon\(\s*['"`]craft['"`]/ },
  { name: 'the smelt event', since: '1.3.0', re: /\bon\(\s*['"`]smelt['"`]/ },
  { name: 'the bucketFilled event', since: '1.3.0', re: /\bon\(\s*['"`]bucketFilled['"`]/ },
  { name: 'api.recipes.smeltResult', since: '1.4.0', re: /\bapi\.recipes\.smeltResult\b/ },
  { name: 'api.recipes.fuelTime', since: '1.4.0', re: /\bapi\.recipes\.fuelTime\b/ },
  { name: 'api.player.armor', since: '1.4.0', re: /\bapi\.player\.armor\b/ },
  { name: 'api.world.placeBlock', since: '1.4.0', re: /\bapi\.world\.placeBlock\b/ },
  { name: 'api.world.container', since: '1.4.0', re: /\bapi\.world\.container\b/ },
  { name: 'api.blocks.memory', since: '1.4.0', re: /\bapi\.blocks\.memory\b/ },
  { name: 'api.ui.panel', since: '1.4.0', re: /\bapi\.ui\.panel\b/ },
  { name: 'api.keys', since: '1.4.0', re: /\bapi\.keys\b/ },
  { name: 'the armorChanged event', since: '1.4.0', re: /\bon\(\s*['"`]armorChanged['"`]/ },
  { name: 'api.side', since: '2.0.0', re: /\bapi\.side\b/ },
  { name: 'api.players', since: '2.0.0', re: /\bapi\.players\b/ },
  { name: 'api.net', since: '2.0.0', re: /\bapi\.net\b/ },
  { name: 'the playerJoined event', since: '2.0.0', re: /\bon\(\s*['"`]playerJoined['"`]/ },
  { name: 'the playerLeft event', since: '2.0.0', re: /\bon\(\s*['"`]playerLeft['"`]/ },
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const guarded = (src, name) => {
  // Events can't be detected; a mod that looks at api.apiVersion is taken to be choosing by version.
  if (!name.startsWith('api.')) return /\bapi\.apiVersion\b/.test(src);
  const n = esc(name);
  return new RegExp(`typeof\\s+${n}\\b|${n}\\s*(\\?\\.|&&|\\?\\s)|\\bif\\s*\\(\\s*!?${n}\\s*\\)`).test(src);
};

/** The game version that first has this mod API version. */
const gameFor = (api) => (API_VERSIONS.find((v) => v.api === api) || {}).game;

/** The oldest API version a range allows (among the known ones), or null. */
function oldestApi(range) {
  if (!range || !semver.validRange(range)) return null;
  const v = API_VERSIONS.find((x) => semver.satisfies(x.api, range));
  return v ? v.api : null;
}

/**
 * Warnings about a mod's code and ranges:
 * - code using a feature newer than the oldest mod API its `modApi` range allows (unless it checks for it first)
 * - a `gameVersions` range that allows games older than its `modApi` range does
 * sources: [{ file, text }] of the mod's .js files.
 */
function checkApiUse(manifest, sources) {
  const warnings = [];
  const oldest = oldestApi(manifest.modApi);
  if (oldest && !semver.satisfies('2.0.0', manifest.modApi)) {
    warnings.push(`"modApi": "${manifest.modApi}": made for mod API 1.x, which game 2.6 and later do not run. `
      + 'Move it to "^2.0.0" and "gameVersions" to ">=2.6.0" (see docs/moving-to-2.0.md); keep this version for players on game 2.5');
  }
  if (oldest) {
    for (const f of FEATURES) {
      if (!semver.gt(f.since, oldest)) continue;
      const users = sources.filter((s) => f.re.test(s.text) && !guarded(s.text, f.name)).map((s) => s.file);
      if (!users.length) continue;
      const since = f.since.replace(/\.0$/, '');
      warnings.push(`${users.join(', ')}: uses ${f.name} (mod API ${since}, game ${gameFor(f.since)}+) but "modApi": "${manifest.modApi}" also allows mod API ${oldest.replace(/\.0$/, '')} (game ${gameFor(oldest)}). `
        + `Raise "modApi" to "^${f.since}" and "gameVersions" to ">=${gameFor(f.since)}", or only use it when the game has it (${f.name.startsWith('api.') ? `check \`${f.name}\` exists first` : 'check `api.apiVersion` first'}); see docs/versions.md`);
    }
  }
  if (oldest && manifest.gameVersions && semver.validRange(manifest.gameVersions)) {
    const tooOld = API_VERSIONS.filter((v) => semver.lt(v.api, oldest) && semver.satisfies(v.game, manifest.gameVersions));
    if (tooOld.length) {
      warnings.push(`"gameVersions": "${manifest.gameVersions}" allows game ${tooOld[0].game}, which only has mod API ${tooOld[0].api.replace(/\.0$/, '')}; `
        + `"modApi": "${manifest.modApi}" needs game ${gameFor(oldest)}+. Use "gameVersions": ">=${gameFor(oldest)}"`);
    }
  }
  return warnings;
}

/** The mod's own .js/.mjs files, for checkApiUse. */
function readSources(dir, files) {
  return files.filter((f) => /\.m?js$/.test(f)).map((f) => ({ file: f, text: fs.readFileSync(path.join(dir, f), 'utf8') }));
}

module.exports = { API_VERSIONS, FEATURES, checkApiUse, readSources, oldestApi, gameFor };

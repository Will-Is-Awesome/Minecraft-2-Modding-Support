'use strict';
// Content repositories: a folder of published mods and modpacks plus an
// index.json the launcher reads to browse, install and update them.
//
//   <repo>/index.json
//   <repo>/mods/<id>/<id>-<version>.bhmod
//   <repo>/modpacks/<id>/<id>-<version>.zip
//
// Published files never change: publishing the same id and version again is
// allowed only if the contents are identical. See docs/content-index.md.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const semver = require('semver');
const { validateModManifest, MANIFEST_NAME, MOD_EXT } = require('./manifest');

const INDEX_NAME = 'index.json';
const PACK_MANIFEST = 'modpack.json';
const PACK_EXT = '.zip';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function readZipJson(file, name) {
  const entry = new AdmZip(file).getEntry(name);
  if (!entry) throw new Error(`${name} not found in ${path.basename(file)}`);
  return JSON.parse(entry.getData().toString('utf8'));
}

// Compare two zips by their entries' names and contents (zip timestamps differ between builds).
function sameContents(a, b) {
  const entries = (file) => new Map(new AdmZip(file).getEntries().filter((e) => !e.isDirectory).map((e) => [e.entryName, sha256(e.getData())]));
  const ea = entries(a), eb = entries(b);
  if (ea.size !== eb.size) return false;
  for (const [k, v] of ea) if (eb.get(k) !== v) return false;
  return true;
}

/**
 * Copy a built .bhmod or modpack .zip into a repository.
 * Returns { kind, id, version, file, status: 'published' | 'unchanged' }.
 * Throws if that id and version is already published with different contents.
 */
function publish(repoDir, builtFile) {
  const isPack = builtFile.toLowerCase().endsWith(PACK_EXT);
  const kind = isPack ? 'modpack' : 'mod';
  if (!isPack && !builtFile.toLowerCase().endsWith(MOD_EXT)) throw new Error(`Only ${MOD_EXT} mods and ${PACK_EXT} modpacks can be published`);
  const manifest = readZipJson(builtFile, isPack ? PACK_MANIFEST : MANIFEST_NAME);
  if (!isPack) {
    const errors = validateModManifest(manifest);
    if (errors.length) throw new Error(`${path.basename(builtFile)}: ${errors.join('; ')}`);
  } else if (!manifest.id || !manifest.version || !Array.isArray(manifest.mods)) {
    throw new Error(`${path.basename(builtFile)}: ${PACK_MANIFEST} needs id, version and mods`);
  }
  const dest = path.join(repoDir, isPack ? 'modpacks' : 'mods', manifest.id, `${manifest.id}-${manifest.version}${isPack ? PACK_EXT : MOD_EXT}`);
  if (fs.existsSync(dest)) {
    if (sameContents(dest, builtFile)) return { kind, id: manifest.id, version: manifest.version, file: dest, status: 'unchanged' };
    throw new Error(`${manifest.id} ${manifest.version} is already published with different contents. Bump its version to publish the changes.`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(builtFile, dest);
  return { kind, id: manifest.id, version: manifest.version, file: dest, status: 'published' };
}

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

/** Scan a repository and (re)write its index.json. Returns the index. */
function writeIndex(repoDir, { name, description, homepage } = {}) {
  const index = { schemaVersion: 1, name: name || path.basename(path.resolve(repoDir)) };
  if (description) index.description = description;
  if (homepage) index.homepage = homepage;
  index.mods = [];
  index.modpacks = [];
  for (const [kind, dir, ext, manifestName] of [['mods', 'mods', MOD_EXT, MANIFEST_NAME], ['modpacks', 'modpacks', PACK_EXT, PACK_MANIFEST]]) {
    const root = path.join(repoDir, dir);
    if (!fs.existsSync(root)) continue;
    for (const id of fs.readdirSync(root).sort()) {
      const folder = path.join(root, id);
      if (!fs.statSync(folder).isDirectory()) continue;
      const versions = [];
      for (const fileName of fs.readdirSync(folder).filter((f) => f.toLowerCase().endsWith(ext))) {
        const file = path.join(folder, fileName);
        const m = readZipJson(file, manifestName);
        if (m.id !== id) throw new Error(`${path.relative(repoDir, file)} contains ${m.id}, not ${id}`);
        const data = fs.readFileSync(file);
        versions.push({
          ...pick(m, ['version', 'name', 'description', 'authors', 'license', 'homepage', 'gameVersions', 'modApi']),
          ...(kind === 'mods'
            ? pick(m, ['dependencies', 'optionalDependencies', 'incompatibilities'])
            : { mods: m.mods }),
          url: `${dir}/${id}/${fileName}`,
          sha256: sha256(data),
          size: data.length,
        });
      }
      if (!versions.length) continue;
      versions.sort((a, b) => semver.rcompare(a.version, b.version));
      // Entry-level name/description come from the newest version.
      const { name: entryName, description: entryDesc, authors, license, homepage: hp } = versions[0];
      index[kind].push({
        id, name: entryName || id, description: entryDesc || '', ...pick({ authors, license, homepage: hp }, ['authors', 'license', 'homepage']),
        versions: versions.map(({ name: _n, description: _d, authors: _a, license: _l, homepage: _h, ...v }) => v),
      });
    }
  }
  fs.mkdirSync(repoDir, { recursive: true });
  fs.writeFileSync(path.join(repoDir, INDEX_NAME), `${JSON.stringify(index, null, 2)}\n`);
  return index;
}

module.exports = { publish, writeIndex, sameContents, INDEX_NAME };

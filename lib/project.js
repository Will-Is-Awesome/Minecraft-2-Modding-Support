'use strict';
// validate / pack / init for a mod folder.
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { validateModManifest, MANIFEST_NAME, MOD_EXT, ID_RE } = require('./manifest');
const { checkContent } = require('./content');
const { checkApiUse, readSources } = require('./api-versions');

const TEMPLATES = path.join(__dirname, '..', 'templates');
const PACK_IGNORE = [/^\./, /^node_modules$/, /^dist$/, /\.bhmod$/i];

function validateMod(dir) {
  const errors = [];
  const warnings = [];
  const file = path.join(dir, MANIFEST_NAME);
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return { manifest: null, errors: [e.code === 'ENOENT' ? `${MANIFEST_NAME} not found in ${dir}` : `${MANIFEST_NAME}: ${e.message}`], warnings };
  }
  errors.push(...validateModManifest(manifest).map((e) => `${MANIFEST_NAME}: ${e}`));
  const ep = (manifest && manifest.entrypoints) || {};
  if (!ep.content && !ep.main) warnings.push('no entrypoints: the mod will load but do nothing');
  if (!manifest.modApi) warnings.push('no modApi range: add "modApi": "^2.0.0" so the launcher can check compatibility');
  if (!manifest.gameVersions) warnings.push('no gameVersions range');
  for (const [k, rel] of Object.entries(ep)) {
    if (typeof rel !== 'string') continue;
    const p = path.join(dir, rel);
    if (!fs.existsSync(p)) { errors.push(`entrypoints.${k}: file not found: ${rel}`); continue; }
    if (k === 'content') {
      let content;
      try { content = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { errors.push(`${rel}: ${e.message}`); continue; }
      const deps = new Set(Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies }));
      const r = checkContent(dir, manifest.id, content, new Set(), { modApi: manifest.modApi });
      errors.push(...r.errors.map((e) => `${rel}: ${e}`));
      // Mod API 2.0: a mod on one side only can't add content; the other side would not know it.
      const env = manifest.environment;
      const added = CONTENT_SECTIONS.filter((sec) => content && content[sec] && Object.keys(content[sec]).length);
      if ((env === 'client' || env === 'server') && added.length) {
        warnings.push(`${rel}: "environment": "${env}" runs on one side only, so it can't add ${added.join(', ')}: the other side would not know them. Use "both", or move them to a mod that runs on both`);
      }
      // References to dependency mods are expected; only warn about undeclared ones.
      warnings.push(...r.warnings.filter((w) => !/comes from mod "([a-z0-9_]+)"/.test(w) || !deps.has(/comes from mod "([a-z0-9_]+)"/.exec(w)[1])).map((w) => `${rel}: ${w}`));
    } else if (k === 'main') {
      if (!/\.m?js$/.test(rel)) errors.push('entrypoints.main must be a .js file (an ES module)');
      else if (!/export\s+(default|function\s+init|const\s+init|\{[^}]*\binit\b)/.test(fs.readFileSync(p, 'utf8'))) {
        errors.push(`${rel}: must export a default function or an init function`);
      }
    }
  }
  // Code using a newer API than the mod's ranges promise (see docs/versions.md).
  if (manifest && typeof manifest === 'object') {
    try { warnings.push(...checkApiUse(manifest, readSources(dir, listFiles(dir)))); } catch { /* unreadable files are reported elsewhere */ }
  }
  return { manifest, errors, warnings };
}

const CONTENT_SECTIONS = ['blocks', 'items', 'recipes', 'smelting', 'fuels', 'ores', 'crops', 'achievements'];

function listFiles(dir, base = dir) {
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (PACK_IGNORE.some((re) => re.test(name))) continue;
    const full = path.join(dir, name);
    const st = fs.lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

/** Validate then zip the mod into <outDir>/<id>-<version>.bhmod. */
function packMod(dir, outDir = path.join(dir, 'dist')) {
  const result = validateMod(dir);
  if (result.errors.length) {
    const err = new Error(`Fix these problems before packing:\n${result.errors.map((e) => `  - ${e}`).join('\n')}`);
    err.result = result;
    throw err;
  }
  const zip = new AdmZip();
  const files = listFiles(dir);
  for (const rel of files) zip.addFile(rel, fs.readFileSync(path.join(dir, rel)));
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `${result.manifest.id}-${result.manifest.version}${MOD_EXT}`);
  zip.writeZip(out);
  return { file: out, files, warnings: result.warnings };
}

/** Create a new mod folder from a template. */
function initMod(dir, { id, name, template = 'content-mod' } = {}) {
  const src = path.join(TEMPLATES, template);
  if (!fs.existsSync(src)) throw new Error(`Unknown template "${template}" (choose: ${fs.readdirSync(TEMPLATES).join(', ')})`);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw new Error(`${dir} is not empty`);
  id = id || path.basename(path.resolve(dir)).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^[^a-z]+/, '');
  if (!ID_RE.test(id)) throw new Error(`"${id}" is not a valid mod id (lowercase letters, digits, _; start with a letter)`);
  fs.cpSync(src, dir, { recursive: true });
  const mf = path.join(dir, MANIFEST_NAME);
  const manifest = JSON.parse(fs.readFileSync(mf, 'utf8'));
  const oldId = manifest.id;
  manifest.id = id;
  manifest.name = name || id.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  manifest.version = '0.1.0';
  fs.writeFileSync(mf, JSON.stringify(manifest, null, 2) + '\n');
  // Rename namespaced references (oldId:thing -> id:thing) in the template's files.
  for (const rel of listFiles(dir)) {
    if (!/\.(json|js)$/.test(rel) || rel === MANIFEST_NAME) continue;
    const p = path.join(dir, rel);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split(`${oldId}:`).join(`${id}:`));
  }
  return { dir, manifest };
}

module.exports = { validateMod, packMod, initMod, listFiles };

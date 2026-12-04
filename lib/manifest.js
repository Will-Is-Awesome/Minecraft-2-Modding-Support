'use strict';
// Validation for blockhaven.mod.json. Keep in step with the launcher's copy
// (Minecraft-2-Launcher/src/core/mods.js) and schemas/blockhaven.mod.schema.json.
const semver = require('semver');

const MANIFEST_NAME = 'blockhaven.mod.json';
const MOD_EXT = '.bhmod';
const ID_RE = /^[a-z][a-z0-9_]{1,63}$/;
const RESERVED_IDS = ['blockhaven', 'core', 'minecraft2', 'launcher'];

function validateModManifest(m) {
  const errors = [];
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ['manifest must be a JSON object'];
  if (m.schemaVersion !== 1) errors.push(`schemaVersion must be 1 (got ${JSON.stringify(m.schemaVersion)})`);
  if (typeof m.id !== 'string' || !ID_RE.test(m.id)) errors.push('id must be 2-64 chars: lowercase letters, digits, underscores, starting with a letter');
  else if (RESERVED_IDS.includes(m.id)) errors.push(`id "${m.id}" is reserved`);
  if (typeof m.name !== 'string' || !m.name.trim()) errors.push('name is required');
  if (typeof m.version !== 'string' || !semver.valid(m.version)) errors.push('version must be a semantic version, e.g. 1.0.0');
  for (const key of ['gameVersions', 'modApi']) {
    if (m[key] !== undefined && (typeof m[key] !== 'string' || !semver.validRange(m[key]))) errors.push(`${key} must be a semver range`);
  }
  for (const key of ['dependencies', 'optionalDependencies', 'incompatibilities']) {
    if (m[key] === undefined) continue;
    if (typeof m[key] !== 'object' || Array.isArray(m[key])) { errors.push(`${key} must be an object of { modId: versionRange }`); continue; }
    for (const [id, range] of Object.entries(m[key])) {
      if (!ID_RE.test(id)) errors.push(`${key}: invalid mod id "${id}"`);
      if (typeof range !== 'string' || !semver.validRange(range)) errors.push(`${key}.${id}: invalid version range`);
    }
  }
  if (m.authors !== undefined && (!Array.isArray(m.authors) || m.authors.some((a) => typeof a !== 'string'))) errors.push('authors must be an array of strings');
  if (m.entrypoints !== undefined) {
    if (typeof m.entrypoints !== 'object' || m.entrypoints === null || Array.isArray(m.entrypoints)) errors.push('entrypoints must be an object');
    else for (const [k, v] of Object.entries(m.entrypoints)) {
      if (typeof v !== 'string' || !v || v.startsWith('/') || v.split(/[\\/]/).includes('..')) errors.push(`entrypoints.${k} must be a relative path inside the mod`);
    }
  }
  if (m.environment !== undefined && !['client', 'server', 'both'].includes(m.environment)) errors.push('environment must be client, server or both');
  return errors;
}

module.exports = { validateModManifest, MANIFEST_NAME, MOD_EXT, ID_RE };

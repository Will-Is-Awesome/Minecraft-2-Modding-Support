#!/usr/bin/env node
'use strict';
// bhmod: create, check and package Block Haven mods.
const path = require('path');
const { validateMod, packMod, initMod } = require('../lib/project');
const { publish, writeIndex } = require('../lib/repository');

const HELP = `bhmod - tools for Block Haven mods

Usage:
  bhmod init <folder> [--id my_mod] [--name "My Mod"] [--template content-mod|scripted-mod]
  bhmod validate [folder]          check blockhaven.mod.json, content.json and files
  bhmod pack [folder] [--out dir]  validate, then build <id>-<version>.bhmod (default: <folder>/dist)
  bhmod publish <file...> --repo <dir> [--name "Repo name"]
                                   add built .bhmod/.zip files to a content repository and update its index.json
  bhmod index --repo <dir> [--name "Repo name"]
                                   rebuild a content repository's index.json

Install a packed mod with the launcher (Mods > + Add mods), or put a mod folder
straight into an installation's mods folder while developing.`;

function opts(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i];
    else o._.push(args[i]);
  }
  return o;
}

function printResult(r) {
  for (const w of r.warnings || []) console.log(`  warning: ${w}`);
  for (const e of r.errors || []) console.log(`  error:   ${e}`);
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const o = opts(rest);
  switch (cmd) {
    case 'init': {
      if (!o._[0]) throw new Error('Usage: bhmod init <folder>');
      const r = initMod(o._[0], { id: o.id, name: o.name, template: o.template });
      console.log(`Created ${r.manifest.name} (${r.manifest.id}) in ${r.dir}`);
      console.log(`Next: edit ${path.join(r.dir, 'content.json')}, then run: bhmod validate ${r.dir}`);
      return 0;
    }
    case 'validate': {
      const dir = o._[0] || '.';
      const r = validateMod(dir);
      printResult(r);
      if (r.errors.length) { console.log(`${r.errors.length} error(s).`); return 1; }
      console.log(`OK: ${r.manifest.name} ${r.manifest.version}${r.warnings.length ? ` (${r.warnings.length} warning(s))` : ''}`);
      return 0;
    }
    case 'publish':
    case 'index': {
      if (!o.repo) throw new Error(`Usage: bhmod ${cmd} ${cmd === 'publish' ? '<file...> ' : ''}--repo <dir>`);
      for (const f of cmd === 'publish' ? o._ : []) {
        const r = publish(o.repo, f);
        console.log(`  ${r.status === 'published' ? 'published' : 'unchanged'} ${r.kind} ${r.id} ${r.version}`);
      }
      const idx = writeIndex(o.repo, { name: o.name });
      console.log(`Index: ${idx.mods.length} mod(s), ${idx.modpacks.length} modpack(s) in ${path.join(o.repo, 'index.json')}`);
      return 0;
    }
    case 'pack': {
      const dir = o._[0] || '.';
      try {
        const r = packMod(dir, o.out);
        printResult(r);
        console.log(`Packed ${r.files.length} file(s) into ${r.file}`);
        return 0;
      } catch (e) {
        if (e.result) printResult(e.result);
        throw e;
      }
    }
    case undefined: case 'help': case '--help': case '-h':
      console.log(HELP);
      return 0;
    default:
      throw new Error(`Unknown command "${cmd}"\n\n${HELP}`);
  }
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}

module.exports = { main };

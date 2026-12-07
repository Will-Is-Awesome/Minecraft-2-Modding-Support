#!/usr/bin/env node
// Writes lib/vanilla-names.json: every vanilla block and item name a game version knows.
// Usage: node scripts/vanilla-names.mjs <game folder>   (a checkout of the Minecraft-2 repository)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const game = process.argv[2];
if (!game) {
  console.error('Usage: node scripts/vanilla-names.mjs <game folder>');
  process.exit(1);
}
globalThis.window ||= {}; // the game's modules are written for the browser
const src = (f) => pathToFileURL(path.resolve(game, 'src', f)).href;
const { B } = await import(src('blocks.js'));
const { I } = await import(src('items.js'));
const { version } = JSON.parse(fs.readFileSync(path.resolve(game, 'package.json'), 'utf8'));
const out = { game: version, blocks: Object.keys(B).sort(), items: Object.keys(I).sort() };
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'vanilla-names.json');
fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${file}: game ${version}, ${out.blocks.length} blocks, ${out.items.length} items`);

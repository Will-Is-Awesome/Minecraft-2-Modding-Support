#!/usr/bin/env node
// Writes lib/vanilla-names.json: every vanilla block and item name a game version knows, and
// the stack limit of each item that stacks to less than 64 (blocks always stack to 64).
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
const { I, ITEMS } = await import(src('items.js'));
const { version } = JSON.parse(fs.readFileSync(path.resolve(game, 'package.json'), 'utf8'));
const items = Object.keys(I).sort();
const stacks = Object.fromEntries(items.filter((k) => ITEMS[I[k]].stack < 64).map((k) => [k, ITEMS[I[k]].stack]));
const out = { game: version, blocks: Object.keys(B).sort(), items, stacks };
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'vanilla-names.json');
fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${file}: game ${version}, ${out.blocks.length} blocks, ${out.items.length} items`);

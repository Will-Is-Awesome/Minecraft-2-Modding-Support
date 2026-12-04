'use strict';
// Checks for content.json (mod API 1.0). The game does the final checks at load
// time; this catches the common mistakes before you pack.
const fs = require('fs');
const path = require('path');

const KEY_RE = /^[a-z][a-z0-9_]{0,63}$/;
const TOOLS = ['pickaxe', 'axe', 'shovel', 'sword'];
const SHAPES = ['cube', 'cross'];
const SOUNDS = ['stone', 'dirt', 'grass', 'sand', 'wood', 'glass', 'snow'];
const VANILLA = new Set([
  // blocks
  'GRASS', 'DIRT', 'STONE', 'SAND', 'WATER', 'LOG', 'LEAVES', 'PLANKS', 'COBBLE', 'GLASS', 'SNOW', 'BRICK', 'ORE', 'BEDROCK',
  'CACTUS', 'LAMP', 'GRAVEL', 'COAL_ORE', 'BIRCH_LOG', 'BIRCH_LEAVES', 'PINE_LOG', 'PINE_LEAVES', 'RED_SAND', 'CLAY_ORANGE',
  'CLAY_CREAM', 'CLAY_BROWN', 'ICE', 'SNOW_BLOCK', 'TALL_GRASS', 'FLOWER_RED', 'FLOWER_YELLOW', 'DEAD_BUSH', 'TORCH',
  // items
  'STICK', 'COAL', 'SHARD', 'APPLE', 'MEAT_RAW', 'MEAT_COOKED', 'ESSENCE', 'PICK_WOOD', 'PICK_STONE', 'PICK_SKY',
  'AXE_WOOD', 'AXE_STONE', 'AXE_SKY', 'SHOVEL_WOOD', 'SHOVEL_STONE', 'SHOVEL_SKY', 'SWORD_WOOD', 'SWORD_STONE', 'SWORD_SKY',
]);

function checkContent(modDir, modId, content, knownRefs = new Set()) {
  const errors = [];
  const warnings = [];
  const own = new Set();
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!isObj(content)) return { errors: ['content.json must be an object'], warnings };

  const checkTexture = (where, spec) => {
    if (spec === undefined) { warnings.push(`${where}: no texture (shows as magenta)`); return; }
    if (typeof spec !== 'string') { errors.push(`${where}: texture must be a string`); return; }
    if (/^#[0-9a-f]{6}$/i.test(spec)) return;
    if (!spec.toLowerCase().endsWith('.png')) { errors.push(`${where}: texture "${spec}" must be "#rrggbb" or a .png path`); return; }
    if (spec.startsWith('/') || spec.split(/[\\/]/).includes('..')) { errors.push(`${where}: texture path must stay inside the mod`); return; }
    if (!fs.existsSync(path.join(modDir, spec))) errors.push(`${where}: texture file not found: ${spec}`);
  };

  for (const section of ['blocks', 'items']) {
    if (content[section] === undefined) continue;
    if (!isObj(content[section])) { errors.push(`${section} must be an object keyed by name`); continue; }
    for (const [key, def] of Object.entries(content[section])) {
      const where = `${section}.${key}`;
      if (!KEY_RE.test(key)) errors.push(`${where}: key must be lowercase letters, digits and _`);
      if (!isObj(def)) { errors.push(`${where}: must be an object`); continue; }
      if (typeof def.name !== 'string') warnings.push(`${where}: no name (the key is shown instead)`);
      own.add(`${modId}:${key}`);
      if (section === 'blocks') {
        if (def.textures !== undefined) {
          if (!isObj(def.textures)) errors.push(`${where}.textures must be an object { all, top, side, bottom }`);
          else for (const [face, spec] of Object.entries(def.textures)) {
            if (!['all', 'top', 'side', 'bottom'].includes(face)) errors.push(`${where}.textures: unknown face "${face}"`);
            checkTexture(`${where}.textures.${face}`, spec);
          }
        } else checkTexture(where, def.texture);
        if (def.shape !== undefined && !SHAPES.includes(def.shape)) errors.push(`${where}: shape must be ${SHAPES.join(' or ')}`);
        if (def.tool !== undefined && def.tool !== null && !TOOLS.includes(def.tool)) errors.push(`${where}: tool must be one of ${TOOLS.join(', ')}`);
        if (def.sound !== undefined && !SOUNDS.includes(def.sound)) errors.push(`${where}: sound must be one of ${SOUNDS.join(', ')}`);
        if (def.light !== undefined && !(Number.isInteger(def.light) && def.light >= 0 && def.light <= 15)) errors.push(`${where}: light must be 0-15`);
      } else {
        checkTexture(where, def.texture);
        if (def.stack !== undefined && !(Number.isInteger(def.stack) && def.stack >= 1 && def.stack <= 64)) errors.push(`${where}: stack must be 1-64`);
        if (def.tool !== undefined) {
          if (!isObj(def.tool) || !TOOLS.includes(def.tool.type)) errors.push(`${where}.tool.type must be one of ${TOOLS.join(', ')}`);
        }
      }
    }
  }

  const checkRef = (where, ref) => {
    if (typeof ref === 'number') { warnings.push(`${where}: numeric ids are not stable; use a name`); return; }
    if (typeof ref !== 'string') { errors.push(`${where}: must be a block/item name`); return; }
    if (ref.includes(':')) {
      if (!own.has(ref) && !knownRefs.has(ref) && !ref.startsWith(`${modId}:`)) {
        const owner = ref.split(':')[0];
        warnings.push(`${where}: "${ref}" comes from mod "${owner}"; make sure it is listed in dependencies`);
      } else if (ref.startsWith(`${modId}:`) && !own.has(ref)) {
        warnings.push(`${where}: "${ref}" is not in content.json (fine if main.js registers it)`);
      }
    } else if (!VANILLA.has(ref.toUpperCase())) errors.push(`${where}: unknown vanilla block/item "${ref}"`);
  };

  if (content.recipes !== undefined) {
    if (!Array.isArray(content.recipes)) errors.push('recipes must be an array');
    else content.recipes.forEach((r, i) => {
      const where = `recipes[${i}]`;
      if (!isObj(r) || !Array.isArray(r.output) || !Array.isArray(r.inputs) || !r.inputs.length) { errors.push(`${where}: needs output [name, count] and inputs [[name, count], ...]`); return; }
      checkRef(`${where}.output`, r.output[0]);
      r.inputs.forEach((inp, j) => {
        if (!Array.isArray(inp)) { errors.push(`${where}.inputs[${j}]: must be [name, count]`); return; }
        [].concat(inp[0]).forEach((ref) => checkRef(`${where}.inputs[${j}]`, ref));
      });
    });
  }
  if (content.ores !== undefined) {
    if (!Array.isArray(content.ores)) errors.push('ores must be an array');
    else content.ores.forEach((o, i) => {
      const where = `ores[${i}]`;
      if (!isObj(o)) { errors.push(`${where}: must be an object`); return; }
      checkRef(`${where}.block`, o.block);
      if (o.minY !== undefined && o.maxY !== undefined && o.minY >= o.maxY) errors.push(`${where}: minY must be below maxY`);
    });
  }
  for (const key of Object.keys(content)) {
    if (!['blocks', 'items', 'recipes', 'ores', '$schema'].includes(key)) warnings.push(`unknown section "${key}" is ignored`);
  }
  return { errors, warnings };
}

module.exports = { checkContent };

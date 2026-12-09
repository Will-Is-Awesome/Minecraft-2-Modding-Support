'use strict';
// Checks for content.json. The game does the final checks at load time; this catches the
// common mistakes before you pack. Messages for the 1.3 sections use the game's own form,
// "<section>[<n>].<field>: <problem>" or "<section>.<key>.<field>: <problem>".
const fs = require('fs');
const path = require('path');
const VANILLA_25 = require('./vanilla-names.json');

const KEY_RE = /^[a-z][a-z0-9_]{0,63}$/;
const TOOLS = ['pickaxe', 'axe', 'shovel', 'sword']; // a block's tool
const ITEM_TOOLS = [...TOOLS, 'hoe'];               // an item's tool.type (hoe from 1.3)
const SHAPES = ['cube', 'cross', 'slab', 'stairs'];  // slab and stairs from 1.3
const SHAPES_14 = [...SHAPES, 'pillar'];            // pillar from 1.4
const SOUNDS = ['stone', 'dirt', 'grass', 'sand', 'wood', 'glass', 'snow'];
const ARMOR_SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'];
const SECTIONS = ['blocks', 'items', 'recipes', 'smelting', 'fuels', 'ores', 'crops', 'achievements', '$schema'];
const NEW_SECTIONS = ['smelting', 'fuels', 'crops', 'achievements'];
const NEEDS_13 = 'needs mod API 1.3 (game 2.5.0+); see docs/versions.md';
const NEEDS_14 = 'needs mod API 1.4 (game 2.5.1+); see docs/versions.md';
const IGNORED_14 = 'ignored unless "modApi" starts at 1.4;';
// Every vanilla name in games 2.2 to 2.4 (2.4 added the wall torches).
const VANILLA_24 = new Set([
  // blocks
  'AIR', 'GRASS', 'DIRT', 'STONE', 'SAND', 'WATER', 'LOG', 'LEAVES', 'PLANKS', 'COBBLE', 'GLASS', 'SNOW', 'BRICK', 'ORE', 'BEDROCK',
  'CACTUS', 'LAMP', 'GRAVEL', 'COAL_ORE', 'BIRCH_LOG', 'BIRCH_LEAVES', 'PINE_LOG', 'PINE_LEAVES', 'RED_SAND', 'CLAY_ORANGE',
  'CLAY_CREAM', 'CLAY_BROWN', 'ICE', 'SNOW_BLOCK', 'TALL_GRASS', 'FLOWER_RED', 'FLOWER_YELLOW', 'DEAD_BUSH', 'TORCH',
  'WALL_TORCH_E', 'WALL_TORCH_W', 'WALL_TORCH_S', 'WALL_TORCH_N',
  // items
  'STICK', 'COAL', 'SHARD', 'APPLE', 'MEAT_RAW', 'MEAT_COOKED', 'ESSENCE', 'PICK_WOOD', 'PICK_STONE', 'PICK_SKY',
  'AXE_WOOD', 'AXE_STONE', 'AXE_SKY', 'SHOVEL_WOOD', 'SHOVEL_STONE', 'SHOVEL_SKY', 'SWORD_WOOD', 'SWORD_STONE', 'SWORD_SKY',
]);
// Every vanilla name in game 2.5 (lib/vanilla-names.json, made by scripts/vanilla-names.mjs),
// and the stack limits of its items that stack to less than 64.
const NAMES_25 = new Set([...VANILLA_25.blocks, ...VANILLA_25.items]);
const VANILLA_STACKS = VANILLA_25.stacks || {};

/**
 * Does the game read a mod with this modApi range as written before 1.3? The game's rule: the
 * first "<major>.<minor>" in the string ("^1.3.0" and "<1.4.0" mean 1.3 and 1.4); none means before 1.3.
 */
function writtenBefore(modApi, minor) {
  const m = typeof modApi === 'string' ? /(\d+)\.(\d+)/.exec(modApi) : null;
  if (!m) return true;
  const [a, b] = [+m[1], +m[2]];
  return a < 1 || (a === 1 && b < minor);
}
const writtenBefore13 = (modApi) => writtenBefore(modApi, 3);
/** The same rule for 1.4: a mod written before 1.4 gets what game 2.5.0 gave it, so 1.4 keys are ignored. */
const writtenBefore14 = (modApi) => writtenBefore(modApi, 4);

/**
 * Check a parsed content.json. knownRefs: "mod:key" names from other mods that are fine to use.
 * opts.modApi: the manifest's modApi range; below 1.3 (or none), 1.3 things give warnings.
 */
function checkContent(modDir, modId, content, knownRefs = new Set(), { modApi } = {}) {
  const errors = [];
  const warnings = [];
  const old = writtenBefore13(modApi);
  const pre14 = writtenBefore14(modApi);
  const own = new Set();
  const ownBlocks = new Map(); // 'mod:key' -> def
  const ownItems = new Map();
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const isRef = (v) => typeof v === 'number' || typeof v === 'string';
  const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const intAt = (where, v, min, max) => {
    if (isInt(v, min, max)) return true;
    errors.push(`${where}: must be a whole number from ${min} to ${max}`);
    return false;
  };
  const newThing = (where, what) => { if (old) warnings.push(`${where}: ${what} ${NEEDS_13}`); };
  // A key new in 1.4: a mod written before 1.4 gets a warning that the game ignores it. Returns
  // whether the key is read (so it should be checked).
  const key14 = (where, value, what) => {
    if (value === undefined) return false;
    if (pre14) { warnings.push(`${where}: ${IGNORED_14} ${what} ${NEEDS_14}`); return false; }
    return true;
  };
  const isOwnOrVanillaItem = (ref) => typeof ref === 'string' && (ownItems.has(ref) || (!ref.includes(':') && VANILLA_25.items.includes(ref.toUpperCase())));
  const isOwnOrVanillaBlock = (ref) => typeof ref === 'string' && (ownBlocks.has(ref) || (!ref.includes(':') && VANILLA_25.blocks.includes(ref.toUpperCase())));
  if (!isObj(content)) return { errors: ['content.json must be an object'], warnings };

  const checkTexture = (where, spec) => {
    if (spec === undefined) { warnings.push(`${where}: no texture (shows as magenta)`); return; }
    if (typeof spec !== 'string') { errors.push(`${where}: texture must be a string`); return; }
    if (/^#[0-9a-f]{6}$/i.test(spec)) return;
    if (!spec.toLowerCase().endsWith('.png')) { errors.push(`${where}: texture "${spec}" must be "#rrggbb" or a .png path`); return; }
    if (spec.startsWith('/') || spec.split(/[\\/]/).includes('..')) { errors.push(`${where}: texture path must stay inside the mod`); return; }
    if (!fs.existsSync(path.join(modDir, spec))) errors.push(`${where}: texture file not found: ${spec}`);
  };

  // A block or item name. strict: the 1.3 forms, where air is refused. leftOut: an old mod's
  // shapeless recipe, which the game leaves out if it names air or an id nothing has.
  const checkRef = (where, ref, strict, leftOut) => {
    if (typeof ref === 'number') {
      warnings.push(`${where}: numeric ids are not stable; use a name${leftOut ? ' (if nothing has this id, the game leaves this recipe out)' : ''}`);
      return;
    }
    if (typeof ref !== 'string') { errors.push(`${where}: must be a block/item name`); return; }
    if (ref.includes(':')) {
      if (!own.has(ref) && !knownRefs.has(ref) && !ref.startsWith(`${modId}:`)) {
        const owner = ref.split(':')[0];
        warnings.push(`${where}: "${ref}" comes from mod "${owner}"; make sure it is listed in dependencies`);
      } else if (ref.startsWith(`${modId}:`) && !own.has(ref)) {
        warnings.push(`${where}: "${ref}" is not in content.json (fine if main.js registers it)`);
      }
      return;
    }
    const up = ref.toUpperCase();
    if (strict && up === 'AIR') errors.push(`${where}: no such block or item`);
    else if (leftOut && up === 'AIR') warnings.push(`${where}: names no block or item; the game leaves this recipe out`);
    else if (VANILLA_24.has(up)) return;
    else if (NAMES_25.has(up)) { if (old) warnings.push(`${where}: "${ref}" is new in game 2.5 and ${NEEDS_13}`); }
    else errors.push(`${where}: unknown vanilla block/item "${ref}"`);
  };

  // Names first, so any section can point at any block or item of this file.
  for (const section of ['blocks', 'items']) {
    if (!isObj(content[section])) continue;
    for (const [key, def] of Object.entries(content[section])) {
      own.add(`${modId}:${key}`);
      (section === 'blocks' ? ownBlocks : ownItems).set(`${modId}:${key}`, def);
    }
  }

  for (const section of ['blocks', 'items']) {
    if (content[section] === undefined) continue;
    if (!isObj(content[section])) { errors.push(`${section} must be an object keyed by name`); continue; }
    for (const [key, def] of Object.entries(content[section])) {
      const where = `${section}.${key}`;
      if (!KEY_RE.test(key)) errors.push(`${where}: key must be lowercase letters, digits and _`);
      if (!isObj(def)) { errors.push(`${where}: must be an object`); continue; }
      if (typeof def.name !== 'string') warnings.push(`${where}: no name (the key is shown instead)`);
      if (section === 'blocks') {
        if (def.textures !== undefined) {
          if (!isObj(def.textures)) errors.push(`${where}.textures must be an object { all, top, side, bottom }`);
          else for (const [face, spec] of Object.entries(def.textures)) {
            // front and frontLit (1.4): a furnace's or storage block's front, unlit and lit.
            if (face === 'front' || face === 'frontLit') { if (!key14(`${where}.textures.${face}`, spec, 'a front texture')) continue; }
            else if (!['all', 'top', 'side', 'bottom'].includes(face)) errors.push(`${where}.textures: unknown face "${face}"`);
            checkTexture(`${where}.textures.${face}`, spec);
          }
        } else checkTexture(where, def.texture);
        const shape = def.shape ?? 'cube';
        const part = shape === 'slab' || shape === 'stairs';
        const shapes = pre14 ? SHAPES : SHAPES_14;
        if (!shapes.includes(shape)) errors.push(`${where}.shape: must be ${shapes.slice(0, -1).join(', ')} or ${shapes.at(-1)}${pre14 && shape === 'pillar' ? ` (pillar ${NEEDS_14})` : ''}`);
        const furnace = key14(`${where}.furnace`, def.furnace, 'a furnace block') && !!def.furnace;
        const storage = key14(`${where}.storage`, def.storage, 'a storage block') && !!def.storage;
        key14(`${where}.interactive`, def.interactive, 'marking a block interactive');
        if (furnace && (storage || shape !== 'cube')) errors.push(`${where}.furnace: cannot be combined with storage or a shape other than cube`);
        else if (storage && shape !== 'cube') errors.push(`${where}.storage: cannot be combined with a shape other than cube`);
        // The game uses a front only on a furnace (front and frontLit) or a storage block (front).
        if (!pre14 && isObj(def.textures)) {
          if (def.textures.front !== undefined && !furnace && !storage) warnings.push(`${where}.textures.front: only used by a furnace or storage block; ignored here`);
          if (def.textures.frontLit !== undefined && !furnace) warnings.push(`${where}.textures.frontLit: only used by a furnace block; ignored here`);
        }
        if (part) {
          newThing(where, `shape "${shape}"`);
          if (def.transparent) errors.push(`${where}.transparent: slabs and stairs cannot be transparent`);
          if (def.gravity) errors.push(`${where}.gravity: slabs and stairs cannot fall`);
        }
        if (def.full !== undefined) {
          if (shape === 'slab') {
            const target = typeof def.full === 'string' ? ownBlocks.get(def.full) : undefined;
            if (ownItems.has(def.full) || (isObj(target) && (target.shape ?? 'cube') !== 'cube')) errors.push(`${where}.full: must be a full cube block`);
            else checkRef(`${where}.full`, def.full, true);
          } else if (old) warnings.push(`${where}.full: only slabs have a full block; ignored`);
          else errors.push(`${where}.full: only slabs have a full block`);
        }
        if (def.tool !== undefined && def.tool !== null && !TOOLS.includes(def.tool)) errors.push(`${where}: tool must be one of ${TOOLS.join(', ')}`);
        if (def.tier !== undefined) {
          if (!old) intAt(`${where}.tier`, def.tier, 0, 7);
          else if (def.tier > 3) warnings.push(`${where}.tier: below mod API 1.3, 3 and above mean skyglass; tiers 4-7 ${NEEDS_13}`);
        }
        if (def.sound !== undefined && !SOUNDS.includes(def.sound)) errors.push(`${where}: sound must be one of ${SOUNDS.join(', ')}`);
        if (def.light !== undefined && !(Number.isInteger(def.light) && def.light >= 0 && def.light <= 15)) errors.push(`${where}: light must be 0-15`);
      } else {
        checkTexture(where, def.texture);
        if (def.stack !== undefined && !(Number.isInteger(def.stack) && def.stack >= 1 && def.stack <= 64)) errors.push(`${where}: stack must be 1-64`);
        if (def.tool !== undefined) {
          if (!isObj(def.tool) || !ITEM_TOOLS.includes(def.tool.type)) errors.push(`${where}.tool.type must be one of ${ITEM_TOOLS.join(', ')}`);
          else {
            if (def.tool.type === 'hoe') newThing(`${where}.tool.type`, 'a hoe');
            if (def.tool.tier !== undefined) {
              if (!old) intAt(`${where}.tool.tier`, def.tool.tier, 1, 7);
              else if (def.tool.tier > 3) warnings.push(`${where}.tool.tier: below mod API 1.3, 3 and above mean skyglass; tiers 4-7 ${NEEDS_13}`);
            }
          }
        }
        if (key14(`${where}.returns`, def.returns, 'an item left when one is eaten')) {
          if (!isOwnOrVanillaItem(def.returns) && (ownBlocks.has(def.returns) || (typeof def.returns === 'string' && !def.returns.includes(':') && VANILLA_25.blocks.includes(def.returns.toUpperCase())))) errors.push(`${where}.returns: must be an item`);
          else checkRef(`${where}.returns`, def.returns, true);
        }
        if (def.armor != null) {
          const at = `${where}.armor`, a = def.armor;
          if (old) warnings.push(`${at}: ignored unless "modApi" starts at 1.3; armor ${NEEDS_13}`);
          else if (def.tool) errors.push(`${at}: an item cannot be both armor and a tool`);
          else if (!isObj(a)) errors.push(`${at}: must be { slot, points, durability }`);
          else {
            if (!ARMOR_SLOTS.includes(a.slot)) errors.push(`${at}.slot: must be helmet, chestplate, leggings or boots`);
            intAt(`${at}.points`, a.points, 1, 10);
            intAt(`${at}.durability`, a.durability, 1, 10000);
          }
        }
      }
    }
  }

  // The stack size of a vanilla item or one of this file's things; 64 when it can't be told here.
  const stackOf = (ref) => {
    if (typeof ref === 'string' && !ref.includes(':')) return VANILLA_STACKS[ref.toUpperCase()] || 64;
    const it = ownItems.get(ref);
    if (!isObj(it)) return 64;
    if (it.tool !== undefined || (it.armor != null && !old)) return 1;
    return isInt(it.stack, 1, 64) ? it.stack : 64;
  };
  // A 1.3 output: a name, or [name, count]; the count is 1-64 and at most the output's stack.
  const checkOutput = (where, output) => {
    let ref = output, count = 1;
    if (Array.isArray(output) && output.length >= 1 && output.length <= 2 && isRef(output[0])) {
      ref = output[0];
      if (output.length === 2) count = output[1];
    } else if (!isRef(output)) { errors.push(`${where}: must be a name or [name, count]`); return; }
    checkRef(where, ref, true);
    if (intAt(where, count, 1, 64) && count > stackOf(ref)) errors.push(`${where}: must be a whole number from 1 to ${stackOf(ref)}`);
  };
  // A 1.3 ingredient: a name, or a non-empty list of names (any of them).
  const checkIngredient = (where, spec) => {
    if (isRef(spec)) checkRef(where, spec, true);
    else if (Array.isArray(spec) && spec.length) spec.forEach((r, j) => checkRef(`${where}[${j}]`, r, true));
    else errors.push(`${where}: must be a name or a list of names`);
  };

  const checkShaped = (where, r) => {
    newThing(where, 'a shaped recipe (with a pattern)');
    checkOutput(`${where}.output`, r.output);
    const pattern = r.pattern;
    if (!Array.isArray(pattern) || pattern.length < 1 || pattern.length > 3) { errors.push(`${where}.pattern: must be 1 to 3 rows`); return; }
    if (pattern.some((row) => typeof row !== 'string' || row.length < 1 || row.length > 3)) { errors.push(`${where}.pattern: a row must be 1 to 3 characters`); return; }
    const w = Math.max(...pattern.map((row) => row.length));
    const column = (x) => pattern.map((row) => row[x] ?? ' ').join('');
    for (const [edge, cells] of [['first row', pattern[0]], ['last row', pattern[pattern.length - 1]], ['first column', column(0)], ['last column', column(w - 1)]]) {
      if (!cells.trim()) { errors.push(`${where}.pattern: the ${edge} is empty`); return; }
    }
    const key = r.key;
    if (!isObj(key)) { errors.push(`${where}.key: must be an object of characters and names`); return; }
    const used = new Set(pattern.join('').replaceAll(' ', ''));
    for (const [ch, spec] of Object.entries(key)) {
      if (ch.length !== 1 || ch === ' ') errors.push(`${where}.key.${ch}: must be one character other than a space`);
      else if (!used.has(ch)) errors.push(`${where}.key.${ch}: not used in the pattern`);
      else checkIngredient(`${where}.key.${ch}`, spec);
    }
    for (const ch of used) if (!Object.hasOwn(key, ch)) errors.push(`${where}.key.${ch}: missing`);
  };

  // What a shapeless recipe needs, as a comparable string; null for one of more than nine items
  // (it fits no grid and is only made from the recipe book).
  const refKey = (r) => (typeof r === 'string' && !r.includes(':') ? r.toUpperCase() : String(r));
  const shapelessKey = (inputs) => {
    const counts = new Map();
    let total = 0;
    for (const [r, n] of inputs) {
      const k = Array.isArray(r) ? `[${r.map(refKey).sort().join('|')}]` : refKey(r);
      const c = n | 0 || 1;
      counts.set(k, (counts.get(k) || 0) + c);
      total += c;
    }
    if (total > 9) return null;
    return [...counts.keys()].sort().map((k) => `${k}*${counts.get(k)}`).join(',');
  };

  if (content.recipes !== undefined) {
    const seen = new Map(); // shapeless ingredients -> the first recipe's index
    if (!Array.isArray(content.recipes)) errors.push('recipes must be an array');
    else content.recipes.forEach((r, i) => {
      const where = `recipes[${i}]`;
      // Before 1.3 `pattern` meant nothing: an old mod's recipe with inputs stays shapeless.
      if (isObj(r) && r.pattern !== undefined) {
        if (!(old && r.inputs !== undefined)) { checkShaped(where, r); return; }
        warnings.push(`${where}.pattern: ignored unless "modApi" starts at 1.3, so this recipe stays shapeless; a shaped recipe ${NEEDS_13}`);
      }
      const out = isObj(r) ? r.output : undefined;
      const outOk = isRef(out) || (Array.isArray(out) && out.length >= 1 && out.length <= 2 && isRef(out[0]));
      if (!outOk || !Array.isArray(r.inputs) || !r.inputs.length) { errors.push(`${where}: needs output [name, count] and inputs [[name, count], ...], or a pattern and key`); return; }
      // A 1.3 mod's names must be real blocks or items. A mod written before 1.3 still loads with
      // air or an id nothing has, but the game leaves that recipe out (and logs a warning).
      if (old && !Array.isArray(out)) warnings.push(`${where}.output: a bare name (not [name, count]) ${NEEDS_13}`);
      // A 1.3 mod's counts are whole numbers 1-64 (the output's at most its stack); before 1.3
      // the game reads them leniently (`n | 0 || 1`).
      if (old) checkRef(`${where}.output`, Array.isArray(out) ? out[0] : out, false, true);
      else checkOutput(`${where}.output`, out);
      let fine = true;
      r.inputs.forEach((inp, j) => {
        if (!Array.isArray(inp)) { errors.push(`${where}.inputs[${j}]: must be [name, count]`); fine = false; return; }
        [].concat(inp[0]).forEach((ref) => checkRef(`${where}.inputs[${j}]`, ref, !old, old));
        if (!old && inp.length >= 2) intAt(`${where}.inputs[${j}]`, inp[1], 1, 64);
      });
      if (!fine) return;
      const k = shapelessKey(r.inputs);
      if (k === null) return;
      if (seen.has(k)) warnings.push(`recipes[${seen.get(k)}] and ${where} use the same ingredients: laid out by hand only the first can be made; give one a pattern`);
      else seen.set(k, i);
    });
  }

  for (const section of NEW_SECTIONS) {
    if (content[section] !== undefined) newThing(section, 'this section');
  }
  if (content.smelting !== undefined) {
    if (!Array.isArray(content.smelting)) errors.push('smelting must be an array');
    else content.smelting.forEach((s, i) => {
      const where = `smelting[${i}]`;
      if (!isObj(s)) { errors.push(`${where}: must be { input, output }`); return; }
      checkIngredient(`${where}.input`, s.input);
      checkOutput(`${where}.output`, s.output);
    });
  }
  if (content.fuels !== undefined) {
    if (!Array.isArray(content.fuels)) errors.push('fuels must be an array');
    else content.fuels.forEach((f, i) => {
      const where = `fuels[${i}]`;
      if (!isObj(f)) { errors.push(`${where}: must be { item, seconds }`); return; }
      intAt(`${where}.seconds`, f.seconds, 1, 3200);
      checkRef(`${where}.item`, f.item, true);
    });
  }

  if (content.ores !== undefined) {
    if (!Array.isArray(content.ores)) errors.push('ores must be an array');
    else content.ores.forEach((o, i) => {
      const where = `ores[${i}]`;
      if (!isObj(o)) { errors.push(`${where}: must be an object`); return; }
      checkRef(`${where}.block`, o.block, !old);
      // A 1.3 ore's block must be a block, not an item (before 1.3 the game does not check).
      const isItem = typeof o.block === 'string' && (ownItems.has(o.block)
        || (!o.block.includes(':') && VANILLA_25.items.includes(o.block.toUpperCase())));
      if (!old && isItem) errors.push(`${where}.block: must be a block`);
      if (key14(`${where}.deep`, o.deep, 'a deep form')) {
        if (isOwnOrVanillaItem(o.deep) || (typeof o.deep === 'string' && o.deep.toUpperCase() === 'AIR')) errors.push(`${where}.deep: must be a block`);
        else checkRef(`${where}.deep`, o.deep, true);
      }
      if (old) {
        // Heights for the old 128-tall world; the game moves them up by 144.
        if (o.minY !== undefined && o.maxY !== undefined && o.minY >= o.maxY) errors.push(`${where}: minY must be below maxY`);
        return;
      }
      const minY = o.minY ?? 148, maxY = o.maxY ?? 208;
      const minOk = intAt(`${where}.minY`, minY, 1, 495);
      const maxOk = intAt(`${where}.maxY`, maxY, 1, 495);
      if (minOk && maxOk && minY > maxY) errors.push(`${where}.minY: must not be above maxY (${maxY})`);
      intAt(`${where}.veinsPerChunk`, o.veinsPerChunk ?? 4, 0, 64);
      intAt(`${where}.size`, o.size ?? 5, 1, 32);
    });
  }

  // [[name, min, max = min], ...], whole numbers 0-64.
  const checkDrops = (where, list, allowEmpty) => {
    if (!Array.isArray(list) || (!allowEmpty && !list.length)) { errors.push(`${where}: must be a ${allowEmpty ? '' : 'non-empty '}list of [name, min, max]`); return; }
    list.forEach((e, j) => {
      const w = `${where}[${j}]`;
      if (!Array.isArray(e) || e.length < 2 || e.length > 3 || !isRef(e[0])) { errors.push(`${w}: must be [name, min, max]`); return; }
      const minOk = intAt(`${w}.min`, e[1], 0, 64);
      const max = e[2] ?? e[1];
      if (intAt(`${w}.max`, max, 0, 64) && minOk && max < e[1]) errors.push(`${w}.max: must not be below min (${e[1]})`);
      checkRef(w, e[0], true);
    });
  };
  if (content.crops !== undefined) {
    const seeds = new Set();
    if (!isObj(content.crops)) errors.push('crops must be an object keyed by name');
    else for (const [key, def] of Object.entries(content.crops)) {
      const at = `crops.${key}`;
      if (!KEY_RE.test(key)) { errors.push(`${at}: key must be lowercase letters, digits and _`); continue; }
      if (own.has(`${modId}:${key}`)) { errors.push(`${at}: ${modId}:${key} is already registered`); continue; }
      if (!isObj(def)) { errors.push(`${at}: must be an object`); continue; }
      if (typeof def.name !== 'string') warnings.push(`${at}: no name (the key is shown instead)`);
      if (!Array.isArray(def.stages) || def.stages.length < 2 || def.stages.length > 8) errors.push(`${at}.stages: must be 2 to 8 textures`);
      else def.stages.forEach((spec, j) => checkTexture(`${at}.stages[${j}]`, spec));
      const seed = def.seed;
      if (typeof seed !== 'string' || !seed.startsWith(`${modId}:`) || ownBlocks.has(seed)) errors.push(`${at}.seed: must be an item of this mod`);
      else if (seeds.has(seed)) errors.push(`${at}.seed: already plants a crop`);
      else {
        seeds.add(seed);
        if (!ownItems.has(seed)) warnings.push(`${at}.seed: "${seed}" is not in content.json (fine if main.js registers it)`);
      }
      checkDrops(`${at}.drops`, def.drops, false);
      if (def.youngDrops !== undefined) checkDrops(`${at}.youngDrops`, def.youngDrops, true);
      if (key14(`${at}.wild`, def.wild, 'a wild form')) checkTexture(`${at}.wild`, def.wild);
      if (key14(`${at}.wildDrops`, def.wildDrops, 'wild drops')) {
        if (def.wild === undefined) warnings.push(`${at}.wildDrops: no wild form, so nothing drops these`);
        checkDrops(`${at}.wildDrops`, def.wildDrops, false);
      }
    }
  }

  if (content.achievements !== undefined) {
    const isText = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
    if (!isObj(content.achievements)) errors.push('achievements must be an object keyed by name');
    else Object.entries(content.achievements).forEach(([key, def], n) => {
      const at = `achievements.${key}`;
      if (!KEY_RE.test(key)) { errors.push(`${at}: Invalid key (use lowercase letters, digits and _)`); return; }
      if (n >= 100) { errors.push(`${at}: a mod can add at most 100`); return; }
      if (!isObj(def)) { errors.push(`${at}: must be { name, hint, hidden }`); return; }
      if (!isText(def.name, 40)) errors.push(`${at}.name: must be text of 1 to 40 characters`);
      if (!isText(def.hint, 80)) errors.push(`${at}.hint: must be text of 1 to 80 characters`);
      if (def.hidden !== undefined && typeof def.hidden !== 'boolean') errors.push(`${at}.hidden: must be true or false`);
    });
  }

  for (const key of Object.keys(content)) {
    if (!SECTIONS.includes(key)) warnings.push(`unknown section "${key}" is ignored`);
  }
  return { errors, warnings };
}

module.exports = { checkContent, writtenBefore13, writtenBefore14 };

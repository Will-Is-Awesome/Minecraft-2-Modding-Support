# Mod API 2.0

A mod adds things with `content.json`, with code in `main.js`, or with both. Everything below can be done from either, except events and the running-game calls, which need code.

Each game version brings a mod API version. Up to 1.4 each one only added things, so a mod made for an older 1.x version also runs on newer 2.x games up to 2.5. Mod API 2.0 (game 2.6, multiplayer) splits a mod's script into two sides; game 2.6 and later refuse a mod made for 1.x and say why. Moving a mod over: see [Moving to mod API 2.0](moving-to-2.0.md).

| Game | Mod API | What it adds | Declare |
| --- | --- | --- | --- |
| 2.2 | 1.0 | Blocks, items, recipes, ores, events | `"modApi": "^1.0.0"`, `"gameVersions": ">=2.2.0"` |
| 2.3 | 1.1 | The running world and player, item use, chunk generation, UI, storage ([below](#mod-api-11-the-running-game)) | `"modApi": "^1.1.0"`, `"gameVersions": ">=2.3.0"` |
| 2.4 | 1.2 | Room for many more blocks and textures; `api.isBlock` ([below](#mod-api-12-more-room)) | `"modApi": "^1.2.0"`, `"gameVersions": ">=2.4.0"` |
| 2.5 | 1.3 | Shaped recipes, smelting, fuels, slabs, stairs, armor, hoes, crops, achievements, biome lookups, world height ([below](#what-declaring-13-changes)) | `"modApi": "^1.3.0"`, `"gameVersions": ">=2.5.0"` |
| 2.5.1 | 1.4 | Pillars, mod furnaces and storage blocks, block memory, deep ores, wild crops, foods that leave a container; a HUD panel and keys; armor, smelting and crop lookups; placing and breaking as the player ([below](#mod-api-14-machines-memory-and-the-hud)) | `"modApi": "^1.4.0"`, `"gameVersions": ">=2.5.1"` |
| 2.6 | 2.0 | Multiplayer: a server side and a client side, players as handles, messages between the sides, mod data kept in the world ([below](#mod-api-20-two-sides)) | `"modApi": "^2.0.0"`, `"gameVersions": ">=2.6.0"` |

Things marked *(1.3)* need game 2.5; things marked *(1.4)* need game 2.5.1; things marked *(2.0)* need game 2.6. In 2.0 every member works on one side or both: see [What works where](#what-works-where-20). Making a mod for an older game, or one mod that runs on all of them: see [Making mods for older game versions](versions.md).

## Names and ids

- Things a mod adds are named `<mod id>:<key>`. Keys use `a-z`, `0-9` and `_`.
- Vanilla things use their plain names (any case): see [Vanilla names](#vanilla-names).
- The game gives each block and item a numeric id. Ids are remembered per installation, so worlds keep working when you add or remove other mods. Never hard-code numbers; use names, or `api.id(name)` in code.
- Limits per session: about 41,000 mod blocks and about 3,000 mod textures in game 2.5; about 49,000 and about 4,000 in game 2.4; 192 and 144 in games 2.2–2.3. Items have no practical limit.
- Block ids are 0–255 and 16384–65535; every other id is an item. To tell them apart in code, use `api.isBlock(id)` (1.2), not `id < 256`.

## Textures

A texture is either:

- a colour, `"#rrggbb"`: a flat colour with light noise, good for prototyping, or
- a path to a **32×32 PNG** inside the mod, e.g. `"textures/ruby_ore.png"`. Other sizes are scaled to 32×32 without smoothing. For items, use transparency around the shape.

## content.json

```json
{
  "blocks":       { "<key>": { …block… } },
  "items":        { "<key>": { …item… } },
  "recipes":      [ { "output": ["<name>", count], "inputs": [["<name>", count], …] },
                    { "output": ["<name>", count], "pattern": ["…", …], "key": { "<char>": "<name>" } } ],
  "smelting":     [ { "input": "<name>", "output": "<name>" } ],
  "fuels":        [ { "item": "<name>", "seconds": 10 } ],
  "ores":         [ { "block": "<name>", "veinsPerChunk": 3, "minY": 150, "maxY": 190, "size": 4, "deep": "<name>" } ],
  "crops":        { "<key>": { …crop… } },
  "achievements": { "<key>": { "name": "…", "hint": "…" } }
}
```

`smelting`, `fuels`, `crops`, `achievements` and recipes with a `pattern` are new in 1.3. The game reads the sections in this order: blocks, items, recipes, smelting, fuels, ores, crops, achievements. A name may point to something further down the same file.

Schema: [`schemas/content.schema.json`](../schemas/content.schema.json).

### Blocks

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | key | Display name |
| `texture` | magenta | One texture for all faces |
| `textures` | | `{ all, top, side, bottom }`: per face (missing faces fall back to `all`; `bottom` falls back to `top`). *(1.4)* `front` and `frontLit` for furnace and storage blocks (below) |
| `shape` | `cube` | `cube`; `cross` for plants (not solid; needs grass, dirt or sand below); `slab` or `stairs` *(1.3)*; `pillar` *(1.4)* |
| `full` *(1.3)* | | Slabs only: the full cube block two halves make (below) |
| `hardness` | `1` | Mining time factor (stone is 1.5; `-1` = unbreakable) |
| `tool` | none | `pickaxe`, `axe`, `shovel` or `sword`: mines faster with it |
| `tier` | `0` | Tool tier needed for drops, 0–7 in 1.3: 1 wood, 2 stone, 3 copper, 4 bronze, 5 iron, 6 skyglass, 7 emberforged. Before 1.3: 1 wood, 2 stone, 3 skyglass ([why](#what-declaring-13-changes)) |
| `light` | `0` | Light emitted, 0–15 (torch 14, sun lamp 15) |
| `transparent` | `false` | See-through (like glass or leaves); lets light through. Not for slabs or stairs |
| `solid` | `true` (cube) | Whether you collide with it |
| `gravity` | `false` | Falls like sand. Not for slabs or stairs |
| `sound` | `stone` | `stone`, `dirt`, `grass`, `sand`, `wood`, `glass` or `snow` |
| `drops` | itself | `null` (nothing), a name, or `[[name, count], …]` |
| `creative` | `true` | Show in the creative palette |
| `interactive` *(1.4)* | `false` | Marks a block that does something when right-clicked, or that its mod keeps track of. `api.blocks.info` reports it, so other mods can leave it alone |
| `furnace` *(1.4)* | `false` | Works as a furnace (below) |
| `storage` *(1.4)* | `false` | Holds items behind the chest screen (below) |

#### Slabs and stairs *(1.3)*

A slab or stairs block is really several blocks, one for each way it can sit. Registering one makes all of them:

| Shape | Blocks made | The one you get back |
| --- | --- | --- |
| `slab` | `mod:key` (bottom half), `mod:key~top` (top half) | the bottom half |
| `stairs` | `mod:key` (facing north), `mod:key~e`, `mod:key~s`, `mod:key~w` | the one facing north |

Only the first form is in the creative palette, and every form drops it. Placing it picks the right form, as the game's own slabs and stairs do. Look up the other forms with `api.id('mod:key~top')` and so on.

With `full`, two halves of the slab placed in one cell join into that block. It must name a cube block. Slabs only join with the same kind of slab: a mod slab never joins one of the game's, or another mod's. Without `full`, two halves never join.

```json
"blocks": {
  "chalk": { "name": "Chalk", "texture": "#e8e4dc", "hardness": 1.2, "tool": "pickaxe" },
  "chalk_slab": { "name": "Chalk Slab", "shape": "slab", "texture": "#e8e4dc", "hardness": 1.2, "tool": "pickaxe", "full": "my_mod:chalk" },
  "chalk_stairs": { "name": "Chalk Stairs", "shape": "stairs", "texture": "#e8e4dc", "hardness": 1.2, "tool": "pickaxe" }
}
```

A slab or stairs block cannot be `transparent` and cannot have `gravity`.

#### Pillars *(1.4)*

`"shape": "pillar"` makes a block that lies along the side it is placed against, like a log: placed on the ground it stands upright, placed against a wall it lies on its side. The `top` texture is on its two ends and the `side` texture runs along its length.

| Blocks made | The one you get back |
| --- | --- |
| `mod:key` (upright), `mod:key~x` (lying east–west), `mod:key~z` (lying north–south) | the upright one |

As with stairs, only the upright form is in the creative palette, and every form drops it. `api.blocks.info` reports a pillar's `shape` as `cube`, since it is drawn and collides as one.

#### Furnaces and storage blocks *(1.4)*

With `"furnace": true` a block works like the game's Furnace: right-click opens the Furnace screen, it smelts everything the game and mods can smelt with every fuel, at the same speed, and breaking it drops what it holds. It turns its front towards the player who places it, and while it burns it shows `textures.frontLit` and gives light 13 (or its own `light`, if higher).

| Blocks made | The one you get back |
| --- | --- |
| `mod:key` (facing north), `mod:key~e`, `mod:key~s`, `mod:key~w`; while burning `mod:key~lit`, `mod:key~lit_e`, `mod:key~lit_s`, `mod:key~lit_w` | the one facing north |

With `"storage": true` a block holds 27 stacks behind the chest screen, keeps them with the world and drops them when broken. If `textures.front` is given, it turns its front towards the player like a furnace (forms `mod:key`, `~e`, `~s`, `~w`); without it, it is one block.

The screen's title is the block's `name`. Both kinds are always `interactive`. A furnace or storage block must be a `cube`, and a block cannot be both.

```json
"blocks": {
  "kiln": { "name": "Clay Kiln", "furnace": true, "textures": { "all": "#9a6a4a", "front": "#4a2a1a", "frontLit": "#e8902a" }, "hardness": 3, "tool": "pickaxe" },
  "crate": { "name": "Crate", "storage": true, "textures": { "all": "#a8844e", "front": "#7a5a30" }, "tool": "axe" },
  "column": { "name": "Chalk Column", "shape": "pillar", "textures": { "top": "#d8d0c0", "side": "#e8e4dc" }, "tool": "pickaxe" }
}
```

### Items

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | key | Display name |
| `texture` | magenta | Sprite |
| `stack` | `64` | Max stack size (tools and armor are always 1) |
| `food` | | Hunger restored; makes the item edible |
| `saturation` | `food × 0.6` | Saturation restored |
| `returns` *(1.4)* | | The item left behind when one is used up, e.g. `"BOWL"`. For a food: when one is eaten, it goes into the emptied slot, or into the inventory, or drops at the player's feet. For a fuel: when one burns, it is left in the furnace's fuel slot, as a Lava Bucket leaves its bucket; such a fuel only lights one at a time, so give it a stack size of 1 |
| `tool` | | `{ type, tier, speed, durability, damage }`: `type` is `pickaxe`, `axe`, `shovel`, `sword` or `hoe` *(1.3)*; `tier` as for blocks (1–7 in 1.3). The game's own speeds go 2, 4, 5, 6, 7, 8, 10 and durabilities 60, 132, 200, 320, 480, 900, 1600 (wood to emberforged) |
| `armor` *(1.3)* | | `{ slot, points, durability }` (below) |
| `creative` | `true` | Show in the creative palette |

A hoe *(1.3)* turns grass and dirt into farmland, like the game's hoes:

```json
"bone_hoe": { "name": "Bone Hoe", "texture": "#eeeedd", "tool": { "type": "hoe", "tier": 2, "durability": 120 } }
```

#### Armor *(1.3)*

`armor` makes an item a piece of armor. The player wears it in the matching armor slot.

| Field | Meaning |
| --- | --- |
| `slot` | `helmet`, `chestplate`, `leggings` or `boots` |
| `points` | Armor points, a whole number 1–10. The game's iron helmet has 2, its iron chestplate 5 |
| `durability` | How much wear it takes before it breaks, a whole number 1–10000. Each time the player is hurt by a creature, a fall, lava or a cactus, every piece worn loses a quarter of the damage, rounded down (at least 1). Other harm does not wear armor |

All three are needed. An item cannot be both armor and a tool.

```json
"reed_cap": { "name": "Reed Cap", "texture": "#88aa55", "armor": { "slot": "helmet", "points": 2, "durability": 90 } }
```

### Recipes

There are two kinds.

**Shapeless** (the only kind before 1.3): the items can go anywhere in the grid.

```json
{ "output": ["ruby_rush:ruby_pickaxe", 1], "inputs": [["ruby_rush:ruby", 3], ["STICK", 2]] }
```

An input may list alternatives: `[["LOG", "BIRCH_LOG", "PINE_LOG"], 1]` accepts any of them.

In a mod that declares 1.3, every count is a whole number from 1 to 64, and the output's is at most its stack size; anything else (`-5`, `1.5`, `"2"`, a count of 2 for a tool) is an error. `["STONE"]` with no count means one. A mod written before 1.3 keeps the old reading, where a missing or odd count becomes 1.

**Shaped** *(1.3)*: the items go in the places the pattern shows.

```json
{ "output": ["my_mod:chalk_bricks", 4], "pattern": ["CC", "CC"], "key": { "C": "my_mod:chalk" } }
{ "output": "my_mod:bone_hoe", "pattern": ["BB", " S", " S"], "key": { "B": "my_mod:bone", "S": "STICK" } }
```

- `output`: a name, or `[name, count]`. The count is 1–64 and at most the output's stack size, so a tool's count is 1. A count above the stack size is an error, not lowered to fit.
- `pattern`: 1 to 3 rows of 1 to 3 characters. A space is an empty cell. No row or column at the edge may be all spaces.
- `key`: each character in the pattern, and what goes there: a name, or a list of names (any of them), like `"P": ["PLANKS", "BIRCH_PLANKS", "PINE_PLANKS"]`. Every character in the pattern needs a key, and every key must be used.
- A pattern also matches its mirror image, and it can sit anywhere in the grid.

How recipes reach the player:

- Recipes appear in the recipe book like the game's own.
- The inventory has a 2×2 grid; a crafting table has a 3×3 grid. A shaped recipe wider or taller than 2, or a shapeless one of more than four items, needs a crafting table.
- A shapeless recipe of more than nine items fits no grid. It is made from the recipe book, at a crafting table.
- When two recipes need the same items in the same places, the grid always makes the first one (the game's come first, then mods in load order). The recipe book can still make either: click the one you want, and it stays chosen while the grid holds its items. `bhmod validate` warns when two shapeless recipes in one file use the same ingredients; give one of them a pattern.

### Smelting and fuels *(1.3)*

```json
"smelting": [{ "input": "GRAVEL", "output": "my_mod:pearl" }, { "input": ["LEAVES", "BIRCH_LEAVES"], "output": ["my_mod:ash_cake", 2] }],
"fuels": [{ "item": "my_mod:dry_reed", "seconds": 16 }]
```

- Smelting: `input` is a name or a list of names; `output` is a name or `[name, count]`, count 1–64 and at most the output's stack size (a count above it is an error).
- Fuels: `item` is a name; `seconds` is how long one burns, a whole number 1–3200. Coal burns for 64 seconds, and one item takes 8 seconds to smelt.
- An input that already smelts into something keeps its result, and an item that is already a fuel keeps its time. The game skips your row and logs a warning.

### Ores

Veins are placed in stone when chunks generate, after the vanilla ores.

| Field | Default | Meaning |
| --- | --- | --- |
| `block` | | The ore block. In a mod that declares 1.3 it must be a block: an item such as `COAL` is an error |
| `veinsPerChunk` | `4` | 0–64 (in game 2.5, coal has 12, iron 15, skyglass 2) |
| `minY` / `maxY` | `148` / `208` | Height range, 1–495; every ore block stays inside it. The world is 512 tall and sea level is 192. `minY` may not be above `maxY` |
| `size` | `5` | Blocks per vein, 1–32 |
| `deep` *(1.4)* | | A block placed instead of `block` wherever the vein runs through Deepstone, as the game's ores have deep forms |

Those heights are for a mod that declares 1.3. A mod written for an older API gives heights in the old 128-tall world (1–127, default 4 to 64); the game moves them up by 144. See [What declaring 1.3 changes](#what-declaring-13-changes).

Ores only appear in chunks generated after the mod is installed.

### Crops *(1.3)*

A crop is planted from a seed item on farmland and grows through stages, like wheat.

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | key | Display name |
| `stages` | | 2 to 8 textures, one per growth stage, first to ripe |
| `seed` | | An item of this mod. Using it on farmland plants the crop |
| `drops` | | What the ripe stage drops: `[[name, min, max], …]`. Each gives a random count from `min` to `max` (whole numbers 0–64); `max` defaults to `min` |
| `youngDrops` | one seed | What the other stages drop, in the same form. `[]` drops nothing |
| `wild` *(1.4)* | | A texture: also makes a wild form, `mod:key~wild` (below) |
| `wildDrops` *(1.4)* | the ripe `drops` | What the wild form drops, in the same form |

Each stage is a block: `mod:key` is the first, then `mod:key~1`, `mod:key~2` and so on. The crop grows on farmland in light, at the same rate as the game's crops. The seed must be an item of this mod, and one seed plants one crop.

```json
"items": {
  "reed_seed": { "name": "Tidereed Seeds", "texture": "#3f6a3a" },
  "reed_fibre": { "name": "Reed Fibre", "texture": "#b8c48a" }
},
"crops": {
  "tidereed": {
    "name": "Tidereed",
    "stages": ["#2f5a2c", "#4a7a3a", "#8aa858"],
    "seed": "my_mod:reed_seed",
    "drops": [["my_mod:reed_fibre", 1, 2], ["my_mod:reed_seed", 1, 2]]
  }
}
```

Here the ripe stage is `my_mod:tidereed~2`.

The wild form *(1.4)* is a plant that stands on top of any solid block (grass is where it looks at home), never grows, and drops `wildDrops`: something to find in the world before the player has seeds. The game does not scatter it by itself; place it from [`chunkGenerated`](#world-generation-11), choosing where it grows.

### Achievements *(1.3)*

A mod can add up to 100 achievements of its own. They are listed under **Mods** on the achievement screens while the mod is loaded.

| Field | Meaning |
| --- | --- |
| `name` | 1–40 characters |
| `hint` | 1–80 characters: how to earn it |
| `hidden` | `true` shows `???` until it is earned. Default `false` |

```json
"achievements": {
  "pearl_diver": { "name": "Pearl Diver", "hint": "Smelt a Pearl." },
  "night_owl": { "name": "Night Owl", "hint": "Stay up all night.", "hidden": true }
}
```

The game never grants a mod's achievement by itself: the mod's code does, with `player.achievements.grant` ([below](#apiachievements-13)).

## main.js

```js
export default function init(api) {
  const lamp = api.blocks.register('ruby_lamp', { name: 'Ruby Lamp', texture: 'textures/ruby_lamp.png', light: 13 });
  api.recipes.add({ output: ['ruby_rush:ruby_lamp', 1], inputs: [['GLASS', 1], ['ruby_rush:ruby', 2]] });
  api.events.on('blockPlaced', ({ id, x, y, z }) => {
    if (id === lamp) api.log(`Lamp placed at ${x} ${y} ${z}`);
  });
}
```

The module is loaded with `import()` from the mod's folder, so it can import its own other files with relative paths. `init` may be `async`. It runs **before** the world loads. `content.json` is read first, then `init` runs.

### `api`

| Member | Description |
| --- | --- |
| `api.apiVersion` | `"2.0.0"` (`"1.4.0"` in game 2.5.1–2.5.x, `"1.3.0"` in game 2.5.0, `"1.2.0"` in game 2.4, `"1.1.0"` in 2.3, `"1.0.0"` in 2.2) |
| `api.mod` | `{ id, name, version }` of your mod |
| `api.host` | `{ playerName, gameVersion }` when started by the launcher, else `null` |
| `api.log(...)`, `api.warn(...)` | Console output, prefixed with your mod id |
| `api.resolveUrl(path)` | URL of a file in your mod (for `fetch` or `new Image()`) |
| `api.id(name)` | Numeric id for `"STONE"`, `"COAL"` or `"mod:key"` |
| `api.isBlock(id)` | `true` if a numeric id is a block, `false` for an item (1.2) |
| `api.vanilla.blocks`, `api.vanilla.items` | Vanilla name → id tables |
| `api.blocks.register(key, def)` | Same fields as content.json blocks; returns the id (for a slab or stairs, the first form's id) |
| `api.items.register(key, def)` | Same fields as content.json items; returns the id |
| `api.recipes.add(recipe)` | Same shapes as content.json recipes, shapeless or shaped |
| `api.recipes.addSmelting({ input, output })` *(1.3)* | Same shape as a content.json `smelting` row |
| `api.recipes.addFuel({ item, seconds })` *(1.3)* | Same shape as a content.json `fuels` row |
| `api.recipes.smeltResult(item)` *(1.4)* | What one of the item smelts into, from the game's and every mod's rows: `[id, count]`, or `null` |
| `api.recipes.fuelTime(item)` *(1.4)* | How many seconds the item burns in a furnace, or 0 |
| `api.crops.register(key, def)` *(1.3)* | Same fields as content.json crops; returns the first stage's id |
| `api.achievements.register(key, def)` *(1.3)* | Same fields as content.json achievements; returns `"mod:key"` |
| `api.achievements.grant(key)`, `api.achievements.has(key)` *(1.3)* | Earn one, or ask if it is earned ([below](#apiachievements-13)). *(2.0)* Use `player.achievements.grant(key)` instead: whose achievement it is matters online |
| `api.worldgen.addOre(ore)` | Same shape as content.json ores |
| `api.biomes` *(1.3)* | The biomes ([below](#apibiomes-13)) |
| `api.keys.register(name, defaultKey, fn)` *(1.4)* | A key the player can rebind ([below](#apikeys-14)) |
| `api.events.on(event, fn)` | Subscribe to a game event (below). *(2.0)* Only the events of the side it runs on |
| `api.side` *(2.0)* | `'server'` or `'client'`: the side this run of `init` is for ([below](#mod-api-20-two-sides)) |
| `api.players` *(2.0)* | The players in the world, on the server side ([below](#players-20)) |
| `api.net` *(2.0)* | Messages between your mod's two sides ([below](#messages-between-the-sides-20)) |

Names that point to things registered later in the same mod (for example a block that drops an item defined further down) are resolved after `init` finishes, so order within a mod doesn't matter. Things from *other* mods must come from a dependency, which loads first.

Call the members marked *(1.3)* that add things (shaped recipes, `addSmelting`, `addFuel`, `crops.register`, `achievements.register`) while the mod loads: in `init`, or in something `init` awaits. Called later, from `ready` or a timer, they throw `<mod id>: <section>: register while the mod loads` and add nothing. The older members keep how they behaved before.

The 1.3 members in code (in a mod whose id is `my_mod`):

```js
export default function init(api) {
  api.blocks.register('chalk', { name: 'Chalk', texture: '#e8e4dc', tool: 'pickaxe' });
  const slab = api.blocks.register('chalk_slab', { name: 'Chalk Slab', shape: 'slab', texture: '#e8e4dc', full: 'my_mod:chalk' });
  const slabTop = api.id('my_mod:chalk_slab~top'); // the other half
  api.items.register('reed_cap', { name: 'Reed Cap', texture: '#88aa55', armor: { slot: 'helmet', points: 2, durability: 90 } });
  api.items.register('dry_reed', { name: 'Dry Reed', texture: '#c8b878' });
  api.recipes.add({ output: ['my_mod:chalk_slab', 6], pattern: ['CCC'], key: { C: 'my_mod:chalk' } });
  api.recipes.addSmelting({ input: 'GRAVEL', output: 'my_mod:chalk' });
  api.recipes.addFuel({ item: 'my_mod:dry_reed', seconds: 5 });
  api.items.register('reed_seed', { name: 'Reed Seeds', texture: '#3f6a3a' });
  const reed = api.crops.register('reed', { name: 'Reed', stages: ['#2f5a2c', '#8aa858'], seed: 'my_mod:reed_seed', drops: [['my_mod:dry_reed', 1, 3]] });
  const ripe = api.id('my_mod:reed~1');
}
```

### Events

| Event | Payload | When |
| --- | --- | --- |
| `ready` | `{}` | The world has loaded |
| `tick` | `{ dt }` | Every frame while playing (not paused); `dt` in seconds |
| `blockBroken` | `{ x, y, z, id, by, player }` | The player broke a block. *(2.0)* `player` is [who did it](#players-20), or `null` for a mod's script. *(1.4)* Also a mod's script, when it asks to send events ([below](#events-from-scripts-14)); `by` is that mod's id, or `null` for the player |
| `blockPlaced` | `{ x, y, z, id, by, player }` | The player placed a block, or poured a bucket (`id` is the fluid). `by` *(1.4)* as for `blockBroken` |
| `useItem` *(1.1)* | `{ item, count, hit, preventDefault, defaultPrevented, player }` | The player pressed right-click. `item` is the held id or `null`; `hit` is `{ x, y, z, id, normal }` for the block looked at, or `null`. Call `preventDefault()` to stop the normal place/eat for this click. `defaultPrevented` *(1.4)* is `true` once an earlier listener called it |
| `chunkGenerated` *(1.1)* | see [World generation](#world-generation-11) | A new chunk is being decorated |
| `craft` *(1.3)* | `{ id, count, player }` | The player took a crafting result (from the grid, or straight from the recipe book), and it has reached the cursor or the inventory |
| `smelt` *(1.3)* | `{ id, count, player }` | The player took items out of a furnace's output, and they have reached the cursor or the inventory |
| `bucketFilled` *(1.3)* | `{ x, y, z, id, item, player }` | The player scooped a fluid with a bucket. `id` is the fluid's block, `item` the filled bucket |
| `armorChanged` *(1.4)* | `{ helmet, chestplate, leggings, boots, player }`, as [`api.player.armor()`](#apiplayer) | The pieces the player wears changed: put on, taken off, or worn out |
| `playerJoined` *(2.0)* | `{ player }` | A player came into the world (in single-player: you, once the world is ready) |
| `playerLeft` *(2.0)* | `{ player }` | A player left a server. Their handle stops working right after |

*(2.0)* The client side hears only `ready`, `tick` and `chunkGenerated`; every other event comes from the game's rules, so it is sent on the server side. Listening for one on the wrong side throws `<mod id>: events.on: "<event>" is not sent on the <side> side`. Every server event that a player caused carries `player`.

*(2.0)* Register `chunkGenerated` on both sides with the same code, outside any `api.side` check. Terrain is not sent over the network: on a server, every player's game makes the terrain it shows and runs its own `chunkGenerated`, and the server does the same for its copy. A decoration added on one side only is on the server but not on players' screens (or the other way round). In single-player only one side hears it, so the mistake does not show there.

A handler may be `async`. If it throws, or its promise fails, it is disabled and the error is reported (on a server, in the server's log); the game and the other mods carry on. On a server, an error from a mod's timer or promise is reported the same way, without stopping the server.

`craft` and `smelt` fire when the player takes the result, not when it appears, and only once the items have reached the player: in a handler, `player.count(id)` already includes a result shift-clicked into the inventory, and items the handler gives cannot take the result's place. One event is sent per take, with the count taken. All events are sent in every game mode. Listeners are called last-registered first, so a mod hears a `useItem` before the mods it depends on. A handler that throws is disabled, and an error is logged.

These run on the server side:

```js
api.events.on('craft', ({ id, count }) => {
  if (id === api.id('my_mod:chalk_slab')) api.log(`Made ${count} slabs`);
});
api.events.on('smelt', ({ id, count }) => api.log(`Took ${count} of ${api.world.nameOf(id)} from a furnace`));
api.events.on('bucketFilled', ({ x, y, z, item, player }) => {
  if (item === api.id('LAVA_BUCKET')) player.toast(`Careful! Lava scooped at ${x} ${y} ${z}`);
});
```

### When something is wrong

If a mod gives the game something it can't use, the mod fails to load. The error says which mod, where and what, in one of these forms:

```
<mod id>: <section>[<n>].<field>: <problem>
<mod id>: <section>.<key>.<field>: <problem>
```

For example `my_mod: recipes[1].key.Q: Unknown block/item "nope"` or `my_mod: crops.tidereed.stages: must be 2 to 8 textures`. `n` counts that mod's rows from 0, the `content.json` ones first, then the calls from `init`; shapeless and shaped recipes are counted together.

A mod that fails is removed whole: everything it had registered (blocks, items, recipes, smelting, fuels, ores, crops, achievements and event handlers) is taken out again, and the other mods still load. The title screen says how many mods failed and names them. If `init` throws, the same happens. Its `api` then stops working: anything that registers or listens (`blocks.register`, `items.register`, `crops.register`, `recipes.add`, `addSmelting`, `addFuel`, `worldgen.addOre`, `achievements.register`, `achievements.grant`, `events.on`), called from a timer the mod started for example, throws `<mod id>: this mod failed to load`.

Run `bhmod validate` before you pack: it finds most of these mistakes without starting the game.

## Mod API 2.0: two sides

Game 2.6 brings multiplayer. One computer runs the world (a server, or Invite friends in a single-player world) and each player's game shows it. So a mod's script runs in two places:

- the **server side**: the game's rules. It owns the world, the blocks, containers, block memory, storage and every player. It hears what players do (`blockBroken`, `useItem`, `craft` and the rest), each with the `player` who did it.
- the **client side**: one player's own game. It owns that player's screen: the HUD panel, keys, toasts and sounds. It can read the world it draws and its own player, but it changes nothing in the world.

The game calls your `init` once for each side, with an `api` for that side; `api.side` says which (`'server'` or `'client'`). In single-player both run in the same game, server first. On a server the server side runs on the server's computer and the client side in each player's game. Write a mod so it works either way: put each thing on its side, and let the two sides talk with [messages](#messages-between-the-sides-20).

```js
export default function init(api) {
  // Registering runs on both sides: they must agree on every block and item.
  const press = api.blocks.register('press', { name: 'Press', texture: '#7a6a5a' });

  if (api.side === 'server') {
    api.events.on('blockPlaced', ({ id, player }) => {
      if (id !== press) return;
      const total = api.storage.get('presses', 0) + 1;
      api.storage.set('presses', total);
      if (player) api.net.send(player, 'placed', { total });
    });
  } else {
    api.net.on('placed', ({ total }) => api.ui.toast(`Presses in this world: ${total}`));
  }
}
```

`content.json` and the registering calls (`blocks.register`, `items.register`, `recipes.add` and the other adders, `worldgen.addOre`, `crops.register`, `achievements.register`) can be called on both sides. In single-player the second side gets the first side's ids back, so nothing is added twice. On a server, the server sends its id table to each player before the world loads, so every player uses the server's ids.

### What works where *(2.0)*

| | Server side | Client side |
| --- | --- | --- |
| Registering (content, blocks, items, recipes, ores, crops, achievements) | yes | yes |
| `api.id`, `isBlock`, `vanilla`, `blocks.info`, `blocks.drops`, `items.info`, `recipes.smeltResult`, `fuelTime`, `biomes`, `world.height` and other lookups | yes | yes |
| `world.getBlock`, `world.biome`, `world.light`, `world.nameOf`, `world.getTime` (reading the world) | yes | yes (the world as this player sees it) |
| `world.setBlock`, `breakBlock`, `placeBlock`, `container`, `dropItem`, `setTime` | yes | no |
| `blocks.memory`, `storage.get`, `storage.set` | yes | no |
| `players.list`, `players.byName` | yes | no |
| `api.player` | no: use the event's `player` or `api.players` | yes, reading only: `position`, `eye`, `look`, `raycast`, `stats`, `heldItem`, `count`, `armor` |
| `ui.toast`, `ui.sound`, `ui.panel`, `keys.register` | no: use `player.toast` and `player.sound` | yes |
| `net.on`, `net.send` | yes | yes |
| `net.sendAll` | yes | no |
| Events | all of them | `ready`, `tick`, `chunkGenerated` |
| `chunkGenerated` | **register it on both sides, with the same code** (outside any `api.side` check) | |

A member used on the wrong side throws `<mod id>: <member> works only on the <side> side`, so the mistake shows the first time it runs. `api.achievements.grant` and `has` throw on both sides in 2.0: use the player's (`player.achievements.grant(key)`).

### Players *(2.0)*

On the server side a player is a **handle**: an object for one player, the same object every time for as long as they are in the world. Events carry the player who caused them as `player`; `api.players.list()` gives everyone in the world now, and `api.players.byName(name)` one of them, or `null`.

| Member | Description |
| --- | --- |
| `id`, `name` | Who it is. `name` is the name they play under on this server |
| `online` | `true` while they are in the world |
| `position()`, `eye()`, `look()`, `raycast(reach)`, `stats()`, `heldItem()`, `count(item)`, `armor()` | As `api.player` in 1.4 ([above](#apiplayer)) |
| `teleport(x, y, z)`, `heal(n)`, `feed(food, saturation)`, `damage(n, { cause })`, `give(item, n)`, `take(item, n)`, `wearTool(n)` | As `api.player` in 1.4 |
| `toast(text)`, `sound(name, [x, y, z]?)` | A message or a sound for this player only |
| `achievements.grant(key)`, `achievements.has(key)` | This player's achievements, as `api.achievements` in 1.3 |

Once a player has left, every member of their handle except `id`, `name` and `online` throws `<mod id>: player <name> is not online`. Keep handles only while you need them; `playerLeft` tells you when to let one go. Toasts and sounds meant for everyone go to each handle in `api.players.list()`.

### Messages between the sides *(2.0)*

`api.net` sends a message from one side of your mod to the other. A message has a name and data: any JSON value (numbers, text, `true`/`false`, `null`, arrays and plain objects) that is at most 4,096 characters as JSON.

| Side | Member | Description |
| --- | --- | --- |
| Client | `net.send(name, data)` | To the server side |
| Client | `net.on(name, fn(data))` | A message from the server side |
| Server | `net.send(player, name, data)` | To that player's client side |
| Server | `net.sendAll(name, data)` | To every player's client side |
| Server | `net.on(name, fn(data, player))` | A message from a player's client side; `player` is their handle |

Messages go only to your own mod, and arrive in the order they were sent. In single-player they arrive a moment later (after the code that sent them has finished), as they would online. Data that is not JSON, or too long, throws when sent. A message nobody listens for is dropped.

The server side should check every message: on a server it comes from another player's game. Check the data's shape, and that the player may do what it asks (for example, that they are near the block they ask about).

### Mods on servers *(2.0)*

A player can join a server only with the same mods as the server, at the same versions. The game says what differs ("This server runs different mods. It needs Tinker Bench 1.0.0."). A mod that failed to load on the server is named with its reason ("Tinker Bench did not load on the server (…)"), and the server's log has the whole error. The `environment` field in `blockhaven.mod.json` changes that per mod:

| `environment` | Runs | On a server |
| --- | --- | --- |
| `both` (default) | Both sides | Every player needs it, at the server's version |
| `server` | Only on the server side | Players don't need it |
| `client` | Only on the client side | A player may have it or not (the same version as the server's if the server has it too). A player may join with a `client` mod the server lacks only if the server allows client mods |

A `server` or `client` mod can't add content (blocks, items, recipes, ores, crops or achievements): the side without it would not know them. `bhmod validate` warns about it. Such a mod uses the game's content and other mods' content.

### Mod data *(2.0)*

`api.storage` and block memory are kept in the world itself, so they travel with the world: copied to a server, or shared with Invite friends. A world from game 2.5 keeps what its mods had stored: the first time 2.6 opens it, the game moves the stored values into the world.

A world also keeps its own table of block and item ids, and a server uses it. In single-player the installation's ids are used, as its mods load before the world is picked; the world's table fills in what the installation doesn't know. If a world from another installation or from a server numbers a mod's blocks differently, the game says so when the world opens ("This world numbers some blocks of tinker_bench differently"), and those blocks may look like others there.

### Things that differ on a server *(2.0)*

- A server has no screen: `fetch` of your mod's own files (`api.resolveUrl`) works on the client side only. Put data the server side needs in `content.json` or in your script.
- On a server, `tick` on the server side comes 20 times a second, not once per frame. Use `dt`.
- The client side's world is a copy: it shows what the server sends. Changes reach it a moment after they happen on the server.

## Mod API 1.1: the running game

These need a loaded world: call them from `ready` or any later event. Before that they throw an error saying so. Positions are block coordinates (decimals are rounded down). Anywhere a block or item is wanted you can pass a number, a vanilla name or `"mod:key"`.

### `api.world`

| Member | Description |
| --- | --- |
| `getBlock(x, y, z)` | Block id (0 = air; also 0 in chunks that are not loaded) |
| `isLoaded(x, z)` | Whether the chunk holding this column is loaded |
| `setBlock(x, y, z, block, { events })` | Set a block; saved with the world. Returns `true` if it changed. `events: true` *(1.4)* sends `blockBroken` and `blockPlaced` ([below](#events-from-scripts-14)) |
| `breakBlock(x, y, z, { drops = true, tool, events })` | Break like the player: particles, sound and drops. *(1.4)* `tool: 'held'` drops only what the player's held tool can harvest (a pickaxe for stone, and so on) and, in Survival, wears it by one, except on blocks that break instantly (hardness 0). `events: true` sends `blockBroken` |
| `placeBlock(x, y, z, item, { face, facing })` *(1.4)* | Place an item's block as the player would ([below](#placing-as-the-player-14)). Returns `true` if placed |
| `container(x, y, z)` *(1.4)* | The items in a chest, furnace, or mod storage or furnace block, or `null` ([below](#containers-14)) |
| `dropItem(x, y, z, item, count)` | Drop an item stack into the world |
| `topY(x, z)` | Height of the highest solid block |
| `biome(x, z)` | The biome's key. Game 2.5 has 31, listed in `api.biomes.keys`; games 2.3–2.4 have the first nine: `ocean`, `plains`, `forest`, `birch_forest`, `taiga`, `tundra`, `desert`, `badlands`, `mountains` |
| `underBiome(x, y, z)` *(1.3)* | The underground biome there (`crystal_caverns`, `mossy_hollows` or `ember_depths`), or `null` |
| `light(x, y, z)` | Light level 0–15 |
| `getTime()`, `setTime(t)`, `isNight()` | Time of day 0–1: 0 sunrise (6:00), 0.25 noon, 0.5 sunset, 0.75 midnight |
| `seed` | The world seed |
| `height` *(1.3)* | How tall every world is: 512. Known before a world loads |
| `seaLevel` *(1.3)* | The loaded world's sea level: 192 in Standard worlds; other world types can differ |
| `nameOf(id)` | `"STONE"`, `"mod:key"` or `null`. Each form of a slab, stairs, door or furnace has its own name ([see below](#differences-in-game-25)) |

On the client side *(2.0)*:

```js
api.events.on('ready', () => {
  const [x, , z] = api.player.position();
  api.log(`The world is ${api.world.height} tall; the sea is at ${api.world.seaLevel}`);
  const under = api.world.underBiome(x, api.world.seaLevel - 60, z);
  if (under) api.ui.toast(`Below you: ${api.biomes.info(under).name}`);
});
```

### `api.biomes` *(1.3)*

| Member | Description |
| --- | --- |
| `keys` | The 31 surface biome keys, in id order (the first nine are the ones games 2.3–2.4 have) |
| `underground` | The 3 underground biome keys |
| `info(key)` | For a surface key: `{ key, name, id, underground: false, precipitation, spawnable }`. `precipitation` is `rain`, `snow` or `none`; `spawnable` is whether a new world's spawn point may be there. For an underground key: `{ key, name, id, underground: true }`. Anything else: `null` |

`api.biomes` works before a world loads.

```js
for (const key of api.biomes.keys) {
  const b = api.biomes.info(key);
  if (b.precipitation === 'snow') api.log(`${b.name} gets snow`);
}
```

### `api.player`

*(2.0)* On the client side `api.player` is you, and only the members that read work (`position`, `eye`, `look`, `raycast`, `stats`, `heldItem`, `count`, `armor`). On the server side every member is on each [player handle](#players-20) instead.

| Member | Description |
| --- | --- |
| `position()`, `eye()`, `look()` | Feet position, eye position, unit look vector |
| `teleport(x, y, z)` | Move the player (feet position); velocity and fall damage are reset |
| `raycast(reach = 5)` | Block looked at within `reach` (max 64): `{ x, y, z, id, normal }` or `null` |
| `stats()` | `{ health, hunger, saturation, air, mode, onGround, sneaking, velocity }`. *(2.0)* On a server a handle's `sneaking` follows the player's game (a fraction of a second behind), and a `teleport` is kept even if the player was moving when it happened |
| `heal(n)`, `feed(food, saturation)`, `damage(n)` | Change health and hunger. *(1.4)* `damage(n, { cause })` with `cause` one of `'mob'`, `'fall'`, `'lava'` or `'cactus'` lets worn armor soften the hit and wear, as the game's own hits of that kind do. Without a cause, armor plays no part. Like other hits, it does nothing during the moment of protection after the player was last hurt |
| `armor()` *(1.4)* | What the player wears: `{ helmet, chestplate, leggings, boots }`, each `{ id, count, durability }` (durability left, or `null` for a piece that does not wear) or `null` |
| `heldItem()` | `{ id, count, slot }` of the selected hotbar stack, or `null` |
| `count(item)` | How many the player carries |
| `give(item, n)` | Add to the inventory; what doesn't fit is dropped |
| `take(item, n)` | Remove if the player has enough; returns `true` if taken (always in creative) |
| `wearTool(n)` | Wear the held tool by `n` uses (survival only) |

### `api.blocks` and `api.items` lookups

| Member | Description |
| --- | --- |
| `api.blocks.info(block)` | `{ id, key, name, shape, hardness, tool, tier, light, solid, transparent, color }` (`color` is the average `[r, g, b]` of its top texture). *(1.4)* Also `interactive`, `item` and `crop` (below) |
| `api.blocks.drops(block)` | `[[id, count], ...]` it drops when mined |
| `api.items.info(item)` | `{ id, key, name, stack, food, tool, isBlock, armor }`; `tool` is `{ type, tier, speed, durability, damage }` or `null`; `armor` *(1.3)* is `{ slot, points, durability }` or `null` (the game's own armor too) |
| `api.blocks.memory(x, y, z)` *(1.4)* | A small value your mod keeps on one of its blocks ([below](#block-memory-14)) |

The 1.4 fields of `api.blocks.info`, for the game's blocks and every mod's:

- `interactive`: `true` for a block that does something when right-clicked or that its mod tracks: crafting tables, furnaces, chests, doors, and mod blocks marked `interactive`, `furnace` or `storage`.
- `item`: the id of the item picking the block gives, which is almost always the item that places it: for `FURNACE_E` the Furnace, for a crop stage or a wild form the seed. A few of the game's blocks give something else, as picking them does in play: Grass gives Dirt.
- `crop`: `null`, or for a crop stage `{ key, stage, stages, next, first, seed, ripe }`: the crop's key, this stage (from 0) and how many there are, the block it grows into (`null` on the last stage), the first stage's block, the seed item, and whether it is ripe. A wild form gives `{ key, wild: true, first, seed }`.

### `api.achievements` *(1.3)*

| Member | Description |
| --- | --- |
| `register(key, { name, hint, hidden })` | Add one (also from `content.json`). Works in `init`; returns `"mod:key"` |
| `grant(key)` | Earn it in the open world. Returns `true` if it was earned by this call: only in Survival, and only once. The player sees it pop up as with the game's own |
| `has(key)` | Whether the open world has earned it |

`key` is your mod's key (`"pearl_diver"`) or its full name (`"my_mod:pearl_diver"`). A mod can only grant and ask about its own achievements. `grant` and `has` need a loaded world.

*(2.0)* Achievements belong to a player, so `grant` and `has` are on each [player handle](#players-20) (`player.achievements.grant(key)`) on the server side; `api.achievements.grant` and `has` throw. Each player earns their own.

```js
export default function init(api) {
  api.achievements.register('pearl_diver', { name: 'Pearl Diver', hint: 'Smelt a Pearl.' });
  if (api.side !== 'server') return;
  api.events.on('smelt', ({ id, player }) => {
    if (id === api.id('my_mod:pearl') && !player.achievements.has('pearl_diver')) player.achievements.grant('pearl_diver');
  });
}
```

### `api.ui` and `api.storage`

| Member | Description |
| --- | --- |
| `api.ui.toast(text)` | Short message above the hotbar |
| `api.ui.sound(name, [x, y, z]?)` | `place`, `break`, `swing`, `hit`, `eat`, `burp`, `splash`, `thunder` or `hurt` |
| `api.ui.panel({ corner, width, height })` *(1.4)* | A small canvas on the HUD ([below](#apiuipanel-14)) |
| `api.storage.get(key, fallback)`, `api.storage.set(key, value)` | Small JSON values kept per world and per mod. *(2.0)* Server side only; kept in the world itself, so they travel with it to a server |

### World generation (1.1)

`chunkGenerated` fires once for each new chunk, after trees and plants, before it is lit. Its payload is limited to that chunk:

| Member | Description |
| --- | --- |
| `cx`, `cz`, `x0`, `z0` | Chunk coordinates and its first block's world x/z |
| `height`, `seaLevel` *(1.3)* | The world's height (512) and sea level |
| `getBlock(x, y, z)` | World coordinates; air outside the chunk |
| `setBlock(x, y, z, block)` | Only inside the chunk, never at y 0, never over the player's own edits |
| `topY(x, z)`, `biome(x, z)` | As in `api.world` |
| `random(x, y, z, salt)` | A number in [0, 1) fixed by position, salt and world seed |

Generated chunks are not saved: only player edits are. A chunk is generated again each time it loads, so a hook must place exactly the same blocks every time. Use `random`, never `Math.random`.

```js
api.events.on('chunkGenerated', (c) => {
  if (c.random(c.cx, 0, c.cz, 1) > 0.3) return; // about a third of chunks
  const x = c.x0 + 8, z = c.z0 + 8, y = c.topY(x, z);
  if (c.getBlock(x, y, z) === api.id('GRASS')) c.setBlock(x, y + 1, z, 'my_mod:rare_flower');
});
```

### Example: a right-click item

```js
export default function init(api) {
  const SCROLL = api.id('my_mod:home_scroll');
  if (api.side !== 'server') return; // 2.0: right-clicks are heard on the server side
  api.events.on('useItem', (e) => {
    if (e.item !== SCROLL) return;
    e.preventDefault();
    const { player } = e;
    const key = `home:${player.name}`; // one home per player
    const home = api.storage.get(key);
    if (player.stats().sneaking || !home) {
      api.storage.set(key, player.position());
      player.toast('Home set');
    } else if (player.take(SCROLL, 1)) {
      player.teleport(...home);
    }
  });
}
```

For bigger examples, see the 16 mods in [Blockhaven-Mods](https://github.com/Will-Is-Awesome/Blockhaven-Mods).

## Mod API 1.4: machines, memory and the HUD

Game 2.5.1 adds the calls below, and the content fields marked *(1.4)* above. Like 1.1, the calls need a loaded world, except `api.keys.register`, which is called while the mod loads.

### Block memory *(1.4)*

`api.blocks.memory(x, y, z)` gives `{ get(), set(value) }` for one of your mod's blocks. The value can be anything JSON can hold, up to 4,096 characters as JSON, and is saved with the world.

- It stays while the block changes between its own forms: a furnace lighting up or turning, a pillar or stairs turned. A crop's stages are not forms of one block, so memory on a crop is gone when it grows.
- It is gone once the block is broken or replaced by anything else, by anyone, even by another block of your mod.
- `set(null)` forgets it; `get()` returns `null` when there is nothing.
- It throws `<mod id>: blocks.memory: not a block of this mod` for any other block, `…: chunk not loaded` if the chunk is not loaded, and `…: value larger than 4096 characters`. A mod can only read its own blocks.
- If your mod is removed for a while, the memory waits in the save and is there again when the mod comes back.

```js
api.events.on('useItem', (e) => {
  if (!e.hit || e.hit.id !== api.id('my_mod:counter')) return;
  e.preventDefault();
  const m = api.blocks.memory(e.hit.x, e.hit.y, e.hit.z);
  const clicks = (m.get() ?? 0) + 1;
  m.set(clicks);
  e.player.toast(`Clicked ${clicks} times`); // 2.0: on the server side, the player who clicked
});
```

Use memory for small facts about one block (an owner, a mode, a count). For lists of items, make the block a `storage` block.

### Containers *(1.4)*

`api.world.container(x, y, z)` reads and changes what a chest, a furnace, or a mod `storage` or `furnace` block holds. For any other block, or a chunk that is not loaded, it returns `null`.

| Member | Description |
| --- | --- |
| `slots()` | Copies of the slots, each `{ id, count, durability }` or `null`: a chest's 27, or a furnace's input, fuel and output |
| `add(item, n = 1, slot)` | Put items in; returns how many did not fit |
| `take(item, n = 1, slot)` | Take items out; returns how many it took |

On a chest or storage block, leave `slot` out: `add` tops up matching stacks first, then fills empty slots; `take` empties from the last slot backwards. On a furnace, `slot` is `'input'`, `'fuel'` or `'output'`; without it, `add` fills the input and `take` draws from the output, the way a machine feeding the furnace would. A screen the player has open on that block shows the change at once. A new tool or armor piece goes in unworn, and does not stack. `add` refuses something that is not an item (air, for example) with `world.container.add: not an item`. Once the block is broken or replaced, the object you hold no longer works: `add` returns `n`, `take` returns 0 and `slots()` is empty; call `container` again for whatever stands there now.

```js
// Every few seconds, move cooked food from the furnace below into the crate above it.
const out = api.world.container(x, y - 1, z), crate = api.world.container(x, y, z);
if (out && crate) {
  const got = out.take('MEAT_COOKED', 64);
  const left = crate.add('MEAT_COOKED', got);
  if (left) out.add('MEAT_COOKED', left, 'output');
}
```

### Placing as the player *(1.4)*

`api.world.placeBlock(x, y, z, item, { face, facing })` puts the item's block in cell `x, y, z` the way the player's right-click would. It chooses the form (which slab half, which way stairs or a furnace face, which way a pillar lies) and refuses where the player would be refused: a cell that is not free, a plant off its ground, a crop off farmland, a block where a creature or the player stands. It returns `true` if it placed the block.

- `face` is the side of the cell the block rests against: `'down'` (the default, on the block below), `'up'`, `'north'`, `'south'`, `'east'` or `'west'`. A pillar lies along that side's axis; a slab placed with `'up'` is a top half.
- `facing` is the way a player placing it would be looking: `'n'` (default), `'e'`, `'s'` or `'w'`. A furnace's front faces back towards that player.
- It takes nothing from the inventory; use the player's `take` for that.
- It always sends `blockPlaced`, with `by` your mod's id.

### Events from scripts *(1.4)*

Blocks a mod changes with `setBlock` or `breakBlock` send no events, as before. Pass `{ events: true }` and they send `blockBroken` (for the block taken away) and `blockPlaced` (for the new one), with `by` set to your mod's id; the player's own actions have `by: null`. `placeBlock` always sends.

These events reach only mods that declare 1.4 or later. A mod written for 1.3 or earlier never hears them, so it never reacts to a break it did not hear before. To react only to the player, check `by === null`.

### `api.keys` *(1.4)*

`api.keys.register(name, defaultKey, fn)` adds a key to **Settings → Controls**, under a **Mods** heading, where the player can rebind it. It is saved with the player's other settings.

- `name`: 1–40 characters, shown in Controls. A mod can have 16 keys.
- `defaultKey`: a key code such as `'KeyM'`, `'KeyG'` or `'Numpad1'` (as in a browser `KeyboardEvent.code`), or `''` for none. Your key starts unbound, for the player to choose, if the game or a mod loaded earlier already uses it, or if it is one the player can't bind (the hotbar digits 1 to 9, Escape, F11) or R (which also sprints). Left and right Shift, Ctrl, Alt and Meta count as one key.
- `fn()` runs on each press while the player is playing: not in a screen or a menu. A `fn` that throws is turned off and an error is logged.
- Call it while the mod loads (in `init`).

### `api.ui.panel` *(1.4)*

`api.ui.panel({ corner, width, height })` gives your mod a small canvas on the HUD, once per mod.

- `corner` is `'top-left'`, `'top-right'`, `'bottom-left'` or `'bottom-right'`. Panels in one corner stack; the game's own bars keep their places.
- `width` and `height` are 16–256 pixels.
- It returns `{ canvas, text(str), show(on) }`: draw on `canvas` with its 2D context, `text` sets a line of plain text under it, and `show(false)` hides it until `show(true)`.
- It is shown only while the player is playing: hidden with the HUD (F1), behind screens and menus, and on the death screen.
- Call it from `ready` or later. Calling it twice throws `<mod id>: ui.panel: a mod has one panel`.

```js
export default function init(api) {
  let panel = null, on = true;
  api.keys.register('Show compass', 'KeyK', () => { on = !on; panel?.show(on); });
  api.events.on('ready', () => { panel = api.ui.panel({ corner: 'top-right', width: 96, height: 24 }); });
  api.events.on('tick', () => {
    if (!panel) return;
    const [x, , z] = api.player.position();
    panel.text(`${Math.floor(x)}, ${Math.floor(z)}`);
  });
}
```

### What declaring 1.4 changes

A mod that declares `"modApi"` below 1.4 gets exactly what game 2.5.0 gave it. The 1.4 fields `furnace`, `storage`, `interactive`, `returns`, `deep` (ores) and `wild` / `wildDrops` (crops) are ignored, `"shape": "pillar"` is an error, and script events with `by` are never sent to it. The options added to older calls are ignored for it, as 2.5.0 ignored them: `setBlock`'s and `breakBlock`'s `events` and `tool`, and `damage`'s `cause`. The new calls (`armor()`, `placeBlock`, `container`, `memory`, `panel`, `keys` and the others) are there for every mod, but only a mod that declares 1.4 can count on them; on game 2.5.0 they are missing. `bhmod validate` warns "needs mod API 1.4" when an older mod uses a 1.4 field.

## Mod API 1.2: more room

Game 2.4.0 stores each block in a world in 16 bits instead of 8, and has a much larger texture atlas:

| | Game 2.2–2.3 | Game 2.4 | Game 2.5 |
| --- | --- | --- | --- |
| Mod blocks | 192 (ids 64–255) | about 49,000 (ids 64–255, then 16384–65535) | about 41,000 (ids 64–255, then 24576–65535) |
| Mod items | ids 1024–65535 | ids 1024–16383, then 65536 and up | the same as 2.4 |
| Mod textures | 144 | about 4,000 (the atlas has 4,096 tiles) | about 3,000 (the game's own textures use more of the atlas) |

- Nothing changes for mods that use names. Existing ids keep their meaning, so worlds and saved inventories carry over.
- Code that checked `id < 256` to spot a block should use `api.isBlock(id)`.
- To use `api.isBlock`, declare `"modApi": "^1.2.0"` and `"gameVersions": ">=2.4.0"`. Mods asking for `^1.0.0` or `^1.1.0` still load in 2.4 and later.

## What declaring 1.3 changes

Game 2.5 has a taller world and more tool tiers. So that older mods keep working, the game checks which API a mod was written for. It reads the first version number in the mod's `modApi`: `"^1.3.0"` and `">=1.3.0"` mean 1.3; `"^1.2.0"` means 1.2. A mod with no `modApi` is read as written before 1.3.

| | Written for 1.3 | Written before 1.3 |
| --- | --- | --- |
| Tool tiers | 1 wood, 2 stone, 3 copper, 4 bronze, 5 iron, 6 skyglass, 7 emberforged. A block's `tier` is 0–7, a tool's 1–7; anything else is an error | 1 wood, 2 stone, 3 skyglass. 3 and above mean skyglass (tier 6) |
| Ore heights | Real heights: 1–495 (default 148 to 208). The world is 512 tall and sea level is 192 | Heights in the old 128-tall world, 1–127 (default 4 to 64). The game moves them up by 144, so 4–40 becomes 148–184 |
| Shapeless recipes | A name must be a real block or item; air or an unknown number is an error. Counts are whole numbers 1–64, the output's at most its stack size | Air, or a number nothing uses: the mod still loads, but that recipe is left out and the game logs a warning. A missing or odd count becomes 1 |
| An ore's `block` | Must be a block; an item is an error | Not checked |
| A recipe with both `inputs` and `pattern` | Shaped: `inputs` is not used | Shapeless: `pattern` is ignored |
| `full` on a block that is not a slab | An error | Ignored |
| `armor` on an item | Makes armor; checked | Ignored: the item stays a plain item |

Everything else new in 1.3 (shaped recipes, smelting, fuels, slabs, stairs, hoes, crops, achievements and the new calls) works the same whichever API a mod declares, and is checked the same way. The one exception is in the table: a recipe written before 1.3 is only shaped if it has no `inputs`. But only declare a lower API if the mod also runs without them on older games: see [versions.md](versions.md).

## Differences in game 2.5

These behave differently in 2.5 even though the API calls are the same. A mod that runs on several versions should cope with both.

- **Biomes.** `api.world.biome` can return 31 keys instead of 9. The first nine are unchanged. There are also three underground biomes, read with `api.world.underBiome` *(1.3)*.
- **Crafting grid.** Recipes are laid out in a grid. Every recipe from before 1.3 is shapeless. A shapeless recipe of more than four items needs a crafting table; one of more than nine is made from the recipe book, at a table. When two recipes take the same items, the grid makes the first and the book can make either ([details](#recipes)). A mod recipe that shares its layout with an earlier recipe can only be made from the recipe book; give it a layout of its own.
- **`craft` and `smelt`** fire when the player takes the result, once the items have reached the cursor or the inventory.
- **Buckets.** Pouring a bucket sends `blockPlaced` with the fluid's id. Scooping sends `bucketFilled`. Fluids never send `blockBroken`.
- **Blocks with several forms.** A furnace, chest, door, trapdoor or ladder is several blocks, one per facing or state, each with its own id and name. For the first form (the one you hold), `api.world.nameOf` gives `FURNACE_N`, `CHEST_N`, `OAK_DOOR_LNLC`, `OAK_TRAPDOOR_BNC` or `LADDER_N`, not `FURNACE` and so on. `api.id('FURNACE')` and `api.id('OAK_DOOR')` still work: they give that same first form's id, which is also the one in your hand. To spot every form, compare `api.blocks.info(id).name` (all forms share the name, such as "Furnace"), not the id.
- **Doors** are two blocks: the lower half (`OAK_DOOR_LNLC`) and the upper half above it (`OAK_DOOR_UNLC`). If `setBlock` places one half alone, or two halves of different doors, that half is removed at the next block update beside it. Place both halves.
- **Light.** Ladders and open doors and trapdoors let light through. Closed doors and closed trapdoors let light through in game 2.5.0 and 2.5.1, and block it from 2.5.2. `api.world.light` reads 0 inside a closed door's or trapdoor's cell from 2.5.2, as it does inside a slab or stairs.
- **Room.** About 41,000 mod blocks and about 3,000 mod textures fit, a little fewer than in 2.4.
- **Achievements.** Mod armor, mod crops and mod seeds do not count towards the game's own achievements. Achievements, the game's and mods', are only earned in Survival. In Custom and Flat worlds some of the game's achievements cannot be earned.
- **Creatures.** The API gives no access to creatures. `window.game` is not part of the API and can change in any version; a creature killed through it counts as the player's kill.
- **Names are text.** Mod, block, item and achievement names are always shown as plain text, never as markup: `<b>Ruby</b>` shows those characters as they are.

## Vanilla names

These names are the same in every game version from 2.2 to 2.4. 2.4 added the wall torches.

**Blocks:** AIR, GRASS, DIRT, STONE, SAND, WATER, LOG, LEAVES, PLANKS, COBBLE, GLASS, SNOW, BRICK, ORE (skyglass ore), BEDROCK, CACTUS, LAMP, GRAVEL, COAL_ORE, BIRCH_LOG, BIRCH_LEAVES, PINE_LOG, PINE_LEAVES, RED_SAND, CLAY_ORANGE, CLAY_CREAM, CLAY_BROWN, ICE, SNOW_BLOCK, TALL_GRASS, FLOWER_RED, FLOWER_YELLOW, DEAD_BUSH, TORCH, and in game 2.4+ only WALL_TORCH_E, WALL_TORCH_W, WALL_TORCH_S, WALL_TORCH_N (a torch on the side of a block; they drop TORCH)

**Items:** STICK, COAL, SHARD (skyglass shard), APPLE, MEAT_RAW, MEAT_COOKED, ESSENCE (gloom essence), PICK_WOOD, PICK_STONE, PICK_SKY, AXE_WOOD, AXE_STONE, AXE_SKY, SHOVEL_WOOD, SHOVEL_STONE, SHOVEL_SKY, SWORD_WOOD, SWORD_STONE, SWORD_SKY

Game 2.5 keeps all of these and adds hundreds more (metals, woods, stones, doors, buckets and so on). The full list is in [`lib/vanilla-names.json`](../lib/vanilla-names.json); `bhmod validate` checks names against it. Use a 2.5 name only in a mod that declares 1.3, or check `api.apiVersion` first.

## Uninstalling mods

If a mod is removed, its blocks already placed in a world become air when those chunks load, and its items in inventories disappear. Back up a world before removing mods it depends on.

From game 2.5.1, what a missing mod's storage and furnace blocks hold, and their memory, is kept in the save and comes back with the mod.

# Mod API 1.0

Available in game **2.2.0+**. A mod adds things with `content.json`, with code in `main.js`, or with both. Everything below can be done from either, except events, which need code.

## Names and ids

- Things a mod adds are named `<mod id>:<key>`. Keys use `a-z`, `0-9` and `_`.
- Vanilla things use their plain names (any case): see [Vanilla names](#vanilla-names).
- The game gives each block and item a numeric id. Ids are remembered per installation, so worlds keep working when you add or remove other mods. Never hard-code numbers; use names, or `api.id(name)` in code.
- Limits: 192 mod blocks and 144 mod textures per session. Items have no practical limit.

## Textures

A texture is either:

- a colour, `"#rrggbb"`: a flat colour with light noise, good for prototyping, or
- a path to a **32×32 PNG** inside the mod, e.g. `"textures/ruby_ore.png"`. Other sizes are scaled to 32×32 without smoothing. For items, use transparency around the shape.

## content.json

```json
{
  "blocks":  { "<key>": { …block… } },
  "items":   { "<key>": { …item… } },
  "recipes": [ { "output": ["<name>", count], "inputs": [["<name>", count], …] } ],
  "ores":    [ { "block": "<name>", "veinsPerChunk": 3, "minY": 4, "maxY": 40, "size": 4 } ]
}
```

Schema: [`schemas/content.schema.json`](../schemas/content.schema.json).

### Blocks

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | key | Display name |
| `texture` | magenta | One texture for all faces |
| `textures` | | `{ all, top, side, bottom }`: per face (missing faces fall back to `all`; `bottom` falls back to `top`) |
| `shape` | `cube` | `cube`, or `cross` for plants (not solid; needs grass, dirt or sand below) |
| `hardness` | `1` | Mining time factor (stone is 1.5; `-1` = unbreakable) |
| `tool` | none | `pickaxe`, `axe`, `shovel` or `sword`: mines faster with it |
| `tier` | `0` | Tool tier needed for drops: 1 wood, 2 stone, 3 skyglass |
| `light` | `0` | Light emitted, 0–15 (torch 14, sun lamp 15) |
| `transparent` | `false` | See-through (like glass or leaves); lets light through |
| `solid` | `true` (cube) | Whether you collide with it |
| `gravity` | `false` | Falls like sand |
| `sound` | `stone` | `stone`, `dirt`, `grass`, `sand`, `wood`, `glass` or `snow` |
| `drops` | itself | `null` (nothing), a name, or `[[name, count], …]` |
| `creative` | `true` | Show in the creative palette |

### Items

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | key | Display name |
| `texture` | magenta | Sprite |
| `stack` | `64` | Max stack size (tools are always 1) |
| `food` | | Hunger restored; makes the item edible |
| `saturation` | `food × 0.6` | Saturation restored |
| `tool` | | `{ type, tier, speed, durability, damage }`: `type` is `pickaxe`/`axe`/`shovel`/`sword`. Vanilla wood/stone/skyglass speeds are 2/4/8 and durabilities 60/132/600 |
| `creative` | `true` | Show in the creative palette |

### Recipes

```json
{ "output": ["ruby_rush:ruby_pickaxe", 1], "inputs": [["ruby_rush:ruby", 3], ["STICK", 2]] }
```

An input may list alternatives: `[["LOG", "BIRCH_LOG", "PINE_LOG"], 1]` accepts any of them. Recipes appear in the crafting book like vanilla ones (no grid).

### Ores

Veins are placed in stone when chunks generate, after the vanilla ores.

| Field | Default | Meaning |
| --- | --- | --- |
| `block` | | The ore block |
| `veinsPerChunk` | `4` | 0–64 (coal is 16, skyglass 4) |
| `minY` / `maxY` | `4` / `64` | Height range; every ore block stays inside it (sea level is 48; the world is 128 tall) |
| `size` | `5` | Blocks per vein, 1–32 |

Ores only appear in chunks generated after the mod is installed.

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

The module is loaded with `import()` from the mod's folder, so it can import its own other files with relative paths. `init` may be `async`. It runs **before** the world loads. If `init` throws, that mod is marked as failed, everything it had registered is removed again, and the others still load.

### `api`

| Member | Description |
| --- | --- |
| `api.apiVersion` | `"1.0.0"` |
| `api.mod` | `{ id, name, version }` of your mod |
| `api.host` | `{ playerName, gameVersion }` when started by the launcher, else `null` |
| `api.log(...)`, `api.warn(...)` | Console output, prefixed with your mod id |
| `api.resolveUrl(path)` | URL of a file in your mod (for `fetch` or `new Image()`) |
| `api.id(name)` | Numeric id for `"STONE"`, `"COAL"` or `"mod:key"` |
| `api.vanilla.blocks`, `api.vanilla.items` | Vanilla name → id tables |
| `api.blocks.register(key, def)` | Same fields as content.json blocks; returns the id |
| `api.items.register(key, def)` | Same fields as content.json items; returns the id |
| `api.recipes.add(recipe)` | Same shape as content.json recipes |
| `api.worldgen.addOre(ore)` | Same shape as content.json ores |
| `api.events.on(event, fn)` | Subscribe to a game event (below) |

Names that point to things registered later in the same mod (for example a block that drops an item defined further down) are resolved after `init` finishes, so order within a mod doesn't matter. Things from *other* mods must come from a dependency, which loads first.

### Events

| Event | Payload | When |
| --- | --- | --- |
| `ready` | `{}` | The world has loaded and the menu's Play button is enabled |
| `tick` | `{ dt }` | Every frame while playing (not paused); `dt` in seconds |
| `blockBroken` | `{ x, y, z, id }` | The player broke a block |
| `blockPlaced` | `{ x, y, z, id }` | The player placed a block |

A handler that throws is disabled, and an error is logged.

## Vanilla names

**Blocks:** GRASS, DIRT, STONE, SAND, WATER, LOG, LEAVES, PLANKS, COBBLE, GLASS, SNOW, BRICK, ORE (skyglass ore), BEDROCK, CACTUS, LAMP, GRAVEL, COAL_ORE, BIRCH_LOG, BIRCH_LEAVES, PINE_LOG, PINE_LEAVES, RED_SAND, CLAY_ORANGE, CLAY_CREAM, CLAY_BROWN, ICE, SNOW_BLOCK, TALL_GRASS, FLOWER_RED, FLOWER_YELLOW, DEAD_BUSH, TORCH

**Items:** STICK, COAL, SHARD (skyglass shard), APPLE, MEAT_RAW, MEAT_COOKED, ESSENCE (gloom essence), PICK_WOOD, PICK_STONE, PICK_SKY, AXE_WOOD, AXE_STONE, AXE_SKY, SHOVEL_WOOD, SHOVEL_STONE, SHOVEL_SKY, SWORD_WOOD, SWORD_STONE, SWORD_SKY

## Uninstalling mods

If a mod is removed, its blocks already placed in a world become air when those chunks load, and its items in inventories disappear. Back up a world before removing mods it depends on.

# Mod API 1.2

Mod API 1.0 is available in game **2.2.0+**. Version 1.1, in game **2.3.0+**, adds the running world and player, item use, chunk generation, UI, per-world storage and lookups ([below](#mod-api-11-the-running-game)). A mod that uses 1.1 should declare `"modApi": "^1.1.0"` and `"gameVersions": ">=2.3.0"`. Version 1.2, in game **2.4.0+**, raises the limits on blocks, items and textures and adds `api.isBlock(id)` ([below](#mod-api-12-more-room)). A mod adds things with `content.json`, with code in `main.js`, or with both. Everything below can be done from either, except events, which need code.

| Game | Mod API | Declare |
| --- | --- | --- |
| 2.2 | 1.0 | `"modApi": "^1.0.0"`, `"gameVersions": ">=2.2.0"` |
| 2.3 | 1.1 | `"modApi": "^1.1.0"`, `"gameVersions": ">=2.3.0"` |
| 2.4 | 1.2 | `"modApi": "^1.2.0"`, `"gameVersions": ">=2.4.0"` |

Making a mod for an older game, or one mod that runs on all of them: see [Making mods for older game versions](versions.md).

## Names and ids

- Things a mod adds are named `<mod id>:<key>`. Keys use `a-z`, `0-9` and `_`.
- Vanilla things use their plain names (any case): see [Vanilla names](#vanilla-names).
- The game gives each block and item a numeric id. Ids are remembered per installation, so worlds keep working when you add or remove other mods. Never hard-code numbers; use names, or `api.id(name)` in code.
- Limits, in game 2.4.0+: about 49,000 mod blocks and about 4,000 mod textures per session; items have no practical limit. (Game 2.2–2.3: 192 mod blocks and 144 mod textures.)
- Block ids are 0–255 and 16384–65535; every other id is an item. To tell them apart in code, use `api.isBlock(id)` (1.2), not `id < 256`.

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
| `api.apiVersion` | `"1.2.0"` (`"1.1.0"` in game 2.3, `"1.0.0"` in game 2.2) |
| `api.mod` | `{ id, name, version }` of your mod |
| `api.host` | `{ playerName, gameVersion }` when started by the launcher, else `null` |
| `api.log(...)`, `api.warn(...)` | Console output, prefixed with your mod id |
| `api.resolveUrl(path)` | URL of a file in your mod (for `fetch` or `new Image()`) |
| `api.id(name)` | Numeric id for `"STONE"`, `"COAL"` or `"mod:key"` |
| `api.isBlock(id)` | `true` if a numeric id is a block, `false` for an item (1.2) |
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
| `useItem` *(1.1)* | `{ item, count, hit, preventDefault }` | The player pressed right-click. `item` is the held id or `null`; `hit` is `{ x, y, z, id, normal }` for the block looked at, or `null`. Call `preventDefault()` to stop the normal place/eat for this click |
| `chunkGenerated` *(1.1)* | see [World generation](#world-generation-11) | A new chunk is being decorated |

A handler that throws is disabled, and an error is logged.

## Mod API 1.1: the running game

These need a loaded world: call them from `ready` or any later event. Before that they throw an error saying so. Positions are block coordinates (decimals are rounded down). Anywhere a block or item is wanted you can pass a number, a vanilla name or `"mod:key"`.

### `api.world`

| Member | Description |
| --- | --- |
| `getBlock(x, y, z)` | Block id (0 = air; also 0 in chunks that are not loaded) |
| `isLoaded(x, z)` | Whether the chunk holding this column is loaded |
| `setBlock(x, y, z, block)` | Set a block; saved with the world. Returns `true` if it changed |
| `breakBlock(x, y, z, { drops = true })` | Break like the player: particles, sound and drops |
| `dropItem(x, y, z, item, count)` | Drop an item stack into the world |
| `topY(x, z)` | Height of the highest solid block |
| `biome(x, z)` | `ocean`, `plains`, `forest`, `birch_forest`, `taiga`, `tundra`, `desert`, `badlands` or `mountains` |
| `light(x, y, z)` | Light level 0–15 |
| `getTime()`, `setTime(t)`, `isNight()` | Time of day 0–1: 0 sunrise (6:00), 0.25 noon, 0.5 sunset, 0.75 midnight |
| `seed` | The world seed |
| `nameOf(id)` | `"STONE"`, `"mod:key"` or `null` |

### `api.player`

| Member | Description |
| --- | --- |
| `position()`, `eye()`, `look()` | Feet position, eye position, unit look vector |
| `teleport(x, y, z)` | Move the player (feet position); velocity and fall damage are reset |
| `raycast(reach = 5)` | Block looked at within `reach` (max 64): `{ x, y, z, id, normal }` or `null` |
| `stats()` | `{ health, hunger, saturation, air, mode, onGround, sneaking, velocity }` |
| `heal(n)`, `feed(food, saturation)`, `damage(n)` | Change health and hunger |
| `heldItem()` | `{ id, count, slot }` of the selected hotbar stack, or `null` |
| `count(item)` | How many the player carries |
| `give(item, n)` | Add to the inventory; what doesn't fit is dropped |
| `take(item, n)` | Remove if the player has enough; returns `true` if taken (always in creative) |
| `wearTool(n)` | Wear the held tool by `n` uses (survival only) |

### `api.blocks` and `api.items` lookups

| Member | Description |
| --- | --- |
| `api.blocks.info(block)` | `{ id, key, name, shape, hardness, tool, tier, light, solid, transparent, color }` (`color` is the average `[r, g, b]` of its top texture) |
| `api.blocks.drops(block)` | `[[id, count], ...]` it drops when mined |
| `api.items.info(item)` | `{ id, key, name, stack, food, tool, isBlock }`; `tool` is `{ type, tier, speed, durability, damage }` or `null` |

### `api.ui` and `api.storage`

| Member | Description |
| --- | --- |
| `api.ui.toast(text)` | Short message above the hotbar |
| `api.ui.sound(name, [x, y, z]?)` | `place`, `break`, `swing`, `hit`, `eat`, `burp`, `splash`, `thunder` or `hurt` |
| `api.storage.get(key, fallback)`, `api.storage.set(key, value)` | Small JSON values kept per world and per mod (in local storage) |

### World generation (1.1)

`chunkGenerated` fires once for each new chunk, after trees and plants, before it is lit. Its payload is limited to that chunk:

| Member | Description |
| --- | --- |
| `cx`, `cz`, `x0`, `z0` | Chunk coordinates and its first block's world x/z |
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
  api.events.on('useItem', (e) => {
    if (e.item !== SCROLL) return;
    e.preventDefault();
    const home = api.storage.get('home');
    if (api.player.stats().sneaking || !home) {
      api.storage.set('home', api.player.position());
      api.ui.toast('Home set');
    } else if (api.player.take(SCROLL, 1)) {
      api.player.teleport(...home);
    }
  });
}
```

For bigger examples, see the 16 mods in [Blockhaven-Mods](https://github.com/Will-Is-Awesome/Blockhaven-Mods).

## Mod API 1.2: more room

Game 2.4.0 stores each block in a world in 16 bits instead of 8, and has a much larger texture atlas:

| | Game 2.2–2.3 | Game 2.4+ |
| --- | --- | --- |
| Mod blocks | 192 (ids 64–255) | about 49,000 (ids 64–255, then 16384–65535) |
| Mod items | ids 1024–65535 | ids 1024–16383, then 65536 and up |
| Mod textures | 144 | about 4,000 (the atlas has 4,096 tiles) |

- Nothing changes for mods that use names. Existing ids keep their meaning, so worlds and saved inventories carry over.
- Code that checked `id < 256` to spot a block should use `api.isBlock(id)`.
- To use `api.isBlock`, declare `"modApi": "^1.2.0"` and `"gameVersions": ">=2.4.0"`. Mods asking for `^1.0.0` or `^1.1.0` still load in 2.4.

## Vanilla names

These names are the same in every game version; the only addition so far is the wall torches in 2.4.

**Blocks:** GRASS, DIRT, STONE, SAND, WATER, LOG, LEAVES, PLANKS, COBBLE, GLASS, SNOW, BRICK, ORE (skyglass ore), BEDROCK, CACTUS, LAMP, GRAVEL, COAL_ORE, BIRCH_LOG, BIRCH_LEAVES, PINE_LOG, PINE_LEAVES, RED_SAND, CLAY_ORANGE, CLAY_CREAM, CLAY_BROWN, ICE, SNOW_BLOCK, TALL_GRASS, FLOWER_RED, FLOWER_YELLOW, DEAD_BUSH, TORCH, and in game 2.4+ only WALL_TORCH_E, WALL_TORCH_W, WALL_TORCH_S, WALL_TORCH_N (a torch on the side of a block; they drop TORCH)

**Items:** STICK, COAL, SHARD (skyglass shard), APPLE, MEAT_RAW, MEAT_COOKED, ESSENCE (gloom essence), PICK_WOOD, PICK_STONE, PICK_SKY, AXE_WOOD, AXE_STONE, AXE_SKY, SHOVEL_WOOD, SHOVEL_STONE, SHOVEL_SKY, SWORD_WOOD, SWORD_STONE, SWORD_SKY

## Uninstalling mods

If a mod is removed, its blocks already placed in a world become air when those chunks load, and its items in inventories disappear. Back up a world before removing mods it depends on.

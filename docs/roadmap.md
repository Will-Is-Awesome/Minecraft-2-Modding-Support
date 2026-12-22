# Modding roadmap

## Done (mod API 1.0, game 2.2.0, launcher 0.1.0)

- Mod format (`blockhaven.mod.json`, `.bhmod`), dependencies and incompatibilities
- Launcher: per-installation mods, enable/disable, compatibility checks, load order, safe mode
- Game: content.json blocks, items, food, tools, recipes and ore generation; JavaScript entrypoints; events; stable ids
- `bhmod` init / validate / pack, templates and schemas

## Done (mod API 1.1, game 2.3.0)

- World and player access (blocks, time, biome, light, teleport, health, inventory, held tool)
- `useItem` and `chunkGenerated` events; per-world mod storage; toasts and sounds
- Block and item lookups (`info`, `drops`)

## Done (mod API 1.2, game 2.4.0)

- 16-bit block storage: about 49,000 mod block ids (0–255 and 16384–65535 are blocks); item ids continue past 65535
- A 4,096-tile texture atlas (about 4,000 tiles for mods)
- `api.isBlock(id)`

## Done (mod API 1.3, game 2.5.0)

- Shaped recipes (`pattern` and `key`) beside the shapeless ones; furnace recipes and fuels
- Slabs and stairs, armor, hoes and crops from mods
- Mod achievements: register, grant and check, listed under Mods on the achievement screens
- Biome lookups (`api.biomes`), the underground biomes, the world's height and sea level
- `craft`, `smelt` and `bucketFilled` events; `chunkGenerated` gains `height` and `seaLevel`
- Clear load errors that name the mod, section and field; a failed mod is removed whole
- Mods written before 1.3 keep their tool tiers and ore heights in the taller world
- `bhmod validate` knows 1.3 and every vanilla name in 2.5

## Done (mod API 1.4, game 2.5.1)

- Pillars that lie along the side they are placed against; mod furnaces and storage blocks that use the game's Furnace and chest screens
- Block memory: a small value a mod keeps on one of its blocks, saved with the world
- `api.world.container` to read and change what chests, furnaces and mod storage hold
- Deep ore forms, wild crop forms, foods that leave a container (`returns`)
- A HUD panel per mod (`api.ui.panel`) and rebindable mod keys in Controls (`api.keys`)
- `api.player.armor()`, an `armorChanged` event, and armor that softens `damage(n, { cause })`
- `api.recipes.smeltResult` and `fuelTime`; `interactive`, `item` and `crop` in `api.blocks.info`
- `api.world.placeBlock` (as the player) and `breakBlock(..., { tool: 'held' })`; script changes can send `blockBroken` / `blockPlaced` with `by`; `useItem` has `defaultPrevented`
- What a missing mod's storage blocks hold is kept in the save until the mod is back

## Done (mod API 2.0, game 2.6.0)

- Multiplayer: a mod's script runs on a server side (the world's rules, every player) and a client side (a player's own game); `api.side` says which
- Player handles: events carry the `player` who caused them; `api.players` lists who is in the world; achievements, toasts and sounds per player
- `api.net`: messages between a mod's two sides
- `environment`: mods that run only on a server, or only in a player's game
- Servers send their block and item ids; a player joins only with the server's mods
- `api.storage` and block memory kept in the world, so they travel to a server
- Game 2.6 refuses mods made for 1.x, with the reason; `bhmod validate` warns about them

## Done (launcher 0.2.0)

- Modpacks: import a pack zip as an installation on a compatible game version, update it in place, remove it, or export an installation as a pack

## Next

- **A later mod API**: creature definitions and access to creatures, a player-damage event, custom sounds, tree hooks
- **In-game mod list** with details and error reasons
- **Mod browser** in the launcher: a mod index (a JSON file like the version manifest) with search, install and update
- **Hot reload** for folder mods while developing (`bhmod dev`)
- **Missing-mod placeholders** so removed mods don't erase placed blocks
- **Signing and checksums** for mods downloaded from an index
- Multiplayer: a server sending its mods to joining players, so they don't have to install them first

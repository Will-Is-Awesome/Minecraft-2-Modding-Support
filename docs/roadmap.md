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

## Next

- **Mod API 1.2**: creature (mob) definitions, a player-damage event, custom sounds, tree hooks, block entities (per-block data without storage bookkeeping)
- **Modpacks in the launcher**: install a pack zip from Blockhaven-Modpacks as a profile
- **In-game mod list** with details and error reasons
- **Mod browser** in the launcher: a mod index (a JSON file like the version manifest) with search, install and update
- **Hot reload** for folder mods while developing (`bhmod dev`)
- **Missing-mod placeholders** so removed mods don't erase placed blocks
- **Signing and checksums** for mods downloaded from an index
- Multiplayer: `environment` (client/server) and syncing mod lists

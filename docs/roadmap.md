# Modding roadmap

## Done (mod API 1.0, game 2.2.0, launcher 0.1.0)

- Mod format (`blockhaven.mod.json`, `.bhmod`), dependencies and incompatibilities
- Launcher: per-installation mods, enable/disable, compatibility checks, load order, safe mode
- Game: content.json blocks, items, food, tools, recipes and ore generation; JavaScript entrypoints; events; stable ids
- `bhmod` init / validate / pack, templates and schemas

## Next

- **Mod API 1.1**: custom item sprites with transparency from colours, sounds, biome and tree hooks, creature (mob) definitions, more events (player damage, item use, chunk generated)
- **In-game mod list** with details and error reasons
- **Mod browser** in the launcher: a mod index (a JSON file like the version manifest) with search, install and update
- **Hot reload** for folder mods while developing (`bhmod dev`)
- **Missing-mod placeholders** so removed mods don't erase placed blocks
- **Signing and checksums** for mods downloaded from an index
- Multiplayer: `environment` (client/server) and syncing mod lists

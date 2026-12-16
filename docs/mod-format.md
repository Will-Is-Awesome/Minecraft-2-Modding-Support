# Mod format

## Files

A mod is either:

- **a `.bhmod` file**: a zip with `blockhaven.mod.json` at its root (how mods are shared), or
- **a folder** containing `blockhaven.mod.json` (handy while developing).

Both go in an installation's `mods/` folder. The launcher moves disabled mods to `mods/.disabled/`.

```
my_mod/
  blockhaven.mod.json   required
  content.json          optional: blocks, items, recipes, ores
  main.js               optional: code
  textures/*.png        optional: 32x32 PNG textures
```

## blockhaven.mod.json

```json
{
  "schemaVersion": 1,
  "id": "ruby_rush",
  "name": "Ruby Rush",
  "version": "1.0.0",
  "description": "Ruby ore, rubies and ruby tools.",
  "authors": ["Your Name"],
  "license": "MIT",
  "homepage": "https://example.com",
  "gameVersions": ">=2.6.0",
  "modApi": "^2.0.0",
  "dependencies": { "some_library": "^2.0.0" },
  "optionalDependencies": { "nice_extras": ">=1.1.0" },
  "incompatibilities": { "old_rubies": "*" },
  "entrypoints": { "content": "content.json", "main": "main.js" }
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `schemaVersion` | yes | Always `1` for now |
| `id` | yes | 2–64 chars: `a-z`, `0-9`, `_`, starting with a letter. Never change it; worlds store things by `id:key`. Reserved: `blockhaven`, `core`, `minecraft2`, `launcher` |
| `name` | yes | Display name |
| `version` | yes | [Semantic version](https://semver.org) |
| `gameVersions` | recommended | semver range of game versions the mod works with |
| `modApi` | recommended | semver range of the mod API, e.g. `^2.0.0` |
| `dependencies` | no | `{ modId: range }`: must be installed and enabled; loaded first |
| `optionalDependencies` | no | Loaded first if present; a version outside the range is a warning |
| `incompatibilities` | no | `{ modId: range }`: the launcher refuses to start with these |
| `entrypoints` | no | Relative paths: `content` (JSON) and/or `main` (ES module) |
| `description`, `authors`, `license`, `homepage` | no | Shown in the launcher |
| `environment` | no | *(mod API 2.0, game 2.6)* Where the mod's script runs: `both` (default), `server` (only where the world is run; players joining don't need it) or `client` (only in a player's own game: screen, keys and panels; players may have it or not). A `client` or `server` mod can't add content. See [Mods on servers](api.md#mods-on-servers-20) |

The JSON Schema is in [`schemas/blockhaven.mod.schema.json`](../schemas/blockhaven.mod.schema.json). Add `"$schema": "<path>/blockhaven.mod.schema.json"` for editor autocomplete.

## What the launcher checks before Play

For the installation's game version, the launcher reports:

- invalid or unreadable manifests
- the same mod installed twice
- `gameVersions` / `modApi` not matching the game
- missing or wrong-version dependencies, and circular dependencies
- incompatible mods both enabled

Errors stop the launch with three choices: fix them, **Play without mods** (safe mode), or **Play anyway** (loads only the mods without errors). Warnings don't block.

## Load order

Dependencies (and optional dependencies that are present) load before the mods that need them. Otherwise mods load in alphabetical order of id. The launcher's Mods page shows the order.

## How the game receives mods

The launcher unpacks `.bhmod` files into `<game dir>/.launcher/mod-cache/` and writes `<game dir>/.launcher/mods.json`:

```json
{
  "schemaVersion": 1,
  "gameVersion": "2.2.0",
  "modApi": "1.0.0",
  "mods": [
    { "id": "ruby_rush", "name": "Ruby Rush", "version": "1.0.0", "path": "/…/mod-cache/ruby_rush-1a2b3c", "kind": "archive", "entrypoints": { "content": "content.json", "main": "main.js" } }
  ]
}
```

It then starts the game with `--mods-manifest <that file>`. The game serves each mod's folder at `app://game/__mods/<id>/` and loads the mods in the order listed.

## Versioning

- **Mod API** (`modApi`): the game's `MOD_API_VERSION`. A minor bump (1.0 → 1.1) only adds features. A major bump breaks mods: 2.0 (game 2.6, multiplayer) split scripts into a server side and a client side, and game 2.6 refuses 1.x mods ([moving a mod to 2.0](moving-to-2.0.md)). Use `^2.0.0` for game 2.6 and later; for players on game 2.5, keep a 1.x version of your mod. Which game version has which mod API, and how to target older ones: [versions.md](versions.md).
- **Your mod**: bump the minor or patch version for compatible changes and the major version when you remove or rename things. Other mods may depend on yours.

## Trust

Scripted mods run JavaScript inside the game with the same access as the game itself. That is not your files or your computer: the game runs in a sandboxed window. Still, only install mods from people you trust.

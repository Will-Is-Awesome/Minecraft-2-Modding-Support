# Block Haven Modding Support

Everything needed to make mods for **Minecraft 2 "Block Haven"**: the mod format, the mod API reference, templates, JSON schemas and the `bhmod` command-line tool.

How the pieces fit together:

| Piece | Repo | Role |
| --- | --- | --- |
| Game | `Minecraft-2` | Loads mods at startup (`src/modding.js`) and provides the mod API |
| Launcher | `Minecraft-2-Launcher` | Installs mods per installation, checks compatibility and dependencies, and decides load order |
| This repo | `Minecraft-2-Modding-Support` | Spec, docs, templates and tools for mod authors |

Mods work in game **2.2.0 and later** (mod API **1.0**). Game **2.3.0** adds mod API **1.1** (world, player, item use and world generation). Game **2.4.0** adds mod API **1.2** (room for about 49,000 mod blocks and 4,000 textures, and `api.isBlock`). Game **2.5.0** adds mod API **1.3** (shaped recipes, smelting, fuels, slabs, stairs, armor, hoes, crops, achievements and biome lookups). Game **2.5.1** adds mod API **1.4** (pillars, mod furnaces and storage blocks, block memory, a HUD panel and mod keys, and more). You can make mods for any of these versions: see [Making mods for older game versions](docs/versions.md).

## Quick start

```bash
npm install
node bin/bhmod.js init my_mod                            # a content-only mod (JSON, no code)
node bin/bhmod.js init my_mod --template scripted-mod    # content plus a JavaScript entrypoint
node bin/bhmod.js validate my_mod
node bin/bhmod.js pack my_mod                            # -> my_mod/dist/my_mod-0.1.0.bhmod
```

Install the `.bhmod` in the launcher (**Mods → + Add mods**). While developing, you can also copy the mod *folder* into an installation's `mods` folder (**Mods → Open mods folder**). Changes then take effect the next time you press Play, with no packing needed.

## Docs

- [docs/getting-started.md](docs/getting-started.md): your first mod, step by step
- [docs/mod-format.md](docs/mod-format.md): `blockhaven.mod.json`, `.bhmod` files, dependencies and versioning
- [docs/api.md](docs/api.md): `content.json` and the JavaScript mod API (blocks, items, recipes, smelting, ores, crops, achievements, events)
- [docs/roadmap.md](docs/roadmap.md): what's planned next

## Contents

```
bin/bhmod.js        CLI: init / validate / pack
lib/                validation and packing (manifest rules match the launcher's)
schemas/            JSON Schemas for blockhaven.mod.json and content.json (editor autocomplete)
templates/          content-mod (JSON only) and scripted-mod (JSON + JS + PNG textures)
examples/           small test mods covering every API feature, plus broken-on-purpose ones
scripts/            test-in-game.mjs: runs the examples in the real game via the launcher;
                    vanilla-names.mjs: rebuilds lib/vanilla-names.json from a game checkout
docs/               the format and API docs
```

Run the tests with `npm test`. To check the examples in the real game, run `npm run test:game` (see [examples/README.md](examples/README.md)).

Publish mods for the launcher's Browse page with `bhmod publish`: see [docs/content-index.md](docs/content-index.md).

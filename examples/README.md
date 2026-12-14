# Example and test mods

Small mods that together exercise the mod API. All of them are made for mod API 2.0 (game 2.6): `two_sided` shows the two sides talking, and `tinker_bench` is a 1.4 mod moved to 2.0 ([how](../docs/moving-to-2.0.md)). They are working examples to copy from, and the fixtures for `npm run test:game`, which needs a build of game 2.6.

| Mod | Kind | What it tests |
| --- | --- | --- |
| `glow_blocks` | content | Light (15), transparent block, per-face textures, gravity, `"drops": null`, unbreakable block hidden from creative |
| `snack_pack` | content | Food and saturation, stack size, plant (`cross` shape) with a drop list, recipe with alternative inputs |
| `gem_ores` | content + PNG | PNG block texture, PNG item with transparency, ore generation, tool tier needed for drops |
| `gem_tools` | content + PNG | Dependency on `gem_ores` (load order), tools, recipes using another mod's items |
| `hello_events` | script | Registering from code on both sides, `api.id`, optional dependency, async `init`, reading a mod file (client side), relative imports, events on each side with the `player` who caused them |
| `tinker_bench` | content + script | A storage block with a front and block memory (it counts how often it was opened, server side), a mod furnace with a lit front, a pillar, a food that gives back its bowl, a HUD panel that asks the server what a container holds, and a mod key that hides it (client side) |
| `two_sided` | content + script | Server side: a Steam Press that counts seconds in its block memory and every 10 turns the cobblestone on top into stone, keeps every press (and who placed it) in `api.storage`, and tells its owner by message. Client side: a panel with the stone made, and a key (P) that asks the server for the totals |
| `broken/crash_on_load` | script | Throws in `init`: the game skips it, undoes what it registered, and still loads the rest |
| `broken/missing_dependency` | content | Requires a mod that doesn't exist: the launcher blocks the launch |
| `broken/future_api` | content | Needs mod API 3.x: the launcher reports it as incompatible |

## Try them by hand

Copy any folder into an installation's mods folder (launcher: **Mods → Open mods folder**), or pack one first:

```bash
node bin/bhmod.js pack examples/gem_ores     # -> examples/gem_ores/dist/gem_ores-1.0.0.bhmod
```

`gem_tools` needs `gem_ores` installed too. Every example needs game 2.6 or newer. `tinker_bench`: look at a Tool Chest or a Clay Kiln to see the panel in the bottom-left corner, and press K to hide it. With `hello_events`, open the game's dev tools console and look at `window.helloEvents.server` and `.client` to see the events each side has recorded.

## Automated test in the real game

```bash
# in Minecraft-2:
npm run build:linux          # or build:win / build:mac
# here:
npm install
npm run test:game -- --launcher ../Minecraft-2-Launcher --game-zip ../Minecraft-2/dist/Blockhaven-linux-x64.zip
```

The test uses the launcher's own code to install the game and the mods (packed with `bhmod`) and checks the launcher's compatibility report. It then starts the game and checks every feature above. It also covers events during real play (including mining a block), safe mode, ids staying the same when mods are removed and re-added, and a save that holds an item from a removed mod. Add `--keep` to keep the work folder (it includes a screenshot). On Linux without a display, run it under `xvfb-run -a`.

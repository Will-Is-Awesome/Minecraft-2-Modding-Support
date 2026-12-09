# Example and test mods

Small mods that together exercise every part of mod API 1.0, and one (`tinker_bench`) for mod API 1.4. They are working examples to copy from. The 1.0 ones are the fixtures for `npm run test:game`, which runs game 2.2.0.

| Mod | Kind | What it tests |
| --- | --- | --- |
| `glow_blocks` | content | Light (15), transparent block, per-face textures, gravity, `"drops": null`, unbreakable block hidden from creative |
| `snack_pack` | content | Food and saturation, stack size, plant (`cross` shape) with a drop list, recipe with alternative inputs |
| `gem_ores` | content + PNG | PNG block texture, PNG item with transparency, ore generation, tool tier needed for drops |
| `gem_tools` | content + PNG | Dependency on `gem_ores` (load order), tools, recipes using another mod's items |
| `hello_events` | script | Registering from code, `api.id`, optional dependency, async `init`, reading a mod file, relative imports, all four events |
| `tinker_bench` | content + script, API 1.4 (game 2.5.1) | A storage block with a front and block memory (it counts how often it was opened), a mod furnace with a lit front, a pillar, a food that gives back its bowl, a HUD panel that reads containers, and a mod key that hides it |
| `broken/crash_on_load` | script | Throws in `init`: the game skips it, undoes what it registered, and still loads the rest |
| `broken/missing_dependency` | content | Requires a mod that doesn't exist: the launcher blocks the launch |
| `broken/future_api` | content | Needs mod API 2.x: the launcher reports it as incompatible |

## Try them by hand

Copy any folder into an installation's mods folder (launcher: **Mods → Open mods folder**), or pack one first:

```bash
node bin/bhmod.js pack examples/gem_ores     # -> examples/gem_ores/dist/gem_ores-1.0.0.bhmod
```

`gem_tools` needs `gem_ores` installed too. `tinker_bench` needs game 2.5.1 or newer: look at a Tool Chest or a Clay Kiln to see the panel in the bottom-left corner, and press J to hide it. With `hello_events`, open the game's dev tools console and look at `window.helloEvents` to see the events it has recorded.

## Automated test in the real game

```bash
# in Minecraft-2:
npm run build:linux          # or build:win / build:mac
# here:
npm install
npm run test:game -- --launcher ../Minecraft-2-Launcher --game-zip ../Minecraft-2/dist/Blockhaven-linux-x64.zip
```

The test uses the launcher's own code to install the game and the mods (packed with `bhmod`) and checks the launcher's compatibility report. It then starts the game and checks every feature above. It also covers events during real play (including mining a block), safe mode, ids staying the same when mods are removed and re-added, and a save that holds an item from a removed mod. Add `--keep` to keep the work folder (it includes a screenshot). On Linux without a display, run it under `xvfb-run -a`.

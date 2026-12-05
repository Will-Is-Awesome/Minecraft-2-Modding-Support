# Making mods for older game versions

Every main game version since 2.2 can run mods. You can make a mod for any of them, or one mod that works on all of them. This page shows what each version has and how to target it.

## Versions at a glance

| Game | Mod API | What it adds | Mod blocks / textures | Declare in `bhmod.json` |
| --- | --- | --- | --- | --- |
| **2.2** | **1.0** | Blocks, items, recipes, ores, textures; `api.id`; `ready`, `tick`, `blockBroken`, `blockPlaced` events | 192 / 144 | `"modApi": "^1.0.0"`, `"gameVersions": ">=2.2.0"` |
| **2.3** | **1.1** | `api.world`, `api.player`, `api.storage`, `api.ui`, `api.blocks.info` / `drops`, `api.items.info`; `useItem` and `chunkGenerated` events | 192 / 144 | `"modApi": "^1.1.0"`, `"gameVersions": ">=2.3.0"` |
| **2.4** | **1.2** | Room for many more blocks, items and textures; `api.isBlock` | about 49,000 / about 4,000 | `"modApi": "^1.2.0"`, `"gameVersions": ">=2.4.0"` |

Each mod API version only adds things, so a mod made for an older version also runs on every newer one. A mod made for 2.2 works in 2.2, 2.3 and 2.4.

The full reference is in [api.md](api.md). Sections that are newer than 1.0 say which version they need.

## Choosing what to declare

Declare the **oldest** mod API that has everything your mod uses, with the matching game version from the table:

- Only `content.json`, or code that uses just 1.0 features: `^1.0.0` and `>=2.2.0`. This reaches the most players.
- Uses anything from 1.1, like `api.world` or `useItem`: `^1.1.0` and `>=2.3.0`.
- Needs more than 192 blocks or 144 textures, or uses `api.isBlock`: `^1.2.0` and `>=2.4.0`.

The launcher won't load a mod on a game outside its ranges; it shows "Needs game version …" or "Needs mod API …" instead. Keep `modApi` and `gameVersions` in step: `"modApi": "^1.1.0"` with `"gameVersions": ">=2.2.0"` promises 2.2 something it can't run.

`bhmod validate` (and `bhmod pack`) warn when:

- the code uses something newer than the oldest mod API your `modApi` allows, and doesn't check for it first, or
- `gameVersions` allows a game older than `modApi` needs.

## One mod for several versions

To use a newer feature when it's there and still run on older games, check for it first. `bhmod validate` sees these checks and doesn't warn.

**API members**: check that they exist.

```js
export function init(api) {
  // api.isBlock is new in 1.2 (game 2.4). Before that, block ids were all below 256.
  const isBlock = typeof api.isBlock === 'function' ? api.isBlock : (id) => id < 256;

  api.events.on('blockBroken', ({ x, y, z, id }) => {
    // api.world is new in 1.1 (game 2.3).
    if (api.world) api.world.setBlock(x, y + 1, z, api.id('torch'));
  });
}
```

**Events**: on an older game, `api.events.on` accepts any name, and an event it doesn't have is simply never sent. Nothing breaks, but the feature quietly does nothing. If the mod should do something else instead, compare `api.apiVersion`:

```js
const [major, minor] = api.apiVersion.split('.').map(Number);
if (major > 1 || minor >= 1) {
  api.events.on('useItem', (e) => { /* … */ });
} else {
  api.log('Right-click abilities need game 2.3 or newer.');
}
```

**Limits**: a mod that adds more than 192 blocks or 144 textures needs 2.4. On 2.2 and 2.3, registering past the limit fails with an error ("No free blocks ids left" or "Too many mod textures").

## Differences in game 2.4

These behave differently in 2.4 even though the API calls are the same. A mod that works on several versions should cope with both.

- **Several worlds.** 2.4 keeps many saved worlds; 2.2 and 2.3 have one. `api.storage` is kept per world in every version, so a mod's data follows the world it was saved in.
- **Title screen.** In 2.4, the game opens on a title screen. Mods' `init` runs before it, while no world is loaded, and `ready` fires once the player picks a world. Don't use `api.world` or `api.player` before `ready`. Quitting to the title reloads the game, so `init` runs again for the next world. (In 2.2 and 2.3, a world loads straight away, but the same rule is the safe one.)
- **Wall torches.** 2.4 adds wall torches as four separate blocks (`WALL_TORCH_E`, `WALL_TORCH_W`, `WALL_TORCH_S`, `WALL_TORCH_N`). `blockBroken` and `blockPlaced` report them by their own ids, and they drop an ordinary torch. To treat every torch alike, check for all five ids. Look the wall torches up with `api.id('WALL_TORCH_E')` only when `api.apiVersion` is 1.2 or later.
- **Aiming.** In 2.4, aiming at a torch or a plant only hits its drawn shape; elsewhere it passes through to the block behind. This changes the `hit` in `useItem`.
- **Ids.** In 2.4, mod blocks past the first 192 get ids from 16384 up. Use `api.isBlock(id)` or the fallback above, not `id < 256`.

## Testing on an older version

1. In the launcher, open **Versions** and install the older game, e.g. 2.3.1.
2. Make an installation that uses that version.
3. Run `bhmod pack` and add the built mod to that installation (or copy it into the installation's `mods` folder).
4. Play, and check the title screen or the log for errors.

The launcher lists game **2.3.0 and later**. Game 2.2.0 came before the launcher's version list, so it can't be installed from there. A mod declared for `^1.0.0` / `>=2.2.0` that runs on 2.3 uses only 1.0 features and will also run on 2.2.

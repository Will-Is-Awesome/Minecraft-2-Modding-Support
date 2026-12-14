# Making mods for older game versions

Every main game version since 2.2 can run mods. You can make a mod for any of them, or one mod that works on all of them. This page shows what each version has and how to target it.

## Versions at a glance

| Game | Mod API | What it adds | Mod blocks / textures | Declare in `blockhaven.mod.json` |
| --- | --- | --- | --- | --- |
| **2.2** | **1.0** | Blocks, items, recipes, ores, textures; `api.id`; `ready`, `tick`, `blockBroken`, `blockPlaced` events | 192 / 144 | `"modApi": "^1.0.0"`, `"gameVersions": ">=2.2.0"` |
| **2.3** | **1.1** | `api.world`, `api.player`, `api.storage`, `api.ui`, `api.blocks.info` / `drops`, `api.items.info`; `useItem` and `chunkGenerated` events | 192 / 144 | `"modApi": "^1.1.0"`, `"gameVersions": ">=2.3.0"` |
| **2.4** | **1.2** | Room for many more blocks, items and textures; `api.isBlock` | about 49,000 / about 4,000 | `"modApi": "^1.2.0"`, `"gameVersions": ">=2.4.0"` |
| **2.5** | **1.3** | Shaped recipes, smelting and fuels; slabs, stairs, armor, hoes and crops; achievements; `api.biomes`, `api.world.height`, `seaLevel` and `underBiome`; `craft`, `smelt` and `bucketFilled` events; the 2.5 vanilla names | about 41,000 / about 3,000 | `"modApi": "^1.3.0"`, `"gameVersions": ">=2.5.0"` |
| **2.5.1** | **1.4** | Pillars, mod furnaces and storage blocks, block memory, containers, deep ores, wild crops, foods that leave a container; a HUD panel and mod keys; `api.player.armor()` and `armorChanged`; smelting, fuel and crop lookups; `placeBlock` and breaking with the held tool; script events with `by` | about 41,000 / about 3,000 | `"modApi": "^1.4.0"`, `"gameVersions": ">=2.5.1"` |
| **2.6** | **2.0** | Multiplayer. Every 1.4 feature, with each member on the server side, the client side or both; `api.side`, `api.players` (player handles), `api.net` (messages between the sides); `player` in events; `playerJoined` and `playerLeft`; `environment`; mod data kept in the world | about 41,000 / about 3,000 | `"modApi": "^2.0.0"`, `"gameVersions": ">=2.6.0"` |

Snapshots of game 2.5 have mod API 1.3 from **2.5.0-snapshot.7**. A range like `>=2.5.0` leaves snapshots out; to allow them too, write `"gameVersions": ">=2.5.0-snapshot.7"`.

Up to 1.4, each mod API version only adds things, so a mod made for an older 1.x version also runs on every newer 2.x game up to 2.5. A mod made for 2.2 works in 2.2, 2.3, 2.4 and 2.5.

**Mod API 2.0 is a break.** Game 2.6 runs a mod's script on two sides for multiplayer and refuses every mod made for 1.x, with the reason, so a 1.x mod never half-works. A 2.0 mod does not run on game 2.5 or older. To serve both, publish two versions of your mod: a 1.x one for game 2.5 (`"gameVersions": ">=2.5.1 <2.6.0"` for example) and a 2.x one for 2.6. The launcher picks the version that fits each player's game. How to move a mod over: [Moving to mod API 2.0](moving-to-2.0.md). Mod API 1.4 is the first that arrives in a patch version (2.5.1), so for it the patch number matters: a 1.4 mod does not run on 2.5.0. Game 2.5 reads a mod written before 1.3 with that version's meanings for tool tiers and ore heights: see [What declaring 1.3 changes](api.md#what-declaring-13-changes).

The full reference is in [api.md](api.md). Sections that are newer than 1.0 say which version they need.

## Choosing what to declare

For game 2.6 and later, declare `"modApi": "^2.0.0"` and `"gameVersions": ">=2.6.0"`. For a version of your mod meant for game 2.5 and older, declare the **oldest** mod API that has everything your mod uses, with the matching game version from the table:

- Only `content.json`, or code that uses just 1.0 features: `^1.0.0` and `>=2.2.0`. This reaches the most players.
- Uses anything from 1.1, like `api.world` or `useItem`: `^1.1.0` and `>=2.3.0`.
- Needs more than 192 blocks or 144 textures, or uses `api.isBlock`: `^1.2.0` and `>=2.4.0`.
- Uses anything from 1.3: shaped recipes, `smelting`, `fuels`, slabs, stairs, armor, hoes, `crops`, `achievements`, the new calls and events, or a vanilla name that is new in 2.5 (like `IRON_INGOT` or `OAK_DOOR`): `"modApi": "^1.3.0"` and `"gameVersions": ">=2.5.0"`.

- Uses anything from 1.4: `pillar`, `furnace`, `storage`, `interactive`, `returns`, an ore's `deep`, a crop's `wild`, or the 1.4 calls and events: `"modApi": "^1.4.0"` and `"gameVersions": ">=2.5.1"`.

Declaring 1.3 also changes how the game reads tool tiers and ore heights, so check those when you raise an older mod to 1.3 ([details](api.md#what-declaring-13-changes)).

The launcher won't load a mod on a game outside its ranges; it shows "Needs game version …" or "Needs mod API …" instead. Keep `modApi` and `gameVersions` in step: `"modApi": "^1.1.0"` with `"gameVersions": ">=2.2.0"` promises 2.2 something it can't run.

`bhmod validate` (and `bhmod pack`) warn when:

- the code uses something newer than the oldest mod API your `modApi` allows, and doesn't check for it first,
- `content.json` uses something from 1.3 (a section, a field or a 2.5 vanilla name) while `modApi` allows an older API; the warning ends "needs mod API 1.3 (game 2.5.0+); see docs/versions.md". The same for a 1.4 field: "needs mod API 1.4 (game 2.5.1+)", or
- `gameVersions` allows a game older than `modApi` needs.

A name that is in no game version's list is an error.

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

**1.3 members**: the same checks work for everything new in 1.3.

```js
// A mod that declares "^1.1.0" (it uses api.world) and still uses 1.3 when it can.
export default function init(api) {
  api.items.register('pearl', { name: 'Pearl', texture: '#f4f0fa' });
  // New in 1.3 (game 2.5): crops, smelting, achievements and the world's height.
  if (api.crops) {
    api.items.register('reed_seed', { name: 'Reed Seeds', texture: '#3f6a3a' });
    api.crops.register('reed', { name: 'Reed', stages: ['#2f5a2c', '#8aa858'], seed: 'my_mod:reed_seed', drops: [['my_mod:reed_seed', 1, 2]] });
  }
  if (typeof api.recipes.addSmelting === 'function') api.recipes.addSmelting({ input: 'GRAVEL', output: 'my_mod:pearl' });
  if (api.achievements) api.achievements.register('first_pearl', { name: 'First Pearl', hint: 'Smelt a Pearl.' });
  const height = typeof api.world.height === 'number' ? api.world.height : 128; // 128 before 2.5
}
```

The `craft`, `smelt` and `bucketFilled` events are simply never sent on an older game. To do something else there, compare `api.apiVersion` as above (`minor >= 3`).

**content.json can't check first.** On a game older than 2.5, a mod whose `content.json` uses `"shape": "slab"` or `"stairs"`, a hoe, a recipe with a `pattern` and no `inputs`, an output that is a bare name instead of `[name, count]`, or a vanilla name new in 2.5 fails to load. The `smelting`, `fuels`, `crops` and `achievements` sections are skipped without a word, and `armor` is ignored. So put these in `content.json` only when the mod declares 1.3; otherwise add them from code, behind a check.

Shaped recipes are an exception: there is no way to test for them, because `api.recipes.add` exists in every version. Add a shaped recipe only when `api.apiVersion` is 1.3 or later, or when `api.recipes.addSmelting` exists (both arrived in 1.3).

**1.4 in content.json.** A mod that declares less than 1.4 gets what game 2.5.0 gave it, even on 2.5.1: `furnace`, `storage`, `interactive`, `returns`, `deep` and `wild` are ignored, and `"shape": "pillar"` fails to load. So put these in `content.json` only when the mod declares 1.4. In code, check before using a 1.4 call, e.g. `if (api.keys) …` or `if (typeof api.world.placeBlock === 'function') …`.

**Limits**: a mod that adds more than 192 blocks or 144 textures needs 2.4. On 2.2 and 2.3, registering past the limit fails with an error ("No free blocks ids left" or "Too many mod textures").

## Differences in game 2.5

Game 2.5 changes several things for every mod, whichever API it declares: more biomes, a crafting grid, buckets, doors and furnaces with several forms, and fewer free textures. They are listed in [api.md: Differences in game 2.5](api.md#differences-in-game-25). How 2.5 reads tool tiers and ore heights from mods written before 1.3 is in [What declaring 1.3 changes](api.md#what-declaring-13-changes).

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

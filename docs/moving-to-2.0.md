# Moving a mod to mod API 2.0

Game 2.6 brings multiplayer, and with it mod API 2.0. It refuses mods made for mod API 1.x and says why ("Made for mod API ^1.4.0; this game runs mods made for mod API 2.0"). This page takes a 1.4 mod to 2.0, step by step. The full reference is [api.md](api.md#mod-api-20-two-sides).

Keep your 1.x version published for players on game 2.5: the launcher gives each player the version that fits their game.

## 1. The manifest

```json
"gameVersions": ">=2.6.0",
"modApi": "^2.0.0",
```

Raise your mod's own version too (2.0.0 is a good choice, so players can tell the two apart). If your mod only shows things on the player's screen (a minimap, a HUD panel) and adds no content, add `"environment": "client"`; if it only changes the world's rules and adds no content, `"environment": "server"`. Otherwise leave `environment` out.

`content.json` needs no change.

## 2. Split the script by side

Your `init` now runs twice: once for the server side and once for the client side (in single-player, both in the same game). Leave registering where it is (it runs on both sides and they agree), and put everything else behind `api.side`:

```js
export default function init(api) {
  api.blocks.register('lamp', { name: 'Lamp', texture: '#f0d070', light: 12 }); // both sides

  if (api.side === 'server') {
    // events, world changes, containers, block memory, storage (but not chunkGenerated: see below)
  } else {
    // keys, the HUD panel, toasts and sounds for this player, reading what they look at
  }
}
```

Where each member goes:

| In 1.4 you used | In 2.0 |
| --- | --- |
| `api.events.on('blockBroken' / 'blockPlaced' / 'useItem' / 'craft' / 'smelt' / 'bucketFilled' / 'armorChanged', …)` | Server side. Listening on the client side throws |
| `api.events.on('ready' / 'tick', …)` | Either side, or both |
| `api.events.on('chunkGenerated', …)` | **Both sides, with the same code**: outside any `api.side` check. On a server every player's game makes the terrain it shows, so a decoration added only on the server side is invisible to players |
| `api.world.setBlock`, `breakBlock`, `placeBlock`, `container`, `dropItem`, `setTime` | Server side |
| `api.world.getBlock`, `biome`, `light`, `getTime` and other reading | Either side |
| `api.blocks.memory`, `api.storage` | Server side |
| `api.player.teleport`, `heal`, `feed`, `damage`, `give`, `take`, `wearTool` | Server side, on the player handle: `e.player.give(…)` |
| `api.player.position`, `look`, `raycast`, `stats`, `heldItem`, `count`, `armor` | Client side for your own player (`api.player`), or server side on a handle |
| `api.ui.toast`, `api.ui.sound` | Client side, or `player.toast` / `player.sound` on the server side |
| `api.ui.panel`, `api.keys.register` | Client side |
| `api.achievements.grant`, `has` | Server side, on the handle: `player.achievements.grant(key)` |
| `world.breakBlock(x, y, z, { tool: 'held' })` | Add whose tool: `{ tool: 'held', player }` |

A member used on the wrong side throws `<mod id>: <member> works only on the <side> side` the first time it runs, so playing your mod once in single-player shows what is left.

## 3. "The player" becomes "a player"

On a server there are many players. Every event that a player caused carries `player`, a handle with the 1.4 player members plus `toast`, `sound` and `achievements`:

```js
// 1.4
api.events.on('useItem', (e) => {
  if (e.item === WAND) { api.player.heal(4); api.ui.toast('Healed'); }
});

// 2.0, server side
api.events.on('useItem', (e) => {
  if (e.item === WAND) { e.player.heal(4); e.player.toast('Healed'); }
});
```

`api.players.list()` gives everyone in the world, for things that are not caused by one player (a machine that warns players nearby, for example). A handle stops working once its player leaves (`playerLeft`).

Data you kept "for the player" in `api.storage` is now shared by everyone in the world: key it by `player.name` where each player should have their own.

## 4. Talk between the sides

A HUD panel (client side) that showed what a container holds (server side) now asks for it by message:

```js
if (api.side === 'server') {
  api.net.on('look', ({ x, y, z }, player) => {
    const box = api.world.container(x, y, z);
    api.net.send(player, 'holds', box ? box.slots().filter(Boolean).length : null);
  });
} else {
  api.net.on('holds', (stacks) => panel?.text(stacks == null ? '' : `${stacks} stacks`));
  api.events.on('tick', () => {
    const hit = api.player.raycast(6);
    if (hit) api.net.send('look', { x: hit.x, y: hit.y, z: hit.z });
  });
}
```

Send a message only when something changed or a few times a second, not every frame. Data is JSON, at most 4,096 characters. On the server side, check every message: it may come from someone else's game.

[`examples/tinker_bench`](../examples/tinker_bench/main.js) is a whole 1.4 mod moved this way, and [`examples/two_sided`](../examples/two_sided/main.js) a small one written for 2.0.

## 5. Things that work differently

- `fetch(api.resolveUrl(…))` of your mod's files works on the client side only; a server has none to fetch. Put data the server side needs in `content.json` or in the script.
- `api.storage` and block memory are now kept in the world. A 2.5 world's stored values are moved in the first time game 2.6 opens it, so players keep them.
- On a server, the server side's `tick` comes 20 times a second; use `dt`, not a count of ticks.
- The client side's world is a copy of the server's and changes a moment later.

## 6. Check it

- `bhmod validate` warns about a manifest still on 1.x, and about a `client` or `server` mod that adds content.
- Play it in single-player: every member used on the wrong side throws there too.
- Then play it with a friend (Invite friends, in the pause menu of a single-player world), to check that what one player does reaches the other's screen.

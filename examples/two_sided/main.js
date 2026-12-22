// Two Sided: an example of mod API 2.0. The same script runs on the server side (the world's rules,
// every player) and on the client side (one player's own game: the screen and keys). In
// single-player both run in the game, server side first.
//
// - Server: a Steam Press counts seconds in its block memory and, every 10, presses a cobblestone
//   on top of it into stone. Who placed it is kept, and they are told by message each time.
// - Client: a panel shows how much stone the presses have made; P asks the server for the totals.
export default function init(api) {
  if (api.side === 'server') server(api);
  else client(api);
}

function server(api) {
  const PRESS = api.id('two_sided:press');
  const COBBLE = api.id('COBBLE');
  // Every press in the world, kept with the world: [x, y, z, owner's name].
  const presses = () => api.storage.get('presses', []);

  api.events.on('blockPlaced', (e) => {
    if (e.id !== PRESS || !e.player) return; // e.player: the player who placed it (null for a mod's script)
    api.storage.set('presses', [...presses(), [e.x, e.y, e.z, e.player.name]]);
    e.player.toast('Steam Press ready: put cobblestone on top');
  });
  api.events.on('blockBroken', (e) => {
    if (e.id === PRESS) api.storage.set('presses', presses().filter(([x, y, z]) => x !== e.x || y !== e.y || z !== e.z));
  });

  let wait = 0;
  api.events.on('tick', ({ dt }) => {
    wait -= dt;
    if (wait > 0) return;
    wait = 1;
    for (const [x, y, z, owner] of presses()) {
      const memory = api.blocks.memory(x, y, z);
      const seconds = (memory.get() ?? 0) + 1;
      memory.set(seconds);
      if (seconds % 10 !== 0 || api.world.getBlock(x, y + 1, z) !== COBBLE) continue;
      api.world.setBlock(x, y + 1, z, 'STONE');
      const done = api.storage.get('made', 0) + 1;
      api.storage.set('made', done);
      // A message to one player, if they are playing now.
      const player = api.players.byName(owner);
      if (player) api.net.send(player, 'pressed', { made: done });
    }
  });

  // A message from a player's game: the reply goes to them alone.
  api.net.on('total', (data, player) => api.net.send(player, 'total', { made: api.storage.get('made', 0), presses: presses().length }));
}

function client(api) {
  let panel = null;
  let line = 'No presses yet';
  api.events.on('ready', () => {
    panel = api.ui.panel({ corner: 'top-left', width: 120, height: 24 });
    panel.text(line);
  });
  api.net.on('pressed', ({ made }) => { line = `Stone pressed: ${made}`; if (panel) panel.text(line); });
  api.net.on('total', ({ made, presses }) => api.ui.toast(`${presses} presses have made ${made} stone`));
  api.keys.register('Steam Press total', 'KeyP', () => api.net.send('total', {}));
}

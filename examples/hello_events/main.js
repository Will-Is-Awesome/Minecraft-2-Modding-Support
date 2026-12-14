// Scripted test mod: registers things from code and records every event it sees.
// The results are kept on globalThis.helloEvents (one record per side) so a test, or you in the
// dev tools console (window.helloEvents.client in your game), can check them.
import { describe } from './lib/describe.js'; // relative imports work inside a mod

export default async function init(api) {
  const stats = { side: api.side, ready: 0, ticks: 0, broken: [], placed: [], gemOres: null, ids: {} };
  (globalThis.helloEvents ||= {})[api.side] = stats;

  // Registered on both sides: the second side gets the same ids back.
  stats.ids.counter = api.blocks.register('counter_block', { name: 'Counter Block', texture: '#ff7f50', light: 6 });
  stats.ids.token = api.items.register('token', { name: 'Hello Token', texture: '#f0e68c', stack: 8 });
  api.recipes.add({ output: ['hello_events:counter_block', 1], inputs: [['DIRT', 1]] });
  api.recipes.add({ output: ['hello_events:token', 1], inputs: [['hello_events:counter_block', 1]] });

  // Optional dependency: only use Gem Ores if it is installed (it loads first when present).
  try { stats.gemOres = api.id('gem_ores:sapphire'); } catch { stats.gemOres = null; }

  // init may be async: e.g. read a data file from the mod. fetch reads the mod's files in a
  // player's game; a server reads none this way, so do it on the client side.
  if (api.side === 'client') {
    const greeting = await (await fetch(api.resolveUrl('greeting.txt'))).text();
    api.log(greeting.trim(), describe(api));
  }

  api.events.on('ready', () => { stats.ready++; api.log(api.side, 'ready'); });
  api.events.on('tick', ({ dt }) => { stats.ticks++; stats.lastDt = dt; });
  // Blocks are broken and placed on the server side; e.player is who did it (null for a mod's script).
  if (api.side === 'server') {
    api.events.on('blockBroken', (e) => { stats.broken.push({ x: e.x, y: e.y, z: e.z, id: e.id, by: e.by, player: e.player?.name ?? null }); api.log('broke', e.id, 'at', e.x, e.y, e.z); });
    api.events.on('blockPlaced', (e) => { stats.placed.push({ x: e.x, y: e.y, z: e.z, id: e.id, by: e.by, player: e.player?.name ?? null }); api.log('placed', e.id, 'at', e.x, e.y, e.z); });
  }
}

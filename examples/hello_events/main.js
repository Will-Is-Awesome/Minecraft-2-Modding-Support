// Scripted test mod: registers things from code and records every event it sees.
// The results are kept on window.helloEvents so a test (or you, in the dev tools
// console) can check them.
import { describe } from './lib/describe.js'; // relative imports work inside a mod

export default async function init(api) {
  const stats = { ready: 0, ticks: 0, broken: [], placed: [], gemOres: null, ids: {} };
  window.helloEvents = stats;

  stats.ids.counter = api.blocks.register('counter_block', { name: 'Counter Block', texture: '#ff7f50', light: 6 });
  stats.ids.token = api.items.register('token', { name: 'Hello Token', texture: '#f0e68c', stack: 8 });
  api.recipes.add({ output: ['hello_events:counter_block', 1], inputs: [['DIRT', 1]] });
  api.recipes.add({ output: ['hello_events:token', 1], inputs: [['hello_events:counter_block', 1]] });

  // Optional dependency: only use Gem Ores if it is installed (it loads first when present).
  try { stats.gemOres = api.id('gem_ores:sapphire'); } catch { stats.gemOres = null; }

  // init may be async: e.g. read a data file from the mod.
  const greeting = await (await fetch(api.resolveUrl('greeting.txt'))).text();
  api.log(greeting.trim(), describe(api));

  api.events.on('ready', () => { stats.ready++; api.log('world ready'); });
  api.events.on('tick', ({ dt }) => { stats.ticks++; stats.lastDt = dt; });
  api.events.on('blockBroken', (e) => { stats.broken.push(e); api.log('broke', e.id, 'at', e.x, e.y, e.z); });
  api.events.on('blockPlaced', (e) => { stats.placed.push(e); api.log('placed', e.id, 'at', e.x, e.y, e.z); });
}

// Ruby Rush: the scripted half of the example mod.
// The game calls the default export once per side, before the world loads, with the mod API:
// on the server side (the game's rules) and on the client side (each player's own game).
// In single-player both run in the same game. See docs/api.md for everything `api` offers.
export default function init(api) {
  // Blocks and items can be registered from code as well as from content.json.
  api.blocks.register('ruby_lamp', {
    name: 'Ruby Lamp',
    texture: 'textures/ruby_lamp.png',
    light: 13,
    hardness: 0.5,
    sound: 'glass',
  });

  api.items.register('ruby_pickaxe', {
    name: 'Ruby Pickaxe',
    texture: '#b8283c',
    tool: { type: 'pickaxe', tier: 3, speed: 10, durability: 900, damage: 4 },
  });

  api.recipes.add({ output: ['ruby_rush:ruby_pickaxe', 1], inputs: [['ruby_rush:ruby', 3], ['STICK', 2]] });
  api.recipes.add({ output: ['ruby_rush:ruby_lamp', 1], inputs: [['GLASS', 1], ['ruby_rush:ruby', 2]] });

  // Events let a mod react to the game. Blocks are broken by the rules, so on the server side;
  // `player` is who broke it.
  let rubiesMined = 0;
  const rubyOre = api.id('ruby_rush:ruby_ore');
  if (api.side === 'server') {
    api.events.on('blockBroken', ({ id, player }) => {
      if (id === rubyOre && player) api.log(`${player.name} found a ruby. Rubies mined: ${++rubiesMined}`);
    });
  }
  api.events.on('ready', () => api.log(`Ruby Rush ${api.mod.version} ready on the ${api.side} side (mod API ${api.apiVersion})`));
}

// Tinker Bench: an example of mod API 2.0's two sides.
// - Server side: the Tool Chest (a storage block) remembers, in its block memory, how often it was
//   opened, and answers "what is in the block at x, y, z?" for a player's panel.
// - Client side: the HUD panel shows what the block you look at holds: a kiln's input, fuel and
//   output, or a chest's stacks and how often it was opened. Press K (rebindable in Controls) to
//   hide it. Containers and block memory live on the server, so the panel asks by message.
export default function init(api) {
  const CHEST = api.id('tinker_bench:tool_chest');
  // Every facing of the chest is placed by the same item, so this spots all four.
  const isChest = (id) => api.blocks.info(id)?.item === CHEST;

  if (api.side === 'server') {
    // Count the opens in the chest's own memory. Not calling preventDefault, so the chest still opens.
    api.events.on('useItem', (e) => {
      if (e.defaultPrevented || !e.hit || !isChest(e.hit.id)) return;
      const memory = api.blocks.memory(e.hit.x, e.hit.y, e.hit.z);
      const opened = memory.get() ?? { opens: 0 };
      memory.set({ opens: opened.opens + 1 });
    });

    // A player's panel asks what a block holds; answer only that player.
    api.net.on('look', (data, player) => {
      const { x, y, z } = data ?? {};
      if (![x, y, z].every(Number.isInteger)) return;
      const box = api.world.container(x, y, z);
      if (!box) { api.net.send(player, 'holds', null); return; }
      const id = api.world.getBlock(x, y, z);
      const slots = box.slots().map((s) => (s ? { id: s.id, count: s.count } : null));
      const opens = isChest(id) ? api.blocks.memory(x, y, z).get()?.opens ?? 0 : null;
      api.net.send(player, 'holds', { id, slots, opens });
    });
    return;
  }

  // Client side: keys, the panel and what this player looks at.
  let panel = null;
  let shown = true;

  api.keys.register('Show tinker panel', 'KeyK', () => {
    shown = !shown;
    if (panel) panel.show(shown);
  });

  api.events.on('ready', () => {
    panel = api.ui.panel({ corner: 'bottom-left', width: 120, height: 40 });
    panel.show(shown);
  });

  let wait = 0;
  api.events.on('tick', ({ dt }) => {
    wait -= dt;
    if (!panel || !shown || wait > 0) return;
    wait = 0.25;
    const hit = api.player.raycast(6);
    if (hit) api.net.send('look', { x: hit.x, y: hit.y, z: hit.z });
    else draw(null);
  });

  api.net.on('holds', (holds) => draw(holds));

  function draw(holds) {
    if (!panel) return;
    const ctx = panel.canvas.getContext('2d');
    ctx.clearRect(0, 0, panel.canvas.width, panel.canvas.height);
    if (!holds) { panel.text(''); return; }
    const { slots } = holds;
    ctx.fillStyle = 'rgba(20, 24, 30, 0.7)';
    ctx.fillRect(0, 0, panel.canvas.width, panel.canvas.height);
    // One bar per slot, as tall as the stack is full.
    const w = panel.canvas.width / slots.length;
    slots.forEach((s, i) => {
      if (!s) return;
      const max = api.items.info(s.id)?.stack ?? 64;
      const h = Math.max(2, (s.count / max) * (panel.canvas.height - 4));
      ctx.fillStyle = '#e0b050';
      ctx.fillRect(i * w + 1, panel.canvas.height - 2 - h, Math.max(1, w - 2), h);
    });
    const info = api.blocks.info(holds.id);
    if (holds.opens != null) {
      panel.text(`${info.name}: opened ${holds.opens} times`);
    } else if (slots.length === 3) {
      const n = (s) => (s ? s.count : 0);
      panel.text(`${info.name}: in ${n(slots[0])}, fuel ${n(slots[1])}, out ${n(slots[2])}`);
    } else {
      panel.text(`${info.name}: ${slots.filter(Boolean).length} stacks`);
    }
  }
}

export default function init(api) {
  api.blocks.register('half_done', { name: 'Half Done', texture: '#ff00ff' });
  throw new Error('This mod crashes on purpose');
}

# Your first Block Haven mod

You need Node.js 18+ and the Block Haven Launcher with a game version that runs mods (2.2.0 or newer; the launcher offers 2.3.0 and later). To make a mod for an older game version, see [Making mods for older game versions](versions.md).

## 1. Create the mod

```bash
node bin/bhmod.js init glow_mod --name "Glow Mod"
```

This makes `glow_mod/` with two files:

- `blockhaven.mod.json`: who the mod is (id, name, version) and what it needs
- `content.json`: what it adds

## 2. Add a block

Edit `content.json`:

```json
{
  "blocks": {
    "glow_stone": {
      "name": "Glow Stone",
      "texture": "#f5d76e",
      "light": 15,
      "hardness": 1,
      "tool": "pickaxe"
    }
  },
  "recipes": [
    { "output": ["glow_mod:glow_stone", 2], "inputs": [["STONE", 2], ["COAL", 1]] }
  ]
}
```

Everything a mod adds is named `<mod id>:<key>`, so this block is `glow_mod:glow_stone`. Vanilla blocks and items use their plain names (`STONE`, `COAL`, `STICK`, …; see [api.md](api.md#vanilla-names)).

For a real texture, draw a 32×32 PNG, put it in the mod (e.g. `textures/glow_stone.png`) and use `"texture": "textures/glow_stone.png"`.

## 3. Check it

```bash
node bin/bhmod.js validate glow_mod
```

## 4. Try it

In the launcher, open **Mods**, pick an installation, click **Open mods folder** and copy the `glow_mod` folder in. Press **Play**. The main menu says "1 mod loaded", and Glow Stone appears in the crafting list and in creative mode.

If something is wrong, the launcher's Mods page lists the problem. A mod that fails while loading in game is listed as failed in the main menu (hover for the reason), and the game's console has details.

## 5. Share it

```bash
node bin/bhmod.js pack glow_mod
```

Send `glow_mod/dist/glow_mod-0.1.0.bhmod` to players. They install it with **Mods → + Add mods**.

## Going further: code

For behaviour that JSON can't express, use the scripted template:

```bash
node bin/bhmod.js init my_script_mod --template scripted-mod
```

`main.js` is an ES module. The game calls its default export with the mod API before the world loads. See [api.md](api.md).

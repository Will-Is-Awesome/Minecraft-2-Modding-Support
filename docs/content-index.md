# Content repositories and index.json

The launcher's **Browse** page lists mods and modpacks from *content repositories*. A content
repository is a folder of published files plus an `index.json` catalog, served over HTTPS. A
public GitHub repository works: the launcher reads files through `raw.githubusercontent.com`.

```
repository/
  index.json
  mods/<id>/<id>-<version>.bhmod
  modpacks/<id>/<id>-<version>.zip
```

The official repositories are
[Blockhaven-Mods](https://github.com/Will-Is-Awesome/Blockhaven-Mods) and
[Blockhaven-Modpacks](https://github.com/Will-Is-Awesome/Blockhaven-Modpacks). The launcher reads
their `repository/index.json` from the `main` branch by default. Players can add other
sources in **Settings › Mod and modpack sources**.

## Publishing

`bhmod` builds the repository for you:

```bash
bhmod pack my_mod --out dist
bhmod publish dist/my_mod-1.2.0.bhmod --repo repository --name "My mods"
```

`bhmod publish` copies each build to its place and rewrites `index.json`. `bhmod index --repo repository`
only rewrites the index. Both content repositories wrap this in `node tools/build.mjs --publish`.

**Published versions are immutable.** Publishing the same id and version again is allowed only
if the files inside are identical. If the contents changed, publishing fails until you bump the
version. Players who installed an older version get the new one as an update.

## index.json

```json
{
  "schemaVersion": 1,
  "name": "Blockhaven-Mods",
  "description": "…",
  "homepage": "https://github.com/…",
  "mods": [
    {
      "id": "brassworks",
      "name": "Brassworks Engineering",
      "description": "…",
      "authors": ["…"],
      "license": "MIT",
      "versions": [
        {
          "version": "1.0.0",
          "gameVersions": ">=2.3.0",
          "modApi": "^1.1.0",
          "dependencies": { "deepvein_ores": "^1.0.0" },
          "optionalDependencies": { "hearthside_kitchen": "^1.0.0" },
          "url": "mods/brassworks/brassworks-1.0.0.bhmod",
          "sha256": "…",
          "size": 14833
        }
      ]
    }
  ],
  "modpacks": [
    {
      "id": "haven_unbound",
      "name": "Haven Unbound",
      "versions": [
        { "version": "1.0.0", "gameVersions": ">=2.3.0", "modApi": "^1.1.0", "mods": [{ "id": "deepvein_ores", "version": "^1.0.0" }],
          "url": "modpacks/haven_unbound/haven_unbound-1.0.0.zip", "sha256": "…", "size": 211853 }
      ]
    }
  ]
}
```

- Versions are listed newest first. Each version copies the compatibility fields from its manifest: `gameVersions`, `modApi`, and dependencies or a pack's mod list. That way the launcher can choose a version without downloading anything.
- `url` is relative to `index.json`; absolute `https://` URLs also work.
- The launcher refuses downloads without a `sha256`, and it checks the hash of every download.

## What the launcher does with it

- **Mods.** It installs the newest version that the installation's game version and mod API can run. It also installs the required dependencies, from any source, that aren't already installed in a matching version. Optional dependencies are listed but not installed.
- **Modpacks.** It installs the newest pack version that some available game version can run, as a new installation or as an update to an existing one (see the launcher's `docs/modpack-format.md`).
- **Updates.** It offers updates for installed mods and packs when a source has a newer compatible version. Mods installed by a pack are updated with the pack, not one by one.
- If two sources list the same id, the first source in the list wins.

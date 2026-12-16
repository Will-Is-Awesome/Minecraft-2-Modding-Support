# Block Haven Modding Support

What mod authors use: the `bhmod` CLI (init, validate, pack), JSON schemas, templates, example
mods, and the public docs of the mod format and mod API.

## Commands

```bash
npm test                  # node --test test/*.test.js
npm run test:game         # runs the examples in the real game through the launcher (needs both checked out
                          # and a build of game 2.6, since every example is made for mod API 2.0)
node bin/bhmod.js validate <mod folder>
```

## Rules

- `docs/api.md` documents the mod API implemented in the game's `src/modding.js`. An API change in
  the game is not done until the docs, the schemas in `schemas/`, the validation in `lib/` and an
  example in `examples/` are updated here. `docs/roadmap.md` lists what each API version added.
- Mod API 2.0 (game 2.6) splits a mod's script into a server and a client side; game 2.6 refuses 1.x
  mods. `docs/moving-to-2.0.md` is the guide for authors; `lib/api-versions.js` warns about a 1.x
  manifest, and `lib/project.js` about a `client` or `server` mod that adds content.
- Manifest validation in `lib/` must match the launcher's (`src/core/mods.js` there).
- `lib/vanilla-names.json` is rebuilt from a game checkout with `scripts/vanilla-names.mjs` whenever
  the game's blocks or items change.
- The docs are written for mod authors who have never seen the game's code.

## Publishing

Nothing here reaches players directly, but Blockhaven-Mods and Blockhaven-Modpacks build with this
repository's `main`, and mod authors read the docs from `main`.

## The whole project

This repository is one of six. The shared picture (how they fit, where things stand, what is
parked, decisions made and why) is in the game repository: [docs/handoff.md](https://github.com/Will-Is-Awesome/Minecraft-2/blob/main/docs/handoff.md).
Read it when a task touches more than this repository.

## Working with the owner

- Open a pull request only when asked. Never create releases or tags by hand unless asked.
- Don't watch or subscribe to pull requests; the owner reports problems.
- Merging to `main` can publish to players (see "Publishing" above). Say so before asking for a merge.
- When you settle something the owner didn't decide, list it in your final message as a ruling,
  with what it costs if wrong, and list what you did not verify.
- All art, names and content are original. Never recreate a specific existing game's content.
- No AI model names in commits, code or docs.

## Keep this file current

This file and `docs/handoff.md` in the game repository are how the next session learns the
project. In the same pull request as your work, update this file when commands, layout, publishing
steps or pitfalls here change, and update the handoff's "Where things stand", "Parked" and
"Decisions" sections when a version ships, something is parked or picked up, or a decision is made.
Keep both short: state facts that will still be true next month, link to docs for detail, and
delete what stopped being true.

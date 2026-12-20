# Contributing to Statglass

Bug reports, ideas and pull requests are welcome. Please open an issue first for anything bigger than a small fix, so we
can agree on the approach before you spend time on it.

## Set up

You need macOS, Node.js 22 or later, Xcode (for the Swift helper) and Raycast.

```bash
npm install
npm run dev          # opens Statglass in Raycast and rebuilds on save
```

The first build compiles the Swift helper and takes a few minutes. Later builds take seconds.

To try it in Tinycast, run `npm run build:tinycast` and add the `build-tinycast` folder in Tinycast's settings
(Extensions, Install, Add from folder). Add it again after each build.

## Check your change

```bash
npm test             # unit tests
npm run typecheck
npm run test:jsc     # runs a smoke test on JavaScriptCore, the engine Tinycast uses
npm run lint         # ESLint, Prettier and Raycast's manifest checks
```

CI runs the same checks on every pull request.

## Guidelines

- **Commits and pull request titles** follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
  `feat(ports): show the owner of each port`, `fix(network): …`.
- **Text in the interface** is short, plain US English, with no dashes as punctuation. Keep it within these
  lengths: form errors 22 characters, values in detail lists 28, search bar placeholders 36, a toast's title and message
  45 together, longer descriptions 110. Text that is cut gets an ellipsis.
- **Both launchers.** Raycast and Tinycast differ in a few ways (Tinycast has no widgets or background commands, and
  flattens submenus). Check `src/ui/launcher.ts` for `IS_TINYCAST`.
- **Remote machines are first class.** A feature for this Mac should work on remote Linux and macOS machines too, or
  say clearly why it cannot.
- **Change nothing on a machine without asking.** Statglass only reads, except when the user confirms an action.
- **Fixtures** in `test/fixtures` are recorded command output. Before adding one, replace host names, user names, IP and
  MAC addresses, serial numbers and UUIDs with made-up values.
- **The helper.** If you change its output or arguments, raise `HELPER_VERSION` in `src/remote/helper.sh.ts`.

## Releasing (maintainer)

This repo is the source. The Raycast Store gets a copy in
[raycast/extensions](https://github.com/raycast/extensions), which Raycast and other people can change too: the merge
fills in the changelog date, staff update dependencies across all extensions, and anyone can open a pull request there.
Bring those changes back before each release, so a publish never undoes them.

1. **Bring back Store changes:** `npm run sync-store` shows what the Store changed since the last sync or publish, and
   `npm run sync-store -- --apply` copies it here and records the Store commit in `store/upstream.json`. Files changed on
   both sides, and `package.json`, are printed as diffs to carry over by hand. Review with `git diff` and commit as
   `chore(store): bring back changes from raycast/extensions`.
2. **Export:** `npm run export-store` updates the Store folder, `../statglass-store`. It is its own git repo, kept
   between releases, so Raycast's publish tool can tag each publish there. If it holds a change that is not in this
   repo yet, the export stops and names the files: go back to step 1.
3. **Check it:** in the Store folder, `npm install && npm run build && npm run lint`.
4. **Publish:** `npm run publish` from the Store folder opens or updates the pull request on raycast/extensions. If it
   asks you to run `npx @raycast/api@latest pull-contributions`, do so there; after step 1 the merge holds nothing new.

Once a week the **Store watch** workflow compares raycast/extensions with `store/upstream.json`, and opens an issue
labeled `store-sync` when there is something to bring back.

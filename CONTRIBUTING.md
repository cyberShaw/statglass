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
- **Text in the interface** is short, plain US English, with no dashes as punctuation. Every place has a length budget,
  listed in [docs/research/hints-proposal.md](docs/research/hints-proposal.md). Text that is cut gets an ellipsis.
- **Both launchers.** Raycast and Tinycast differ in a few ways (Tinycast has no widgets or background commands, and
  flattens submenus). Check `src/ui/launcher.ts` for `IS_TINYCAST`.
- **Remote machines are first class.** A feature for this Mac should work on remote Linux and macOS machines too, or
  say clearly why it cannot.
- **Change nothing on a machine without asking.** Statglass only reads, except when the user confirms an action.
- **Fixtures** in `test/fixtures` are recorded command output. Before adding one, replace host names, user names, IP and
  MAC addresses, serial numbers and UUIDs with made-up values.
- **The helper.** If you change its output or arguments, raise `HELPER_VERSION` in `src/remote/helper.sh.ts`.

## Releasing (maintainer)

`npm run export-store` writes a clean copy for the Raycast Store, without tests, docs or binaries. Publish it with
`npm run publish` from that folder.

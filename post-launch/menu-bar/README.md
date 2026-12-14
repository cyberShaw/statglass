# Menu bar, kept for after the launch

Finished and tested on Tinycast's engine on 2026-12-15, then set aside by the user: the first release is the launcher panel only.
Nothing here is in the extension. It is still type-checked, linted and tested, so it keeps working while the rest changes.

| File                  | What it is                                                             |
| --------------------- | ---------------------------------------------------------------------- |
| `commands.json`       | The five entries for `commands` in `package.json`, with their settings |
| `commands/`           | One small file per command                                             |
| `menu.tsx`            | The menu all five share                                                |
| `title.ts`, `icon.ts` | The text and the glass in the menu bar                                 |
| `reading.ts`          | One reading of this Mac, shared by all items                           |

## To bring it back

1. Move `commands/*.tsx` to `src/`, and the other code files to `src/menubar/`. Correct the import paths (`npm run typecheck`
   lists them all).
2. Add the entries of `commands.json` to `package.json`.
3. Move the test to `test/`, then remove this folder and its mentions in `tsconfig.json` and `vitest.config.mts`.
4. The user has not tested it in a launcher yet. Check: the glass and its figure appear and change every 10 seconds, the menu opens
   the right pane or machine, and its settings change the title.

// The Websites row: the saved list, the background check's last results at once, and fresh checks while the row is open.
import { useEffect, useMemo, useState } from "react";
import type { WebsiteCheck } from "../core/websites";
import { checkWebsite, lastChecks, saveWebsites, savedWebsites } from "../store/websites";

/** A request each; a minute apart, as the background check. */
const EVERY_MS = 60_000;

export type Websites = {
  list: string[];
  checks: Record<string, WebsiteCheck>;
  add: (url: string) => Promise<void>;
  remove: (url: string) => Promise<void>;
};

export function useWebsites(wanted: boolean, selected: boolean): Websites | undefined {
  const [list, setList] = useState<string[]>();
  const [checks, setChecks] = useState<Record<string, WebsiteCheck>>(() => (wanted ? lastChecks() : {}));
  useEffect(() => {
    if (wanted) void savedWebsites().then(setList);
  }, [wanted]);
  const key = list?.join(" ");
  useEffect(() => {
    if (!selected || !list?.length) return;
    let on = true;
    const ask = () =>
      list.forEach((url) =>
        checkWebsite(url).then((c) => {
          if (on) setChecks((old) => ({ ...old, [url]: c }));
        }),
      );
    ask();
    const timer = setInterval(ask, EVERY_MS);
    return () => {
      on = false;
      clearInterval(timer);
    };
  }, [selected, key]);
  // The same object until something changes, so the Dashboard does not draw again for nothing.
  return useMemo(
    () =>
      list && {
        list,
        checks,
        add: async (url: string) => setList(await saveWebsites((l) => [...l, url])),
        remove: async (url: string) => setList(await saveWebsites((l) => l.filter((u) => u !== url))),
      },
    [list, checks],
  );
}

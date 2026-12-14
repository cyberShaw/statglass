import { List } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";
import { helperCard, missingCard } from "../charts/notice";
import { chartTheme } from "../charts/theme";
import { type Pane, type View, paneCard, paneList } from "../core/panes";

/** Set when installing or updating the helper would fill the pane. */
export type HelperOffer = { machine: string; update: boolean };

type Props = { pane: Pane; view: View; frameMs?: number; offer?: HelperOffer };

/**
 * A pane's card with its list below. It keeps its own clock, so a gliding chart redraws this component and nothing else.
 * Only the pane on screen is given `frameMs`.
 *
 * Both are pictures in one scrolling text. Given the launcher's own metadata list, Raycast holds the top part at 216 px,
 * which cuts every card short and the list as well.
 */
export function PaneDetail({ pane, view, frameMs, offer }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!frameMs) return;
    const timer = setInterval(() => setNow(Date.now()), frameMs);
    return () => clearInterval(timer);
  }, [frameMs]);

  const still = view.snapshot.receivedAt + view.lagMs;
  const card = useMemo(() => {
    const r = paneCard(pane, view);
    if (r.ok) return r.value;
    const theme = chartTheme(view.appearance);
    if (offer) return helperCard(theme, offer);
    return r.reason ? missingCard(theme, r.reason) : undefined;
  }, [pane, view, offer?.machine, offer?.update]);
  // Drawn once per reading. Its own picture, so the launcher does not redraw it with every chart frame.
  const list = useMemo(() => (offer ? undefined : paneList(pane, view)?.image(0)), [pane, view, !offer]);
  const main = card?.image(frameMs ? Math.max(now, view.snapshot.receivedAt) : still);
  return <List.Item.Detail markdown={[main, list].filter(Boolean).join("\n\n")} />;
}

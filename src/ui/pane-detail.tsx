import { List } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";
import { helperCard, missingCard } from "../charts/notice";
import { chartTheme } from "../charts/theme";
import { IS_TINYCAST } from "./launcher";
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
 *
 * In Raycast the line glides by itself, so nothing is sent between readings and scrolling stays smooth. Only a scale that
 * is easing to a new top needs frames there. Tinycast shows still pictures, so it needs every frame.
 */
export function PaneDetail({ pane, view, frameMs, offer }: Props) {
  const [frame, setFrame] = useState(0);
  const card = useMemo(() => {
    const r = paneCard(pane, view);
    if (r.ok) return r.value;
    const theme = chartTheme(view.appearance);
    if (offer) return helperCard(theme, offer);
    return r.reason ? missingCard(theme, r.reason) : undefined;
  }, [pane, view, offer?.machine, offer?.update]);
  useEffect(() => {
    if (!frameMs || !card) return;
    let last = false;
    const timer = setInterval(() => {
      if (last) return clearInterval(timer);
      // One more frame after it settles, which then glides from the right place.
      last = !IS_TINYCAST && card.settled(Date.now());
      setFrame((n) => n + 1);
    }, frameMs);
    if (!IS_TINYCAST && card.settled(Date.now())) clearInterval(timer);
    return () => clearInterval(timer);
  }, [frameMs, card]);

  const { receivedAt } = view.snapshot;
  // Drawn once per reading. Its own picture, so the launcher does not redraw it with every chart frame.
  const list = useMemo(
    () => (offer ? undefined : paneList(pane, view)?.image(0, IS_TINYCAST ? "unnamed" : undefined)),
    [pane, view, !offer],
  );
  const main = useMemo(
    () =>
      frameMs
        ? card?.image(Math.max(Date.now(), receivedAt), IS_TINYCAST ? "unnamed" : "glides")
        : card?.image(receivedAt + view.lagMs),
    [card, frame, frameMs],
  );
  return <List.Item.Detail markdown={[main, list].filter(Boolean).join("\n\n")} />;
}

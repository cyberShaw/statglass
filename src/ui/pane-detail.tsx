import { List } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";
import { type Pane, type View, paneCard, paneDetails } from "../core/panes";

/**
 * A pane's card and details. It keeps its own clock, so a gliding chart redraws this component and nothing else.
 * Only the pane on screen is given `frameMs`.
 */
export function PaneDetail({ pane, view, frameMs }: { pane: Pane; view: View; frameMs?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!frameMs) return;
    const timer = setInterval(() => setNow(Date.now()), frameMs);
    return () => clearInterval(timer);
  }, [frameMs]);

  const card = useMemo(() => paneCard(pane, view), [pane, view]);
  const metadata = useMemo(
    () => (
      <List.Item.Detail.Metadata>
        {paneDetails(pane, view).map((d, i) =>
          d === "line" ? (
            <List.Item.Detail.Metadata.Separator key={i} />
          ) : (
            <List.Item.Detail.Metadata.Label key={i} title={d.title} text={d.text} />
          ),
        )}
      </List.Item.Detail.Metadata>
    ),
    [pane, view],
  );
  const still = view.snapshot.receivedAt + view.lagMs;
  const markdown = card.ok
    ? card.value.image(frameMs ? Math.max(now, view.snapshot.receivedAt) : still)
    : card.reason
      ? `**${card.reason}**`
      : undefined;
  return <List.Item.Detail markdown={markdown} metadata={metadata} />;
}

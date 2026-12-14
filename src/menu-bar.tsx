// The main menu bar item: up to three figures of the user's choice.
import { getPreferenceValues } from "@raycast/api";
import { isFigure } from "./menubar/title";
import { StatMenu } from "./ui/menu";

export default function MenuBar() {
  const { first = "cpu", second, third } = getPreferenceValues<{ first?: string; second?: string; third?: string }>();
  return <StatMenu figures={[...new Set([first, second, third])].filter(isFigure)} />;
}

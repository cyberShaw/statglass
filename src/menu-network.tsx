// A menu bar item of its own for one figure. Off until the user turns it on.
import { StatMenu } from "./ui/menu";

export default function MenuNetwork() {
  return <StatMenu figures={["network"]} />;
}

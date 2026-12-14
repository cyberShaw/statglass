import { expect, it } from "vitest";
import { parseNettop } from "../src/parsers/nettop";

const text = `,bytes_in,bytes_out,
node.12,99999,99999,
,bytes_in,bytes_out,
io.tailscale.ip.59910,336,1402,
Claude Helper.51022,0,0,
Google Chrome H.77,4000,2000,
`;
it("reads the second round only, busiest first, with full names", () => {
  const list = parseNettop(text, [{ pid: 77, name: "Google Chrome Helper", cpu: 0, memory: 0 }]);
  expect(list).toEqual([
    { pid: 77, name: "Google Chrome Helper", rx: 2000, tx: 1000 },
    { pid: 59910, name: "io.tailscale.ip", rx: 168, tx: 701 },
  ]);
  expect(parseNettop(",bytes_in,bytes_out,\nnode.12,9,9,\n")).toEqual([]);
});

import { expect, it } from "vitest";
import { readFrames } from "../src/core/frames";

it("splits a recording into sections and keeps output unchanged", () => {
  const frames = readFrames("banner\n@@frame 0\n@mem\n  a b\n\nc\n@df\nx\r\n@@end\n@@frame 1\n@mem\nz\n@@end\n");
  expect(frames.map((f) => f.index)).toEqual([0, 1]);
  expect(frames[0].sections.get("mem")).toBe("  a b\n\nc");
  expect(frames[0].sections.get("df")).toBe("x");
});

it("drops a frame that was cut off", () => {
  expect(readFrames("@@frame 0\n@mem\na\n@@frame 1\n@mem\nb\n@@end\n@@frame 2\n@mem\nc").map((f) => f.index)).toEqual([
    1,
  ]);
});

it("is not fooled by command output that looks like a marker", () => {
  const [frame] = readFrames("@@frame 0\n@ps\n1 @home/bin\n@Weird Name\n@@end");
  expect(frame.sections.get("ps")).toBe("1 @home/bin\n@Weird Name");
});

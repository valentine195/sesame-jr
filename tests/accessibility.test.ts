import { it, expect } from "vitest";
import { createBlock, type Block } from "../shared/model";
import {
  blockAnnouncement,
  blockSummary,
  findBlockAnnouncement,
} from "../shared/accessibility";
it("announces parameters, order and Repeat nesting without confusing sibling positions", () => {
  const forward: Block = {
    id: "forward",
    type: "move.forward",
    params: { duration: 2 },
  };
  const face: Block = {
    id: "face",
    type: "face.set",
    params: { emotion: "love" },
  };
  const repeat: Block = {
    id: "repeat",
    type: "control.repeat",
    params: { count: 3 },
    children: [forward, face],
  };
  const blocks = [createBlock("action.wave"), repeat];
  expect(blockAnnouncement(repeat, 1, 2)).toBe("Repeat, 3 times, step 2 of 2");
  expect(findBlockAnnouncement(blocks, "forward")).toBe(
    "Forward, 2 seconds, step 1 of 2, inside Repeat at step 2",
  );
  expect(findBlockAnnouncement(blocks, "face")).toBe(
    "Set face, love, step 2 of 2, inside Repeat at step 2",
  );
  expect(blockSummary(createBlock("control.wait"))).toBe("Wait, 1 second");
  expect(findBlockAnnouncement(blocks, "missing")).toBe("");
});

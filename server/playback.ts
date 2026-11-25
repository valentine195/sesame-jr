import { SimulatorAdapter } from "../shared/engine";
import type { Block } from "../shared/model";
import type { createRobotFaceSender } from "./robot-face";

/** Simulate every step; send only explicit face pieces to the physical display. */
export class FacePlaybackAdapter extends SimulatorAdapter {
  constructor(private sendFace: ReturnType<typeof createRobotFaceSender>) { super(); }
  override async execute(block: Exclude<Block, { type: "control.repeat" }>, signal: AbortSignal, update: () => void) {
    signal.throwIfAborted();
    if (block.type === "face.set") {
      await this.sendFace(block.params.emotion, signal);
      signal.throwIfAborted();
    }
    await super.execute(block, signal, update);
  }
}

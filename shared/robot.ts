import { initialPreview, type Adapter } from "./engine";
import type { Block } from "./model";
export const firmwareCapabilities = {
  physicalExecution: false,
  strafe: false,
  completionReporting: false,
  firmwareBoundedMotion: false,
  lateralCalibrated: false,
  reason:
    "Stock firmware cannot confirm action completion or enforce bounded movement. Robot execution is unavailable in Phases 1–2.",
};
/** Deliberately closed capability gate. Never translates strafe into turns or estimates physical completion. */
export class SesameRobotAdapter implements Adapter {
  preview = initialPreview();
  supports(_block: Block) {
    return false;
  }
  async execute(): Promise<void> {
    throw new Error(firmwareCapabilities.reason);
  }
  async stop(): Promise<void> {
    throw new Error(
      "No robot transport is connected. A physical stop cannot be confirmed.",
    );
  }
}

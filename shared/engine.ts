import {
  type Block,
  type Program,
  validateProgram,
  instructionSeconds,
  requiresStanding,
} from "./model";
export type RunState =
  | "idle"
  | "validating"
  | "running"
  | "stopping"
  | "completed"
  | "cancelled"
  | "failed";
export type Preview = {
  x: number;
  y: number;
  heading: number;
  pose: "standing" | "resting";
  face: string;
  action: string;
};
export const initialPreview = (): Preview => ({
  x: 0,
  y: 0,
  heading: 0,
  pose: "standing",
  face: "happy",
  action: "",
});
export type ExecutionTarget = "simulator" | "simulator-with-faces" | "robot";
export type Progress = {
  target?: ExecutionTarget;
  state: RunState;
  blockId?: string;
  repeatId?: string;
  iteration?: number;
  error?: string;
  preview: Preview;
};
export interface Adapter {
  preview: Preview;
  supports(block: Block): boolean;
  execute(
    block: Exclude<Block, { type: "control.repeat" }>,
    signal: AbortSignal,
    update: () => void,
  ): Promise<void>;
  stop(): Promise<void>;
}
export function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}
// A stalled adapter must not prevent cancellation.
function abortable(
  operation: Promise<void>,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    operation.then(
      () => {
        signal.removeEventListener("abort", abort);
        resolve();
      },
      (error) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      },
    );
    if (signal.aborted) abort();
  });
}
export class SimulatorAdapter implements Adapter {
  preview = initialPreview();
  supports() {
    return true;
  }
  async execute(
    b: Exclude<Block, { type: "control.repeat" }>,
    signal: AbortSignal,
    update: () => void,
  ) {
    signal.throwIfAborted();
    if (requiresStanding(b) && this.preview.pose === "resting") {
      this.preview.pose = "standing";
      this.preview.action = "action.stand";
      update();
      await pause(600, signal);
    }
    this.preview.action = b.type;
    if (b.type === "face.set") this.preview.face = b.params.emotion;
    if (b.type === "action.stand") this.preview.pose = "standing";
    update();
    const duration = instructionSeconds(b) * 1000;
    let elapsed = 0;
    while (elapsed < duration) {
      const dt = Math.min(40, duration - elapsed);
      await pause(dt, signal);
      signal.throwIfAborted();
      elapsed += dt;
      const radians = (this.preview.heading * Math.PI) / 180;
      const velocity = dt * 0.035;
      if (b.type === "move.forward") {
        this.preview.x += Math.sin(radians) * velocity;
        this.preview.y -= Math.cos(radians) * velocity;
      }
      if (b.type === "move.backward") {
        this.preview.x -= Math.sin(radians) * velocity;
        this.preview.y += Math.cos(radians) * velocity;
      }
      if (b.type === "move.left") {
        this.preview.x -= Math.cos(radians) * velocity;
        this.preview.y -= Math.sin(radians) * velocity;
      }
      if (b.type === "move.right") {
        this.preview.x += Math.cos(radians) * velocity;
        this.preview.y += Math.sin(radians) * velocity;
      }
      if (b.type === "turn.left") this.preview.heading -= dt * 0.065;
      if (b.type === "turn.right") this.preview.heading += dt * 0.065;
      update();
    }
    if (b.type === "action.rest") {
      this.preview.pose = "resting";
      this.preview.face = "sleepy";
    }
    if (b.type === "action.dead") this.preview.pose = "resting";
    this.preview.action = "";
    update();
  }
  async stop() {
    this.preview.action = "";
  }
}
export class ExecutionEngine {
  private controller?: AbortController;
  private current: Progress = { state: "idle", preview: initialPreview() };
  get busy() {
    return !!this.controller;
  }
  get progress() {
    return this.current;
  }
  constructor(
    private emit: (progress: Progress) => void = () => {},
  ) {}
  async stop() {
    if (this.controller && !this.controller.signal.aborted) {
      this.set({ state: "stopping" });
      this.controller.abort(new Error("Stopped"));
    }
  }
  private set(p: Partial<Progress>) {
    this.current = { ...this.current, ...p };
    this.emit(structuredClone(this.current));
  }
  async run(input: Program, adapter: Adapter, target?: ExecutionTarget) {
    if (this.busy) throw new Error("Another program is running");
    const controller = new AbortController();
    this.controller = controller;
    this.current = { state: "validating", preview: adapter.preview, ...(target && { target }) };
    this.set({
      blockId: undefined,
      repeatId: undefined,
      iteration: undefined,
      error: undefined,
    });
    try {
      const validation = validateProgram(input);
      if (validation.issues.length)
        throw new Error(validation.issues.map((i) => i.message).join(" "));
      const program = validation.program!;
      const check = (blocks: Block[]) =>
        blocks.forEach((b) => {
          if (!adapter.supports(b))
            throw new Error(`Unsupported block: ${b.type}`);
          if (b.type === "control.repeat") check(b.children);
        });
      check(program.blocks);
      this.set({ state: "running" });
      const execute = async (
        blocks: Block[],
        repeatId?: string,
        iteration?: number,
      ) => {
        for (const b of blocks) {
          controller.signal.throwIfAborted();
          this.set({ blockId: b.id, repeatId, iteration });
          if (b.type === "control.repeat") {
            for (let i = 1; i <= b.params.count; i++) {
              controller.signal.throwIfAborted();
              await execute(b.children, b.id, i);
            }
          } else
            await abortable(
              adapter.execute(b, controller.signal, () => {
                if (!controller.signal.aborted)
                  this.set({ preview: adapter.preview });
              }),
              controller.signal,
            );
        }
      };
      await execute(program.blocks);
      controller.signal.throwIfAborted();
      this.set({
        state: "completed",
        blockId: undefined,
        repeatId: undefined,
        iteration: undefined,
      });
    } catch (error) {
      if (!controller.signal.aborted) controller.abort(error);
      try {
        await adapter.stop();
      } catch (stopError) {
        this.set({
          state: "failed",
          error: `Stop could not be confirmed: ${String(stopError)}`,
        });
        return;
      }
      this.set({
        state: this.current.state === "stopping" ? "cancelled" : "failed",
        error:
          this.current.state === "stopping"
            ? undefined
            : String(error instanceof Error ? error.message : error),
        preview: adapter.preview,
      });
    } finally {
      this.controller = undefined;
    }
  }
}

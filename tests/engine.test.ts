import { afterEach, describe, it, expect, vi } from "vitest";
import {
  registry,
  createBlock,
  newProgram,
  validateProgram,
  readProgram,
  type Block,
} from "../shared/model";
import {
  ExecutionEngine,
  SimulatorAdapter,
  initialPreview,
  pause,
  type Adapter,
  type Progress,
} from "../shared/engine";
afterEach(() => vi.useRealTimers());
const program = (blocks: Block[]) => ({ ...newProgram(), blocks });
describe("versioned programs", () => {
  it("has 24 editor block types, including the firmware actions, each runtime-valid", () => {
    expect(Object.keys(registry)).toHaveLength(24);
    for (const type of Object.keys(registry) as (keyof typeof registry)[])
      expect(validateProgram(program([createBlock(type)])).issues).toEqual([]);
  });
  it("rejects unknown types, future schemas, extra servo parameters and nested loops", () => {
    const p = program([createBlock("action.wave")]);
    expect(
      validateProgram({ ...p, schemaVersion: 2 }).issues.length,
    ).toBeGreaterThan(0);
    expect(() => readProgram({ ...p, schemaVersion: 2 })).toThrow();
    expect(
      validateProgram({
        ...p,
        blocks: [{ id: "x", type: "servo.raw", params: {} }],
      }).issues.length,
    ).toBeGreaterThan(0);
    expect(
      validateProgram({
        ...p,
        blocks: [{ ...p.blocks[0], params: { angle: 180 } }],
      }).issues.length,
    ).toBeGreaterThan(0);
    expect(
      validateProgram(
        program([
          {
            id: "r",
            type: "control.repeat",
            params: { count: 2 },
            children: [createBlock("control.repeat")],
          },
        ]),
      ).issues.length,
    ).toBeGreaterThan(0);
  });
  it("checks duration choices and duplicate ids", () => {
    const b = createBlock("move.forward");
    expect(
      validateProgram(program([{ ...b, params: { duration: 4 } } as Block]))
        .issues.length,
    ).toBeGreaterThan(0);
    expect(
      validateProgram(program([b, b])).issues.some((i) => i.blockId === b.id),
    ).toBe(true);
  });
  it("accepts more than 40 blocks and repeat children and estimates their runtime", () => {
    const waits = () => Array.from({ length: 41 }, () => createBlock("control.wait"));
    const loop: Block = {
      id: "r",
      type: "control.repeat",
      params: { count: 5 },
      children: waits(),
    };
    const result = validateProgram(program([...waits(), loop]));
    expect(result.issues).toEqual([]);
    expect(result.instructions).toBe(246);
    expect(result.seconds).toBe(246);
  });
  it("allows empty repeat and round trips independent of editor", () => {
    const p = program([createBlock("control.repeat")]);
    expect(readProgram(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(validateProgram(p).instructions).toBe(0);
  });
});
describe("sequential execution, progress and cancellation", () => {
  it("executes repeat in order and then continues, without mutating the program", async () => {
    const wave = createBlock("action.wave"),
      face = createBlock("face.set"),
      bow = createBlock("action.bow");
    const p = program([
      {
        id: "loop",
        type: "control.repeat",
        params: { count: 3 },
        children: [wave, face],
      },
      bow,
    ]);
    const before = JSON.stringify(p);
    const order: string[] = [];
    const events: Progress[] = [];
    const adapter: Adapter = {
      preview: initialPreview(),
      supports: () => true,
      execute: async (b) => {
        order.push(b.id);
      },
      stop: async () => {},
    };
    await new ExecutionEngine((e) => events.push(e)).run(p, adapter);
    expect(order).toEqual([
      wave.id,
      face.id,
      wave.id,
      face.id,
      wave.id,
      face.id,
      bow.id,
    ]);
    expect(events.some((e) => e.repeatId === "loop" && e.iteration === 3)).toBe(
      true,
    );
    expect(JSON.stringify(p)).toBe(before);
    expect(events.at(-1)?.state).toBe("completed");
  });
  it("cancels an active wait immediately, stops once and never starts the next instruction", async () => {
    vi.useFakeTimers();
    let calls = 0;
    const stop = vi.fn(async () => {});
    const adapter: Adapter = {
      preview: initialPreview(),
      supports: () => true,
      stop,
      execute: async (_b, s) => {
        calls++;
        await pause(5000, s);
      },
    };
    const engine = new ExecutionEngine();
    const run = engine.run(
      program([createBlock("control.wait"), createBlock("action.wave")]),
      adapter,
    );
    await vi.advanceTimersByTimeAsync(100);
    await engine.stop();
    await run;
    expect(engine.progress.state).toBe("cancelled");
    expect(calls).toBe(1);
    expect(stop).toHaveBeenCalledOnce();
    expect(engine.busy).toBe(false);
  });
  it("preflights unsupported capabilities before starting any instruction", async () => {
    let calls = 0;
    const adapter: Adapter = {
      preview: initialPreview(),
      supports: (b) => b.type !== "move.left",
      execute: async () => {
        calls++;
      },
      stop: async () => {},
    };
    const engine = new ExecutionEngine();
    await engine.run(
      program([createBlock("action.wave"), createBlock("move.left")]),
      adapter,
    );
    expect(calls).toBe(0);
    expect(engine.progress.state).toBe("failed");
  });
  it("retains exclusive ownership and plays past 30 seconds", async () => {
    vi.useFakeTimers();
    const engine = new ExecutionEngine();
    const p = program(Array.from({ length: 41 }, () => createBlock("control.wait")));
    const run = engine.run(p, new SimulatorAdapter());
    await expect(engine.run(program([]), new SimulatorAdapter())).rejects.toThrow("Another");
    await vi.advanceTimersByTimeAsync(30_001);
    expect(engine.progress.state).toBe("running");
    await vi.advanceTimersByTimeAsync(11_000);
    await run;
    expect(engine.progress.state).toBe("completed");
  });
  it("reports a failed stop honestly and retains failed block", async () => {
    const b = createBlock("action.wave");
    const adapter: Adapter = {
      preview: initialPreview(),
      supports: () => true,
      execute: async () => {
        throw new Error("Lost robot");
      },
      stop: async () => {
        throw new Error("Unreachable");
      },
    };
    const engine = new ExecutionEngine();
    await engine.run(program([b]), adapter);
    expect(engine.progress.state).toBe("failed");
    expect(engine.progress.error).toContain("Stop could not be confirmed");
    expect(engine.progress.blockId).toBe(b.id);
  });
  it("simulates relative strafe without rotation, persistent rest and automatic standing", async () => {
    vi.useFakeTimers();
    const sim = new SimulatorAdapter();
    sim.preview.heading = 90;
    const engine = new ExecutionEngine();
    const p = program([
      createBlock("action.rest"),
      createBlock("control.wait"),
      createBlock("move.left"),
    ]);
    const events: Progress[] = [];
    const e = new ExecutionEngine((p) => events.push(p));
    const run = e.run(p, sim);
    await vi.advanceTimersByTimeAsync(4000);
    await run;
    expect(sim.preview.heading).toBe(90);
    expect(sim.preview.x).toBeCloseTo(0);
    expect(sim.preview.y).toBeCloseTo(-35);
    expect(sim.preview.pose).toBe("standing");
    expect(
      events.some(
        (e) => e.preview.pose === "resting" && e.preview.face === "sleepy",
      ),
    ).toBe(true);
    expect(events.some((e) => e.preview.action === "action.stand")).toBe(true);
    expect(engine.busy).toBe(false);
  });
  it("Stop during movement freezes the preview and preserves resting posture", async () => {
    vi.useFakeTimers();
    const sim = new SimulatorAdapter(),
      engine = new ExecutionEngine();
    const run = engine.run(
      program([createBlock("move.forward"), createBlock("action.wave")]),
      sim,
    );
    await vi.advanceTimersByTimeAsync(200);
    await engine.stop();
    await run;
    const pos = sim.preview.y;
    await vi.advanceTimersByTimeAsync(2000);
    expect(sim.preview.y).toBe(pos);
    expect(sim.preview.action).toBe("");
    sim.preview.pose = "resting";
    await sim.stop();
    expect(sim.preview.pose).toBe("resting");
  });
});

describe("complete simulator catalog", () => {
  it("finishes every leaf block and preserves face-only posture", async () => {
    vi.useFakeTimers();
    for (const type of Object.keys(registry) as (keyof typeof registry)[]) {
      if (type === "control.repeat") continue;
      const sim = new SimulatorAdapter();
      if (type === "face.set") sim.preview.pose = "resting";
      const engine = new ExecutionEngine();
      const run = engine.run(program([createBlock(type)]), sim);
      await vi.advanceTimersByTimeAsync(8000);
      await run;
      expect(engine.progress.state, type).toBe("completed");
      if (type === "face.set") expect(sim.preview.pose).toBe("resting");
    }
  });
  it("never fabricates physical support or a confirmed stop", async () => {
    const { SesameRobotAdapter } = await import("../shared/robot");
    const adapter = new SesameRobotAdapter();
    expect(adapter.supports(createBlock("move.left"))).toBe(false);
    await expect(adapter.execute()).rejects.toThrow("unavailable");
    await expect(adapter.stop()).rejects.toThrow("cannot be confirmed");
  });
});

it("stops an unresponsive adapter without waiting for its promise", async () => {
  vi.useFakeTimers();
  const stop = vi.fn(async () => {});
  const adapter: Adapter = {
    preview: initialPreview(),
    supports: () => true,
    execute: () => new Promise(() => {}),
    stop,
  };
  const engine = new ExecutionEngine();
  const run = engine.run(program([createBlock("action.wave")]), adapter);
  await engine.stop();
  await run;
  expect(stop).toHaveBeenCalledOnce();
  expect(engine.progress.state).toBe("cancelled");
});

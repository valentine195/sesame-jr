import { describe, expect, it, vi } from "vitest";
import { createApp } from "../server/app";
import { createRobotMotion } from "../server/robot-motion";
import { ExecutionEngine } from "../shared/engine";
import { createBlock, newProgram } from "../shared/model";

describe("robot program motion", () => {
  it("waits for firmware completion before starting the next block", async () => {
    const sent: string[] = [];
    const idList: string[] = [];
    const transport = vi.fn<typeof fetch>(async (input, options) => {
      const url = new URL(String(input));
      if (options?.method === "POST") {
        const args = options.body as URLSearchParams;
        const id = args.get("id")!;
        idList.push(id);
        sent.push(`${args.get("command")}:${args.get("durationMs")}`);
        return Response.json({ id, state: "running" }, { status: 202 });
      }
      const id = url.searchParams.get("id");
      sent.push("completed");
      return Response.json({ id, state: "completed" });
    });
    const engine = new ExecutionEngine();
    const program = {
      ...newProgram("Robot"),
      blocks: [createBlock("move.forward"), createBlock("turn.left"), createBlock("action.wave")],
    };
    await engine.run(program, createRobotMotion(undefined, undefined, transport)());
    expect(engine.progress.state).toBe("completed");
    expect(sent).toEqual(["forward:1000", "completed", "left:1000", "completed", "wave:0", "completed"]);
    expect(new Set(idList).size).toBe(3);
  });

  it("rejects strafe before sending any commands", async () => {
    const transport = vi.fn<typeof fetch>();
    const engine = new ExecutionEngine();
    await engine.run({
      ...newProgram("Unsupported"),
      blocks: [createBlock("action.wave"), createBlock("move.right")],
    }, createRobotMotion(undefined, undefined, transport)());
    expect(engine.progress).toMatchObject({ state: "failed", error: "Unsupported block: move.right" });
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([true, false])("stops the exact in-flight command, confirmation: %s", async (confirmed) => {
    let id = "";
    const request = vi.fn<typeof fetch>(async (input, options) => {
      const args = options?.body as URLSearchParams | undefined;
      if (String(input).endsWith("/stop")) {
        expect(args?.get("id")).toBe(id);
        return confirmed
          ? Response.json({ id, state: "cancelled" })
          : Response.json({}, { status: 503 });
      }
      id = args!.get("id")!;
      return Response.json({ id, state: "running" });
    });
    const engine = new ExecutionEngine();
    const run = engine.run({
      ...newProgram("Stop"),
      blocks: [createBlock("action.dance"), createBlock("action.wave")],
    }, createRobotMotion(undefined, undefined, request)());
    await engine.stop();
    await run;
    expect(engine.progress.state).toBe(confirmed ? "cancelled" : "failed");
    if (!confirmed) expect(engine.progress.error).toContain("Stop could not be confirmed");
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("requires both opt-in and a connected robot advertising the motion protocol", async () => {
    const motion = vi.fn(createRobotMotion());
    for (const [probe, transport, statusCode] of [
      [async () => ({ connected: false as const, hostname: "sesame-robot.local" }), motion, 503],
      [undefined, undefined, 422],
    ] as const) {
      const app = createApp(":memory:", probe, undefined, undefined, transport);
      try {
        const response = await app.inject({
          method: "POST", url: "/api/execution", payload: { programId: "ignored", target: "robot" },
        });
        expect(response.statusCode).toBe(statusCode);
      } finally {
        await app.close();
      }
    }
    expect(motion).not.toHaveBeenCalled();
  });
});

it("requires firmware to advertise the nine added routines and maps each to its original command", async () => {
  const names = ["swim", "point", "pushup", "cute", "freaky", "worm", "shrug", "dead", "crab"] as const;
  const request = vi.fn<typeof fetch>(async (_input, options) => {
    const args = options?.body as URLSearchParams;
    return Response.json({ id: args.get("id"), state: "completed" });
  });
  const create = createRobotMotion(undefined, undefined, request);
  const original = create();
  const expanded = create(names);
  for (const name of names) {
    const block = createBlock(`action.${name}`);
    if (block.type === "control.repeat") throw new Error("Expected an action");
    expect(original.supports(block)).toBe(false);
    expect(expanded.supports(block)).toBe(true);
    await expanded.execute(block, new AbortController().signal, () => {});
    const payload = request.mock.lastCall?.[1]?.body as URLSearchParams;
    expect(payload.get("command")).toBe(name);
    expect(payload.get("durationMs")).toBe("0");
  }
});

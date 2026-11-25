import { afterEach, expect, it, vi } from "vitest";
import { FacePlaybackAdapter } from "../server/playback";
import { ExecutionEngine } from "../shared/engine";
import { createBlock, newProgram, type Block } from "../shared/model";
import { createApp } from "../server/app";
import { createRobotFaceSender } from "../server/robot-face";

const face = (emotion: "happy" | "love"): Block => ({ id: crypto.randomUUID(), type: "face.set", params: { emotion } });
afterEach(() => vi.useRealTimers());

it("plays repeated face steps sequentially while simulating movements and actions", async () => {
  vi.useFakeTimers();
  const sent: string[] = [];
  const send = vi.fn(async (emotion: Parameters<ReturnType<typeof createRobotFaceSender>>[0]) => { sent.push(emotion); return { emotion, currentFace: emotion }; });
  const adapter = new FacePlaybackAdapter(send);
  const engine = new ExecutionEngine();
  const run = engine.run({ ...newProgram(), blocks: [createBlock("move.left"), { id: crypto.randomUUID(), type: "control.repeat", params: { count: 2 }, children: [face("happy"), createBlock("control.wait"), face("love")] }, createBlock("action.wave")] }, adapter);
  await vi.runAllTimersAsync();
  await run;
  expect(sent).toEqual(["happy", "love", "happy", "love"]);
  expect(engine.progress.state).toBe("completed");
  expect(adapter.preview.x).toBeLessThan(0);
});

it("stops during a pending face request and never sends later pieces", async () => {
  const send = vi.fn(async (_emotion, signal?: AbortSignal) => new Promise<never>((_resolve, reject) => signal!.addEventListener("abort", () => reject(signal!.reason), { once: true })));
  const engine = new ExecutionEngine();
  const run = engine.run({ ...newProgram(), blocks: [face("happy"), face("love")] }, new FacePlaybackAdapter(send));
  await engine.stop();
  await run;
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][1]?.aborted).toBe(true);
  expect(engine.progress.state).toBe("cancelled");
});

it("fails playback on a lost robot connection without advancing to another face", async () => {
  const send = vi.fn().mockRejectedValue(new Error("Robot unavailable"));
  const engine = new ExecutionEngine();
  await engine.run({ ...newProgram(), blocks: [face("happy"), face("love")] }, new FacePlaybackAdapter(send));
  expect(send).toHaveBeenCalledTimes(1);
  expect(engine.progress).toMatchObject({ state: "failed", error: "Robot unavailable" });
});

it("cancels before the transport POST when Stop arrives during the status check", async () => {
  const controller = new AbortController();
  const request = vi.fn<typeof fetch>().mockImplementation(async () => {
    controller.abort(new Error("Stopped"));
    return Response.json({ currentCommand: "", currentFace: "rest", networkConnected: true, apIP: "192.168.4.1" });
  });
  await expect(createRobotFaceSender(undefined, request)("happy", controller.signal)).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(1);
});

it("routes face-enabled playback through the sender while preserving simulator-only and physical gates", async () => {
  const send = vi.fn(async emotion => ({ emotion, currentFace: emotion }));
  const app = createApp(":memory:", undefined, undefined, send);
  const p = { ...newProgram(), blocks: [face("love")] };
  try {
    await app.inject({ method: "PUT", url: `/api/programs/${p.id}`, payload: p });
    expect((await app.inject({ method: "POST", url: "/api/execution", payload: { programId: p.id, target: "simulator-with-faces" } })).statusCode).toBe(202);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0]).toBe("love");
    expect((await app.inject({ method: "POST", url: "/api/robot/face", payload: { emotion: "happy" } })).statusCode).toBe(409);
    await app.inject({ method: "POST", url: "/api/execution/stop" });
    await vi.waitFor(async () => expect((await app.inject("/api/execution")).json().state).toBe("cancelled"));
    send.mockClear();
    expect((await app.inject({ method: "POST", url: "/api/execution", payload: { programId: p.id, target: "simulator" } })).statusCode).toBe(202);
    expect(send).not.toHaveBeenCalled();
    expect((await app.inject({ method: "POST", url: "/api/execution", payload: { programId: p.id, target: "robot" } })).statusCode).toBe(422);
  } finally { await app.close(); }
});

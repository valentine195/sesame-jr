import { describe, expect, it, vi } from "vitest";
import { createApp } from "../server/app";
import { createRobotStatusProbe } from "../server/robot-status";

const status = {
  currentCommand: "",
  currentFace: "happy",
  networkConnected: true,
  apIP: "192.168.4.1",
  networkIP: "192.168.4.25",
};

describe("read-only robot connection", () => {
  it("probes the default hostname and coalesces concurrent requests", async () => {
    const request = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(status));
    const probe = createRobotStatusProbe(undefined, request);
    const results = await Promise.all([probe(), probe()]);
    expect(results).toEqual([
      { connected: true, hostname: "sesame-robot.local", currentCommand: "", currentFace: "happy" },
      { connected: true, hostname: "sesame-robot.local", currentCommand: "", currentFace: "happy" },
    ]);
    expect(request).toHaveBeenCalledExactlyOnceWith(
      "http://sesame-robot.local/api/status",
      expect.objectContaining({ method: "GET", redirect: "error", signal: expect.any(AbortSignal) }),
    );
  });

  it.each([
    () => new Response("unavailable", { status: 503 }),
    () => Response.json({ currentFace: "happy" }),
    () => new Response("invalid JSON"),
    () => Response.json({ ...status, extra: "x".repeat(4096) }),
    () => { throw new Error("Lookup failed"); },
  ])("reports disconnected on a failed or invalid response", async (response) => {
    const probe = createRobotStatusProbe("192.168.4.25", async () => response());
    await expect(probe()).resolves.toEqual({
      connected: false,
      hostname: "192.168.4.25",
    });
  });

  it("rejects public addresses and URLs as server configuration", () => {
    expect(() => createRobotStatusProbe("8.8.8.8")).toThrow("SESAME_ROBOT_HOST");
    expect(() => createRobotStatusProbe("http://sesame-robot.local/")).toThrow("SESAME_ROBOT_HOST");
  });

  it("exposes connection status without enabling physical execution", async () => {
    const request = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(status));
    const app = createApp(":memory:", createRobotStatusProbe("192.168.4.25", request));
    try {
      const response = await app.inject("/api/robot?host=example.com");
      expect(response.json()).toMatchObject({
        connected: true,
        hostname: "192.168.4.25",
        currentFace: "happy",
        capabilities: { physicalExecution: false, completionReporting: false, strafe: false },
      });
      expect(request.mock.calls[0]?.[0]).toBe("http://192.168.4.25/api/status");
      const run = await app.inject({
        method: "POST",
        url: "/api/execution",
        payload: { target: "robot" },
      });
      expect(run.statusCode).toBe(422);
      expect(request).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });
});

import { describe, expect, it, vi } from "vitest";
import { emotions } from "../shared/model";
import { createApp } from "../server/app";
import { createRobotFaceSender } from "../server/robot-face";

const base = { currentCommand: "", currentFace: "rest", networkConnected: true, apIP: "192.168.4.1" };
function firmware() {
  let face = "rest";
  const request = vi.fn<typeof fetch>().mockImplementation(async (_url, options) => {
    if (options?.method === "POST") {
      const payload = JSON.parse(String(options.body));
      expect(Object.keys(payload)).toEqual(["face"]);
      face = payload.face;
      return Response.json({ status: "ok", message: "Face updated" });
    }
    return Response.json({ ...base, currentFace: face, supportedFaces: [...emotions] });
  });
  return request;
}

describe("face-only robot control", () => {
  it.each(emotions)("sends %s with no command field and confirms the reported face", async emotion => {
    const request = firmware();
    await expect(createRobotFaceSender(undefined, request)(emotion)).resolves.toEqual({ emotion, currentFace: emotion });
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls.map(call => call[0])).toEqual([
      "http://sesame-robot.local/api/status", "http://sesame-robot.local/api/command", "http://sesame-robot.local/api/status",
    ]);
    expect(request.mock.calls[1]?.[1]).toMatchObject({ method: "POST", redirect: "error", body: JSON.stringify({ face: emotion }) });
  });

  it("refuses Asleep on old firmware instead of accepting a default-face fallback", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(base));
    await expect(createRobotFaceSender(undefined, request)("asleep")).rejects.toMatchObject({ statusCode: 422 });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("refuses to send a face while an external movement command is active", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ...base, currentCommand: "forward" }));
    await expect(createRobotFaceSender(undefined, request)("love")).rejects.toMatchObject({ statusCode: 409 });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("rejects overlapping requests without sending a second command", async () => {
    const request = firmware();
    let release!: (response: Response) => void;
    request.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    const send = createRobotFaceSender(undefined, request);
    const first = send("love");
    await expect(send("angry")).rejects.toMatchObject({ statusCode: 409 });
    release(Response.json(base));
    await first;
    expect(request.mock.calls.filter(call => call[1]?.method === "POST")).toHaveLength(1);
  });

  it.each(["unavailable", "invalid status", "rejected", "invalid acknowledgement", "unconfirmed"])("does not claim success when %s", async failure => {
    const request = firmware();
    if (failure === "unavailable") request.mockRejectedValueOnce(new Error("Network unavailable"));
    if (failure === "invalid status") request.mockResolvedValueOnce(Response.json({ currentFace: "rest" }));
    if (failure === "rejected" || failure === "invalid acknowledgement" || failure === "unconfirmed") {
      request.mockResolvedValueOnce(Response.json(base));
      request.mockResolvedValueOnce(failure === "rejected" ? new Response("failed", { status: 500 }) : failure === "invalid acknowledgement" ? Response.json({ status: "error" }) : Response.json({ status: "ok" }));
      if (failure === "unconfirmed") request.mockResolvedValueOnce(Response.json(base));
    }
    await expect(createRobotFaceSender(undefined, request)("love")).rejects.toMatchObject({ statusCode: expect.any(Number) });
  });

  it("releases its lock after a network failure so an explicit retry can succeed", async () => {
    const request = firmware().mockRejectedValueOnce(new DOMException("Timeout", "TimeoutError"));
    const send = createRobotFaceSender(undefined, request);
    await expect(send("happy")).rejects.toMatchObject({ statusCode: 503 });
    await expect(send("love")).resolves.toMatchObject({ currentFace: "love" });
  });

  it("accepts only a known emotion, preserves origin protection and keeps motor programs blocked", async () => {
    const send = vi.fn().mockResolvedValue({ emotion: "love", currentFace: "love" });
    const app = createApp(":memory:", undefined, undefined, send);
    try {
      for (const payload of [{ emotion: "forward" }, { emotion: "love", command: "forward" }, { emotion: "love", host: "example.com" }, null]) {
        expect((await app.inject({ method: "POST", url: "/api/robot/face", headers: { "content-type": "application/json" }, payload: JSON.stringify(payload) })).statusCode).toBe(400);
      }
      expect((await app.inject({ method: "POST", url: "/api/robot/face", headers: { origin: "http://other.example" }, payload: { emotion: "love" } })).statusCode).toBe(403);
      expect(send).not.toHaveBeenCalled();
      const result = await app.inject({ method: "POST", url: "/api/robot/face", payload: { emotion: "love" } });
      expect(result.statusCode).toBe(200);
      expect(result.json()).toMatchObject({ currentFace: "love" });
      expect(send).toHaveBeenCalledExactlyOnceWith("love");
      const capabilities = (await app.inject("/api/robot")).json().capabilities;
      expect(capabilities).toMatchObject({ faceControl: true, physicalExecution: false, strafe: false, completionReporting: false });
      expect((await app.inject({ method: "POST", url: "/api/execution", payload: { target: "robot" } })).statusCode).toBe(422);
    } finally { await app.close(); }
  });
});

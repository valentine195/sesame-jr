import { describe, it, expect } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app";
import { initialPreview, pause } from "../shared/engine";
import { createBlock, newProgram, type Program } from "../shared/model";
describe("local API and persistence", () => {
  it("validates controller commands, shares the executor, and stops direct motion", async () => {
    const app = createApp(":memory:", async () => ({
      connected: true, hostname: "sesame-robot.local", currentCommand: "", currentFace: "happy",
      motionProtocol: 1, motionCommands: ["forward"],
    }), undefined, undefined, () => ({
      preview: initialPreview(),
      supports: (block) => block.type === "move.forward",
      execute: async (block, signal) => {
        expect(block.params).toEqual({ duration: 1 });
        await pause(3000, signal);
      },
      stop: async () => {},
    }));
    try {
      const send = (type: string) => app.inject({ method: "POST", url: "/api/robot/control", payload: { type } });
      expect((await send("servo.raw")).statusCode).toBe(400);
      expect((await send("action.wave")).statusCode).toBe(422);
      expect((await send("move.forward")).statusCode).toBe(202);
      expect((await app.inject("/api/execution")).json().state).toBe("running");
      expect((await send("move.forward")).statusCode).toBe(409);
      expect((await app.inject({ method: "POST", url: "/api/execution/stop" })).statusCode).toBe(200);
      expect((await app.inject("/api/execution")).json().state).toBe("cancelled");
    } finally {
      await app.close();
    }
  });
  it("saves across server restarts, duplicates with fresh ids and deletes", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sesame-test-"));
    const path = join(dir, "test.sqlite");
    let app = createApp(path);
    try {
      const p = {
        ...newProgram("Test adventure"),
        blocks: Array.from({ length: 41 }, () => createBlock("control.wait")),
      };
      const saved = await app.inject({
        method: "PUT",
        url: `/api/programs/${p.id}`,
        payload: p,
      });
      expect(saved.statusCode).toBe(200);
      await app.close();
      app = createApp(path);
      const loaded = await app.inject(`/api/programs/${p.id}`);
      expect(loaded.json().blocks).toEqual(p.blocks);
      const copy = (
        await app.inject({
          method: "POST",
          url: `/api/programs/${p.id}/duplicate`,
          payload: {},
        })
      ).json() as Program;
      expect(copy.id).not.toBe(p.id);
      expect(copy.blocks[0].id).not.toBe(p.blocks[0].id);
      expect(
        (await app.inject({ method: "DELETE", url: `/api/programs/${p.id}` }))
          .statusCode,
      ).toBe(204);
      expect((await app.inject(`/api/programs/${p.id}`)).statusCode).toBe(404);
    } finally {
      await app.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("rejects robot runs, unsafe inputs and cross-origin writes; serializes runs", async () => {
    const app = createApp();
    try {
      const p = (await app.inject("/api/programs")).json()[0] as Program;
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/execution",
            payload: { programId: p.id, target: "robot" },
          })
        ).statusCode,
      ).toBe(422);
      expect((await app.inject("/api/robot")).json().capabilities.strafe).toBe(
        false,
      );
      expect(
        (
          await app.inject({
            method: "PUT",
            url: `/api/programs/${p.id}`,
            payload: { ...p, schemaVersion: 99 },
          })
        ).statusCode,
      ).toBe(400);
      expect(
        (
          await app.inject({
            method: "DELETE",
            url: `/api/programs/${p.id}`,
            headers: { origin: "https://elsewhere.example" },
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            url: "/api/programs",
            headers: { host: "evil.example" },
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/execution",
            payload: { programId: p.id, target: "simulator" },
          })
        ).statusCode,
      ).toBe(202);
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/execution",
            payload: { programId: p.id, target: "simulator" },
          })
        ).statusCode,
      ).toBe(409);
      await app.inject({
        method: "POST",
        url: "/api/execution/stop",
        payload: {},
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect((await app.inject("/api/execution")).json().state).toBe(
        "cancelled",
      );
    } finally {
      await app.close();
    }
  });
});

it("keeps deleted programs in durable Trash, rejects stale saves and restores exact blocks", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sesame-trash-"));
  const path = join(dir, "trash.sqlite");
  let app = createApp(path);
  try {
    const p = {
      ...newProgram("قصهٔ Sesame می‌رقصد 🦊 中文"),
      blocks: [
        {
          id: crypto.randomUUID(),
          type: "control.repeat" as const,
          params: { count: 3 },
          children: [createBlock("action.wave"), createBlock("face.set")],
        },
      ],
    };
    await app.inject({
      method: "PUT",
      url: `/api/programs/${p.id}`,
      payload: p,
    });
    await app.inject({ method: "DELETE", url: `/api/programs/${p.id}` });
    await app.inject({ method: "DELETE", url: `/api/programs/${p.id}` });
    const trashed = (await app.inject("/api/trash")).json();
    expect(trashed.filter((x: Program) => x.id === p.id)).toHaveLength(1);
    expect(trashed[0].blocks).toEqual(p.blocks);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/programs/${p.id}`,
          payload: p,
        })
      ).statusCode,
    ).toBe(409);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/execution",
          payload: { programId: p.id, target: "simulator" },
        })
      ).statusCode,
    ).toBe(404);
    await app.close();
    app = createApp(path);
    const restored = (
      await app.inject({
        method: "POST",
        url: `/api/programs/${p.id}/restore`,
        payload: {},
      })
    ).json();
    expect(restored.id).toBe(p.id);
    expect(restored.name).toBe(p.name);
    expect(restored.blocks).toEqual(p.blocks);
    expect(restored.createdAt).toBe(p.createdAt);
    expect((await app.inject("/api/trash")).json()).toHaveLength(0);
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/programs/${p.id}/restore`,
          payload: {},
        })
      ).json(),
    ).toEqual(restored);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/programs/unknown/restore",
          payload: {},
        })
      ).statusCode,
    ).toBe(404);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
});
it("does not reseed deleted creations when only Trash remains", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sesame-empty-"));
  const path = join(dir, "empty.sqlite");
  let app = createApp(path);
  try {
    const programs = (await app.inject("/api/programs")).json() as Program[];
    for (const p of programs)
      await app.inject({ method: "DELETE", url: `/api/programs/${p.id}` });
    await app.close();
    app = createApp(path);
    expect((await app.inject("/api/programs")).json()).toEqual([]);
    expect((await app.inject("/api/trash")).json()).toHaveLength(
      programs.length,
    );
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
});

describe("hosted HTTPS origin", () => {
  it("accepts its configured origin and rejects cross-origin writes", async () => {
    const app = createApp(":memory:", undefined, "https://robots.javalent.com");
    try {
      const headers = { host: "robots.javalent.com", origin: "https://robots.javalent.com" };
      const programs = await app.inject({ url: "/api/programs", headers });
      expect(programs.statusCode).toBe(200);
      const program = programs.json()[0] as Program;
      const save = (origin: string, host = headers.host) => app.inject({
        method: "PUT",
        url: `/api/programs/${program.id}`,
        headers: { host, origin },
        payload: { ...program, name: "Saved over HTTPS" },
      });
      expect((await save(headers.origin)).statusCode).toBe(200);
      expect((await save("https://elsewhere.example")).statusCode).toBe(403);
      expect((await save("http://robots.javalent.com")).statusCode).toBe(403);
      expect((await save(headers.origin, "127.0.0.1")).statusCode).toBe(403);
      expect((await app.inject({
        url: "/api/programs", headers: { host: "elsewhere.example" },
      })).statusCode).toBe(403);
    } finally {
      await app.close();
    }
  });

  it("rejects paths and credentials in the configured public origin", () => {
    expect(() => createApp(":memory:", undefined, "https://robots.javalent.com/path")).toThrow("SESAME_PUBLIC_ORIGIN");
    expect(() => createApp(":memory:", undefined, "https://user:password@robots.javalent.com")).toThrow("SESAME_PUBLIC_ORIGIN");
  });
});

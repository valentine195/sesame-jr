import Fastify from "fastify";
import type { createRobotMotion } from "./robot-motion";
import { controllerControls } from "../shared/controller";
import { FacePlaybackAdapter } from "./playback";
import { z } from "zod";
import { RobotFaceError, type createRobotFaceSender } from "./robot-face";
import { DatabaseSync } from "node:sqlite";
import { ExecutionEngine, SimulatorAdapter } from "../shared/engine";
import {
  programSchema,
  emotions,
  newProgram,
  cloneBlock,
  createBlock,
  type Program,
} from "../shared/model";
import type { ServerResponse } from "node:http";
import { firmwareCapabilities } from "../shared/robot";
import { defaultRobotHostname, type createRobotStatusProbe } from "./robot-status";

export function createApp(
  dbPath = ":memory:",
  robotStatus?: ReturnType<typeof createRobotStatusProbe>,
  publicOrigin?: string,
  robotFace?: ReturnType<typeof createRobotFaceSender>,
  robotMotion?: ReturnType<typeof createRobotMotion>,
) {
  const publicAddress = publicOrigin ? new URL(publicOrigin) : undefined;
  if (
    publicAddress &&
    (!["http:", "https:"].includes(publicAddress.protocol) ||
      publicAddress.username || publicAddress.password ||
      publicAddress.pathname !== "/" || publicAddress.search || publicAddress.hash)
  ) {
    throw new Error("SESAME_PUBLIC_ORIGIN must be an HTTP or HTTPS origin.");
  }
  const app = Fastify({ logger: false, bodyLimit: 100_000 });
  const db = new DatabaseSync(dbPath);
  db.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS programs (id TEXT PRIMARY KEY, json TEXT NOT NULL); CREATE TABLE IF NOT EXISTS deleted_programs (id TEXT PRIMARY KEY, json TEXT NOT NULL, deletedAt TEXT NOT NULL);",
  );
  const clients = new Set<ServerResponse>();
  const engine = new ExecutionEngine((progress) => {
    for (const client of clients)
      client.write(`data: ${JSON.stringify(progress)}\n\n`);
  });
  app.addHook("onRequest", async (req, reply) => {
    // Accept the configured public address and local development hosts.
    const host = req.headers.host?.startsWith("[")
      ? req.headers.host.slice(0, req.headers.host.indexOf("]") + 1)
      : (req.headers.host?.split(":")[0] ?? "");
    const configuredHost = publicAddress?.host === req.headers.host?.toLowerCase();
    const allowed =
      configuredHost ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      host.endsWith(".local") ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host);
    if (!allowed)
      return reply
        .code(403)
        .send({ error: "Use the configured Sesame Jr. address or a private LAN address." });
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.headers.origin &&
      req.headers.origin !==
        (configuredHost ? publicAddress!.origin : `http://${req.headers.host}`)
    )
      return reply
        .code(403)
        .send({ error: "Only same-origin requests are allowed." });
  });
  const get = (id: string) => {
    const row = db.prepare("SELECT json FROM programs WHERE id=?").get(id) as
      { json: string } | undefined;
    return row ? (JSON.parse(row.json) as Program) : undefined;
  };
  const save = (p: Program) =>
    db
      .prepare(
        "INSERT INTO programs(id,json) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json",
      )
      .run(p.id, JSON.stringify(p));
  if (
    !db.prepare("SELECT id FROM programs LIMIT 1").get() &&
    !db.prepare("SELECT id FROM deleted_programs LIMIT 1").get()
  ) {
    const p = newProgram("Hello, Sesame!");
    p.blocks = [
      { id: crypto.randomUUID(), type: "action.wave", params: {} },
      {
        id: crypto.randomUUID(),
        type: "move.forward",
        params: { duration: 1 },
      },
      {
        id: crypto.randomUUID(),
        type: "face.set",
        params: { emotion: "love" },
      },
    ];
    save(p);
    const bedtime = newProgram("Sesame’s bedtime");
    bedtime.blocks = [
      createBlock("action.wave"),
      createBlock("face.set"),
      {
        id: crypto.randomUUID(),
        type: "control.wait",
        params: { duration: 2 },
      },
      createBlock("action.rest"),
    ];
    save(bedtime);
    const dance = newProgram("Dance party");
    dance.blocks = [
      {
        id: crypto.randomUUID(),
        type: "control.repeat",
        params: { count: 3 },
        children: [
          createBlock("action.dance"),
          {
            id: crypto.randomUUID(),
            type: "face.set",
            params: { emotion: "excited" },
          },
          createBlock("control.wait"),
        ],
      },
      createBlock("action.bow"),
    ];
    save(dance);
  }
  app.get("/api/programs", async () =>
    (db.prepare("SELECT json FROM programs").all() as { json: string }[])
      .map((r) => JSON.parse(r.json))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
  app.get<{ Params: { id: string } }>(
    "/api/programs/:id",
    async (req, reply) =>
      get(req.params.id) ??
      reply.code(404).send({ error: "Program not found" }),
  );
  app.put<{ Params: { id: string } }>(
    "/api/programs/:id",
    async (req, reply) => {
      const result = programSchema.safeParse(req.body);
      if (!result.success || result.data.id !== req.params.id)
        return reply.code(400).send({ error: "Invalid program format" });
      if (
        db
          .prepare("SELECT id FROM deleted_programs WHERE id=?")
          .get(req.params.id)
      )
        return reply.code(409).send({
          error: "This program is in Trash. Restore it before saving.",
        });
      const p = {
        ...result.data,
        updatedAt: new Date().toISOString(),
      } as Program;
      save(p);
      return p;
    },
  );
  app.get("/api/trash", async () =>
    (
      db
        .prepare(
          "SELECT json,deletedAt FROM deleted_programs ORDER BY deletedAt DESC",
        )
        .all() as { json: string; deletedAt: string }[]
    ).map((row) => ({ ...JSON.parse(row.json), deletedAt: row.deletedAt })),
  );
  app.delete<{ Params: { id: string } }>(
    "/api/programs/:id",
    async (req, reply) => {
      // One durable transaction makes deletion recoverable, including across restarts.
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare(
          "INSERT OR IGNORE INTO deleted_programs(id,json,deletedAt) SELECT id,json,? FROM programs WHERE id=?",
        ).run(new Date().toISOString(), req.params.id);
        db.prepare("DELETE FROM programs WHERE id=?").run(req.params.id);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return reply.code(204).send();
    },
  );
  app.post<{ Params: { id: string } }>(
    "/api/programs/:id/restore",
    async (req, reply) => {
      const row = db
        .prepare("SELECT json FROM deleted_programs WHERE id=?")
        .get(req.params.id) as { json: string } | undefined;
      if (!row) {
        const existing = get(req.params.id);
        return (
          existing ??
          reply.code(404).send({ error: "This program is not in Trash." })
        );
      }
      if (get(req.params.id))
        return reply.code(409).send({
          error:
            "A program with this ID already exists. Nothing was overwritten.",
        });
      const restored = {
        ...JSON.parse(row.json),
        updatedAt: new Date().toISOString(),
      } as Program;
      db.exec("BEGIN IMMEDIATE");
      try {
        save(restored);
        db.prepare("DELETE FROM deleted_programs WHERE id=?").run(
          req.params.id,
        );
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return restored;
    },
  );
  app.post<{ Params: { id: string } }>(
    "/api/programs/:id/duplicate",
    async (req, reply) => {
      const original = get(req.params.id);
      if (!original)
        return reply.code(404).send({ error: "Program not found" });
      const p = {
        ...newProgram(`${original.name.slice(0, 70)} copy`),
        blocks: original.blocks.map(cloneBlock),
      };
      save(p);
      return p;
    },
  );
  app.get("/api/robot", async (_req, reply) => {
    reply.header("Cache-Control", "no-store");
    const status = robotStatus
      ? await robotStatus()
      : { connected: false, hostname: defaultRobotHostname };
    const motionReady = !!robotMotion && status.connected && "motionProtocol" in status && status.motionProtocol === 1;
    return { ...status, capabilities: {
      ...firmwareCapabilities,
      faceControl: !!robotFace,
      ...(motionReady ? {
        physicalExecution: true, completionReporting: true, firmwareBoundedMotion: true,
        reason: "Left and right strafe are still simulator-only.",
      } : {}),
    } };
  });
  app.post("/api/robot/face", async (req, reply) => {
    const face = z.object({ emotion: z.enum(emotions) }).strict().safeParse(req.body);
    if (!face.success) return reply.code(400).send({ error: "Choose one of the supported faces. Only an emotion is accepted." });
    if (!robotFace) return reply.code(503).send({ error: "Robot face controls are unavailable." });
    if (engine.busy) return reply.code(409).send({ error: "Stop the running program before changing the robot's face." });
    try { return await robotFace(face.data.emotion); }
    catch (error) {
      if (error instanceof RobotFaceError) return reply.code(error.statusCode).send({ error: error.message });
      return reply.code(503).send({ error: "Could not confirm the robot's face. Please try again." });
    }
  });
  app.post("/api/robot/control", async (req, reply) => {
    const body = z.object({ type: z.string() }).strict().safeParse(req.body);
    const control = body.success && controllerControls.find(({ type }) => type === body.data.type);
    if (!control) return reply.code(400).send({ error: "Choose a controller button." });
    const status = await robotStatus?.();
    if (!robotMotion || !status?.connected || status.motionProtocol !== 1)
      return reply.code(503).send({ error: "Connect a robot with the program motion firmware first." });
    if (engine.busy || status.currentCommand.trim())
      return reply.code(409).send({ error: "Sesame is already running a command." });
    const adapter = robotMotion(status.motionCommands);
    const block = createBlock(control.type);
    if (!adapter.supports(block))
      return reply.code(422).send({ error: "This action is unavailable on the robot’s firmware." });
    const command = newProgram(control.label);
    command.blocks = [block];
    void engine.run(command, adapter, "robot");
    return reply.code(202).send({ accepted: true });
  });
  app.get("/api/execution", async () => engine.progress);
  app.post("/api/execution", async (req, reply) => {
    const body = req.body as { programId?: string; target?: string };
    const target = body?.target;
    if (target !== "simulator" && target !== "simulator-with-faces" && target !== "robot")
      return reply.code(422).send({ error: firmwareCapabilities.reason });
    let advertisedCommands: string[] | undefined;
    if (target === "robot") {
      if (!robotMotion)
        return reply.code(422).send({ error: firmwareCapabilities.reason });
      const status = await robotStatus?.();
      if (!status?.connected || status.motionProtocol !== 1)
        return reply.code(503).send({ error: "Connect a robot with the program motion firmware first." });
      advertisedCommands = status.motionCommands;
    }
    if (engine.busy)
      return reply
        .code(409)
        .send({ error: "Another program is running. Stop it first." });
    const p = get(body.programId ?? "");
    if (!p) return reply.code(404).send({ error: "Program not found" });
    if (body.target === "simulator-with-faces" && !robotFace)
      return reply.code(503).send({ error: "Robot face controls are unavailable. Use simulator playback instead." });
    const adapter = target === "robot" ? robotMotion!(advertisedCommands)
      : target === "simulator-with-faces" ? new FacePlaybackAdapter(robotFace!) : new SimulatorAdapter();
    void engine.run(p, adapter, target);
    return reply.code(202).send({ accepted: true });
  });
  app.post("/api/execution/stop", async () => {
    await engine.stop();
    return { requested: true };
  });
  app.get("/api/events", async (req, reply) => {
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    clients.add(res);
    res.write(`data: ${JSON.stringify(engine.progress)}\n\n`);
    const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 15000);
    req.raw.on("close", () => {
      clearInterval(heartbeat);
      clients.delete(res);
    });
  });
  app.addHook("preClose", async () => {
    await engine.stop();
    for (const client of clients) client.end();
    clients.clear();
  });
  app.addHook("onClose", async () => {
    db.close();
  });
  return app;
}

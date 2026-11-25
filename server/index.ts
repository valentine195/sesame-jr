import { mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app";
import { createRobotStatusProbe } from "./robot-status";
import { createRobotMotion } from "./robot-motion";
import { createRobotFaceSender } from "./robot-face";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
await mkdir(resolve(root, "data"), { recursive: true });
const robotFace = createRobotFaceSender(process.env.SESAME_ROBOT_HOST);
const app = createApp(
  process.env.SESAME_DB ?? resolve(root, "data/programs.sqlite"),
  createRobotStatusProbe(process.env.SESAME_ROBOT_HOST),
  process.env.SESAME_PUBLIC_ORIGIN,
  robotFace,
  process.env.SESAME_ENABLE_MOTION === "1"
    ? createRobotMotion(process.env.SESAME_ROBOT_HOST, robotFace)
    : undefined,
);
if (process.env.NODE_ENV === "production") {
  const { default: staticPlugin } = await import("@fastify/static");
  await app.register(staticPlugin, { root: resolve(root, "dist") });
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    server: {
      middlewareMode: true,
      hmr: {
        host: process.env.HOST ?? "127.0.0.1",
        port: Number(process.env.PORT ?? 3000) + 20000,
      },
    },
    appType: "spa",
  });
  app.setNotFoundHandler((req, reply) => {
    reply.hijack();
    vite.middlewares(req.raw, reply.raw);
  });
  app.addHook("onClose", async () => vite.close());
}
const host = process.env.HOST ?? "127.0.0.1",
  port = Number(process.env.PORT ?? 3000);
await app.listen({ host, port });
console.log(
  `Sesame Jr. is ready at http://${host === "0.0.0.0" ? "localhost" : host}:${port}`,
);
for (const event of ["SIGINT", "SIGTERM"] as const)
  process.on(event, () => {
    void app.close().then(() => process.exit());
  });

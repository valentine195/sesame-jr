import { randomUUID } from "node:crypto";
import { z } from "zod";
import { initialPreview, pause, type Adapter } from "../shared/engine";
import type { Block } from "../shared/model";
import { controllerControls, originalMotionCommands } from "../shared/controller";
import { defaultRobotHostname, readStatusBody, validateRobotHostname } from "./robot-status";
import type { createRobotFaceSender } from "./robot-face";

const motionStatus = z.object({
  id: z.string(),
  state: z.enum(["running", "completed", "cancelled", "fault"]),
});

export function createRobotMotion(
  hostname = defaultRobotHostname,
  sendFace?: ReturnType<typeof createRobotFaceSender>,
  request: typeof fetch = fetch,
): (supportedCommands?: readonly string[]) => Adapter {
  validateRobotHostname(hostname);

  async function readMotion(path: string, id: string, signal: AbortSignal, body?: URLSearchParams) {
    const response = await request(`http://${hostname}/api/program-motion${path}`, {
      method: body ? "POST" : "GET",
      body,
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(1500)]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(response.status === 409 ? "The robot is busy." : "The robot rejected or lost the movement request.");
    }
    const result = motionStatus.safeParse(await readStatusBody(response));
    if (!result.success || result.data.id !== id) throw new Error("The robot did not confirm this movement.");
    return result.data.state;
  }

  return (supportedCommands = originalMotionCommands) => {
    const commandFor = (type: Block["type"]) => {
      const command = controllerControls.find((control) => control.type === type)?.command;
      return command && supportedCommands.includes(command) ? command : undefined;
    };
    let activeId: string | undefined;
    const preview = initialPreview();
    return {
      preview,
      supports(block) {
        return !!commandFor(block.type) || block.type === "control.repeat" ||
          block.type === "control.wait" || (block.type === "face.set" && !!sendFace);
      },
      async execute(block, signal, update) {
        signal.throwIfAborted();
        preview.action = block.type;
        update();
        if (block.type === "control.wait") {
          await pause(block.params.duration * 1000, signal);
        } else if (block.type === "face.set" && sendFace) {
          await sendFace(block.params.emotion, signal);
          preview.face = block.params.emotion;
        } else {
          const command = commandFor(block.type);
          if (!command) throw new Error(`Unsupported on the robot: ${block.type}`);
          const id = randomUUID();
          activeId = id;
          const durationMs = "duration" in block.params ? block.params.duration * 1000 : 0;
          const body = new URLSearchParams({ id, command, durationMs: String(durationMs) });
          const motionSignal = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
          let state = await readMotion("", id, motionSignal, body);
          while (state === "running") {
            await pause(80, motionSignal);
            state = await readMotion(`?id=${id}`, id, motionSignal);
          }
          activeId = undefined;
          if (state !== "completed") throw new Error(`The robot reported movement ${state}.`);
          if (block.type === "action.stand") preview.pose = "standing";
          if (block.type === "action.rest" || block.type === "action.dead") preview.pose = "resting";
          else if (block.type.startsWith("action.")) preview.pose = "standing";
        }
        preview.action = "";
        update();
      },
      async stop() {
        if (!activeId) return;
        const id = activeId;
        const signal = AbortSignal.timeout(3500);
        let state = await readMotion("/stop", id, signal, new URLSearchParams({ id }));
        while (state === "running") {
          await pause(80, signal);
          state = await readMotion(`?id=${id}`, id, signal);
        }
        activeId = undefined;
        preview.action = "";
      },
    };
  };
}

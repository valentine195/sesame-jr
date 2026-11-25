import { emotions } from "../shared/model";
import { defaultRobotHostname, readFirmwareStatus, readStatusBody, validateRobotHostname } from "./robot-status";

type Emotion = (typeof emotions)[number];
export class RobotFaceError extends Error {
  constructor(public readonly statusCode: number, message: string) { super(message); }
}

/** Dedicated face-only transport. Never accepts commands, URLs, poses or motors. */
export function createRobotFaceSender(hostname = defaultRobotHostname, request: typeof fetch = fetch) {
  validateRobotHostname(hostname);
  let busy = false;
  return async (emotion: Emotion, signal?: AbortSignal) => {
    signal?.throwIfAborted();
    if (!emotions.includes(emotion)) throw new RobotFaceError(400, "Choose one of the supported faces.");
    if (busy) throw new RobotFaceError(409, "A face is already being sent. Please wait.");
    busy = true;
    try {
      const before = await readFirmwareStatus(hostname, request, signal);
      if (!before) throw new RobotFaceError(503, "Could not reach the robot. Check its connection and try again.");
      if (emotion === "asleep" && !before.supportedFaces?.includes("asleep")) throw new RobotFaceError(422, "Update the robot firmware to use the Asleep face. Sleepy is still available.");
      if (before.currentCommand.trim()) throw new RobotFaceError(409, "The robot has an active movement command. Wait until it is idle.");
      signal?.throwIfAborted();
      const response = await request(`http://${hostname}/api/command`, {
        method: "POST", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ face: emotion }),
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(1500)]) : AbortSignal.timeout(1500),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new RobotFaceError(502, "The robot did not accept the face. Please try again.");
      }
      const acknowledgement = await readStatusBody(response);
      if (!acknowledgement || typeof acknowledgement !== "object" || !("status" in acknowledgement) || acknowledgement.status !== "ok")
        throw new RobotFaceError(502, "The robot did not acknowledge the face. Please try again.");
      const after = await readFirmwareStatus(hostname, request, signal);
      if (!after || after.currentFace !== emotion || after.currentCommand.trim())
        throw new RobotFaceError(502, "The face was sent, but the robot's display state could not be confirmed. Check the robot before trying again.");
      return { emotion, currentFace: after.currentFace };
    } catch (error) {
      if (error instanceof RobotFaceError) throw error;
      throw new RobotFaceError(503, "Could not confirm the robot's face. Check its connection before trying again.");
    } finally { busy = false; }
  };
}

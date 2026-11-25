import { isIPv4 } from "node:net";
import { z } from "zod";

export const defaultRobotHostname = "sesame-robot.local";

const firmwareStatusSchema = z.object({
  currentCommand: z.string().max(64),
  currentFace: z.string().max(64),
  supportedFaces: z.array(z.string().max(32)).max(64).optional(),
  motionProtocol: z.literal(1).optional(),
  motionCommands: z.array(z.string().max(24)).max(30).optional(),
  networkConnected: z.boolean(),
  apIP: z.ipv4(),
  networkIP: z.ipv4().optional(),
});

type RobotStatus =
  | { connected: false; hostname: string }
  | { connected: true; hostname: string; currentCommand: string; currentFace: string; supportedFaces?: string[]; motionProtocol?: 1; motionCommands?: string[] };

function isPrivateAddress(hostname: string) {
  if (!isIPv4(hostname)) return false;
  const [first, second] = hostname.split(".").map(Number);
  return first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168);
}

export async function readStatusBody(response: Response) {
  if (!response.body) return undefined;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      size += value.byteLength;
      if (size > 4096) return undefined;
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    // Stop reading if the device sends more than a status response.
    await reader.cancel().catch(() => {});
  }
}

export function validateRobotHostname(hostname: string) {
  if (
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.local$/i.test(hostname) &&
    !isPrivateAddress(hostname)
  ) {
    throw new Error("SESAME_ROBOT_HOST must be a .local hostname or private IPv4 address.");
  }
}

export async function readFirmwareStatus(hostname: string, request: typeof fetch = fetch, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const response = await request(`http://${hostname}/api/status`, {
    method: "GET", redirect: "error", signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(1500)]) : AbortSignal.timeout(1500),
  });
  if (!response.ok) { await response.body?.cancel(); return undefined; }
  const result = firmwareStatusSchema.safeParse(await readStatusBody(response));
  return result.success ? result.data : undefined;
}

export function createRobotStatusProbe(
  hostname = defaultRobotHostname,
  request: typeof fetch = fetch,
): () => Promise<RobotStatus> {
  validateRobotHostname(hostname);

  const offline: RobotStatus = { connected: false, hostname };
  let lastStatus: RobotStatus = offline;
  let refreshAfter = 0;
  let pending: Promise<RobotStatus> | undefined;

  async function check(): Promise<RobotStatus> {
    try {
      const result = await readFirmwareStatus(hostname, request);
      if (!result) return offline;
      const { currentCommand, currentFace, supportedFaces, motionProtocol, motionCommands } = result;
      return { connected: true, hostname, currentCommand, currentFace, ...(motionProtocol ? { motionProtocol, motionCommands } : {}), ...(supportedFaces ? { supportedFaces } : {}) };
    } catch {
      return offline;
    }
  }

  return () => {
    if (Date.now() < refreshAfter) return Promise.resolve(lastStatus);
    pending ??= check().then((status) => {
      lastStatus = status;
      refreshAfter = Date.now() + 2000;
      pending = undefined;
      return status;
    });
    return pending;
  };
}

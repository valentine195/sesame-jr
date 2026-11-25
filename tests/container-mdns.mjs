// Run against the built Linux image; uses a fake Avahi socket and no robot.
// docker run --rm --platform linux/amd64 --user 0 -i sesame-jr:mdns node --input-type=module < tests/container-mdns.mjs
import assert from "node:assert/strict";
import { mkdir, chmod, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { spawn } from "node:child_process";

const socketPath = "/run/avahi-daemon/socket";
await mkdir("/run/avahi-daemon", { recursive: true });
let address = "192.168.4.25";
let queries = 0;
const server = createServer(socket => {
  socket.setTimeout(3000, () => socket.destroy());
  socket.once("data", data => {
    const query = data.toString().trim();
    assert.equal(query, "RESOLVE-HOSTNAME-IPV4 sesame-robot.local");
    queries++;
    socket.end(`+ 2 0 sesame-robot.local ${address}\n`);
  });
});
await new Promise((resolve, reject) => { server.once("error", reject); server.listen(socketPath, resolve); });
await chmod(socketPath, 0o666);

async function lookup() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e",
      'import {lookup} from "node:dns/promises"; console.log((await lookup("sesame-robot.local", {family:4})).address);'
    ], { uid: 1000, gid: 1000 });
    let stdout = "", stderr = "";
    child.stdout.on("data", data => { stdout += data; });
    child.stderr.on("data", data => { stderr += data; });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(stdout.trim()) : reject(new Error(stderr)));
  });
}
try {
  assert.equal(await lookup(), "192.168.4.25");
  address = "192.168.4.77";
  assert.equal(await lookup(), "192.168.4.77");
  assert.equal(queries, 2);
  await new Promise(resolve => server.close(resolve));
  await assert.rejects(lookup(), /ENOTFOUND|EAI_AGAIN/);
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(socketPath, resolve); });
  await chmod(socketPath, 0o666);
  assert.equal(await lookup(), "192.168.4.77");
  console.log("PASS: app-user mDNS lookup follows address changes, fails when unavailable, and recovers after resolver restart.");
} finally {
  await new Promise(resolve => server.close(resolve));
  await rm(socketPath, { force: true });
}

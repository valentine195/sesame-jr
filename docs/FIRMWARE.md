# Stock firmware review — 2026-11-10

Inspected upstream `dorianborian/sesame-robot`, commit `bb87021c3792a7fb2dc3c2f1d4322c437e58622e`, from a read-only clone in this task's `work/` directory. No firmware was modified or flashed and no hardware connection was attempted.

Primary sources:

- [Firmware API documentation](https://github.com/dorianborian/sesame-robot/blob/bb87021c3792a7fb2dc3c2f1d4322c437e58622e/firmware/README.md)
- [HTTP handlers and main loop](https://github.com/dorianborian/sesame-robot/blob/bb87021c3792a7fb2dc3c2f1d4322c437e58622e/firmware/sesame-firmware-main.ino)
- [Movement sequences](https://github.com/dorianborian/sesame-robot/blob/bb87021c3792a7fb2dc3c2f1d4322c437e58622e/firmware/movement-sequences.h)

`GET /api/status` reports `currentCommand`, `currentFace`, connection and IP fields. It has no per-command identifier or terminal execution result. `POST /api/command` sets a command/face and immediately responds. That response cannot establish animation completion.

The main loop maps `forward`/`backward` to walking and `left`/`right` to turning. It exposes the approved pose/action routines, but no independent lateral translation command. The command handler does not enforce a supplied movement duration or watchdog.

Stop clears `currentCommand`. Some gait interruption paths (`pressingCheck`) subsequently call `runStandPose(1)`, while `delayWithFace` services networking without universally cancelling the enclosing animation. These are incompatible with the required safe interruption contract. An HTTP stop acknowledgement is not proof that all motion ceased.

Consequently `SesameRobotAdapter` refuses every physical program in this milestone. The application reports completion reporting, bounded motion, calibrated lateral motion and physical execution as unsupported. Those flags describe this inspected stock firmware profile, not a successful probe of a connected robot.

Before enabling physical execution, implement command IDs and observable completion/cancellation/fault outcomes; firmware-enforced motion deadlines; cancellation through every routine without an implicit stand; exclusive server-owned command transport; and calibrated safe lateral gaits. Validate all of this on assembled hardware. No fallback may turn/walk/turn for a strafe or substitute estimated timers for confirmation.

## Read-only connection check

`GET /api/robot` checks the stock firmware's status from the Sesame Jr. server.
The server tries `sesame-robot.local` by default. Set `SESAME_ROBOT_HOST` to a
reserved private IPv4 address or a different `.local` hostname if the server
cannot resolve the default name. This setting belongs on the Mac or in the
deployment environment and is never supplied by a browser request.

A matching firmware response reports the robot's current face and command.
This reports reachability and the firmware's current state. It leaves physical
execution capabilities disabled. A failed lookup, timeout or unexpected response
reports the robot as disconnected.


## Dynamic discovery in Kubernetes — 2026-11-17

The app keeps the robot identity `sesame-robot.local`; the deployed configuration contains no robot IP override or static hosts entry. The Linux runtime includes `libnss-mdns` and uses `files mdns4_minimal [NOTFOUND=return] dns` for host resolution. The app container mounts the node's `/run/avahi-daemon` directory read-only and uses its existing Avahi simple-protocol resolver socket. This provides LAN multicast discovery without host networking, a D-Bus mount, a privileged application container, or a new discovery service.

Avahi must be installed and running on each node eligible to host the app. Mounting the directory rather than the socket inode allows reconnection after Avahi replaces its socket. Changes advertised for the robot's hostname are handled by the resolver; normal DNS remains available for non-mDNS names. The existing two-second status cache still bounds polling, and unavailable resolution/status returns disconnected. No DHCP reservation is required by this setup.

Validation includes a built-image integration check (`tests/container-mdns.mjs`) running lookups as the app user against a fake Avahi socket: an address change is picked up without editing configuration, resolver loss causes lookup failure, and restarting the resolver restores lookup. Run it with:

```sh
docker run --rm --platform linux/amd64 --user 0 -i sesame-jr:mdns node --input-type=module < tests/container-mdns.mjs
```

The test uses root only to create its isolated fake resolver socket; child lookups run as UID/GID 1000. Production continues to run as UID/GID 1000. No firmware, robot network settings, or motion commands are involved. Physical execution, completion reporting, bounded motion and calibrated strafe remain unsupported.

Reference: [nss-mdns configuration and Avahi integration](https://github.com/avahi/nss-mdns).

Cluster verification: a non-root temporary job using the built image and the mounted host resolver successfully resolved `sesame-robot.local`, resolved the standard Kubernetes service hostname through cluster DNS, and fetched the real robot's status by hostname before deployment. No address was injected into the job's resolver or application configuration.

## Face-only commands — 2026-11-17

`POST /api/robot/face` on the Sesame Jr. server accepts a strict `{ "emotion": "love" }` object with one of the nine model emotions. The server maps it to firmware `POST /api/command` with exactly `{ "face": "love" }` and no `command`, pose, motor, URL or host field. The firmware's face-only branch calls `setFace`, records input, acknowledges and returns before the movement-command branch. It does not assign `currentCommand` or call `exitIdle`.

The sender uses the dynamically resolved robot hostname, one in-flight face operation, fresh bounded status reads before and after sending, a 409 response if the firmware has an active command, and bounded acknowledgement parsing. Failed, invalid or mismatched responses are not reported as success. No POST is retried automatically; the user can explicitly retry. The browser's existing same-origin protection applies, and unknown emotions/extra payload fields are rejected before sending anything. Simulated program execution also blocks manual face updates until the run finishes.

A fresh reported `currentFace` confirms the logical face state; this is not motor completion reporting or independent verification of OLED pixels. `faceControl` is advertised by a configured face sender. Physical program execution, strafe, motion deadlines, completion reporting and physical Stop remain unsupported. The face editor's explicit Show on robot button sends the update; editing or simulating face blocks alone sends no hardware command.

A live face-only happy request returned the firmware's Face updated acknowledgement and a subsequent status of `currentFace: happy` with an empty `currentCommand`. No firmware changes or movement requests were made.

Hardware UI acceptance: the production-image face control sent love from an isolated sample program, received confirmation and displayed Robot reports love. The ESP32 reported `currentFace: love` and an empty current command. The isolated sample pod was removed afterward; no motor command or firmware upload was involved.

After rollout, the hosted app API confirmed love, and the public site's Show on robot button was exercised again with happy. The app displayed Robot reports happy and a subsequent `/api/robot` read reported `currentFace: happy`, empty movement command, dynamic `.local` hostname and `faceControl: true`, with all motor capability flags still false. No existing program contents were edited during that public-site button test.

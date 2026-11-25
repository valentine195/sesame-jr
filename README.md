# Sesame Jr. — M1, Phases 1–2

A local, touch-first React/TypeScript programming app for Sesame. The editor, simulator and shared program gallery work now. Physical movement is deliberately unavailable; connected playback sends face pieces to the OLED.

## Open the app

On this Mac, double-click **Start Sesame Jr.command**. Leave its Terminal window open while using the app. Open [Sesame Jr.](http://localhost:3000) on the Mac.

The launcher prints the address to open in Safari on an iPad connected to the same Wi-Fi. This Mac must remain awake and running the server. Both devices use the same SQLite program gallery. macOS may ask whether Node can accept local network connections.

For command-line use, select **Node 22.18 or newer** first (`nvm use` if you use nvm), then:

```sh
npm ci
npm run build
npm start
```

The default server binds only to this Mac. To allow an iPad on your home network:

```sh
HOST=0.0.0.0 npm start
```

Use `http://<this Mac's private IP>:3000` on the iPad. Keep this app on a trusted home LAN; it has no accounts or public hosting configuration. No cloud services or remote fonts are required.

## Make an adventure

1. Choose **New program** in the header to start an empty adventure. Your current program saves before switching. Drag a palette piece into the program to snap it into the chain. Tapping a palette block does not add it. Drag a placed block to reorder it.
2. The Faces palette offers all nine emotions directly. Drag one into the program, then tap the placed block to change its emotion. Tap other placed blocks to open nearby settings for seconds or repeat count. Dropping a piece keeps the palette ready for another drag.
3. Drag child blocks into Repeat's **Drop inside Repeat** area. Nested Repeat blocks are not supported.
4. On Mac, hover over a placed block (or focus it with the keyboard) to reveal Trash and **…**. On iPad, tap a block to reveal them. Trash removes immediately; **…** contains Copy and ordering options. You can also drag a placed block onto **Drop here to remove**. Undo restores block changes. With a keyboard, focus a palette block, press Space, use arrow keys and press Space to drop; Escape cancels.
5. Press **Play** to run the full program. **Stop** interrupts movement, animations, waits and repeats. An extra Stop stays fixed on screen while running.
6. Open **My programs** to create or open a program. Each program’s **More** menu contains Duplicate and Delete. Delete moves it to **Trash**; use **Undo deletion** immediately or **Trash → Restore** later, including after a browser reload. Rename using the title field.

Programs save automatically to `data/programs.sqlite`. A browser draft preserves edits until the server acknowledges a save and retries them after a reload. A visible error reports failed saves. Back up the database while the server is stopped. Edits from several devices use last-write-wins; collaborative editing and live gallery synchronization are not implemented. Reload to see another device's new saves.

The simulator shows intended relative movements and simplified animations. Its camera fits movement within the stage. Distances, rotation rates and action times are illustrative, not physical calibration.

## Implemented

- Six consistent Sesame pose pictures identify Dance, Wave, Lie Down, Stand Up, Bow and Shake in the palette, placed blocks, drag preview and gallery. Short action labels remain visible.
- 24 programmable block types: six movements, fifteen actions, one configurable face, Wait and Repeat. Start is fixed and separate.
- Version 1 discriminated program data model, registry and strict Zod runtime validation.
- No nested Repeat, count 2–5, movement options 0.5/1/1.5/2/3s, Wait 1–5s.
- Programs can exceed 40 steps and 30 seconds. Movement blocks keep their individual duration choices and execution can be stopped.
- Server-owned sequential execution, single-run ownership, SSE progress, active block highlighting and loop iteration indicators.
- Cancellable adapter contract, simulator state, automatic standing after rest, persistent faces, sleepy face after Lie Down.
- Fastify server and SQLite shared persistence with gallery operations and two approved example routines.
- Touch drag/drop with dnd-kit, tap editing alternatives, undo, large controls, responsive portrait/landscape layout, keyboard controls and modal focus handling.
- Physical adapter capability gate that refuses execution and never claims an unconfirmed physical stop.

## Sesame Controller

Open the **Controller** tab for one-tap directional movements and poses. Each directional tap runs for one second. **Stop All** cancels the current Sesame Jr. run. The controls require the program motion firmware and support the commands that firmware advertises.

## Robot OLED faces

Open a placed Face piece, choose an emotion, and press **Show on robot**. Face choices still edit the saved program; this button sends an immediate display update. The app reports success after the firmware reports the requested face. Offline, busy, failed and unconfirmed updates show a disabled control or recovery message. Ten emotions are supported, including separate Sleepy and Asleep choices. Asleep requires the revised firmware; older firmware is refused before sending it. The app and OLED use the same pixel artwork. When connected, Play also sends explicit Face pieces in sequence (including repeats) to the OLED. Movement and action pieces remain simulated. Offline, Play uses only the simulator. A failed face request fails playback; Stop cancels pending requests and prevents later face steps, leaving the last received face visible. An already received face update cannot be undone by cancellation.

## Outstanding

Movement integration belongs to subsequent phases: parent settings and access gate, capability discovery from hardware, command-ID completion reporting, firmware motion watchdog, safe cancellable gait/animation routines, calibrated lateral gait, and hardware acceptance testing. The parent panel remains information only.

No physical strafe is approximated with turns. No delay, HTTP acknowledgement or `currentCommand` value is treated as confirmed physical completion. The face editor can send a face-only OLED update with **Show on robot**, then verify the robot’s reported face. Movement and actions remain simulator-only; connected Play also sends explicit Face pieces.

The UI has been tested in desktop Chromium, an emulated iPad touch browser, and desktop WebKit. A real iPad/Safari session, long finger drags and child usability still need hands-on validation.

## Development and checks

```sh
npm run dev
npm test
npm run build
npx playwright install chromium webkit
npm run test:ui
```

The server runs on port 3000 (`PORT` overrides it). Node's built-in SQLite API produces an experimental-feature notice on Node 22; no external database installation is needed. Development and production serve the browser and API from one origin. `dist/` is browser code only and cannot replace the Node server.

The browser tests share a single execution server, so they run with one worker. Browser tests start a separate server on port 3001 and use `data/ui-tests.sqlite`, leaving the personal gallery untouched. `SESAME_DB` can select a different database for development.

See [implementation and verification report](docs/IMPLEMENTATION.md) and [firmware review](docs/FIRMWARE.md).

The editor opens parameter choices near the selected piece, with a three-by-three face picker and a stable Add pieces palette. A successful drop snaps pieces together; reduced motion uses a brief brightness cue instead. See [simplification notes](docs/DISTILL.md) for the earlier layout.

The recovery and accessibility pass adds persistent Trash, retryable gallery errors, complete block announcements, keyboard category navigation, and dialog focus handling. See [hardening notes](docs/HARDEN.md).


## Home server

The hosted app is available at [robots.javalent.com](https://robots.javalent.com)
on home Wi-Fi. Use that address across devices to share the hosted program
library. See [deployment notes](deploy/kubernetes/README.md) for the cluster
configuration and verification results.

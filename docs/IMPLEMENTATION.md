# Implementation and verification

## Milestone result

Phases 1–2 have a functional simulator-first implementation. The workspace initially contained only empty `work/` and `outputs/` folders; there was no existing application or repository to extend. The referenced approved specification was retrieved and the current upstream firmware source inspected before implementation.

## Architecture

- `shared/model.ts`: authoritative versioned JSON model, 15-entry registry, constructors, deep duplication, migration entry point and runtime validation. Future schema versions fail closed until an explicit migration exists.
- `shared/engine.ts`: editor-independent asynchronous interpreter and adapter contract. Validation and full capability preflight precede the first instruction. Repeat expansion is logical and does not mutate stored programs. Ownership spans the entire run, cancellation and attempted stop.
- `shared/robot.ts`: deliberately unsupported physical adapter, with truthful failure of unconfirmed Stop.
- `server/app.ts`: Fastify logical API, SQLite program storage, one execution coordinator and SSE event stream. SQLite is independent of browser framework state. Cross-origin mutations and non-local Host values are rejected. Physical requests return 422.
- `server/index.ts`: one same-origin development/production server; local-only binding unless LAN mode is explicitly selected.
- `src/App.tsx`: React editor, dnd-kit pointer/keyboard interaction, Repeat child sequences, parameter controls, automatic save queue with browser draft recovery, gallery and simulator preview. No firmware HTTP logic is embedded in the editor.

API: `GET /api/programs`, `GET/PUT/DELETE /api/programs/:id`, `POST /api/programs/:id/duplicate`, `GET /api/trash`, `POST /api/programs/:id/restore`, `GET /api/robot`, `GET/POST /api/execution`, `POST /api/execution/stop`, `GET /api/events`.

The simulator starts each run from a known standing, happy pose at the origin. Movements use the current heading; strafe preserves heading. Wait and face changes preserve posture. Lie Down completes into a resting pose and sleepy face. A subsequent standing action first displays a stand transition. Stop cancels future instructions, clears the active animation and preserves posture. The simulator never drives a physical robot.

Action durations and standing allowances are simulator estimates only. Runtime validation conservatively reserves 0.6s of standing time for every instruction that might need it. The independent 30-second execution deadline protects against stalls, including an adapter that fails to settle its execution promise.

## Verification

Automated unit/API coverage includes all 15 block constructors and every simulator leaf action; strict schemas, unsupported versions/types, forbidden raw parameters, duration choices, duplicate IDs, nesting, expanded instruction/runtime caps; repeat ordering and immutable programs; ownership, cancellation, deadlines, unsupported capability preflight, failed stops; relative lateral movement, rest/face/standing behavior; SQLite restart persistence and duplication; physical API rejection and local-origin protection.

Browser coverage runs against desktop Chromium, an iPad viewport with touch enabled, and desktop WebKit. It exercises building/configuring a program, Repeat insertion, face choices, active highlighting, Play/Stop, editing locks, undo, save/reload, palette drag insertion, drag reordering, moving into/out of Repeat, failed-save recovery, independent gallery copies, and touch tap input. Screenshots are retained under `test-results/` after a test run.

Final checks: 22 logic/API/client tests passed, together with 18 editor browser scenarios and 24 recovery/accessibility browser scenarios (regression and focused passes), TypeScript checks and production build passed, and the dependency audit reported zero known vulnerabilities. Production static serving and API access were also checked. Browser emulation is not a substitute for testing an actual iPad or observing the child using the editor.

## Remaining work and limits

- Physical transport, capability negotiation, connectivity tests and parent-only control/calibration settings are intentionally deferred.
- Stock firmware cannot satisfy confirmed completion, bounded movement, stop semantics or lateral movement. See `FIRMWARE.md`.
- Simplified CSS animations and OLED-like face glyphs are representative previews, not exact firmware face bitmaps or robot kinematics.
- Real hardware, actual iPad Safari, LAN reachability/firewall behavior, child usability and extended touch dragging need hands-on acceptance.
- Same-server programs are shared, but multi-user editing is last-write-wins and the gallery does not live-merge other devices' edits.
- Version 1 is implemented; future migrations have a deliberate rejection boundary, not speculative conversion logic.
- No authentication, public hosting, cloud accounts, servo controls, sensors, concurrent scripts or advanced blocks are included.

The 2026-11-10 distill pass is documented in `DISTILL.md`; the additional browser check protects landscape palette stability, secondary action access and narrow-screen reflow.

The recovery/accessibility hardening pass is documented in `HARDEN.md`. SQLite migration adds a separate Trash table without changing version 1 program definitions.

Faces palette update: all nine emotions are directly available as tap/drag presets of the same `face.set` type. No language types were added. All 24 editor/emotion browser scenarios passed across desktop Chromium, iPad emulation and WebKit, including preset dragging, saving, editing and sequential simulator playback.


## Magnetic puzzle board

Dragging lifts and tilts the preview, opens a small gap between neighboring pieces, and settles the chain on release. Decorative transforms are applied to the contents of each sequence item so insertion hit areas remain stationary. Repeat children respond independently from the outer chain. Landing animations are cancellable on new interaction, scrolling, resizing and visibility changes. Reduced motion uses stationary pieces and a short brightness cue. No audio or dependencies were added.

Verified with 32 logic/API tests, TypeScript and production build, plus 25 applicable browser scenarios across desktop Chromium, touch-enabled iPad emulation and WebKit (two touch-only scenarios skipped in desktop projects). Coverage includes insertion target stability, insertion order, reorder, Repeat scoping, cancellation, reduced motion, keyboard placement and interruptible landing. Tablet and phone layouts were visually inspected in emulation. Real-device performance and child usability remain unverified.


## Layout refinement — 2026-11-11

The editor keeps its simulator → program → palette order. Naming and Rename form one group, separated from playback; the primary task remains arranging the connected sequence. Header and main share a bounded 1400px container and responsive gutters. Spacing roles use 8px for controls, 12px for compact section gaps and 16px for standard section gaps. The tall-screen simulator is reduced to 176px with the robot above its caption. The existing 160px landscape and 128px phone previews remain compact. At common phone widths the program toolbar uses one row; below 380px it keeps two deliberate groups with readable naming space. Narrow headers omit decorative button/category icons, retaining text and accessible labels. The face heading wraps so Close stays inside the panel.

Verification: production build passed; 32 logic/API tests passed using Vitest's native config loader; 27 browser scenarios passed against production static serving in Chromium, touch-enabled iPad emulation and WebKit. Responsive checks include 1920, 1194, 768, 650, 390 and 320px widths, 80-character naming, 48px toolbar targets, shared header edges, nine visible face controls, no document overflow, empty state and caption separation. Existing puzzle, magnetic insertion/reorder/Repeat/cancellation/reduced-motion, save recovery and New program checks passed. Source layout detector returned no findings. Real-device and child usability testing remain outstanding.

Development tooling note: the default bundled config/dependency startup stalled during this pass. Production-serving browser checks and native-config unit checks were used successfully; no dependency or server changes were made as part of the layout refinement.


## Control and gallery polish — 2026-11-11

Shared decorative SVG controls replace platform-dependent Play, Stop, Undo and Close characters. Parent information uses an information icon. Existing labels, touch targets and behavior remain intact. Keyboard focus uses the established dark green, with a separate outline on selected pieces and a system Highlight fallback in forced colors. Program-name focus has a lightly tinted editing surface. Gallery Open and Restore actions gain a clear button surface; secondary More text matches the control type scale. Gallery face thumbnails now use the program's actual emotion instead of the registry's generic face icon.

Verified: TypeScript and production build, 32 logic/API tests (native config loader), and 33 browser scenarios against production serving across Chromium, touch-enabled iPad emulation and WebKit. Coverage includes gallery face fidelity, keyboard focus, Play/Stop labels, menu layering, responsive boundaries, long names, save recovery, New program, puzzle insertion/reorder/Repeat/cancellation and reduced motion. Existing test synchronization now waits for the empty new program before counting insertion results. Manual gallery/editor inspection included phone and iPad layouts. Source detector returned no findings. No physical execution capability was enabled; hardware and real-device validation remain outstanding.


## Puzzle piece behavior polish — 2026-11-11

The original piece now stays in its slot at reduced opacity while the overlay moves, eliminating the second moving ghost. Piece tools hide during dragging. Moving Repeat dims its children and shows a count on the floating preview; all child IDs remain intact after reordering. Selected and executing pieces paint above neighboring piece shapes so the full connection outline remains visible. Placed parameter values have a subtle contrasting surface, repeated in the drag preview. Dropping at either seam of the existing slot snaps back without saving or adding an undo entry. A reduced-motion preference change interrupts an active landing and restores the final piece immediately.

Verified: production build and TypeScript, 32 logic/API tests, and 40 applicable browser scenarios across Chromium, touch-enabled iPad emulation and WebKit (two touch-only cases skipped in desktop profiles). Regression coverage includes stationary drag source, cancellation cleanup, selected connection interaction, unchanged-drop persistence and undo, Repeat group identity, live reduced-motion interruption, touch/keyboard placement, magnetic gaps, reorder, tools and interruptible snapping. Manual phone/iPad inspection confirmed piece outlines and parameter presentation. Source detector returned no findings. Physical execution remains unsupported; real-device performance and child usability remain unverified.


## Explicit robot face control — 2026-11-17

Added a dedicated server-owned `server/robot-face.ts` sender and strict `POST /api/robot/face` route. The firmware receives only a whitelisted face string. Shared bounded status parsing supports fresh preflight and verification; normal connection polling retains its existing cache. Physical program execution remains gated. No program schema, block types, robot address configuration or firmware were changed.

The selected Face piece has a Show on robot button in its header, with sending, confirmation, error and unavailable feedback. Choices edit the program; Show on robot sends immediately, and connected Play now sends explicit face pieces in order. In-flight updates lock face choices and duplicate sends; feedback clears when the selected piece/value changes. Face-panel dismissal waits until click delivery so collapsing it does not swallow Play. The landscape palette remains stationary; phone layout retains full controls and touch targets. The parent panel now explains face-only control and simulator-only movement honestly.

Validation includes all nine outbound face payloads, absence of movement fields, busy/overlap rejection, bad or unconfirmed firmware replies, retry recovery, same-origin and strict-input enforcement, motor-program rejection, stale-feedback clearing, offline/reconnect UI, responsive control bounds and the established editing/simulation flows. The container's dynamic mDNS integration check also passed unchanged.

Face-control verification completed: 50 logic/API tests, 36 browser scenarios across desktop Chromium, iPad touch emulation and WebKit, TypeScript/production build and the container mDNS integration test passed. A temporary in-memory sample-program pod used the production image and real LAN resolver; Show on robot successfully changed the ESP32's reported face from happy to love through the browser. Its current movement command remained empty. The temporary pod and port forward were removed. Existing saved programs were not modified for the hardware UI test.


Connected face playback: Play selects `simulator-with-faces` when the robot is connected and face control is available; otherwise it selects the simulator. A server-only adapter sends explicit face pieces through the same strict face transport before simulating each piece. Repeat order is owned by the existing execution engine. Movement, actions (including the simulator’s implicit sleepy face after Lie Down), and automatic standing never send hardware commands. Face transmission failures fail the run. Cancellation propagates to each status/POST request and prevents subsequent face steps; it cannot undo a face already received by the firmware. No physical completion or motor Stop is claimed. Validation passed: 55 logic/API tests, nine face-control browser scenarios across Chromium, iPad emulation and WebKit, production build and amd64 image build.

Hosted verification: deployed image `sha256:8613295992bf091353900a0aefd0886189a421717aa716bbc13eecc225f10720`. Clicking Play in the hosted UI on the existing one-face Angry program changed the ESP32-reported face from happy to angry, with currentCommand empty, and the UI reached Program completed. No saved block contents were changed for this check. Physical pixel confirmation remains user-observed. Evidence: `robot-face-playback-live.png`.

Expressive OLED artwork update: ten configurable face values now include separate Sleepy (half-closed eyes/yawn) and Asleep (closed eyes with three drifting-Z frames at 2 fps). Happy, Surprised, Love, Excited, Confused and Thinking have distinct eye/mouth shapes. Sad and Angry are unchanged byte-for-byte. Canonical pxl source and original pixel extracts live in design/faces; scripts/export-faces.py generates both firmware bitmaps and browser SVG paths. Browser pieces, face editor, gallery and simulator display the same bitmap pixels. Existing schema-version-1 programs remain valid; Asleep is an additive enum value, with no additional block type. Older clients cannot open programs containing the new value.

Firmware is delivered as firmware/sesame-jr-firmware/sesame-jr-firmware.ino with its headers. The upstream work checkout remains intact for comparison. The sketch reports supportedFaces so the server can refuse Asleep before sending to older firmware. No movement, provisioning, watchdog or completion-reporting logic was changed. It compiled for esp32:esp32:lolin_s2_mini using core 3.3.13: 1,135,316 bytes flash (86%), 80,452 bytes globals (24%). On user approval, USB upload succeeded with hash verification and reset. Arduino IDE's automatically reconnecting Serial Monitor was temporarily stopped to free the port; its backend was resumed after flashing.

Validation: 59 logic/API tests, 24 browser checks for emotions/face controls/delight/editor across desktop Chromium, iPad emulation and WebKit, and production/container builds passed. The browser/firmware pixel parity test covers all ten faces, plus exact preservation of Sad/Angry and refusal of Asleep on old firmware. Deployed application image: sha256:5a89b12bd943b751d0c61cc04724ec798b4711d4f53a84c9cb62c44881b5ddce. Firmware is awaiting Wi-Fi reprovisioning for live end-to-end checks. Physical pixel appearance remains user-observed.

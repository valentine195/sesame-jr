# Sesame Jr.

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Primary user: the owner's six-year-old son, already familiar with ScratchJr. He should be able to choose blocks, arrange and configure a short program, run it, and revisit his creations with minimal reading and without routine adult help.
- Parent: assembles and maintains Sesame, runs the local server, manages future robot connectivity and calibration, and verifies hardware safety. Parent configuration must stay separate from the child editor.

## Product Purpose

Let a young child learn sequencing, timing, repetition and relative movement by programming Sesame, an ESP32 quadruped robot, through a small visual language.

Before the robot is assembled, a simulator must provide a usable place to learn and experiment. Success means the child can independently assemble a program of at least five blocks, change simple parameters, play and stop it, and save and revisit the result.

## Positioning

Sesame Jr. is a constrained, ScratchJr-like programming environment for this particular robot. Programs express robot-relative movement, finite actions, OLED emotions, waits and repeats. The same independent program model underlies simulator execution and eventual physical execution.

It is a programming toy and learning tool, with a deliberately small approved vocabulary. M1 excludes variables, conditionals, sensor events, concurrent scripts, an advanced code editor, arbitrary servo controls and custom animation authoring.

## Operating Context

- Used through a browser on iPad Safari and desktop browsers on Mac. Prioritize iPad landscape while keeping portrait usable.
- A local Node.js server runs on the Mac during development. An iPad on the same trusted home network opens that server. The server host must remain running and awake.
- Programs are shared through the same server's SQLite database. Child accounts, external cloud services, public hosting and online sharing are not required.
- Core workflow: choose a block, arrange a left-to-right sequence, adjust a simple value, play the whole program, observe the active instruction and simulator, stop when needed, revise, and revisit a saved creation.
- A visible New program action in the header starts a blank adventure after saving current edits. My programs opens the saved gallery, with naming, opening, duplicating and recoverable deletion. Changes save automatically.
- Current implementation uses React, TypeScript, Vite and dnd-kit; Fastify, SQLite and Server-Sent Events provide local persistence and server-owned execution. The frontend must not contain robot-specific HTTP orchestration.

## Capabilities and Constraints

### Approved M1 language

There are 24 programmable block types. Start, Play and Stop are separate from that count.

- Six movements: `move.forward`, `move.backward`, `move.left`, `move.right`, `turn.left`, `turn.right`.
- Fifteen actions: Dance, Wave, Lie Down, Stand Up, Bow, Shake, Swim, Point, Push-up, Cute, Freaky, Worm, Shrug, Play Dead, and Crab.
- One configurable OLED face: `face.set`, with happy, sad, angry, surprised, love, sleepy, excited, confused and thinking. These are nine choices within one block type.
- Two controls: `control.wait`, `control.repeat`.

Movement is relative to Sesame's current orientation. Move Left/Right are lateral translations without intentional rotation; Turn Left/Right rotate in place. All movements use duration rather than guaranteed distance or angle. Choices are 0.5, 1, 1.5, 2 and 3 seconds; default 1 second.

Actions execute once. Repeating Dance creates a finite dance routine. Lie Down is a persistent resting pose, followed by a sleepy face, rather than power-off. Standing actions and locomotion must transition safely to standing when needed, with that transition shown in the simulator. Face changes alone must not move servos; expressions persist until replaced by a later instruction or firmware behavior.

Wait offers 1–5 seconds, default 1. Repeat offers counts 2–5, default 2, with sequential child blocks. Empty repeats are valid; nested and infinite repeats are excluded from M1.

### Editor and program model

- Fixed, non-deletable Start; Play executes the complete program; Stop remains accessible during execution.
- Palette pieces are placed only by dragging and snap together into a chain. Tapping a placed piece opens nearby parameter choices; palette taps never insert. Keyboard users place blocks with Space, arrow keys and Space to drop.
- Parameter choices use large controls rather than freeform numeric entry. Trash and an action menu appear on block hover or keyboard focus on Mac, and on selection on touch devices. Trash removes immediately; the menu contains Copy and ordering options. Dragging a placed block onto the removal target also deletes it; block deletion has Undo.
- Active blocks and Repeat iterations receive clear feedback. Structural editing is disabled while running.
- Persist authoritative, editor-independent JSON with schema version, stable program/block IDs, metadata, ordered blocks and validated parameters. Only Repeat has children.
- Unknown block types and unsupported schema versions must fail closed. Future versions need explicit migrations.

### Execution and safety

- Sequential, cancellable execution; no concurrent robot commands; exclusive server-owned execution coordination.
- Directional movement blocks run for at most 3 seconds. The Controller tab sends the supported firmware poses and one-second directional movements through the same executor as programs.
- Validate the complete program and capabilities before starting. Stop cancels future instructions, interrupts waits and active motion, and requests a safe hardware stop when a physical transport exists.
- Stop must not implicitly initiate Stand Up or another movement. Failed or unconfirmed physical stopping must never be reported as success.
- Physical actions must wait for actual completion. HTTP acceptance, arbitrary delays and estimates do not prove completion. Do not automatically retry ambiguous physical movement commands.
- Physical movement deadlines must be enforced by firmware, including after network loss; browser timers alone are insufficient.
- No raw servo angles or calibration controls in the child editor. The assembled robot must retain a practical way for a parent to disconnect motor power.

### Current delivery boundary

Phases 1–2 implement the editor, all simulator blocks, validation, cancellation, progress, autosave and program gallery. Simulator distances, rotation rates, action durations and face drawings are illustrative, not physical calibration or exact firmware reproduction.

Physical execution remains explicitly unavailable. The inspected stock firmware lacks confirmed command-completion reporting, firmware-enforced bounded directional movement and calibrated lateral gaits; its interruption behavior also needs safety changes. Do not substitute turns/walking for lateral motion or claim estimated completion as physical confirmation.

Subsequent physical work includes command IDs and completion/fault reporting, a firmware motion watchdog, safe cancellable animations and gaits, calibrated lateral movement, server-side transport and capability discovery, parent-only connection/calibration controls, diagnostics, and hardware acceptance.

Program deletion is recoverable through persistent server-side Trash, immediate Undo deletion and later Restore. There is no automatic expiry or permanent-delete control in the child gallery.

Current shared saves use last-write-wins; collaborative editing and live merging across devices are not implemented.

## Brand Commitments

- Product name: Sesame Jr. Robot name: Sesame.
- Preserve the approved child-first, ScratchJr-like interaction model, short familiar labels and pictorial support.
- Encourage experimentation through understandable feedback and the robot's response. Avoid presenting implementation details in the child's normal workflow.
- Existing interface code and assets are the current visual implementation. This product record does not select or replace a visual system.

## Evidence on Hand

- Approved product and technical specification: referenced conversation “Design Robot Interface,” ID `6af35b73-95f8-83e9-9558-cc6872b2352b`; the owner reconfirmed the product baseline during Impeccable init on 2026-11-10.
- `README.md`: current features, local launch, workflow and limitations.
- `docs/IMPLEMENTATION.md`: architecture and automated verification record.
- `docs/FIRMWARE.md`: source inspection, upstream commit and physical integration constraints. No firmware was flashed or hardware connection verified.
- `shared/model.ts`, `shared/engine.ts`, `shared/robot.ts`: implemented language, validation, simulator/interpreter and physical capability gate.
- `tests/`: engine/API and browser checks. Browser checks include emulated touch and desktop WebKit; they are not real iPad or hardware acceptance.
- `.impeccable/critique/`: expert interface review from 2026-11-10, with outstanding usability findings. Findings and proposed fixes are not automatically approved scope changes.
- There is no recorded usability test with the child, physical gait calibration, or assembled-hardware acceptance. Future work must not invent these results.

## Product Principles

1. Make experimentation understandable and recoverable, with clear feedback, saving and a readily available Stop.
2. Keep the approved vocabulary small and its semantics consistent across the editor, simulator and future hardware.
3. Teach through choosing, arranging and observing, with minimal reading and no keyboard requirement for programming.
4. Treat safety and honest capability reporting as execution requirements. Unsupported physical behavior stays unsupported.
5. Preserve a simple local experience and keep adult setup and calibration separate from child programming.

## Accessibility & Inclusion

- Large touch targets, ideally at least 48 × 48 CSS pixels, appropriate for a young child.
- Pictorial icons with short labels, readable contrast, and selection feedback that does not rely only on color.
- Keyboard access on Mac, visible focus, meaningful accessible names and recoverable errors. Pointer placement is drag-only at the owner’s explicit request; placed blocks retain tap editing and ordering controls.
- Support iPad landscape and portrait, browser zoom/reflow and reduced-motion preferences.
- Real-device and child usability validation remain outstanding. No specific diagnosis or assistive-technology use by the child has been established.

## Open Decisions

- Hardware calibration values, verified physical action durations and the final extended-firmware completion protocol await implementation and testing.

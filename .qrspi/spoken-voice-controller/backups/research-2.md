# QRSPI Research: spoken-voice-controller

## Source key and search evidence

- **A/** = /Users/jeremyvalentine/Documents/Codex/2026-11-10/referenced-chatgpt-conversation-this-is-an/outputs/sesame-jr/ (authorized app).
- **F/** = /Users/jeremyvalentine/devl/sesame-firmware-main/ (authorized active firmware). Unprefixed firmware/README.md is the project-root repository documentation.
- **N1 (negative audio/agent/session search):** `rg -n -i 'getusermedia|mediarecorder|speechrecognition|speechsynthesis|whisper|transcrib|microphone|speaker|audiocontext|audio/|qwen|ollama|openai|agent|conversation|sessionstorage|cookie|confirm\\(' A/{src,server,shared,tests,package.json,deploy/kubernetes/sesame-jr.yaml} F/*.{ino,h} ./firmware` with all .qrspi trees excluded. Hits were firmware conversational-face comments and project firmware README documentation (not app implementation). Also inspected all A/server files, manifest and UI API/controller; neither session/agent nor audio route exists.
- **N2 (negative approval search):** `rg -n 'confirm|dialog|pendingDelete|requestStop|activeRunStates' A/src/App.tsx`, N1 confirm pattern on app and both firmware sources, direct endpoint and controller inspection (A/server/app.ts:263–323, A/src/RobotController.tsx:25–57). Confirmation hits mean device acknowledgment, not human approval.
- **N3 (negative firmware test search):** file inventory `rg --files` with workflow artifacts, build, node_modules and test outputs excluded in project, F and A; F contains five Arduino code/header files, project firmware has debugging sketch but no firmware automated test suite. Test name search `rg -n 'test\\(|it\\(' A/tests/{robot-motion,robot-face,robot-status,engine,api,client-api,playback}.test.ts A/tests/ui/{controller-release,robot-connection,robot-face}.spec.ts`.
- **K1 (live metadata, not source files):** `kubectl -n ai-system get svc,deploy,statefulset,pod -o custom-columns=...` filtered qwen; and selected fields of `kubectl -n ai-system get deployment qwen` and `get svc qwen` (image, exposed port, ready replica count, model/ctx/host/parallel arguments only). No secret reads, inference calls or mutations. Cluster metadata has no checked-in file/line.

## Answers

### What movements, expressions, and stop actions are currently available to a human operator, and how are they invoked?

The app controller sends four direction taps (one second), 15 poses and Stop All; program editor additionally has 10 faces, wait/repeat and simulated left/right strafe. App: A/shared/controller.ts:1–26, A/shared/model.ts:2–62, A/src/RobotController.tsx:25–57, A/src/App.tsx:841–844,769–777. Firmware captive portal also supports held directions, poses, stop and gamepad (F/captive-portal.h:376–405,887–927).

### What existing command labels, action names, aliases, or accepted input phrases describe those supported actions?

App labels and wire tokens are distinct: `turn.left → left → Turn left`; `action.rest → rest → Rest`; `action.dead → dead → Play dead`. Full directions forward/backward/left/right; poses rest/stand/wave/dance/swim/point/pushup/bow/cute/freaky/worm/shake/shrug/dead/crab (A/shared/controller.ts:1–24). Serial aliases are `run walk|rn wf`, `rn wb/tl/tr`, `run rest|rn rs`, `run stand|rn st`, `rn wv/dn/sw/pt/pu/bw/ct/fk/wm/sk/sg/dd/cb`, `face <name>|fc <name>` (F/sesame-firmware-main.ino:815–842). Faces happy/sad/angry/surprised/love/sleepy/excited/confused/thinking/asleep (A/shared/model.ts:2–13). No natural phrases found.

### What existing behavior distinguishes direct robot commands from requests requiring intelligent interpretation?

Only structured direct commands are implemented; server finds exact controller type and checks advertised capabilities, then runs a single block (A/server/app.ts:274–290). No interpretation routing found (negative searches N1).

### What existing interface accepts natural-language instructions through an agent, if any?

Not found (N1). Repository has only a documentation Python example calling speech recognition and choosing sentiment faces; the command processing step is an unimplemented comment `# Process command...` (firmware/README.md:504–562).

### What audio capture, transcription, synthesis, playback, and transcript display behavior is already implemented on the UI, server, or robot?

No running audio feature found (N1). Documentation-only Python example uses `sr.Microphone()`, `recognizer.listen(source, timeout=5)`, `recognizer.recognize_google(audio)` and prints text; sets face from TextBlob polarity, but has no synthesis/playback/transcript UI (firmware/README.md:508–567). OLED speaking expressions are visual, not sound (F/sesame-firmware-main.ino:172).

### What existing confirmation behavior applies to robot actions that might be unsafe, and which actions are currently classified that way?

No action-specific human-confirmation classification or dialog found (N2). The app has capability and busy gating (A/server/app.ts:263–290) plus firmware motion ownership (F/program-motion.h:67–84,111–150); buttons send directly onClick (A/src/RobotController.tsx:29–55). Face 'confirmation' refers to robot acknowledgement/status, not user approval (A/server/robot-face.ts:34–40).

### What existing application behavior defines the start, continuation, and end of a user session?

No user-account/login/conversation session found (N1). Browser mount starts status probing and loads persisted programs/trash and opens SSE; cleanup aborts loads, closes stream (A/src/App.tsx:460–555). Server removes SSE connections on close but shares one engine (A/server/app.ts:42–46,324–344); programs persist in SQLite (38–41).

### Which interfaces can currently initiate robot actions, and which actions are available through each interface?

React app controller offers direct directions/poses/stop; editor sends face directly, or runs stored block programs on simulator, robot or simulator+faces (A/src/RobotController.tsx:25–57, A/src/App.tsx:828–850,1095–1132,769–777). HTTP server endpoints provide same capabilities (A/server/app.ts:248–323). Firmware captive portal movement/poses/gamepad and settings motors (F/captive-portal.h:376–405,621–646,887–945); firmware legacy JSON commands/faces and bounded motion endpoints (F/sesame-firmware-main.ino:309–394,723–732); serial debug motion/face aliases (815–842).

### How are the UI, server, robot hardware, and local intelligence service separated?

Browser React calls same-origin Fastify JSON/SSE; server contacts robot over HTTP on .local/private IPv4; ESP32 Arduino event loop runs servo and OLED. A/src/api.ts:16–37, A/server/robot-status.ts:49–65, A/server/robot-motion.ts:21–27, F/sesame-firmware-main.ino:766–804,1071–1085. Independently discovered qwen cluster service (K1); no app linkage found (N1).

### Which existing components own command interpretation, dispatch, execution, and result reporting?

UI chooses structured type or program; server strict schemas and execution engine validates/serializes; adapter translates block type into firmware command and reports progress; Arduino executes routines and reports id/state (A/server/app.ts:263–323, A/shared/engine.ts:174–250, A/server/robot-motion.ts:37–90, F/program-motion.h:95–174).

### What responsibility for audio capture, transfer, processing, playback, and transcript display exists on each side of the client-server boundary?

No audio transfer/capture/playback contract on either side (N1). Current app request helper defaults JSON, server body limit 100,000; SSE sends progress only (A/src/api.ts:16–37, A/server/app.ts:37,324–338). Documentation Python sample is independent (firmware/README.md:504–567).

### What capabilities are currently available through an agent abstraction, and which are exposed only through direct service interfaces?

No agent abstraction found (N1). Direct capabilities documented by A/server/app.ts:248–323 and F/sesame-firmware-main.ino:723–732. Existing `Adapter` interface is robot execution/simulation not an intelligent agent (A/shared/engine.ts:42–51).

### Which existing interface patterns govern press-and-hold controls and actions that require explicit confirmation?

Firmware D-pad onmousedown/ontouchstart move, onmouseup/ontouchend stop (F/captive-portal.h:376–383); gamepad directional release/neutral axis stops (908–945). App controller uses onClick, bounded 1-second taps (A/src/RobotController.tsx:27–55); no human approval gate found N2. Face explicitly sends when Show on robot selected, not on editing (A/src/App.tsx:1458–1459,841–850).

### Which components own conversational state and how is that state scoped to a user session?

No conversation state (N1). One execution engine per Fastify instance; SSE client set shared (A/server/app.ts:42–46). Program data in SQLite tables (38–41); client draft localStorage (A/src/App.tsx:489–516,779–796), neither is a conversation.

### What languages, frameworks, and supported runtime environments are used by the UI and server?

Node >=22.18, TypeScript 5.9, React 19, Vite 7, Fastify 5, Zod 4, dnd-kit, node:sqlite, tsx; Vitest/Playwright (A/package.json:6–35, A/server/app.ts:7). Mac launcher checks Node then builds/serves browser on localhost and LAN (A/Start Sesame Jr.command:1–20); Docker Node 22 Debian (A/Dockerfile:1–17).

### What transport and message formats does the current client-server interface support?

Same-origin HTTP JSON requests/responses and SSE text/event-stream with JSON progress and keepalive (A/src/api.ts:16–37, A/server/app.ts:324–338). Robot transport separate: HTTP URLSearchParams motion and JSON face (A/server/robot-motion.ts:21–27,64–66, A/server/robot-face.ts:24–29).

### What constraints exist for transmitting Mac UI-recorded audio, including supported formats, durations, and payload sizes?

No Mac recording formats, duration or audio-specific limits found N1. General Fastify bodyLimit:100_000 bytes (A/server/app.ts:37); client request timeout 12s (A/src/api.ts:11–14); 4096 byte limits on firmware status response only (A/server/robot-status.ts:29–46).

### What speech recognition and synthesis capabilities or dependencies are already present?

No installed speech recognition/synthesis packages in app manifest (A/package.json:13–32; N1). Python doc example uses speech_recognition, TextBlob and requests, Google recognizer; no runtime installation/config or TTS (firmware/README.md:508–567).

### What language and locale settings or constraints apply to speech recognition and synthesis?

No locale selection, speech language setting or speech synthesis constraints found N1. Documentation `recognize_google(audio)` has no explicit locale (firmware/README.md:551).

### What local model configuration, connectivity, and availability constraints are used for the existing QWEN instance?

K1: read-only selected workload metadata observed qwen in ai-system, ClusterIP 8080 target port http, container image ghcr.io/ggml-org/llama.cpp:server, one ready replica and Running pod, model Qwen3-4B-Q4_K_M.gguf, listens 0.0.0.0:8080, ctx-size 4096, parallel 1. No app QWEN config/connectivity code found N1. No inference calls were made; model quality/auth/reachability from app not verified.

### What existing authorization, safety, and validation mechanisms constrain robot commands and agent actions?

App request Host private LAN/localhost/.local or configured public origin, same-origin writes when Origin supplied (A/server/app.ts:47–75). Strict direct type/face allowlists and motion capability/idle checks (263–290), program strict Zod schemas and unique IDs (A/shared/model.ts:167–269). Firmware hostname private only (A/server/robot-status.ts:49–55), movement opt-in SESAME_ENABLE_MOTION=1 (A/server/index.ts:16–18). Firmware validates exact command and duration, rejects conflicting owners (F/program-motion.h:111–126). No user authorization or agent-specific controls N1/N2.

### What timing, interruption, and cancellation constraints apply to existing robot movements and stop actions?

App defaults one second direction, supported 0.5–3 s (A/shared/model.ts:167–178,271–282). Adapter 15s total, individual request 1.5s, poll 80ms, stop 3.5s (A/server/robot-motion.ts:21–27,64–91). Firmware motion accepts 500–3000ms; prep deadline 700ms and pose timeout 8000ms; cancellation blocks servo writes (F/program-motion.h:77–84,117–173; F/sesame-firmware-main.ino:1015–1017,1071–1085). Engine aborts and stops adapter before final cancelled/failed (A/shared/engine.ts:164–169,229–250).

### What existing constraints govern microphone permissions, playback, and audio capture from the Mac UI?

Not found N1; no browser microphone permission or playback implementation. Mac launcher simply opens a local web server (A/Start Sesame Jr.command:14–20).

### What input normalization, case handling, punctuation handling, and exact-match conventions exist for text-based commands?

Direct app type exact `type === body.data.type` and exact Zod enum for faces (A/server/app.ts:264–277), firmware program command exact `name == command.name` (F/program-motion.h:49–54), serial strcmp exact/prefix face commands (F/sesame-firmware-main.ino:815–842). Firmware face lookup case insensitive, defaults bitmap if no match (923–949). Legacy JSON is substring parsing of exact compact and space-after-colon forms (323–369). No generic punctuation/case normalization; program name trimming is separate (A/shared/model.ts:219).

### What storage, isolation, and lifetime constraints govern session-scoped conversational context?

Not found N1: no conversation storage/session isolation/lifetime. Shared engine and durable program tables (A/server/app.ts:38–46). SSE clients removed on close (335–338).

### How does the UI communicate with the server and receive status or results?

A/src/api.ts:1–51 fetch JSON wrapper: 12s timeout, preserves error text. A/src/App.tsx:460–481 polls /api/robot every 5s, 537–552 EventSource /api/events updates connected/progress. Server sends initial snapshot, per-progress broadcast and 15s heartbeat (A/server/app.ts:42–46,324–338).

### How are robot commands represented, dispatched, acknowledged, and stopped by the server?

Direct JSON {type} becomes one block; /api/robot/control returns 202 accepted (A/server/app.ts:274–290). Adapter maps to command, generates UUID and URLSearchParams {id,command,durationMs}; completes only after matching id/state, uses /stop with same id (A/server/robot-motion.ts:21–35,60–91). Firmware 202 starts pending, GET matches id, stop marks cancellation (F/program-motion.h:95–150). Server stop returns requested:true, SSE communicates final status (A/server/app.ts:320–338).

### How are intelligent requests currently routed to agents, and how are agent capabilities configured?

Not found N1; no agent routing or capabilities configuration. Robot capability gates are explicit configuration and protocol support (A/server/index.ts:16–18, A/server/app.ts:248–261).

### How does the existing agent abstraction discover or connect to the local QWEN service?

Not found N1, K1 independently observed service metadata; no service DNS/model client config in app. A/server/index.ts:10–19 initializes only status, face, optional motion.

### How are agent-requested actions validated and passed to the existing robot command interfaces?

No agent action path N1. Existing human-command validation selects known type; adapter checks support against firmware list; engine validates program and entire capability tree (A/server/app.ts:274–290, A/server/robot-motion.ts:37–48, A/shared/engine.ts:185–196).

### How are action outcomes, errors, confirmations, and robot state changes presented to the user?

Controller shows status, busy/stop labels and errors (A/src/App.tsx:1390–1403, A/src/RobotController.tsx:21–22,41–60); face feedback reports matching currentFace and retry/error (A/src/App.tsx:841–850,1528–1530). SSE progress includes state/error/preview and block IDs (A/shared/engine.ts:33–41).

### What existing mechanisms support displaying text conversations or transcripts and playing audio responses in the UI?

Not found N1. Existing UI text is program, status and face feedback, not transcripts (A/src/App.tsx:1390–1403,1528–1530); no audio response playback.

### What abstractions exist for microphones, speakers, or other hardware devices, including Mac-based substitutes?

No audio device abstraction N1. Robot physical abstractions are HTTP face sender, motion adapter, status probe (A/server/index.ts:10–18); simulator Adapter executes visual poses (A/shared/engine.ts:42–51,90–150). Firmware Arduino serial, servos and OLED/I2C (F/sesame-firmware-main.ino:6,94–99,666,804–805,1071–1085).

### How are ongoing conversations associated with client connections or sessions and passed to the agent across requests?

Not found N1. SSE clients set is a broadcast channel, not conversation identity (A/server/app.ts:42–46,324–338), no agent requests.

### How are session reset, disconnection, and reconnection reflected in the UI and server state?

EventSource onerror sets disconnected; onmessage sets connected and updates progress, ignores stale terminal snapshot after local reset (A/src/App.tsx:537–552); resetPreview sets local idle/initial preview (1131–1135); SSE close removes client, engine only stops on server close (A/server/app.ts:335–344). Robot probe caches/coalesces (A/server/robot-status.ts:74–98). No session reset API N1.

### How does the application handle invalid, unsupported, ambiguous, or unauthorized robot requests?

App invalid command/face 400, missing transport/protocol 503, active 409, unsupported command 422 (A/server/app.ts:263–290), Host/Origin 403 (47–75). Program invalid schema/unsupported capability fails preflight (A/shared/engine.ts:185–196); firmware bounded protocol invalid request 400 (F/program-motion.h:111–121). Legacy firmware accepts arbitrary command strings before exact dispatch (F/sesame-firmware-main.ino:384–394,780–801). No ambiguous speech handling N1.

### How are overlapping requests, duplicate commands, interrupted operations, and concurrent clients handled?

One execution engine per server rejects another program, control busy and physical currentCommand checks, one face sender lock (A/server/app.ts:42–46,267–282,307–310, A/server/robot-face.ts:12–17). Firmware same-id start returns status (F/program-motion.h:123–126), competing owner rejected (67–75). SSE broadcasts to all clients. No conversational request concurrency N1.

### How does the UI handle missing microphone permission, device unavailability, lost focus, or interruptions during capture?

Not found N1: no microphone/capture UI, permission or focus interruption handling. D-pad only mouse/touch start/end handlers (F/captive-portal.h:376–383); app visibilitychange callback is visual animation cleanup (A/src/App.tsx:303–305).

### What happens when the server, robot hardware, speech-processing component, or local model is unavailable or disconnects during a request?

Client fetch network or timeout errors (A/src/api.ts:38–45), SSE onerror disconnect (A/src/App.tsx:548). Robot status errors → disconnected; adapter rejects network, invalid confirmation/timeouts and engine attempts stop, reports failed stop (A/server/robot-status.ts:79–98, A/server/robot-motion.ts:21–35, A/shared/engine.ts:229–247). Offline editor uses simulator (A/src/App.tsx:1108–1109). Speech/model failure UI not found N1.

### How are empty input, unrecognized speech, or oversized and malformed input currently rejected or reported?

Strict JSON face/controller schemas reject malformed or unsupported values (A/server/app.ts:263–277); Fastify bodyLimit100000 (37). Firmware bounded motion malformed ID/command/duration returns400 (F/program-motion.h:111–121); docs Python example handles WaitTimeoutError/UnknownValueError through faces sleepy/confused (firmware/README.md:564–567). No live speech input N1.

### How does the existing system handle actions that cannot run in the current robot state or that require user confirmation?

Controls disabled if unsupported/busy/offline, fallback link (A/src/RobotController.tsx:29–64, A/src/App.tsx:1390–1403). Face sender rejects active movement and old unsupported asleep (A/server/robot-face.ts:19–23); engine preflights unsupported program (A/shared/engine.ts:185–196). No human confirmation gate N2.

### How do existing stop and cancellation actions behave while another action is executing or waiting for confirmation?

UI can Stop only in active not stopping run (A/src/App.tsx:454–457,769–777); server aborts engine and asynchronously adapter stop (A/server/app.ts:320–323, A/shared/engine.ts:164–169,229–250). Firmware stop same active id clears currentCommand and blocks writes (F/program-motion.h:77–84,138–150). Legacy stop conflicts with bounded owner (F/sesame-firmware-main.ino:233–249,310–311). No pending user confirmation N2.

### How does the system distinguish failures in interpreting a request from failures in executing an accepted robot command?

No semantic interpretation failures N1. Structural validation produces 400/422 before acceptance (A/server/app.ts:274–290); after accepted, SSE execution failed carries adapter/stop errors (A/shared/engine.ts:229–247).

### What existing behavior prevents a pending or stale confirmation from executing an action after it has been canceled or superseded?

No pending user confirmation lifecycle N2. Related firmware id-specific cancellation protects matching delayed start: `if (id == motionId) { sendProgramMotionStatus(200); return; }` (F/program-motion.h:123–124); stop for unmatched ID when idle records cancelled (138–149). Engine checks abort before each step (A/shared/engine.ts:203–218).

### How are conflicting aliases, partial matches, or inputs that may correspond to more than one direct command handled in existing command interfaces?

Exact-match controller types, no aliases or partial comparisons at server; unknown type returns400 (A/server/app.ts:274–277). Firmware program names exact (F/program-motion.h:49–54), serial enumerated aliases strcmp, prefixed face names (F/sesame-firmware-main.ino:815–842), face lookup case-insensitive (937). No natural-language conflict/partial matching N1.

### How does the application isolate conversation state across simultaneous sessions and handle expired or reset sessions?

Not found N1. Server has one broadcast engine/client set, not per-session history (A/server/app.ts:42–46,324–338); browser local drafts program keyed (A/src/App.tsx:489–516,779–796).

### How does the UI handle simultaneous microphone capture and audio playback, if supported?

Not found N1; no audio capture or playback implementation.

### What existing tests verify command mapping, movement and expression dispatch, stop behavior, and observable robot behavior?

A/tests/robot-motion.test.ts:8–33 checks sequential mapping/unique IDs, 35–44 unsupported strafe, 46–68 exact stop and confirmed failure, 91–110 added poses. A/tests/api.test.ts:9–34 direct command validation/shared engine/stop. A/tests/engine.test.ts:87–126 sequences,127–152 cancellation,201–249 movement/stop preview. A/tests/robot-face.test.ts:32–75 face/lock/failure. All mocks not physical feedback measurements.

### What tests or conventions verify accepted aliases, text normalization, and rejection of nonmatching direct-command input?

No conversational alias normalization tests N1. A/tests/api.test.ts:9–34 validates controller allowed types; A/tests/robot-motion.test.ts:91–110 exact added-command mappings, A/tests/engine.test.ts:26–56 unknown types/unsafe params. No serial alias tests found N3.

### How are agent integrations, model-service availability, and agent-initiated actions currently tested?

Not found N1. Existing robot connection probes mock network and validate gate (A/tests/robot-status.test.ts:14–47, A/tests/robot-motion.test.ts:71–87); no model tests.

### What tests or checks verify validation, action authorization, and confirmation or cancellation behavior?

A/tests/api.test.ts:73–147 invalid/cross-origin/concurrent;250–274 configured origin. A/tests/robot-motion.test.ts:46–68 exact stop id and terminal/failure; A/tests/robot-face.test.ts:32–75 old firmware, active movement, lock/retry; A/tests/playback.test.ts:25–53 cancels face requests and handles lost connection. No human-confirmation tests N2.

### What test conventions verify UI-server exchanges, hold-and-release interactions, asynchronous state, and errors?

A/tests/ui/controller-release.spec.ts:3–42 intercepts /api/robot and /api/robot/control, asserts one-click forward payload, unsupported stop/crab states, mobile/fallback. No hold/release simulation in this app test. A/tests/ui/robot-connection.spec.ts:3,24 offline/recovery and A/tests/ui/robot-face.spec.ts:12,40,60 face explicit send/error/retry/playback. A/tests/client-api.test.ts:7,18,42 tests API error/timeout. Firmware held controls are code only N3.

### What existing tests verify audio transfer, transcription, synthesis, playback, or transcript display?

Not found N1. A/tests/playback.test.ts:11–54 refers to visual face/program playback, not audio.

### What existing tests or test conventions verify conversational continuity within a session, isolation between sessions, and session reset behavior?

Not found N1. A/tests/api.test.ts:35–72 covers program persistence across server restart, not conversation continuity.

### What existing test or simulation facilities allow robot behavior and offline model scenarios to be verified without physical microphone or speaker hardware?

Simulation: A/shared/engine.ts:90–150 visual adapter simulates movement/poses/faces, A/tests/robot-motion.test.ts:11–22 fake fetch returns state, A/tests/ui/controller-release.spec.ts:5–15 mocked routes; firmware physical transport can be unavailable with offline fallback. No offline model simulator or audio devices needed/tested N1.

### What automated and manual verification commands are available for the relevant UI, server, and robot interfaces?

A/package.json:6–11 npm run dev, npm run build (tsc + vite), npm start, npm test (Vitest), npm run test:ui (Playwright). A/playwright.config.ts:3–39 desktop/iPad/Safari and isolated test SQLite. Mac launcher A/Start Sesame Jr.command:13–20. Firmware Arduino build/upload directions firmware/README.md:33–97; serial debug CLI F/sesame-firmware-main.ino:804–900; documented HTTP status and command manual examples firmware/README.md:448–468. Tests not run in this research.

### What runtime and configuration dependencies are required for the server, UI, robot, and local QWEN service to operate together?

A/package.json:13–35 Node 22+ and app dependencies, A/server/index.ts:10–19 config SESAME_DB, SESAME_ROBOT_HOST, SESAME_PUBLIC_ORIGIN, SESAME_ENABLE_MOTION; defaults host/port localhost:3000 (42–44). A/Dockerfile:13–25 Debian Node and libnss-mdns; A/deploy/kubernetes/sesame-jr.yaml:41–48 motion opt-in and HTTPS origin,64–68 Avahi/data mount. ESP32 Arduino and servo/OLED libs (firmware/README.md:33–46,173–178). K1 qwen independent service; app linkage absent N1.

### What agent framework, tool interfaces, and validation mechanisms are already available to the application?

No intelligent agent framework/tools N1. Existing execution adapter `supports, execute, stop` (A/shared/engine.ts:42–51), Zod validation (A/shared/model.ts:167–269) and Fastify endpoint schemas (A/server/app.ts:263–290).

### What installed libraries or services provide audio capture, encoding, transcription, synthesis, or playback capabilities?

No audio packages/services in app runtime N1, A/package.json:13–32. Documented standalone example imports speech_recognition and TextBlob, Google recognizer; does not install/use them in app (firmware/README.md:508–551). No synthesis/encoding/playback. Other machine-installed libraries not inspected.

### What hardware-specific interfaces or development substitutes already exist for robot input and output?

Firmware servos (F/sesame-firmware-main.ino:94–99,1071–1085), OLED I2C (666,923–952), serial debug (804–900), Wi-Fi HTTP/captive portal (723–732). Mac/browser visual simulator, injectable fake fetch (A/shared/engine.ts:90–150, A/server/robot-motion.ts:14–18). No audio hardware substitute N1.

### Which application services must be initialized and ready before direct commands and agent-mediated actions can be accepted and executed?

Fastify app starts SQLite, shared engine, face and status; motion optional via environment (A/server/app.ts:37–46, A/server/index.ts:10–19). Direct motion requires status connected and motionProtocol1, no active command (A/server/app.ts:274–286), face transport requires idle/status (A/server/robot-face.ts:19–23). Firmware HTTP server and loop ready (F/sesame-firmware-main.ino:723–762,766–779). Agent readiness absent N1.

### Which robot-control capabilities currently depend on the local model or other optional services?

No robot control depends on Qwen/model found N1; simulator works independently, direct motion requires optional SESAME_ENABLE_MOTION and robot readiness; face-only transport optional in app constructor (A/server/index.ts:10–19, A/server/app.ts:263–318).

### Which existing speech-processing capabilities rely on other models or services independently of the local QWEN instance?

Documentation-only example has Google speech recognizer and TextBlob sentiment, independent of qwen (firmware/README.md:508–556). No runtime speech service or TTS found N1.

### What existing session management or conversational-state mechanisms does the agent integration depend on?

No agent/session integration N1. App uses global execution engine and durable program DB, not conversation history (A/server/app.ts:38–46,324–338).

## New Questions

- Is the independent qwen service's API reachable from the app runtime? No application connection exists in the inspected source, and no inference/network test was performed (A/server/index.ts:10–19; K1).
- Is there a separately maintained voice-assistant or agent implementation outside the supplied source roots? The only voice example is documentation (firmware/README.md:504–567; N1).


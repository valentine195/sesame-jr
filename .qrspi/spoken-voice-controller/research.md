# QRSPI Research: spoken-voice-controller

## Answers

Paths below use `app/` for the authorized Sesame Jr. source root, `fw/` for `/Users/jeremyvalentine/devl/sesame-firmware-main`, and `robot/` for the current repository. The app's current executable code is authoritative for app behavior; the stock firmware documentation also contains examples that are not integrated into the app.

### Requirements Clarity

#### What movements, expressions, and stop actions are currently available to a human operator, and how are they invoked?

The Controller tab has four directions (forward, backward, turn left, turn right), fifteen poses (rest, stand, wave, dance, swim, point, pushup, bow, cute, freaky, worm, shake, shrug, dead, crab), and Stop All. Directions are one-second taps. Firmware-advertised commands determine enabled controls. The program editor also offers faces (happy, sad, angry, surprised, love, sleepy, excited, confused, thinking, asleep), wait/repeat, and simulator-only strafe. A placed Face piece's Show on robot action changes the OLED independently of playing a program. Files: `app/shared/controller.ts:1–32`, `app/src/RobotController.tsx:25–56`, `app/shared/model.ts:2–33`, `app/src/App.tsx:828–851,1097–1129,1530`. Firmware's captive portal has hold movement and click poses/STOP ALL. Files: `fw/captive-portal.h:376–405`.

#### What existing command labels, action names, aliases, or accepted input phrases describe those supported actions?

App direction labels Forward, Backward, Turn left, Turn right map respectively to `move.forward`/`forward`, `move.backward`/`backward`, `turn.left`/`left`, `turn.right`/`right`; pose labels Rest, Stand, Wave, Dance, Swim, Point, Push-up, Bow, Cute, Freaky, Worm, Shake, Shrug, Play dead, Crab use `action.<command>`. Files: `app/shared/controller.ts:1–24`. Serial debugging aliases: `run walk`/`rn wf`, `rn wb`, `rn tl`, `rn tr`, `run rest`/`rn rs`, `run stand`/`rn st`, `rn wv`, `rn dn`, `rn sw`, `rn pt`, `rn pu`, `rn bw`, `rn ct`, `rn fk`, `rn wm`, `rn sk`, `rn sg`, `rn dd`, `rn cb`; face `<name>`/fc `<name>`. Files: `fw/sesame-firmware-main.ino:815–843`. No application free-text aliases found (search below).

#### What existing behavior distinguishes direct robot commands from requests requiring intelligent interpretation?

Direct commands are exact structured identifiers; no intelligent interpretation branch exists. `app/server/app.ts:274–290`: `controllerControls.find(({ type }) => type === body.data.type)`.

#### What existing interface accepts natural-language instructions through an agent, if any?

Not found. The root documentation's speech example calls Google speech recognition and sentiment analysis, but leaves `# Process command...` as a placeholder (`robot/firmware/README.md:506–568`); no running agent route in `app/server/app.ts:138–339`.

#### What audio capture, transcription, synthesis, playback, and transcript display behavior is already implemented on the UI, server, or robot?

Not found in executable sources. Documentation-only Python example uses `sr.Microphone()`, `recognizer.listen(source, timeout=5)`, `recognizer.recognize_google(audio)`, prints text, sets faces; no synthesis or audio response. Files: `robot/firmware/README.md:509–567`. `robot/software/README.md:19–30` describes separate companion application, not supplied source. Firmware talk variants are display animations, not audio (`robot/firmware/README.md:801–813`). `app/server/playback.ts:5–15` playback means simulated blocks plus OLED faces.

#### What existing confirmation behavior applies to robot actions that might be unsafe, and which actions are currently classified that way?

No user confirmation classification or pending confirmation flow found. Motion is gated by opt-in, protocol, busy state and advertised capabilities; face-only commands are strict enum and require explicit Show on robot click, then machine acknowledgement/status verification, not a confirmation dialog. Files: `app/server/app.ts:263–290`, `app/server/robot-face.ts:13–44`, `app/src/App.tsx:834–851`. Unsupported physical strafe is excluded (`app/server/robot-motion.ts:37–48`).

#### What existing application behavior defines the start, continuation, and end of a user session?

Browser mount loads shared programs/trash and attaches EventSource; status polling repeats at 5s; unmount aborts and closes stream. No login/session ID or conversational lifecycle. Files: `app/src/App.tsx:460–552`; server adds/removes connection objects on SSE open/close (`app/server/app.ts:324–338`). Play/Stop lifecycle is a global execution, not user session (`app/shared/engine.ts:152–250`).

### Scope Boundaries

#### Which interfaces can currently initiate robot actions, and which actions are available through each interface?

App Controller direct movement/pose, editor face send, saved program execution (physical supported motions/faces/waits/repeats, simulator fallback), and global active execution stop (`app/server/app.ts:263–323`, `app/src/App.tsx:1097–1129`). Firmware has legacy `/cmd` pose/go/stop and individual servo setting, `/api/command` movement/face, `/api/program-motion` ID-based movement start/status/stop, and Serial debugging; captive portal and gamepad invoke legacy endpoints (`fw/sesame-firmware-main.ino:233–265,310–395,722–732,804–843`; `fw/captive-portal.h:621–645,887–945`).

#### How are the UI, server, robot hardware, and local intelligence service separated?

React browser UI -> Fastify/Node app same-origin API -> HTTP ESP32 firmware (OLED/servo); Qwen is a separate cluster service, not referenced in app code. Files: `app/package.json:13–35`, `app/server/index.ts:10–44`, `app/server/robot-motion.ts:21–27`, `fw/sesame-firmware-main.ino:1–11,47–48`. Kubernetes service `ai-system/qwen` offers ClusterIP port 8080, deployment `qwen` uses `ghcr.io/ggml-org/llama.cpp:server` (live metadata).

#### Which existing components own command interpretation, dispatch, execution, and result reporting?

Shared controller maps type to command, API validates, singleton ExecutionEngine orchestrates adapter, robot-motion dispatches/polls, firmware owns actual motion, SSE reports progress (`app/shared/controller.ts:1–24`, `app/server/app.ts:274–290,324–338`, `app/shared/engine.ts:174–250`, `app/server/robot-motion.ts:37–79`, `fw/program-motion.h:152–174`).

#### What responsibility for audio capture, transfer, processing, playback, and transcript display exists on each side of the client-server boundary?

Not found on either side. See documentation-only microphone example `robot/firmware/README.md:539–567` and negative search below.

#### What capabilities are currently available through an agent abstraction, and which are exposed only through direct service interfaces?

No agent abstraction found. `Adapter` is an execution contract, not an AI agent (`app/shared/engine.ts:42–51`: `supports`, `execute`, `stop`). Robot operations are exposed via direct API; Qwen exposes health/models independently (live verification below).

#### Which existing interface patterns govern press-and-hold controls and actions that require explicit confirmation?

App motion is tap, not hold (`app/src/RobotController.tsx:27–42`). Firmware directional buttons use mouse down/up and touch start/end; gamepad stop on directional release and neutral axes (`fw/captive-portal.h:376–383,908–944`). App face action requires explicit click; no confirmation queue. `app/src/App.tsx:834–851`.

#### Which components own conversational state and how is that state scoped to a user session?

Not found. Global execution state and program persistence exist; no conversation session entity (`app/server/app.ts:37–46,76–86,324–338`; `app/shared/engine.ts:152–169`).

### Technical Constraints

#### What languages, frameworks, and supported runtime environments are used by the UI and server?

TypeScript/React 19, Vite 7, Fastify 5, Zod 4, Node >=22.18 with built-in SQLite. Browser supports Mac and iPad per `app/README.md:5–25,67`; container Node 22 Debian slim (`app/Dockerfile:1–24`); dependencies `app/package.json:13–35`. Firmware Arduino/C++ ESP32 WiFi, ESP32Servo, Adafruit OLED (`fw/sesame-firmware-main.ino:1–11`).

#### What transport and message formats does the current client-server interface support?

Same-origin HTTP JSON fetch; SSE JSON progress; firmware HTTP JSON status/face and URL-encoded motion. Files: `app/src/api.ts:16–37`, `app/server/app.ts:324–338`, `app/server/robot-face.ts:24–29`, `app/server/robot-motion.ts:21–34,64–70`.

#### What constraints exist for transmitting Mac UI-recorded audio, including supported formats, durations, and payload sizes?

No recording or audio route/formats/duration found. Fastify general body limit `100_000` bytes (`app/server/app.ts:37`); client timeout 12s (`app/src/api.ts:11–14`). Firmware status bodies capped 4096 bytes (`app/server/robot-status.ts:29–46`); this is not an audio limit.

#### What speech recognition and synthesis capabilities or dependencies are already present?

None installed/used in app manifest (`app/package.json:13–35`). Documentation-only Python imports `speech_recognition`, `TextBlob`, requests and uses Google recognizer (`robot/firmware/README.md:509–551`). No speech synthesis dependency in app/firmware sources.

#### What language and locale settings or constraints apply to speech recognition and synthesis?

Not found. Example `recognizer.recognize_google(audio)` has no explicit language option (`robot/firmware/README.md:551`).

#### What local model configuration, connectivity, and availability constraints are used for the existing QWEN instance?

Live read-only Kubernetes metadata, 2026-11-24: `ai-system/qwen` ClusterIP port 8080 target `http`; `deployment/qwen` 1/1 ready; image `ghcr.io/ggml-org/llama.cpp:server`; arguments include `--hf-repo Qwen/Qwen3-4B-GGUF --hf-file Qwen3-4B-Q4_K_M.gguf --host 0.0.0.0 --port 8080 --jinja --reasoning off --ctx-size 4096 --threads 4 --threads-batch 4 --parallel 1 --temp 0.7 --top-k 20 --top-p 0.8 --min-p 0`. Resources CPU request 500m, limit 4; memory request 3Gi limit 4Gi. From Sesame Jr deployment Node runtime at `http://qwen.ai-system.svc.cluster.local:8080`: `/health` 200 `{"status":"ok"}`, `/v1/models` 200 `[{"id":"Qwen/Qwen3-4B-GGUF"}]`. No inference was attempted. No Qwen config in `app/server/index.ts:10–44`, `app/package.json:13–35`, `app/deploy/kubernetes/sesame-jr.yaml:41–45`.

#### What existing authorization, safety, and validation mechanisms constrain robot commands and agent actions?

App Host allowlist and same-origin write checks (`app/server/app.ts:47–75`), hard-coded controller allowlist and strict request body, motion ready/busy/advertised gates (`app/server/app.ts:274–290`), strict face enum (`263–272`), program preflight validation (`app/shared/engine.ts:185–196`, `app/shared/model.ts:167–224,239–269`). Firmware program motion exact names/duration/id validation and conflict handling (`fw/program-motion.h:86–135`). No agent actions or user accounts; app README describes trusted LAN (`app/README.md:25`).

#### What timing, interruption, and cancellation constraints apply to existing robot movements and stop actions?

App motion request 1.5s timeout, run 15s overall, poll every 80ms; stop 3.5s timeout (`app/server/robot-motion.ts:21–34,60–92`). Editor direction durations 0.5/1/1.5/2/3s; Controller defaults 1s (`app/shared/model.ts:167–178,271–282`). Firmware validates directional 500–3000ms; starts with 700ms standing deadline, then requested walking duration; pose deadline 8000ms. Watchdog and cancellation block writes (`fw/program-motion.h:77–84,111–174`). Stop engine aborts, calls adapter stop, reports cancelled/failed with unconfirmed-stop error (`app/shared/engine.ts:164–169,229–250`).

#### What existing constraints govern microphone permissions, playback, and audio capture from the Mac UI?

Not found. Mac launcher/browser is documented (`app/README.md:5–25`); no mic APIs or permissions code.

#### What input normalization, case handling, punctuation handling, and exact-match conventions exist for text-based commands?

App uses strict exact type equality, face enum, command membership; firmware program names use exact `name == command.name`; serial uses strcmp or exact prefix for faces, line end CR/LF (`app/server/app.ts:264,275–277`, `app/server/robot-motion.ts:38–41`, `fw/program-motion.h:49–54`, `fw/sesame-firmware-main.ino:806–843`). No normalization of command strings, punctuation or case. Program names trim independently (`app/shared/model.ts:219`).

#### What storage, isolation, and lifetime constraints govern session-scoped conversational context?

None found. Existing SQLite programs/deleted_programs shared globally and browser localStorage drafts only (`app/server/app.ts:37–46,76–86`, `app/src/App.tsx:489–516,779–803`).

### Integration Points

#### How does the UI communicate with the server and receive status or results?

`api()` bounded same-origin fetch, robot status polling, EventSource updates (`app/src/api.ts:2–51`, `app/src/App.tsx:460–480,537–551`).

#### How are robot commands represented, dispatched, acknowledged, and stopped by the server?

`POST /api/robot/control` strict `{type}` mapped to single-block program; 202 acceptance separate from completion. Robot adapter sends `new URLSearchParams({ id, command, durationMs: String(durationMs) })` and checks ID/status; `/api/execution/stop` requests engine abort; adapter stops active ID. Files: `app/server/app.ts:274–323`, `app/server/robot-motion.ts:9–12,60–92`.

#### How are intelligent requests currently routed to agents, and how are agent capabilities configured?

Not found. API routes only programs, trash, robot, execution, events (`app/server/app.ts:138–339`).

#### How does the existing agent abstraction discover or connect to the local QWEN service?

Not found. Node runtime can reach the service explicitly, as noted above; no discovery/client/model configuration exists in application initialization (`app/server/index.ts:10–44`).

#### How are agent-requested actions validated and passed to the existing robot command interfaces?

Not found. Validation for direct controls and program blocks exists (`app/server/app.ts:263–290`, `app/shared/engine.ts:185–196`), but no agent caller.

#### How are action outcomes, errors, confirmations, and robot state changes presented to the user?

Controller status text and `role=alert` errors (`app/src/RobotController.tsx:21–22,60`, `app/src/App.tsx:1388–1403`), face verifies reported face and sets feedback (`app/src/App.tsx:834–851`), progress enum idle/validating/running/stopping/completed/cancelled/failed includes preview/error (`app/shared/engine.ts:8–41`); SSE drives UI.

#### What existing mechanisms support displaying text conversations or transcripts and playing audio responses in the UI?

Not found. Existing text display is status/errors and program labels; `app/src/RobotController.tsx:21–22,60`, `app/src/App.tsx:1388–1403`. No speech/transcript display or audio response.

#### What abstractions exist for microphones, speakers, or other hardware devices, including Mac-based substitutes?

No microphone or speaker abstraction. Hardware `Adapter` for simulated physical behavior and robot motion, face sender, status probe, firmware OLED/servo; documentation-only `sr.Microphone()` example (`app/shared/engine.ts:42–51,90–151`, `app/server/robot-motion.ts:14–18`, `app/server/robot-face.ts:10–13`, `fw/sesame-firmware-main.ino:1–8,47–48`, `robot/firmware/README.md:543`).

#### How are ongoing conversations associated with client connections or sessions and passed to the agent across requests?

Not found. SSE client set receives identical global execution progress; no conversation payload (`app/server/app.ts:42–46,324–338`).

#### How are session reset, disconnection, and reconnection reflected in the UI and server state?

UI marks connected on SSE message and disconnected on error; reconnect receives current progress. Reset preview locally can suppress replay of old terminal pose; unmount closes SSE; server removes connection but does not stop execution on disconnect. Server preClose stops engine (`app/src/App.tsx:537–551,1131–1135`, `app/server/app.ts:324–346`). No conversational reset.

### Edge Cases

#### How does the application handle invalid, unsupported, ambiguous, or unauthorized robot requests?

Exact structured controls: unknown 400; unavailable capabilities 503 or 422; busy 409; disallowed host/origin 403 (`app/server/app.ts:47–75,263–290`). Ambiguous natural language isn't supported. Legacy firmware `/cmd` accepts raw pose/go and `/api/command` raw command string; dispatch handles known exact values (`fw/sesame-firmware-main.ino:233–251,345–394,780–801`), unlike bounded motion validation (`fw/program-motion.h:111–126`).

#### How are overlapping requests, duplicate commands, interrupted operations, and concurrent clients handled?

One global engine rejects concurrent runs; face sender busy lock; robot status probe coalesces requests and caches 2s. Firmware same motion ID returns existing status; other active owner rejected. Files: `app/shared/engine.ts:152–178`, `app/server/robot-face.ts:12–17,44`, `app/server/robot-status.ts:74–99`, `fw/program-motion.h:123–149`. Multiple clients see same progress (`app/server/app.ts:42–46`).

#### How does the UI handle missing microphone permission, device unavailability, lost focus, or interruptions during capture?

Not found; no capture functionality.

#### What happens when the server, robot hardware, speech-processing component, or local model is unavailable or disconnects during a request?

Client timeout/unreachable messages; robot status offline, polling retry, graceful simulation fallback on Play; face sender reports errors; execution fails and attempts stop when adapter rejects. Files: `app/src/api.ts:26–49`, `app/src/App.tsx:460–480,1097–1116`, `app/server/robot-status.ts:79–98`, `app/server/robot-face.ts:19–44`, `app/shared/engine.ts:229–250`. No speech/model failure path in app.

#### How are empty input, unrecognized speech, or oversized and malformed input currently rejected or reported?

Strict schemas reject missing/malformed exact commands; body limit 100 KB; no speech input (`app/server/app.ts:37,264–265,275–277`). Documentation-only example catches `WaitTimeoutError` -> sleepy, `UnknownValueError` -> confused (`robot/firmware/README.md:564–567`).

#### How does the existing system handle actions that cannot run in the current robot state or that require user confirmation?

Motion/faces reject busy or unavailable via 409/422/503; unsupported program blocks preflight before execution (`app/server/app.ts:263–290`, `app/shared/engine.ts:185–196`). No action classification for user confirmation.

#### How do existing stop and cancellation actions behave while another action is executing or waiting for confirmation?

App stop enabled active run and not already stopping; requests engine abort; engine cancels subsequent steps and invokes active adapter stop; no pending confirmation case (`app/src/App.tsx:454–456,769–777`, `app/shared/engine.ts:164–169,203–250`). Firmware legacy commands including stop reject during bounded motion ownership; bounded stop is ID-specific (`fw/sesame-firmware-main.ino:233–249,310–311`, `fw/program-motion.h:71–75,138–149`).

#### How does the system distinguish failures in interpreting a request from failures in executing an accepted robot command?

Validation before 202 returns HTTP error; post-acceptance runtime failures are progress state `failed` with error, including stop verification. Files: `app/server/app.ts:275–290`, `app/shared/engine.ts:229–250`.

#### What existing behavior prevents a pending or stale confirmation from executing an action after it has been canceled or superseded?

No user confirmation mechanism. For motion IDs, firmware remembers canceled IDs so delayed matching start returns terminal state (`fw/program-motion.h:123–124,138–149`). For execution, engine abort checks before every step, suppresses progress after abort, and FacePlaybackAdapter abort checks before and after transport (`app/shared/engine.ts:203–218`, `app/server/playback.ts:8–14`).

#### How are conflicting aliases, partial matches, or inputs that may correspond to more than one direct command handled in existing command interfaces?

App and bounded firmware exact match; serial's explicit alternatives ordered if/else; no ambiguity resolution or partial natural language matching (`app/server/app.ts:275–277`, `fw/program-motion.h:49–54`, `fw/sesame-firmware-main.ino:815–843`).

#### How does the application isolate conversation state across simultaneous sessions and handle expired or reset sessions?

Not found; global engine/client broadcast, shared program table rather than per-user session (`app/server/app.ts:37–46,324–338`).

#### How does the UI handle simultaneous microphone capture and audio playback, if supported?

Not found; neither is implemented.

### Success Criteria

#### What existing tests verify command mapping, movement and expression dispatch, stop behavior, and observable robot behavior?

`app/tests/api.test.ts:9` controller validation/shared executor/stop; `app/tests/robot-motion.test.ts:8,35,71,91` completion sequencing, rejected strafe, opt-in, advertised routines/mapping; `app/tests/robot-face.test.ts:32,38,44,68,75` face availability, concurrency and recovery; `app/tests/engine.test.ts:127,153,183,201,228,250,273` cancellation, preflight, honest stop failures, simulator posture/motion, stalled adapter.

#### What tests or conventions verify accepted aliases, text normalization, and rejection of nonmatching direct-command input?

`app/tests/api.test.ts:9` validates controller commands, `app/tests/engine.test.ts:26` rejects unknown block types. No natural-language aliases or normalization tests.

#### How are agent integrations, model-service availability, and agent-initiated actions currently tested?

Not found in test suite. Independent read-only health/models query returned 200 from deployed Node runtime (above); not an app test and does not check inference.

#### What tests or checks verify validation, action authorization, and confirmation or cancellation behavior?

`app/tests/api.test.ts:73,250,275` unsafe input, serialized runs, origin; `app/tests/engine.test.ts:26,57,127,153,183,273` validation/cancellation/unsupported and stop faults; `app/tests/playback.test.ts:25,36,44` cancellation, disconnect and abort-before-face POST; `app/tests/robot-face.test.ts:75` emotion enum, origin. No user-confirmation tests.

#### What test conventions verify UI-server exchanges, hold-and-release interactions, asynchronous state, and errors?

Playwright mock API with `page.route`, accessible selectors, `expect.poll()`; controller test checks one-click exact JSON, unavailable actions, offline fallback, mobile sizing (`app/tests/ui/controller-release.spec.ts:3–41`). Face UI tests cover explicit send/retry and reconnection (`app/tests/ui/robot-face.spec.ts:12,40,60`); connection tests (`app/tests/ui/robot-connection.spec.ts:3,24`); fetch timeout/error tests (`app/tests/client-api.test.ts:18,42`). No app hold-control or audio tests.

#### What existing tests verify audio transfer, transcription, synthesis, playback, or transcript display?

Not found. `app/tests/playback.test.ts:11–54` tests block simulator and face playback, not sound.

#### What existing tests or test conventions verify conversational continuity within a session, isolation between sessions, and session reset behavior?

Not found. Tests cover program persistence across restarts (`app/tests/api.test.ts:35,148`) and single global run (`app/tests/engine.test.ts:171`), not conversational session state.

#### What existing test or simulation facilities allow robot behavior and offline model scenarios to be verified without physical microphone or speaker hardware?

SimulatorAdapter models position/heading/face/pose, supports all blocks (`app/shared/engine.ts:90–151`); inject fetch into hardware senders/probe (`app/server/robot-motion.ts:14–18`, `app/server/robot-face.ts:10`, `app/server/robot-status.ts:68–71`); UI intercepts routes (`app/tests/ui/controller-release.spec.ts:5–15`). No offline model or audio mocks found.

#### What automated and manual verification commands are available for the relevant UI, server, and robot interfaces?

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run test:ui` (`app/package.json:6–12`); `npx playwright install chromium webkit` (`app/README.md:69–81`); tests desktop Chrome, iPad, WebKit, isolated port/database, single worker (`app/playwright.config.ts:3–39`). Firmware interfaces can be operated through built-in controller, Serial or HTTP (`fw/sesame-firmware-main.ino:722–732,804–843`).

### Dependencies

#### What runtime and configuration dependencies are required for the server, UI, robot, and local QWEN service to operate together?

Node >=22.18, React/Vite/Fastify/Zod/SQLite; `SESAME_DB`, `SESAME_ROBOT_HOST` (default `sesame-robot.local`, private IPv4 or `.local` only), `SESAME_PUBLIC_ORIGIN`, `SESAME_ENABLE_MOTION=1`, `HOST`, `PORT`; cluster app sets public origin and motion flag. Files: `app/package.json:13–35`, `app/server/index.ts:10–44`, `app/server/robot-status.ts:4,49–56`, `app/deploy/kubernetes/sesame-jr.yaml:41–45`. Container uses mDNS resolver (`app/Dockerfile:20–24`). Robot firmware needs Wi-Fi/ESP32, servo/OLED libraries; the Qwen service is independent (live metadata above), not required by existing app.

#### What agent framework, tool interfaces, and validation mechanisms are already available to the application?

No AI agent framework/tool registry. Zod schema and execution Adapter present (`app/package.json:13–23`, `app/shared/model.ts:167–224`, `app/shared/engine.ts:42–51`).

#### What installed libraries or services provide audio capture, encoding, transcription, synthesis, or playback capabilities?

Not found in application dependencies (`app/package.json:13–35`). The documentation example mentions Python speech_recognition and Google service, not installed project dependencies (`robot/firmware/README.md:509–551`).

#### What hardware-specific interfaces or development substitutes already exist for robot input and output?

ESP32 WiFi WebServer, ESP32Servo, Adafruit SSD1306 display, serial, portal gamepad input (`fw/sesame-firmware-main.ino:1–11,47–48,804–843`, `fw/captive-portal.h:887–948`); app simulator and face-only playback adapters (`app/shared/engine.ts:90–151`, `app/server/playback.ts:5–15`). No microphone/speaker substitutes found.

#### Which application services must be initialized and ready before direct commands and agent-mediated actions can be accepted and executed?

App initializes database, face sender, status probe, motion adapter if opt-in; listens HTTP (`app/server/index.ts:9–44`). Direct movement requires connected protocol 1, idle engine/hardware and advertised command; faces require face sender and idle robot (`app/server/app.ts:263–290`, `app/server/robot-face.ts:13–23`). No agent-mediated action service.

#### Which robot-control capabilities currently depend on the local model or other optional services?

None depend on model. Physical motion depends on optional enabled motion adapter; face depends on sender; simulator works without robot (`app/server/index.ts:10–19`, `app/server/app.ts:248–318`).

#### Which existing speech-processing capabilities rely on other models or services independently of the local QWEN instance?

No executable speech integration. Documentation-only example uses Google's recognizer and TextBlob sentiment, independent of Qwen (`robot/firmware/README.md:509–551`).

#### What existing session management or conversational-state mechanisms does the agent integration depend on?

Not found. No agent integration or session state in app (`app/server/app.ts:37–46,138–339`; `app/server/index.ts:10–44`).

### Negative search evidence

Within authorized sources, source enumeration used `rg --files` with `.qrspi` (all levels), `node_modules`, builds, package-lock, media, and test output excluded. App code search used `rg -ni 'agent|qwen|speech|transcri|mediarecorder|mediadevices|audio|microphone|speaker|conversation' deploy/kubernetes/*.yaml src server shared tests package.json Dockerfile` from app root: no matching executable agent/audio implementation. Additional search `rg -ni 'microphone|speech|transcri|speechsynthesis|mediadevices|mediarecorder|qwen|llm|openai|agent|audio|speaker|session|chat|conversation'` over app `src/ server/ shared/ tests/ package.json Dockerfile` and firmware `sesame-firmware-main.ino program-motion.h captive-portal.h`: only firmware conversational-face comment, WiFi runtime-session comment, browser CDP test session, and unrelated scrolling variable matched. Root search `rg -ni 'microphone|speech|transcri|agent|audio|speaker|qwen' --glob '*.{ino,h,md}' --glob '!.qrspi/**' --glob '!**/.qrspi/**' --glob '!**/node_modules/**'` yielded the README examples documented above. Confirmation/hold search: `rg -n 'confirm|pointerdown|pointerup|onPointer|hold' src/App.tsx src/RobotController.tsx tests/ui/controller-release.spec.ts` returned face confirmation and editor dismissal only. No other supplied source root contains a running speech/agent implementation; separate repository documentation is not executable evidence.

**Verification limitation:** No executable implementation for speech recognition, synthesis, agent requests, or conversation sessions is present in these supplied sources. Runtime model health and model listing are verified, but inference behavior/tool calling is unverified because inference calls were excluded from research scope.

## New Questions

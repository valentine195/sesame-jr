# QRSPI Research: spoken-voice-controller

## Answers

### Scope of evidence

This repository contains robot firmware, a browser control interface embedded in that firmware, hardware design files, and documentation. `software/README.md:7–30` explicitly identifies Sesame Studio and Sesame Companion App as separate repositories. No additional source root was authorized. The Mac application, distinct server application, and QWEN agent mentioned in the questions are not present in the available project source.

For brevity, the references below use `main` for `firmware/sesame-firmware-main/sesame-firmware-main.ino`, `portal` for `firmware/captive-portal.h`, `moves` for `firmware/movement-sequences.h`, `faces` for `firmware/face-bitmaps.h`, and `tester` for `firmware/debugging-firmware/sesame-motor-tester/sesame-motor-tester.ino`. Each alias refers to the named project-relative file and is followed by source line(s).

Absence searches (all run from the supplied project root; `.qrspi` and `.git` trees excluded):

* `rg --files --hidden --no-ignore -g '!.git/**' -g '!.qrspi/**' -g '!**/.qrspi/**'`: source counts are 3 `.h`, 2 `.ino`, 14 `.md`; remaining files are hardware data, artwork, license and ignore file.
* `rg --files --hidden --no-ignore -g '!.git/**' -g '!.qrspi/**' -g '!**/.qrspi/**' -g '*test*' -g 'Package.swift' -g 'pyproject.toml' -g 'requirements*.txt' -g 'package.json' -g '*.swift' -g '*.py' -g '*.xcodeproj' -g '*.entitlements' -g 'Info.plist' -g '*.yml' -g '*.yaml'`: only the motor tester sketch matched.
* `rg -n -i 'qwen|ollama|llama|agent|speech|audio|microphone|speaker|transcript|session|confirmation|authorize|macos|swift|websocket|simulation|pytest|unit test' --hidden -g '!.git/**' -g '!.qrspi/**' -g '!**/.qrspi/**' -g '!hardware/pcb/**' -g '!*.step' -g '!*.stl'`: no QWEN/agent/application audio runtime. Matches for speech are the external-app description and firmware documentation example; simulator is an external link; session is Wi-Fi provisioning or assembly documentation. The WebSocket heading describes HTTP polling, not an implemented WebSocket.
* `rg -n 'localStorage|sessionStorage|cookie|confirm\(|beforeunload|visibilitychange|touchcancel|blur|pointercancel|authenticate|Authorization|requestAuthentication' firmware/captive-portal.h firmware/sesame-firmware-main/sesame-firmware-main.ino`: only theme localStorage and CSS `blur` matched.

“Not found” below means not found by these searches in the authorized source, not a conclusion about a separate repository. Firmware descriptions are based on the active working-tree sketch, not the deleted old path.

## Requirements Clarity

### What movements, expressions, and stop actions are currently available to a human operator, and how are they invoked?

Browser D-pad: forward/backward/left/right on press, stop on release, separate STOP ALL button (portal:376–383). Pose buttons: rest, stand, wave, dance, swim, point, pushup, bow, cute, freaky, worm, shake, shrug, dead, crab (portal:391–405). The firmware dispatches these through exact command comparisons (main:762–783). The face-only JSON interface changes expressions without motion (main:364–374); face registry contains movement faces, `defualt` (legacy spelling), idle/idle_blink, happy, sad, angry, surprised, sleepy, love, excited, confused, thinking, and all nine `talk_` variants (faces:13–50). `default` is an extra registered alias (main:140–145). Browser has no separate face-only selector. Serial CLI supports face names (main:814–823). The gamepad controls a subset of poses and all four directions, with separate stop inputs (portal:887–908). Web manual motor controls use numbered or named servos (main:249–263). The separate tester's `stop` detaches servos, unlike normal firmware stop (tester:64–68,134–141).

### What existing command labels, action names, aliases, or accepted input phrases describe those supported actions?

HTTP movement and pose labels are the lower-case names above; button display labels use title case (portal:391–405; main:762–783). Serial aliases: `run walk`/`rn wf`, `rn wb`, `rn tl`, `rn tr`, `run rest`/`rn rs`, `run stand`/`rn st`, `rn wv`, `rn dn`, `rn sw`, `rn pt`, `rn pu`, `rn bw`, `rn ct`, `rn fk`, `rn wm`, `rn sk`, `rn sg`, `rn dd`, `rn cb`; `face <name>`/`fc <name>` (main:795–823). Motor names `L1`–`L4`, `R1`–`R4` accepted exactly (moves:18–28); numeric identifiers accepted by separate interfaces (main:249–263,870–877). No natural-language phrase alias table was found.

### What existing behavior distinguishes direct robot commands from requests requiring intelligent interpretation?

Not found for intelligent interpretation. The firmware simply distinguishes face-only, stop, and other command strings (main:314–385). No fallback model dispatch exists in the source inventory. Documentation voice example contains the placeholder `# Process command...` (firmware/README.md:558).

### What existing interface accepts natural-language instructions through an agent, if any?

Not found (absence searches above). External Companion App is described as voice-enabled (software/README.md:19–30), but its source is not here. The documented Python recognition example passes text to sentiment analysis only (firmware/README.md:516–530,551–558).

### What audio capture, transcription, synthesis, playback, and transcript display behavior is already implemented on the UI, server, or robot?

No executable audio or transcript handling found. Documentation example imports `speech_recognition`, uses `sr.Microphone()`, `listen(source, timeout=5)`, `recognize_google(audio)`, and console `print(f"You said: {text}")`; it sets emotion/talking face and waits two seconds, with no synthesis or playback (firmware/README.md:508–567). The face assets provide open-mouth talk variants (firmware/README.md:801–813), not audio generation.

### What existing confirmation behavior applies to robot actions that might be unsafe, and which actions are currently classified that way?

No confirmation classifications, authorization flow, or pending-confirmation state found (absence search). Browser pose starts immediately and temporarily locks manual sliders (portal:604–645). Motor handler validates identifier and angle and the servo helper constrains angles (main:249–263,1051–1056). Motor-test procedure warns against attaching hips while testing (motor-testing/README.md:8–9); this is manual guidance, not confirmation logic.

### What existing application behavior defines the start, continuation, and end of a user session?

No application/conversation session found. Firmware tracks boot and last input globally (`firstInputReceived`, `lastInputTime`: main:67–73,702–705,1074–1080); browser loads theme on DOM ready (portal:541–550). Wi-Fi credentials entered at runtime are nonpersistent across reboot (main:671–674; firmware/README.md:196–205). These are not user conversations.

## Scope Boundaries

### Which interfaces can currently initiate robot actions, and which actions are available through each interface?

Browser mouse/touch D-pad and all 15 poses + stop + manual motors (portal:376–405,621–645); gamepad four directions, stop, and subset of poses (portal:887–908); legacy HTTP `/cmd` pose/go/stop and motor angle (main:230–268); HTTP JSON `/api/command` command, optional face, or face-only (main:303–387); firmware serial CLI poses/directions/face and manual servo/subtrim operations (main:785–883). Separate motor tester accepts manual motor/all and power-down commands (tester:57–99,134–141). Agent not found.

### How are the UI, server, robot hardware, and local intelligence service separated?

The checked-in UI is embedded HTML/CSS/JS, served by `WebServer server(80)` directly on the ESP32 (main:48,226–228; portal:364–405,535–538). HTTP and serial handlers, OLED and servo hardware interface, animation dispatch, and hardware initialization all reside in the firmware (main:230–387,651–783). Movement and bitmap definitions are separate headers (main:9–11). No separate application service or intelligence service source is found (software/README.md:19–30 and inventory).

### Which existing components own command interpretation, dispatch, execution, and result reporting?

Portal maps controls to HTTP (portal:621–645); firmware web and API handlers parse arguments and set the shared command (main:230–268,303–387); firmware `loop()` dispatches by exact comparisons (main:762–783); `moves` defines pose routines (moves:50–68) calling servo/face helpers (main:1051–1072,903–933). Handler acknowledgments/status are HTTP results (main:288–299,372–385), not tracked action completion. The movement routines log action names to Serial (e.g. moves:71–93).

### What responsibility for audio capture, transfer, processing, playback, and transcript display exists on each side of the client-server boundary?

No implemented audio boundary. The README sample captures and transcribes on the external Python process, prints recognized text there, and sends only face JSON to the robot (firmware/README.md:532–562). No format, upload, playback, or transcript UI implementation is found.

### What capabilities are currently available through an agent abstraction, and which are exposed only through direct service interfaces?

Agent abstraction not found. The direct firmware service exposes the movement/pose/face API, manual motor endpoint, status/settings and Wi-Fi configuration (main:230–387,712–724).

### Which existing interface patterns govern press-and-hold controls and actions that require explicit confirmation?

Press/release mouse and touch handlers issue move/stop (portal:376–383), D-pad gamepad release and neutral left stick also call stop (portal:908,922–945). Pose controls click and lock manual motors for three seconds (portal:633–645). No explicit user-confirmation mechanism found (absence searches).

### Which components own conversational state and how is that state scoped to a user session?

Not found. Firmware instead has global `currentCommand`, `currentFaceName`, and `lastInputTime` (main:50–73); browser has page-local queue and lock variables (portal:536–539) and saves only theme (portal:546–550,728). No conversation history or session identity is present.

## Technical Constraints

### What languages, frameworks, and supported runtime environments are used by the UI and server?

Actual in-project UI: browser HTML/CSS/JavaScript (portal:364–420,535–550). Server and robot: Arduino C++/ESP32 framework, WebServer, WiFi, DNSServer, ESPmDNS, Wire, ESP32Servo, Adafruit_GFX/SSD1306 (main:1–11,48); README specifies Arduino IDE 2+, ESP32 board support 2.0+, ESP32Servo 3.0.9, S2 Mini/ESP32/S3 board variants (firmware/README.md:33–47,57–72). Separate Studio uses PySide6 and Companion App is Python according to software/README.md:7–28; no checked-in Mac application code or server runtime manifests.

### What transport and message formats does the current client-server interface support?

Plain HTTP port 80 with URL query parameters (`/cmd`, settings), JSON command POST and status response (`/api/command`, `/api/status`), separate Wi-Fi scan/connect/status, and USB serial 115200 (main:48,230–387,652,712–724,785–790). For example, documented JSON command structure is `{"command":"forward","face":"walk"}` (firmware/README.md:344–350). No actual WebSocket transport is present: the README's “WebSocket Streaming” example uses `fetch` (firmware/README.md:601–640).

### What constraints exist for transmitting Mac UI-recorded audio, including supported formats, durations, and payload sizes?

Not found. No audio upload endpoint or Mac UI source (inventory). Firmware handler is text/JSON only (main:303–359); README's `timeout=5` is a documented microphone listening timeout, not transmitted-audio duration or payload limit (firmware/README.md:548).

### What speech recognition and synthesis capabilities or dependencies are already present?

No executable dependency found. `speech_recognition`, `TextBlob`, `requests`, and `recognize_google` appear in a Python example (firmware/README.md:508–511,551); talk bitmap variants are visual assets (faces:33–50). Synthesis is mentioned as a potential integration but not implemented (firmware/README.md:808–813).

### What language and locale settings or constraints apply to speech recognition and synthesis?

Not found. The sample calls `recognizer.recognize_google(audio)` without a language argument (firmware/README.md:551); no ASR/TTS configuration files or synthesis code present.

### What local model configuration, connectivity, and availability constraints are used for the existing QWEN instance?

Not found (QWEN/Ollama/LLama/agent search and manifest inventory above).

### What existing authorization, safety, and validation mechanisms constrain robot commands and agent actions?

Firmware is documented as local network, unauthenticated, unencrypted HTTP (firmware/README.md:243–250). JSON command handler checks method and parse structure (main:303–357); it assigns command string without action allowlist validation (main:376–385). The execution loop recognizes exact supported values (main:762–783). Motor identifier/angle limits (main:249–263) and servo angle clamping (main:1051–1056) exist. No agent/confirmation source present. Browser throttles and locks its own manual controls (portal:589–645), not global server authorization.

### What timing, interruption, and cancellation constraints apply to existing robot movements and stop actions?

Defaults: `frameDelay=100`, `walkCycles=10`, `motorCurrentDelay=20` ms (main:116–119). Stop clears `currentCommand` (main:244–247,377–380). Direction movement calls `pressingCheck`, which polls HTTP/DNS and, on command change, calls stand and returns false (main:1059–1071; moves:345–429). One-shot poses can keep executing despite a received stop: e.g. wave loops with `delayWithFace` and clears only a still-matching command at completion (moves:91–106); `delayWithFace` processes HTTP but has no cancellation test (main:995–1003). Stop in normal firmware does not detach servos; separate tester does (tester:134–141).

### What existing constraints govern microphone permissions, playback, and audio capture from the Mac UI?

Not found (Mac source/audio/entitlement searches). Browser implementation uses gamepad navigator but no microphone capture (portal:947–1010). README example uses Python `sr.Microphone()` (firmware/README.md:543) with no permission or playback handling.

### What input normalization, case handling, punctuation handling, and exact-match conventions exist for text-based commands?

HTTP command dispatch uses case-sensitive exact string equality (main:762–783); legacy query values assigned unchanged (main:232–240); JSON parser searches two specified literal field variants (main:315–321,339–359), no normalization. Firmware serial command uses `strcmp` exact matching or `strncmp` prefixes, CR/LF terminates input, up to 31 bytes (main:787–823,880–882). Face lookup uses `equalsIgnoreCase` (main:916–921); motor names exact uppercase (moves:18–28). Separate tester trims and accepts `stop`/`all` case-insensitively (tester:59–84). No punctuation-to-command normalization found.

### What storage, isolation, and lifetime constraints govern session-scoped conversational context?

Not found. `currentCommand` etc. are global single firmware state (main:50–73). Browser `localStorage` stores theme only (portal:546–550,728). Runtime Wi-Fi provisioning values are not persistent across reboot (main:671–674). No conversation context storage found.

## Integration Points

### How does the UI communicate with the server and receive status or results?

Portal uses `fetch` for relative `/cmd` GET paths and logs rejected promises (portal:621–645). Settings parse JSON from `/getSettings` (portal:650–678); reads Wi-Fi status and polls for connect (portal:764–878). Firmware status endpoint returns current command, face, network connection and IPs (main:288–299). No application push channel or Mac UI status integration found.

### How are robot commands represented, dispatched, acknowledged, and stopped by the server?

Global string `currentCommand` (main:51); handlers assign from URL/JSON and acknowledge immediately (main:230–247,376–385); loop maps exact text to pose function (main:762–783); stop assigns empty string. Illustrative code:

```cpp
if (cmd == "forward") runWalkPose();
else if (cmd == "backward") runWalkBackward();
```

Acknowledgement precedes action completion, as the legacy handler comment states (main:231).

### How are intelligent requests currently routed to agents, and how are agent capabilities configured?

Not found (agent/QWEN/manifests searches; separate application described in software/README.md:19–30).

### How does the existing agent abstraction discover or connect to the local QWEN service?

Not found (QWEN/agent searches above). The existing firmware discovers the robot on network via mDNS, not a model (firmware/README.md:148–153,237–241).

### How are agent-requested actions validated and passed to the existing robot command interfaces?

Not found. Direct validation/dispatch is in main:249–263,303–387,762–783; documented third-party voice example posts face JSON only (firmware/README.md:532–537).

### How are action outcomes, errors, confirmations, and robot state changes presented to the user?

Portal shows queue count and manual slider lock/value (portal:579–645), gamepad connection (portal:910–919), Wi-Fi status/error (portal:764–878). Command fetches only log rejected promises (portal:624–645). Firmware HTTP results report acknowledgment/errors and status has command/face/network fields (main:249–268,288–299,303–385); OLED displays bitmap faces (main:886–890,903–933), and movement routines print action names over serial (moves:71–93). No confirmation or tracked execution outcome UI.

### What existing mechanisms support displaying text conversations or transcripts and playing audio responses in the UI?

Not found. The README example displays text with a Python console `print` (firmware/README.md:552) and switches face variants but does not generate or play audio (firmware/README.md:554–562).

### What abstractions exist for microphones, speakers, or other hardware devices, including Mac-based substitutes?

No microphone/speaker or Mac substitute abstraction found. Robot hardware objects are `Adafruit_SSD1306 display`, `Servo servos[8]`, I2C and Wi-Fi (main:1–8,47,99–110); browser gamepad uses navigator API (portal:947–1010). Python example directly uses `sr.Microphone()` (firmware/README.md:543).

### How are ongoing conversations associated with client connections or sessions and passed to the agent across requests?

Not found; HTTP routes act on global state (main:50–73,230–247,288–385), with no session identifier or agent request envelope.

### How are session reset, disconnection, and reconnection reflected in the UI and server state?

No conversation session reset. Gamepad disconnect resets gamepad UI variables and status; reconnect initializes tracking (portal:976–1010). Wi-Fi setup polling tolerates lost contact and reports status/error (portal:830–878); firmware tracks Wi-Fi provisioning separately (main:81–92). Browser reload initializes command queue and lock (portal:536–539), but robot command remains independent (main:51).

## Edge Cases

### How does the application handle invalid, unsupported, ambiguous, or unauthorized robot requests?

Firmware legacy handler rejects missing recognized argument combinations and invalid motor/angle (main:249–268). JSON handler rejects non-POST, missing/invalid command field (main:303–357); unsupported but structurally parsed command is acknowledged and assigned, yet no loop branch executes (main:376–385,762–783). No authentication or ambiguity resolution found (firmware/README.md:243–250). Unknown face defaults to default bitmap but records requested face name before lookup (main:906–929).

### How are overlapping requests, duplicate commands, interrupted operations, and concurrent clients handled?

One shared `currentCommand` string is overwritten by incoming commands (main:51,232–245,376–385). Portal queue counter max 3 is per page and decremented after one second, regardless of actual completion; stop resets it (portal:536–539,589–630). No per-client arbitration or request-ID deduplication found. Direction move interrupts when command changes; fixed pose delay does not check command changes (main:995–1003,1059–1071). Identical currently loaded face is ignored (main:904).

### How does the UI handle missing microphone permission, device unavailability, lost focus, or interruptions during capture?

Not found (no microphone or Mac UI code, permission or focus handlers in searches). The documentary speech example catches recognition timeout and unknown value, not permissions/device/focus (firmware/README.md:564–567).

### What happens when the server, robot hardware, speech-processing component, or local model is unavailable or disconnects during a request?

Portal movement fetch errors are console-only (portal:624–645). Wi-Fi setup reconnect poll retries/then displays contact error (portal:859–878). Boot OLED allocation failure halts sketch before network setup (main:658–662); Wi-Fi station connection failure falls back to AP (main:676–685). No runtime model/speech service implementation or failure handling found.

### How are empty input, unrecognized speech, or oversized and malformed input currently rejected or reported?

JSON missing or empty/invalid command field gives 400 (main:339–357), no explicit body-size check in handler (main:309–359). Serial main buffer caps at 31 characters and ignores excess until delimiter (main:787–792,878–882). Tester trims and ignores empty input and prints invalid format errors (tester:59–62,96–97). Sample speech timeout and unknown value set sleepy/confused face (firmware/README.md:564–567); no implemented upload or speech rejection pipeline.

### How does the existing system handle actions that cannot run in the current robot state or that require user confirmation?

No state-based eligibility or confirmation system found. Portal may decline extra sends based on queue count and decline manual sliders while locked (portal:589–645); firmware validates individual motor angle and ID (main:249–263). The loop dispatches recognized movement strings without checking a safety-state or confirmation flag (main:762–783).

### How do existing stop and cancellation actions behave while another action is executing or waiting for confirmation?

Stop clears global string, acknowledges, and resets browser queue (portal:627–630; main:244–247,377–380). Movement routines detect change at `pressingCheck`; fixed poses continue their `delayWithFace` sequences (main:995–1003,1059–1071; moves:91–106). No wait-for-confirmation state exists.

### How does the system distinguish failures in interpreting a request from failures in executing an accepted robot command?

Syntax errors are distinguished in JSON responses (main:344–357); accepted commands get `Command executed` before real execution (main:376–385,762–783). There is no model interpretation result or execution completion/error result object or physical feedback test in these routines (moves:71–106; main:1051–1056).

### What existing behavior prevents a pending or stale confirmation from executing an action after it has been canceled or superseded?

Not found: no confirmation records or generation/expiry logic in the source inventory. One shared command can be replaced (main:232–245), and some pose routines only clear command if their own name still matches at completion (moves:106,126,142,154).

### How are conflicting aliases, partial matches, or inputs that may correspond to more than one direct command handled in existing command interfaces?

Exact matches checked sequentially in firmware loop or serial `else if` chain (main:762–783,795–813). Serial face/subtrim prefixes and numeric parsing follow exact cases (main:814–877). Legacy web handler prioritizes `pose` then `go`, then `stop`, then motor arguments (main:230–268). No ambiguity resolver or phrase matching found.

### How does the application isolate conversation state across simultaneous sessions and handle expired or reset sessions?

Not found. Global firmware state (main:50–73) and local page queue (portal:536–539) are not isolated conversation state. There is no expiry or user-session identifier in routes (main:712–724).

### How does the UI handle simultaneous microphone capture and audio playback, if supported?

Not found. Neither is implemented in portal or firmware; audio search only found README example, which has listening and visual talking face but no playback (firmware/README.md:543–562).

## Success Criteria

### What existing tests verify command mapping, movement and expression dispatch, stop behavior, and observable robot behavior?

No automated tests matching source inventory. `tester` is a separate physical motor-debug sketch with input validation, movement print, and detach (tester:57–99,106–141). Manual motor test/calibration steps are in motor-testing/README.md:1–39. Firmware README documents serial and network connection/manual sanity checks (firmware/README.md:99–105,123–127,854–858). These are instructions, not test assertions.

### What tests or conventions verify accepted aliases, text normalization, and rejection of nonmatching direct-command input?

No tests found by inventory. Conventions are implemented in exact-match comparisons (main:762–823), face lookup (main:916–921), and tester trim/case-insensitive match and invalid format response (tester:59–99).

### How are agent integrations, model-service availability, and agent-initiated actions currently tested?

Not found (agent and automated test searches). The only documented speech example does not call a local model (firmware/README.md:543–567).

### What tests or checks verify validation, action authorization, and confirmation or cancellation behavior?

No automated tests found. Main contains validation and stop behavior (main:249–268,303–357,377–380,1059–1071); tester documents manual stop procedure (motor-testing/README.md:13–17), but no confirmation or authorization flow is implemented.

### What test conventions verify UI-server exchanges, hold-and-release interactions, asynchronous state, and errors?

No automated UI test framework or files found. Firmware README gives manual network and endpoint checks (firmware/README.md:99–105,123–127,415–500); portal code explicitly binds press/release events and error handling (portal:376–383,621–645,859–878).

### What existing tests verify audio transfer, transcription, synthesis, playback, or transcript display?

Not found (audio and automated test searches). Documentary speech example at firmware/README.md:508–567 is not a test or checked-in executable module.

### What existing tests or test conventions verify conversational continuity within a session, isolation between sessions, and session reset behavior?

Not found (session and test searches; no session state implementation). The only browser persistence in portal:546–550,728 is theme.

### What existing test or simulation facilities allow robot behavior and offline model scenarios to be verified without physical microphone or speaker hardware?

README.md:94–100 links external Rust-based browser simulator for robot movement/kinematics and README.md:102–110 links external ML tools. `software/README.md:7–17` describes external Sesame Studio pose/animation editing. No local simulator or mock audio/model facility found, and the local motor tester needs real servos (tester:106–141).

### What automated and manual verification commands are available for the relevant UI, server, and robot interfaces?

No automated build/test manifest found. Firmware README includes Arduino IDE flash and Serial Monitor at 115200 (firmware/README.md:49–105), connectivity ping/browser (firmware/README.md:230–235), and HTTP examples (firmware/README.md:415–500). Motor testing instructions include a dedicated firmware and serial manual checks (motor-testing/README.md:1–17), main firmware manual step calibration described at firmware/README.md:854–858. No Mac UI/server test commands exist in source.

## Dependencies

### What runtime and configuration dependencies are required for the server, UI, robot, and local QWEN service to operate together?

In-project network UI requires ESP32 Arduino runtime, WiFi/WebServer, OLED/servo libraries, and client network connectivity (main:1–11,48,651–749; firmware/README.md:33–47,171–180). mDNS is optional connectivity mechanism (firmware/README.md:148–153,237–241). Station mode is enabled in current firmware, with compile-time SSID/password configuration (main:18–23,676–685); actual credentials are omitted here. No separate server or QWEN dependencies/configuration found.

### What agent framework, tool interfaces, and validation mechanisms are already available to the application?

No agent framework or tool registration found. Direct REST-style endpoints and handlers described above (main:230–387,712–724); documented examples use Python requests and JavaScript fetch (firmware/README.md:415–500,605–640).

### What installed libraries or services provide audio capture, encoding, transcription, synthesis, or playback capabilities?

Not found as installed/project dependencies, since no manifests or audio runtime files in authorized root. Example imports `speech_recognition` and names Google recognition (firmware/README.md:510,551), and TextBlob sentiment (firmware/README.md:511,516–530); no synthesis or encoding dependency is listed.

### What hardware-specific interfaces or development substitutes already exist for robot input and output?

Hardware layer: ESP32 servo library and indexed Servo objects, OLED SSD1306 over I2C, USB serial, Wi-Fi network (main:1–8,47–48,99–110,651–749). Browser mouse/touch/gamepad provides human input (portal:376–383,887–1010). Separate physical tester (tester:106–141), external simulator and Studio (README.md:84–100), no local microphone/speaker substitute.

### Which application services must be initialized and ready before direct commands and agent-mediated actions can be accepted and executed?

Firmware initializes serial, I2C and OLED (OLED failure halts), Wi-Fi/AP, DNS and HTTP routes/server, PWM servo channels; then main loop handles HTTP and movements (main:651–783). Agent-mediated prerequisites not found. Network station may fail and fall back to AP (main:676–685).

### Which robot-control capabilities currently depend on the local model or other optional services?

No firmware movement/face/stop capability depends on a local model in the source. Firmware dispatches directly via comparisons/functions (main:762–783,903–933). Station Wi-Fi and mDNS are optional connectivity mechanisms, documented at firmware/README.md:148–153; AP fallback in main:676–685. No QWEN service is integrated here.

### Which existing speech-processing capabilities rely on other models or services independently of the local QWEN instance?

No implemented speech processing found. Voice-assistant example uses Google speech recognition and TextBlob sentiment, not QWEN (firmware/README.md:510–530,551–556). It has no TTS or local model invocation.

### What existing session management or conversational-state mechanisms does the agent integration depend on?

Not found (agent and session searches). No agent integration or session context source exists in the authorized project. Wi-Fi session-only credential configuration (main:671–674) is unrelated to conversations.

## New Questions

* Where are the Mac UI, separate server, and local QWEN/agent implementation source roots, if they are separate projects? The only software source reference here is documentation linking external repositories (software/README.md:7–30).
* Is the hardware-targeted active firmware the sketch in `firmware/sesame-firmware-main/sesame-firmware-main.ino`, or a different deployed firmware? Source research used the working-tree sketch and actual deployment was not queried.

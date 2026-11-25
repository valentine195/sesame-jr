# QRSPI Spec: spoken-voice-controller

## Inputs

Exact input revisions (SHA-256 of file bytes):

| Artifact | SHA-256 |
| --- | --- |
| `.qrspi/spoken-voice-controller/request.md` | `6d81f11388cb2e42a75bf65c3d72ba84280046e083137fc95ee36545933f5ae0` |
| `.qrspi/spoken-voice-controller/queries.md` | `b9e91cc42eee8737b2843335ded4a8af786fede9e46631fae0859374b0252ee6` |
| `.qrspi/spoken-voice-controller/research.md` | `f328f20c64a3c0190beb4fec72593562bb53df321ecae729b35e0dff72a21278` |
| `.qrspi/spoken-voice-controller/approach.md` | `419150fe5f835f4bdf84b10dfacf0234723f6f20d1990df51703b33ff345c89c` |

Selected approach: Option A, approved 2026-11-24. This is the initial behavioral revision; no prior criteria are changed or retired.

## Overview and scope

Before: Sesame Jr. offers manual movement/pose controls, face changes, program execution, status, and stop; there is no voice, speech recognition, intelligent agent, or conversational session.

After: the existing Sesame Jr. UI offers a Voice tab (beside Programs and Controller). A user holds a push-to-talk control on the Mac, speaks English, and releases it to submit recorded audio to the existing server. The server recognizes the utterance, deterministically handles exact known commands, and otherwise routes intelligible requests to a constrained conversational agent backed by the existing local Qwen deployment. The UI shows the transcript, result, and any action confirmation and reads responses through the Mac speakers where a suitable local voice is available.

Product source is the existing app at `/Users/jeremyvalentine/Documents/Codex/2026-11-10/referenced-chatgpt-conversation-this-is-an/outputs/sesame-jr`. The active firmware is `/Users/jeremyvalentine/devl/sesame-firmware-main`. The current robot-control protocol is reused; no firmware modification is required for this feature.

## Behavioral changes

### Voice panel and capture

- The Voice tab exposes microphone availability, an accessible hold-to-talk control operable by pointer/touch and keyboard, a clear recording indicator, transcript and conversation history, voice playback state, action confirmation when applicable, and a visible Stop All control.
- Recording starts only on deliberate activation after microphone permission. Releasing submits one audio clip to Sesame Jr.; it does not open a continuously listening stream. A maximum of 15 seconds per clip ends recording automatically and visibly. Empty clips, denied permission, missing/disconnected devices, focus loss, pointer cancellation, and navigation have a clear recoverable outcome; interrupted clips are discarded rather than silently submitted. Recording resources are released when the attempt ends or the panel is left.
- One voice turn per session at a time. While processing, normal new turns are disabled, while Stop All and explicit cancellation remain available. The user can retry after a failure without reloading.
- A new recording cancels ongoing speech playback. Playback never activates microphone capture. The transcript and text response remain usable when a local English synthesis voice or audio output is unavailable. Speech output does not claim action completion before the authoritative result is known.
- Audio is uploaded to the server, not replaced by a browser-only transcript. Recognition is English and independent of Qwen. No cloud speech service or remote synthesis fallback is silently used.

### Deterministic command vocabulary

The following closed vocabulary maps to existing controller/face capabilities. Matching is case-insensitive; surrounding whitespace, collapsed internal whitespace, and terminal sentence punctuation are ignored. Hyphenated `push-up` and `push up` are explicitly listed synonyms. No substring matching, fuzzy matching, inference, parameter extraction or multi-command execution occurs. Each alias is unique after normalization. A transcript with multiple commands, an unsafe/unsupported request, or a contradictory phrase is not silently converted into a direct action.

| Canonical action | Accepted spoken phrases |
| --- | --- |
| Stop All | `stop`, `stop all`, `stop moving`, `halt` |
| Forward | `forward`, `go forward`, `walk forward` |
| Backward | `backward`, `go backward`, `walk backward`, `back up` |
| Turn left | `turn left`, `left` |
| Turn right | `turn right`, `right` |
| Rest | `rest`, `sit down` |
| Stand | `stand`, `stand up` |
| Wave | `wave`, `say hello` |
| Dance | `dance` |
| Swim | `swim` |
| Point | `point` |
| Push-up | `pushup`, `push-up`, `push up`, `do a push-up`, `do a push up` |
| Bow | `bow`, `take a bow` |
| Cute | `be cute`, `cute pose` |
| Freaky | `freaky`, `freaky pose` |
| Worm | `worm`, `do the worm` |
| Shake | `shake` |
| Shrug | `shrug` |
| Play dead | `play dead` |
| Crab | `crab`, `crab pose` |
| Face: happy/sad/angry/surprised/love/sleepy/excited/confused/thinking/asleep | For each enumerated face: `show <face>`, `show <face> face`, `face <face>` |

Examples: `  Go FORWARD. ` matches Forward; `forward and left` does not; `don't go forward` does not; `show happy face` matches the face rather than the Cute pose. The phrase list is independent of model output and no model may add aliases.

Direct stop and available exact face commands are handled by the trusted application without consulting Qwen. Exact eligible movement/pose matches use the same fixed-duration and bounded single-action policy as the existing manual control, only if the recognized utterance is sufficiently reliable and current device/operation state permits it. All initial aliases identify candidates, not entitlement to move; an uncertain recognition, action needing additional physical-safety review, or inability to establish reliability must require explicit review of the transcript/action or reject it without actuation. A confirmation, if needed, remains entirely deterministic and does not consult Qwen. If an exact known action is unavailable, report why and never fall back to Qwen to substitute another action. Directional movement is the existing one-second controller tap; no user/model-controlled duration, repetition, speed, or servo angles are accepted. A stop is not subject to action confirmation or the recognition confidence threshold once it is identified as a stop; if speech cannot be interpreted at all the visible Stop All remains available.

### Speech routing and Qwen agent

- A reliable recognized exact command is always classified and dispatched on the deterministic branch, even with Qwen absent or offline. Unmatched intelligible English requests are passed to the agent, not to a direct model-chat interface from the UI or router. Silence, invalid audio, explicitly uncertain/ambiguous command recognition and malformed or unusable transcripts do not initiate movement; silence and recognition failure are reported as retryable errors. Intelligible requests that are not a direct command may still be conversational, including questions and requests for explanation.
- The intelligent branch uses a server-side agent abstraction with tools, bounded reasoning/turn budget, and session context. Its only model provider is the user's existing Qwen service (`qwen.ai-system.svc.cluster.local:8080`, model `Qwen/Qwen3-4B-GGUF`); the browser never contacts it. No alternate cloud model is used. A model/provider failure returns a bounded failure and does not fall back to fabricated commands.
- Agent tools are restricted to reading current robot status/available supported actions and proposing one existing, benign, bounded movement, pose, or face action for trusted review. The agent cannot issue raw firmware requests, arbitrary HTTP/shell commands, servo settings, continuous movement, generated programs, action chains, or actions outside the enumerated approved set. Unsafe requests are declined. The trusted application validates any proposal against its own policy and schema, not against model claims; generated prose is never interpreted as a command or authorization. The agent cannot grant permissions to itself.
- An agent-proposed action is visible as a pending proposal with exact action and description before robot execution. Every proposed action requires a deliberate UI confirmation; decline, expiration, stop, reset, another voice turn, or session loss cancels it. Spoken statements such as "yes" or instructions inside model output are not approval. A confirmed proposal can start at most one existing bounded action and is revalidated against current robot availability, capability, current execution and policy at confirmation time. No silent substitution or retry occurs. Read-only status queries need no confirmation.
- Example: "What can you do?" receives a conversational response; "Are you connected?" may use a status tool; "Can you greet me with a wave?" may suggest a Wave for the user to approve. "go forward" is the deterministic branch; it must not be sent to the agent. No response says the robot moved if execution was merely proposed or accepted.

### Stop, concurrency and stale work

- Spoken Stop All and the visible Stop All control use the existing app-owned execution cancellation path immediately when identified/requested; they never wait for Qwen or pending confirmation. The visible control does not depend on recognition. Stop also clears pending action proposals and invalidates in-flight voice work, including from any other voice session, so late results cannot start physical actions after the stop. Repeated stop is safe; the definitive execution outcome distinguishes confirmed cancellation from failed/unconfirmed stop.
- Existing one-at-a-time ownership, advertised movement checks, motion opt-in, face validation, and robot timeout behavior remain authoritative; voice never bypasses them or queues motion behind an unrelated run. Busy, unsupported, and offline actions produce truthful failure feedback with no physical side effect. A stop is not an emergency-stop guarantee for independently initiated firmware/physical activity.
- User cancellation during capture/transcription/agent processing or a declined proposal invalidates that turn; late results are discarded. A duplicate submission or confirmation cannot execute an action twice. A new session or turn never inherits a pending proposal.

### Conversation state and privacy

- A new browser voice session starts with empty history; turns within that session have bounded recent conversational context. Each tab/session has a distinct opaque, unguessable session capability; one session cannot read another's transcript or confirm its action. Reset conversation clears history, cancels pending work and starts a new session. Reload/new tab starts a new session; an inactive server session expires after 30 minutes, and pending confirmations expire after 60 seconds. A server restart discards all voice sessions and pending work. No persistent transcript, raw recording, or agent memory is added; audio and conversation content are not included in routine logs.
- Existing app trust/origin rules remain; new voice endpoints additionally require session ownership for session-scoped writes. This is isolation within the existing trusted-LAN app, not new per-user authentication or permission to expose voice control to untrusted networks. If deployment access is outside the trusted environment, physical voice execution must stay disabled until appropriate access and safety controls are established.

## API and data contracts

The following describes the public behavioral contract; internal design, concrete provider versions, and wire encoding details beyond these requirements belong to Plan. All new endpoints are same-origin and preserve existing host/origin restrictions. No existing API is renamed or removed.

| Interface | Request / response behavior |
| --- | --- |
| `POST /api/voice/session` | Creates an empty session and returns an opaque session capability, expiry, and voice capability/availability status. |
| `POST /api/voice/turn` | Authenticated to the voice session; client-generated unique turn identifier and one binary audio clip (declared supported MIME type). Maximum 15 s, 4 MiB decoded/request audio payload; accept a compatible Mac recording format (WebM/Opus, MP4/AAC or WAV/PCM, as negotiated/validated). Returns the identified transcript and routing/result state, optionally a pending proposal and speech text. |
| `POST /api/voice/proposal/:id/confirm` | Session-bound, explicit confirm; consumes valid proposal once and rechecks current state. Returns action accepted or precise rejection. |
| `POST /api/voice/proposal/:id/decline` | Session-bound; consumes valid proposal without action, safe if already dismissed. |
| `POST /api/voice/cancel` | Session and turn scoped; invalidates current work/proposal, with no subsequent dispatch by that turn. Does not pretend to cancel a previously accepted physical run; Stop All handles that. |
| `POST /api/voice/session/reset` | Invalidates that session/history/pending work and returns a fresh empty session. |
| Existing `POST /api/execution/stop` | Preserved; the voice UI's visible stop and spoken stop use the same trusted stop operation, now also invalidating unexecuted voice proposals/work. Existing callers retain existing response behavior. |

Voice results include the original recognized transcript when available, the route (`deterministic`, `agent`, or `none`), result state (`reply`, `pending_confirmation`, `accepted`, `completed`, `cancelled`, `rejected`, `failed`), concise user-facing response text, and a stable error category if applicable. A proposal includes opaque ID, owning session/turn, enumerated action, description and expiry; only the server-owned action is executed at confirmation. The result can reference an existing authoritative execution ID if available; status/terminal progress may use the existing execution event interface. Action acceptance is not completion. Session secrets and model metadata are not sent as part of speech content.

Malformed/empty input is rejected (400), unsupported audio type (415), oversized audio (413), invalid/expired session (401/410), conflicting turn or busy action (409), unsupported device action (422), unavailable recognition/model/hardware service (503), and processing timeout (504), with appropriate structured error categories. No audio/provider error executes a robot action. Session ownership failures do not disclose another session's state. Clips exceeding either limit or incompatible format fail before recognition; audio-specific limits do not increase other endpoints' body limits. Voice requests terminate or become cancelled within 30 seconds of submission; stop and manual controls remain responsive while work is underway. Agent model or recognition availability does not determine general application readiness.

## Compatibility and verification prerequisites

- Current Programs and Controller tabs, existing server endpoints, stored programs/face features, simulator, manual movement, status and stop continue unchanged when voice or either speech/agent dependency is disabled or unavailable.
- Server accepts audio from the UI, routes recognition to a local, separable provider, and sends only recognized text/context and permitted tool descriptions to the Qwen-backed agent. Provider outages fail independently; no model or mic dependency is introduced to manual commands. Deployment voice activation remains optional until its prerequisites are verified.
- Before enabling voice against real hardware: demonstrate supported Mac browser permission/recording format, local English playback, provider no-speech/uncertainty behavior and limits, acceptable recognition latency/resource isolation, and non-physical agent tool compatibility with the installed Qwen service. Confirm which bounded direct movement/pose candidates are appropriate for actual hardware/environment; if assurance is missing, keep them confirmation-gated or disabled. Verify current access restrictions. The existing Qwen health/model listing is evidence of reachability, not tool behavior. No live physical testing or deployment is authorized by this spec.

## Acceptance criteria

- **S1 — Voice UI:** Given supported Mac browser and granted permission, the Voice tab records only while held (or until the 15 s cap), submits one real audio clip on release, shows capture/processing/result states and releases microphone resources. Keyboard and pointer use work; unsupported/denied/interrupted capture has no unintended submission and an actionable message.
- **S2 — Audio transport:** Byte-level tests verify the server receives recorded audio, checks declared supported type and actual content plus 4 MiB/15 s bounds, requests English recognition from a local independent provider, and rejects empty/malformed/oversized clips and silence without motion or agent calls. Other endpoint limits remain unchanged.
- **S3 — Deterministic vocabulary:** Table-driven tests cover every listed alias and normalization, uniqueness, negative/partial/multiple/negated inputs, and the appropriate face/pose distinction. Each recognized exact supported command selects its fixed action, never calls the agent, and does not substitute an action on rejection.
- **S4 — Bounded direct execution:** Reliable eligible direct commands traverse the same validation/ownership checks as manual controls; movement is the existing one-second tap and poses use their existing bounds. Uncertain or physically unapproved candidates cannot actuate without explicit review/authorization; unsupported/busy/offline actions do not actuate. No arbitrary motion parameters, repetition or raw commands are accepted.
- **S5 — Independent stop:** Visible stop is usable despite capture, speech or Qwen failure; recognized stop aliases bypass the agent and confirmation. Existing app-owned cancel succeeds or reports unconfirmed/failed accurately. Stop invalidates outstanding voice work and proposals across sessions; late/duplicate responses cannot actuate afterward.
- **S6 — Agent routing:** An intelligible unmatched utterance is sent only through a genuine server-side agent with a bounded tool/turn budget and the configured local Qwen provider. A direct-command fixture causes zero model requests. No browser/model direct route or cloud fallback is introduced; Qwen outage leaves direct recognition and manual controls working.
- **S7 — Agent tool restriction:** Mocked/adversarial outputs verify that read-only status/capability access works, only one schema-valid allowlisted action proposal can be returned, and disallowed, malformed, raw, multi-action, shell/HTTP, unbounded or unsafe requests cause no execution. Model prose and claimed approvals cannot invoke hardware.
- **S8 — Confirmation:** Agent proposals remain inert until a deliberate owning-session UI confirmation. Confirmation revalidates current constraints and consumes exactly once; decline, expiration, new turn, reset, stop, cross-session or stale/replayed confirmations cannot execute it. A spoken "yes" is not a confirmation.
- **S9 — Session isolation:** Two independent sessions maintain separate bounded context and history; follow-up messages within one session can use its prior turns. New tab, reset, expired session, server restart, and lost authorization discard context/proposals as specified; other sessions cannot view or consume them. No persistent raw recordings or transcripts appear in app storage or routine logs.
- **S10 — Response and playback:** Transcripts, replies, proposals, and actual accepted/completed/cancelled/failed states are distinguishable; local English speech plays when supported. Starting capture stops playback; no remote speech fallback, silent failure, feedback-triggered recording, or false completion report.
- **S11 — Concurrency and recovery:** Attempts have bounded time and one active voice turn per session; cancellation, timeouts, disconnects, duplicates and late results produce no unintended action. Manual controls, one-run ownership and stop remain available, with understandable retryable error feedback independent of speech/Qwen outages.
- **S12 — Existing behavior:** Existing build, unit/API and browser regression checks pass for Programs, Controller, faces, simulator, persisted programs, and stop; voice absent or disabled does not change those interfaces. Firmware stays unchanged.
- **S13 — Integration evidence:** Before physical voice activation, demonstrate actual Mac capture/playback, speech recognition and local model tool compatibility in non-actuating tests, appropriate capacity and latency, and authorization/safety preconditions. Separate mocked results from real dependency evidence; do not claim live robot movement or tool compatibility from health/model listings alone.

## Out of scope

Wake-word/continuous listening, dedicated microphone or speaker wiring/firmware, hardware emergency-stop redesign, multilingual support, cloud speech or model services, autonomous navigation, raw firmware or servo control by an agent, arbitrary program generation/execution by an agent, background or unattended physical action, persistent conversation memory or multi-user account system, replacing Qwen or its Kubernetes deployment, and rewriting the existing manual app.

# QRSPI Approach: spoken-voice-controller

## Context

Sesame Jr. should accept English push-to-talk audio from the Mac UI, transmit it to the server, recognize a predetermined vocabulary without consulting Qwen, and automatically route other intelligible requests through a Qwen-backed agent. The Mac UI should display transcripts and speak responses. The existing controller and firmware are the authority for physical capabilities; dedicated audio hardware and wake-word operation are deferred.

The application currently has no executable audio pipeline, agent framework, conversational session, or user-confirmation mechanism. This is an addition to Sesame Jr., not a new firmware control protocol or a replacement for the existing controller.

Path aliases below follow research.md: `app/` is the authorized Sesame Jr. source root; `fw/` is the active firmware source root. The latter is not the firmware sketch in this repository.

## Constraints and Facts

- The actual UI is React/Vite; its server is Node 22+ with Fastify 5, TypeScript, and Zod. It already uses same-origin JSON HTTP and SSE execution updates. `app/package.json:6–35`, `app/src/api.ts:11–49`, `app/server/app.ts:324–338`.
- Existing Controller labels identify four directional motions, fifteen poses, and Stop All. Existing face control has ten enumerated expressions. Only advertised physical movements are supported; simulator-only strafe must remain simulator-only. `app/shared/controller.ts:1–32`, `app/shared/model.ts:2–33`, `app/server/app.ts:248–290`.
- A controller motion is a bounded single-block program, with an existing one-second directional default; the executor admits one run at a time. The firmware validates motion IDs and names, expires motion, and handles ID-specific stop and cancellation. HTTP 202 is acceptance, not completion. `app/server/app.ts:274–290,320–323`, `app/shared/engine.ts:152–250`, `fw/program-motion.h:77–174`.
- Face changes use a strict enumeration and checked device response. A busy or disconnected robot can reject the request. The existing stop path cancels app-owned execution; it is not proof of an emergency stop for activity initiated outside the app's bounded executor. `app/server/app.ts:263–272,320–323`, `app/server/robot-face.ts:13–44`, `fw/sesame-firmware-main.ino:233–265,310–395`.
- Existing same-origin and host checks are not equivalent to individual user authentication. The app describes a trusted-LAN setting and has no user-level identity or conversation history. `app/server/app.ts:37–75,324–338`, `app/README.md:25`.
- The existing app request body limit is 100 KB and the usual client HTTP timeout is 12 seconds. They are not established audio budgets. The checked-in deployment specifies an HTTPS origin and a 256 MiB app memory limit. `app/server/app.ts:37`, `app/src/api.ts:11–14`, `app/deploy/kubernetes/sesame-jr.yaml:41–45,57–62,69–99`.
- Research verified the deployed Qwen3-4B Q4_K_M instance is reachable from Sesame Jr.'s cluster runtime through its private service. It uses llama.cpp with Jinja enabled, a 4096-token context and one parallel slot. Health and model listing succeeded; inference and structured tool behavior were not tested. `research.md:89–91`.
- Public upstream documentation establishes feasibility, not actual compatibility of the deployed combination: the [llama.cpp server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md) supports OpenAI-style tool calls with an appropriate template; its [function-calling guidance](https://github.com/ggml-org/llama.cpp/blob/master/docs/function-calling.md) cautions that templates matter. The [AI SDK ToolLoopAgent reference](https://ai-sdk.dev/docs/reference/ai-sdk-core/tool-loop-agent) provides a TypeScript agent abstraction with tools and loop constraints. Neither framework documentation nor model health establishes that this particular installed model can reliably call tools.
- Browser capture requires permissions and a secure context; [W3C Media Capture and Streams](https://www.w3.org/TR/mediacapture-streams/) and [MediaStream Recording](https://www.w3.org/TR/mediastream-recording/) define capture/recording behavior and supported-type detection. Browser-native synthesis is an available interface; the [Web Speech API](https://webaudio.github.io/web-speech-api/) distinguishes local and remote voices. Actual browser/voice availability needs verification.
- A server-side local speech recognizer is a plausible independent component: [whisper.cpp's upstream service documentation](https://github.com/ggml-org/whisper.cpp/blob/master/examples/server/README.md) describes HTTP audio transcription and optional format conversion. There is no verified installed speech service or spare capacity in this deployment.

## Candidate Approaches

### Option A: Sesame Jr.-owned voice orchestration with an independent speech adapter and a bounded agent

The existing UI owns push-to-talk, transcript presentation, confirmation and speaker playback. Sesame Jr.'s server owns voice-turn routing, short-lived session context, and all action decisions through its existing bounded robot-control boundary. It delegates recognition to a local/self-hosted speech provider independent of Qwen. Browser speech synthesis is a practical initial output choice provided an appropriate local English voice is available; a replaceable synthesis provider can be considered if that assumption fails.

The deterministic route is a finite, normalized exact-match vocabulary derived from the supported controller and expression labels. It is independent of the agent, never inferred from a generated response, and does not turn ambiguous speech or low-quality recognition into movement. Unmatched intelligible text reaches a server-side agent abstraction, such as a narrowly configured TypeScript agent framework with a local OpenAI-compatible provider.

The agent is a conversational interpreter, not a robot controller. Its available robot-facing tools are restricted to read-only status and proposing a single existing, benign supported action for the trusted application to validate. The application, not the model or its tool loop, decides whether that action is available and eligible, and any agent-proposed movement or pose requires explicit user review and confirmation. A confirmed proposal still uses the same validations and busy/advertised-capability checks as the manual controls; unsafe or unsupported actions remain disallowed. No shell, arbitrary HTTP, raw firmware commands, generated programs, unbounded action chains, or direct actuator access are exposed. Existing fixed actions may remain available through the deterministic route within their present safety constraints. Stop stays outside the model and confirmation flow, invalidates pending action proposals, and never waits for inference.

**Strengths:** Fits the explicit audio-to-server requirement and existing TypeScript app. Keeps model availability separate from direct commands, status, and stopping. Preserves one authoritative robot execution owner, avoids duplicated policy and gives the most straightforward way to test with mocked audio, Qwen and robot adapters. Existing UI and controller remain usable if voice is disabled. Independent speech provisioning avoids placing model allocations inside the small app container.

**Costs and risks:** Adds recognition infrastructure or a compatible configured service, recording-format handling, browser permission/playback lifecycle, and in-memory conversation/proposal state that does not exist today. The selected provider's actual tool compatibility and latency are unverified; one model slot and small context make bounded turns and bounded history important. A user can mishear the robot's response or ASR can misrecognize a direct command, so neither speech nor available firmware capabilities alone establish physical safety. The trusted application must remain responsible for rejecting or interrupting proposals.

### Option B: Dedicated speech/conversation service with Sesame Jr. as the only robot policy owner

A separate service owns speech recognition, deterministic transcript classification, and the Qwen-backed agent, while the existing UI continues talking to Sesame Jr. The service returns text and constrained proposals; Sesame Jr. independently verifies and, where appropriate, presents confirmation for the user's approved bounded action. It never grants the dedicated service a general robot-control credential/interface. The existing app still owns stopping, action availability, and final execution.

**Strengths:** Strong operational separation for audio decoding, memory-intensive recognition, and model requests. Potentially easier to reuse when dedicated microphone/speaker hardware or other clients arrive, or when speech/conversation infrastructure already exists elsewhere.

**Costs and risks:** Introduces an additional service lifecycle, interface and fault boundary, harder traceability across turns and duplicate/stale proposals, plus resource and deployment overhead. If semantic routing is moved out of Sesame Jr., the independent direct-command guarantee additionally depends on the availability of that service. If the exact-match policy is instead kept in Sesame Jr., the service is essentially a recognition/agent adapter rather than a distinct orchestration architecture.

**Failure and rollback:** A failed voice service should not affect manual control. Correct isolation is feasible but needs stronger integration testing and careful request ownership. This approach does not justify giving an external service direct access to raw robot routes.

### Option C: Mac/browser-first speech processing with server-side agent

Recognition and synthesis would preferentially happen on the Mac, with the existing Sesame Jr. server still owning routing, confirmation, and the narrowly bounded agent. Browser speech recognition or a separate Mac-local speech helper could provide the transcript without allocating cluster speech-compute resources.

**Strengths:** Potentially fewer server audio dependencies, uses Mac compute for recognition, preserves the existing controller and private cluster access to Qwen.

**Costs and risks:** Browser recognition implementations and their local/remote behavior are not guaranteed, and a native helper introduces distribution and lifecycle work that is absent from this browser application. A transcript-only design does not meet the explicit requirement to send recorded audio to the server; sending redundant unused audio is not a convincing justification. It also makes future dedicated-hardware integration more client-specific. Browser-local speech synthesis alone remains useful as an independent part of Option A.

## Recommendation

Recommend **Option A**: retain Sesame Jr. as the single voice/robot-policy coordinator, choose an independently provisioned self-hosted English recognition adapter, use Mac-browser playback where a local voice is verified, and introduce a real but deliberately restricted server-side Qwen agent. A TypeScript agent SDK is a promising first candidate because of existing language/tool schema conventions, but select a concrete package/version only after compatibility research. The agent should produce validated proposals and conversation, not autonomous physical actions.

This is the best match for the explicit request, including model-independent direct commands, audio upload, automatic agent routing of unmatched requests, confirmation, and per-session context. It uses the established robot controls rather than bypassing or duplicating the validated path. It does not require changes to firmware and creates a useful future adapter boundary for dedicated audio hardware without paying for a separate orchestration service today.

The important operational distinction is that Qwen outage affects only the intelligent branch, whereas a recognition outage affects both spoken branches; manual stop/control remain independent of both. Keep speech failures, interpretation failures, accepted actions and confirmed execution outcomes distinguishable. No existing stop guarantee should be widened to claim a hardware emergency stop. For now prefer session-scoped ephemeral context, isolated by browser conversation rather than global SSE, over durable agent memory or shared conversations; this avoids making prior utterances or proposals persist across users.

Tests can build on the existing injected robot adapters, engine tests, and Playwright network mocks to exercise deterministic routing, offline dependencies, invalid proposals, cancelled/stale confirmations, and session isolation without model inference or physical movement. Actual recognition and model compatibility remain separate evidence gates. This is a recommendation, not a deployment authorization or final dependency selection.

## Decision

Approved by the user on 2026-11-24: Option A — Sesame Jr.-owned voice orchestration with an independent local speech adapter and a bounded Qwen-backed agent. This preserves the existing robot-control and stop paths, meets the Mac audio-upload requirement, and keeps deterministic commands independent of Qwen. Provider/browser compatibility, capacity, and physical-safety verification remain prerequisites for enabling the corresponding capabilities; no deployment or live physical action is authorized by this decision.

## Open Questions

- Which local speech-recognition service is available or acceptable for provisioning, and is its resource/latency budget suitable for English push-to-talk independently of Qwen? Which audio formats can it accept from the user's actual Mac browser, and what are the required request limits through Sesame Jr. and its proxy?
- Does the actual Mac UI origin and browser grant microphone permission and expose compatible recording formats plus a suitable local English synthesis voice? The checked-in HTTPS origin is encouraging, but runtime permission and voice availability remain unverified.
- Which pinned TypeScript agent/provider library works with the particular installed llama.cpp server, Qwen model, and Jinja tool template? Health/model listing and upstream docs do not verify tool responses. Any subsequent inference compatibility check requires separately authorized non-physical test conditions.
- What minimum recognition-confidence/no-speech behavior is supported by the selected provider, and which predefined phrases are appropriate to recognize in a shared physical space? Which motions/poses should be excluded or require additional safeguards even when a direct command matches? Existing motion bounds are not a complete physical-risk classification.
- What exact session lifetime and reset expectations apply across page reloads, reconnects, and multiple tabs? Is trusted-LAN access sufficient for voice conversations and confirmation ownership, or is additional app authentication needed? Existing code has no individual identity.
- What is the expected behavior when stop is requested while speech processing or an agent proposal is pending, or when other firmware interfaces initiate movement? The existing app stop path is bounded to app-owned execution; broader physical emergency-stop behavior is outside current evidence.

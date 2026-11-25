# Spoken voice controller

Add a spoken voice controller to Sesame Robot.

- Provide a predetermined set of deterministic voice commands.
- Integrate the local QWEN instance to perform intelligent actions. QWEN must be accessed through an agent, not by talking directly to the model.
- Until the new microphone and speaker are available, capture audio input through the Mac from the UI and send it to the server.

## Clarifications

- Deterministic commands map spoken phrases to existing robot movements, expressions, and stop commands. They bypass QWEN and remain available when the model is offline.
- Use push-to-talk in the Mac UI initially; wake-word activation is deferred.
- Automatically route unmatched requests to the QWEN-backed agent.
- Allow supported robot actions through validated agent tools, with user confirmation for potentially unsafe actions.
- Speak responses through the Mac speakers and display transcripts in the UI until the dedicated audio hardware is available.

- Derive the initial vocabulary from existing supported movements and expressions.
- Match predefined synonyms deterministically without AI interpretation.
- Require UI confirmation for potentially unsafe agent actions. Stop commands never require confirmation.
- Retain agent conversation context within the current session.
- Support English initially.
- Integrate the QWEN deployment already running in the user's Kubernetes cluster.
- Integrate with the existing Sesame Jr. UI and server, identified in prior Codex work under `/Users/jeremyvalentine/Documents/Codex/2026-11-10/referenced-chatgpt-conversation-this-is-an/outputs/sesame-jr`.
- The active firmware source is `/Users/jeremyvalentine/devl/sesame-firmware-main`, not the sketch in this repository.

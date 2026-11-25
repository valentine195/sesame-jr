## Requirements Clarity

- What movements, expressions, and stop actions are currently available to a human operator, and how are they invoked?
- What existing behavior distinguishes direct robot commands from requests requiring intelligent interpretation?
- What existing interface accepts natural-language instructions through an agent, if any?
- What audio capture, transcription, synthesis, playback, and transcript display behavior is already implemented on the UI, server, or robot?
- What existing confirmation behavior applies to robot actions that might be unsafe?

## Scope Boundaries

- Which interfaces can currently initiate robot actions, and which actions are available through each interface?
- How are the UI, server, robot hardware, and local intelligence service separated?
- Which existing components own command interpretation, dispatch, execution, and result reporting?
- What responsibility for audio capture, transfer, processing, playback, and transcript display exists on each side of the client-server boundary?
- What capabilities are currently available through an agent abstraction, and which are exposed only through direct service interfaces?
- Which existing interface patterns govern press-and-hold controls and actions that require explicit confirmation?

## Technical Constraints

- What languages, frameworks, and supported runtime environments are used by the UI and server?
- What transport and message formats does the current client-server interface support?
- What constraints exist for transmitting Mac UI-recorded audio, including supported formats, durations, and payload sizes?
- What speech recognition and synthesis capabilities or dependencies are already present?
- What local model configuration, connectivity, and availability constraints are used for the existing QWEN instance?
- What existing authorization, safety, and validation mechanisms constrain robot commands and agent actions?
- What timing, interruption, and cancellation constraints apply to existing robot movements and stop actions?
- What existing constraints govern microphone permissions, playback, and audio capture from the Mac UI?

## Integration Points

- How does the UI communicate with the server and receive status or results?
- How are robot commands represented, dispatched, acknowledged, and stopped by the server?
- How are intelligent requests currently routed to agents, and how are agent capabilities configured?
- How does the existing agent abstraction discover or connect to the local QWEN service?
- How are agent-requested actions validated and passed to the existing robot command interfaces?
- How are action outcomes, errors, confirmations, and robot state changes presented to the user?
- What existing mechanisms support displaying text conversations or transcripts and playing audio responses in the UI?
- What abstractions exist for microphones, speakers, or other hardware devices, including Mac-based substitutes?

## Edge Cases

- How does the application handle invalid, unsupported, ambiguous, or unauthorized robot requests?
- How are overlapping requests, duplicate commands, interrupted operations, and concurrent clients handled?
- How does the UI handle missing microphone permission, device unavailability, lost focus, or interruptions during capture?
- What happens when the server, robot hardware, speech-processing component, or local model is unavailable or disconnects during a request?
- How are empty input, unrecognized speech, or oversized and malformed input currently rejected or reported?
- How does the existing system handle actions that cannot run in the current robot state or that require user confirmation?
- How do existing stop and cancellation actions behave while another action is executing or waiting for confirmation?
- How does the system distinguish failures in interpreting a request from failures in executing an accepted robot command?
- What existing behavior prevents a pending or stale confirmation from executing an action after it has been canceled or superseded?

## Success Criteria

- What existing tests verify command mapping, movement and expression dispatch, stop behavior, and observable robot behavior?
- How are agent integrations, model-service availability, and agent-initiated actions currently tested?
- What tests or checks verify validation, action authorization, and confirmation or cancellation behavior?
- What test conventions verify UI-server exchanges, hold-and-release interactions, asynchronous state, and errors?
- What existing tests verify audio transfer, transcription, synthesis, playback, or transcript display?
- What existing test or simulation facilities allow robot behavior and offline model scenarios to be verified without physical microphone or speaker hardware?
- What automated and manual verification commands are available for the relevant UI, server, and robot interfaces?

## Dependencies

- What runtime and configuration dependencies are required for the server, UI, robot, and local QWEN service to operate together?
- What agent framework, tool interfaces, and validation mechanisms are already available to the application?
- What installed libraries or services provide audio capture, encoding, transcription, synthesis, or playback capabilities?
- What hardware-specific interfaces or development substitutes already exist for robot input and output?
- Which application services must be initialized and ready before direct commands and agent-mediated actions can be accepted and executed?
- Which robot-control capabilities currently depend on the local model or other optional services?

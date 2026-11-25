## Requirements Clarity

- What robot actions are currently available to a human operator, and how are those actions invoked?
- What existing behavior distinguishes direct robot commands from requests requiring intelligent interpretation?
- What existing interface or service accepts natural-language instructions, if any?
- What audio input or output behavior is already implemented on the UI, server, or robot?

## Scope Boundaries

- Which interfaces can currently initiate robot actions?
- How are the UI, server, robot hardware, and local intelligence service separated?
- Which existing components own command interpretation, dispatch, execution, and result reporting?
- What responsibility for audio capture, transfer, processing, and playback already exists on each side of the client-server boundary?
- What capabilities are currently available through an agent abstraction, and which are exposed only through direct service interfaces?

## Technical Constraints

- What languages, frameworks, and supported runtime environments are used by the UI and server?
- What transport and message formats does the current client-server interface support?
- What constraints exist for transmitting browser-recorded audio, including supported formats, durations, and payload sizes?
- What speech recognition and synthesis capabilities or dependencies are already present?
- What local model configuration, connectivity, and availability constraints are used for the existing QWEN instance?
- What existing authorization, safety, and validation mechanisms constrain robot commands and agent actions?

## Integration Points

- How does the UI communicate with the server and receive status or results?
- How are robot commands represented, dispatched, and acknowledged by the server?
- How are intelligent requests currently routed to agents, and how are agent capabilities configured?
- How does the application discover or connect to the local QWEN service?
- How are action outcomes, errors, and robot state changes presented to the user?
- What abstractions exist for microphones, speakers, or other hardware devices that could eventually replace Mac-based audio capture?

## Edge Cases

- How does the application handle invalid, unsupported, ambiguous, or unauthorized robot requests?
- How are overlapping requests, duplicate commands, interrupted operations, and concurrent clients handled?
- How does the UI handle missing microphone permission, device unavailability, or interruptions during capture?
- What happens when the server, robot hardware, speech-processing component, or local model is unavailable or disconnects during a request?
- How are empty input, unrecognized speech, or oversized and malformed input currently rejected or reported?
- How does the existing system handle actions that cannot run in the current robot state or that require user confirmation?

## Success Criteria

- What existing tests verify command mapping, action dispatch, and observable robot behavior?
- How are agent integrations, model-service availability, and agent-initiated actions currently tested?
- What test conventions verify UI-server exchanges, asynchronous state, and errors?
- What existing test or simulation facilities allow robot behavior to be verified without physical microphone or speaker hardware?
- What automated and manual verification commands are available for the relevant UI, server, and robot interfaces?

## Dependencies

- What runtime and configuration dependencies are required for the server, UI, robot, and local QWEN service to operate together?
- What agent framework and action interfaces are already available to the application?
- What installed libraries or services provide audio capture, encoding, transcription, synthesis, or playback capabilities?
- What hardware-specific interfaces or development substitutes already exist for robot input and output?
- Which application services must be initialized and ready before a user command can be accepted and executed?

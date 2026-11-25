#pragma once

// Servo routines and the HTTP server run on the same Arduino loop.
// A cancelled routine may unwind, but its servo writes stay blocked.
enum class ProgramMotionState { Idle, Pending, Running, Completed, Cancelled, Fault };
static ProgramMotionState motionState = ProgramMotionState::Idle;
static ProgramMotionState motionEnd = ProgramMotionState::Idle;
static String motionId;
static unsigned long motionStartedAt = 0;
static unsigned long motionLimit = 0;
static unsigned long requestedWalkMs = 0;
static bool walking = false;
static bool legacyServoBusy = false;

struct LegacyServoScope {
  const bool previous = legacyServoBusy;
  LegacyServoScope() { legacyServoBusy = true; }
  ~LegacyServoScope() { legacyServoBusy = previous; }
};

static void programStand() { runStandPose(1); }

static const struct {
  const char* name;
  void (*run)();
  bool directional;
} programCommands[] = {
  {"forward", runWalkPose, true},
  {"backward", runWalkBackward, true},
  {"left", runTurnLeft, true},
  {"right", runTurnRight, true},
  {"stand", programStand, false},
  {"rest", runRestPose, false},
  {"wave", runWavePose, false},
  {"dance", runDancePose, false},
  {"bow", runBowPose, false},
  {"shake", runShakePose, false},
  {"swim", runSwimPose, false},
  {"point", runPointPose, false},
  {"pushup", runPushupPose, false},
  {"cute", runCutePose, false},
  {"freaky", runFreakyPose, false},
  {"worm", runWormPose, false},
  {"shrug", runShrugPose, false},
  {"dead", runDeadPose, false},
  {"crab", runCrabPose, false},
};

static decltype(&programCommands[0]) findProgramCommand(const String& name) {
  for (const auto& command : programCommands) {
    if (name == command.name) return &command;
  }
  return nullptr;
}

String programMotionCommandsJson() {
  String json = "[";
  for (const auto& command : programCommands) {
    if (json.length() > 1) json += ',';
    json += '"';
    json += command.name;
    json += '"';
  }
  return json + "]";
}

bool programMotionPending() {
  return motionState == ProgramMotionState::Pending || motionState == ProgramMotionState::Running;
}

bool rejectDuringProgramMotion() {
  if (!programMotionPending()) return false;
  server.send(409, "application/json", "{\"error\":\"A program owns the robot\"}");
  return true;
}

bool motionMayWrite() {
  if (!programMotionPending()) return true;
  if (motionEnd == ProgramMotionState::Idle && millis() - motionStartedAt >= motionLimit) {
    motionEnd = walking ? ProgramMotionState::Completed : ProgramMotionState::Fault;
    currentCommand = "";
  }
  return motionEnd == ProgramMotionState::Idle;
}

static bool validMotionId(const String& id) {
  if (id.length() != 36) return false;
  for (unsigned i = 0; i < id.length(); i++) {
    char c = id[i];
    if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || c == '-')) return false;
  }
  return true;
}

static void sendProgramMotionStatus(int code) {
  const char* state = "running";
  if (motionState == ProgramMotionState::Completed) state = "completed";
  if (motionState == ProgramMotionState::Cancelled) state = "cancelled";
  if (motionState == ProgramMotionState::Fault) state = "fault";
  server.send(code, "application/json", String("{\"id\":\"") + motionId + "\",\"state\":\"" + state + "\"}");
}

void getProgramMotion() {
  if (motionId.isEmpty() || server.arg("id") != motionId) {
    server.send(404, "application/json", "{}");
    return;
  }
  sendProgramMotionStatus(200);
}

void startProgramMotion() {
  const String id = server.arg("id");
  const String command = server.arg("command");
  const String duration = server.arg("durationMs");
  const auto* routine = findProgramCommand(command);
  const long durationMs = duration.toInt();
  if (!validMotionId(id) || !routine ||
      (routine->directional && (durationMs < 500 || durationMs > 3000 || String(durationMs) != duration)) ||
      (!routine->directional && duration != "0")) {
    server.send(400, "application/json", "{}");
    return;
  }
  // A matching cancellation received before a delayed start is also terminal.
  if (id == motionId) { sendProgramMotionStatus(200); return; }
  if (rejectDuringProgramMotion()) return;
  if (legacyServoBusy || !currentCommand.isEmpty()) { server.send(409, "application/json", "{}"); return; }
  motionId = id;
  motionState = ProgramMotionState::Pending;
  motionEnd = ProgramMotionState::Idle;
  motionStartedAt = millis();
  motionLimit = routine->directional ? 700 : 8000;
  requestedWalkMs = durationMs;
  walking = false;
  currentCommand = command;
  sendProgramMotionStatus(202);
}

void stopProgramMotion() {
  const String id = server.arg("id");
  if (!validMotionId(id)) { server.send(400, "application/json", "{}"); return; }
  if (id != motionId) {
    if (rejectDuringProgramMotion()) return;
    motionId = id;
    motionState = ProgramMotionState::Cancelled;
  } else if (programMotionPending()) {
    motionEnd = ProgramMotionState::Cancelled;
    currentCommand = "";
  }
  sendProgramMotionStatus(200);
}

void runProgramMotion() {
  motionState = ProgramMotionState::Running;
  const auto* routine = findProgramCommand(currentCommand);
  if (routine && motionMayWrite()) {
    recordInput();
    exitIdle();
    if (routine->directional) {
      // Prepare a stable pose before walking, under its own short deadline.
      runStandPose(0);
      if (motionMayWrite()) {
        walking = true;
        motionStartedAt = millis();
        motionLimit = requestedWalkMs;
        routine->run();
      }
    } else {
      routine->run();
    }
  }
  motionMayWrite();
  motionState = motionEnd == ProgramMotionState::Idle ? ProgramMotionState::Completed : motionEnd;
  currentCommand = "";
}

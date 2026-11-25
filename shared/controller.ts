export const directions = [
  { type: "move.forward", command: "forward", label: "Forward" },
  { type: "turn.left", command: "left", label: "Turn left" },
  { type: "move.backward", command: "backward", label: "Backward" },
  { type: "turn.right", command: "right", label: "Turn right" },
] as const;

export const poses = [
  { type: "action.rest", command: "rest", label: "Rest" },
  { type: "action.stand", command: "stand", label: "Stand" },
  { type: "action.wave", command: "wave", label: "Wave" },
  { type: "action.dance", command: "dance", label: "Dance" },
  { type: "action.swim", command: "swim", label: "Swim" },
  { type: "action.point", command: "point", label: "Point" },
  { type: "action.pushup", command: "pushup", label: "Push-up" },
  { type: "action.bow", command: "bow", label: "Bow" },
  { type: "action.cute", command: "cute", label: "Cute" },
  { type: "action.freaky", command: "freaky", label: "Freaky" },
  { type: "action.worm", command: "worm", label: "Worm" },
  { type: "action.shake", command: "shake", label: "Shake" },
  { type: "action.shrug", command: "shrug", label: "Shrug" },
  { type: "action.dead", command: "dead", label: "Play dead" },
  { type: "action.crab", command: "crab", label: "Crab" },
] as const;

export const controllerControls = [...directions, ...poses];
export type ControllerBlock = (typeof controllerControls)[number]["type"];

// Early protocol 1 firmware did not include its command list in status.
export const originalMotionCommands: readonly string[] = [
  "forward", "backward", "left", "right", "stand", "rest", "wave", "dance", "bow", "shake",
];

import { z } from "zod";
export const emotions = [
  "happy",
  "sad",
  "angry",
  "surprised",
  "love",
  "sleepy",
  "excited",
  "confused",
  "thinking",
  "asleep",
] as const;
export const faces: Record<(typeof emotions)[number], string> = {
  happy: "◡ ◡",
  sad: "◞ ◟",
  angry: "> <",
  surprised: "◉ ◉",
  love: "♥ ♥",
  sleepy: "− −",
  excited: "✦ ✦",
  confused: "◔ ◕",
  thinking: "◑ ◑",
  asleep: "⌣ ⌣",
};
export const movement = [
  "move.forward",
  "move.backward",
  "move.left",
  "move.right",
  "turn.left",
  "turn.right",
] as const;
export const actions = [
  "action.dance",
  "action.wave",
  "action.rest",
  "action.stand",
  "action.bow",
  "action.shake",
  "action.swim",
  "action.point",
  "action.pushup",
  "action.cute",
  "action.freaky",
  "action.worm",
  "action.shrug",
  "action.dead",
  "action.crab",
] as const;
export type BlockType =
  | (typeof movement)[number]
  | (typeof actions)[number]
  | "face.set"
  | "control.wait"
  | "control.repeat";
export type Block = { id: string } & (
  | { type: (typeof movement)[number]; params: { duration: number } }
  | { type: (typeof actions)[number]; params: Record<string, never> }
  | { type: "face.set"; params: { emotion: (typeof emotions)[number] } }
  | { type: "control.wait"; params: { duration: number } }
  | { type: "control.repeat"; params: { count: number }; children: Block[] }
);
export type Program = {
  schemaVersion: 1;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  blocks: Block[];
};
export type Category = "Movement" | "Actions" | "Faces" | "Control";
export const registry: Record<
  BlockType,
  { label: string; icon: string; category: Category; seconds: number }
> = {
  "move.forward": {
    label: "Forward",
    icon: "↑",
    category: "Movement",
    seconds: 1,
  },
  "move.backward": {
    label: "Backward",
    icon: "↓",
    category: "Movement",
    seconds: 1,
  },
  "move.left": {
    label: "Move left",
    icon: "⇤",
    category: "Movement",
    seconds: 1,
  },
  "move.right": {
    label: "Move right",
    icon: "⇥",
    category: "Movement",
    seconds: 1,
  },
  "turn.left": {
    label: "Turn left",
    icon: "↶",
    category: "Movement",
    seconds: 1,
  },
  "turn.right": {
    label: "Turn right",
    icon: "↷",
    category: "Movement",
    seconds: 1,
  },
  "action.dance": {
    label: "Dance",
    icon: "♫",
    category: "Actions",
    seconds: 2,
  },
  "action.wave": {
    label: "Wave",
    icon: "👋",
    category: "Actions",
    seconds: 1.5,
  },
  "action.rest": {
    label: "Lie down",
    icon: "☾",
    category: "Actions",
    seconds: 0.6,
  },
  "action.stand": {
    label: "Stand up",
    icon: "☀",
    category: "Actions",
    seconds: 0.6,
  },
  "action.bow": { label: "Bow", icon: "⌄", category: "Actions", seconds: 1 },
  "action.shake": {
    label: "Shake",
    icon: "〰",
    category: "Actions",
    seconds: 1.2,
  },
  "action.swim": { label: "Swim", icon: "", category: "Actions", seconds: 4.3 },
  "action.point": { label: "Point", icon: "", category: "Actions", seconds: 2.4 },
  "action.pushup": { label: "Push-up", icon: "", category: "Actions", seconds: 6 },
  "action.cute": { label: "Cute", icon: "", category: "Actions", seconds: 4.4 },
  "action.freaky": { label: "Freaky", icon: "", category: "Actions", seconds: 3.6 },
  "action.worm": { label: "Worm", icon: "", category: "Actions", seconds: 4.9 },
  "action.shrug": { label: "Shrug", icon: "", category: "Actions", seconds: 3.4 },
  "action.dead": { label: "Play dead", icon: "", category: "Actions", seconds: 0.6 },
  "action.crab": { label: "Crab", icon: "", category: "Actions", seconds: 4.5 },
  "face.set": { label: "Set face", icon: "☺", category: "Faces", seconds: 0.2 },
  "control.wait": {
    label: "Wait",
    icon: "⌛",
    category: "Control",
    seconds: 1,
  },
  "control.repeat": {
    label: "Repeat",
    icon: "↻",
    category: "Control",
    seconds: 0,
  },
};
export const durationOptions = [0.5, 1, 1.5, 2, 3];
const id = z.string().min(1).max(100);
const moveParams = z
  .object({
    duration: z
      .number()
      .refine(
        (n) => durationOptions.includes(n),
        "Choose 0.5, 1, 1.5, 2 or 3 seconds",
      ),
  })
  .strict();
const variants = [
  ...movement.map((type) =>
    z.object({ id, type: z.literal(type), params: moveParams }).strict(),
  ),
  ...actions.map((type) =>
    z
      .object({ id, type: z.literal(type), params: z.object({}).strict() })
      .strict(),
  ),
  z
    .object({
      id,
      type: z.literal("face.set"),
      params: z.object({ emotion: z.enum(emotions) }).strict(),
    })
    .strict(),
  z
    .object({
      id,
      type: z.literal("control.wait"),
      params: z.object({ duration: z.number().int().min(1).max(5) }).strict(),
    })
    .strict(),
] as const;
const leafSchema = z.union(variants);
const blockSchema = z.union([
  ...variants,
  z
    .object({
      id,
      type: z.literal("control.repeat"),
      params: z.object({ count: z.number().int().min(2).max(5) }).strict(),
      children: z.array(leafSchema),
    })
    .strict(),
]);
export const programSchema = z
  .object({
    schemaVersion: z.literal(1),
    id,
    name: z.string().trim().min(1).max(80),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    blocks: z.array(blockSchema),
  })
  .strict();
export type Issue = { message: string; blockId?: string };
export function instructionSeconds(b: Block) {
  return "duration" in b.params ? b.params.duration : registry[b.type].seconds;
}
export function requiresStanding(block: Block) {
  return registry[block.type].category === "Movement" ||
    (registry[block.type].category === "Actions" &&
      block.type !== "action.stand" && block.type !== "action.rest");
}
export function validateProgram(input: unknown): {
  program?: Program;
  issues: Issue[];
  instructions: number;
  seconds: number;
} {
  const parsed = programSchema.safeParse(input);
  if (!parsed.success)
    return {
      issues: parsed.error.issues.map((i) => ({
        message: `${i.path.join(".")}: ${i.message}`,
      })),
      instructions: 0,
      seconds: 0,
    };
  const program = parsed.data as Program,
    issues: Issue[] = [],
    seen = new Set<string>();
  let instructions = 0,
    seconds = 0;
  const visit = (blocks: Block[], factor = 1) =>
    blocks.forEach((b) => {
      if (seen.has(b.id))
        issues.push({ message: "Each block needs its own ID.", blockId: b.id });
      seen.add(b.id);
      if (b.type === "control.repeat")
        visit(b.children, factor * b.params.count);
      else {
        instructions += factor;
        seconds += factor * instructionSeconds(b);
        // Conservative allowance for automatic standing before every standing action.
        if (requiresStanding(b)) seconds += factor * 0.6;
      }
    });
  visit(program.blocks);
  return { program, issues, instructions, seconds };
}
export function createBlock(type: BlockType): Block {
  const base = { id: crypto.randomUUID(), type };
  if (type === "control.repeat")
    return { ...base, type, params: { count: 2 }, children: [] };
  if (type === "face.set")
    return { ...base, type, params: { emotion: "happy" } };
  if (
    type === "control.wait" ||
    movement.includes(type as (typeof movement)[number])
  )
    return { ...base, params: { duration: 1 } } as Block;
  return { ...base, params: {} } as Block;
}
export function cloneBlock(b: Block): Block {
  return {
    ...structuredClone(b),
    id: crypto.randomUUID(),
    ...(b.type === "control.repeat"
      ? { children: b.children.map(cloneBlock) }
      : {}),
  } as Block;
}
export function newProgram(name = "My little adventure"): Program {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    name,
    createdAt: now,
    updatedAt: now,
    blocks: [],
  };
}
// Version dispatch deliberately rejects future formats; add explicit migrations here.
export function readProgram(value: unknown): Program {
  const result = validateProgram(value);
  if (!result.program)
    throw new Error("Unsupported or malformed program format");
  return result.program;
}

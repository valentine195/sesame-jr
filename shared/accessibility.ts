import { registry, type Block } from "./model";
export function blockSummary(block: Block): string {
  const label = registry[block.type].label;
  if ("duration" in block.params)
    return `${label}, ${block.params.duration} ${block.params.duration === 1 ? "second" : "seconds"}`;
  if (block.type === "face.set") return `${label}, ${block.params.emotion}`;
  if (block.type === "control.repeat")
    return `${label}, ${block.params.count} times`;
  return label;
}
export function blockAnnouncement(
  block: Block,
  index: number,
  total: number,
  repeatStep?: number,
): string {
  return `${blockSummary(block)}, step ${index + 1} of ${total}${repeatStep === undefined ? "" : `, inside Repeat at step ${repeatStep}`}`;
}
export function findBlockAnnouncement(blocks: Block[], id: string): string {
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.id === id) return blockAnnouncement(block, i, blocks.length);
    if (block.type === "control.repeat") {
      const childIndex = block.children.findIndex((child) => child.id === id);
      if (childIndex >= 0)
        return blockAnnouncement(
          block.children[childIndex],
          childIndex,
          block.children.length,
          i + 1,
        );
    }
  }
  return "";
}

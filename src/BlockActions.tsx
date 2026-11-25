import { useEffect, useRef, useState } from "react";
import type { Block } from "../shared/model";
import { registry } from "../shared/model";
export function BlockActions({
  block,
  disabled,
  onCopy,
  onRemove,
  onEarlier,
  onLater,
  repeats,
  onInto,
  onOut,
}: {
  block: Block;
  disabled: boolean;
  onCopy: () => void;
  onRemove: () => void;
  onEarlier: () => void;
  onLater: () => void;
  repeats: { id: string; step: number }[];
  onInto: (id: string) => void;
  onOut?: () => void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>();
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node))
        ref.current.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <div className="block-tools">
      <button
        className="block-remove"
        aria-label="Remove block"
        title={`Remove ${registry[block.type].label}`}
        disabled={disabled}
        onClick={onRemove}
      >
        <RemoveIcon />
      </button>
      <details className="canvas-actions" ref={ref}>
        <summary
          aria-label={`Block actions for ${registry[block.type].label}`}
          onClick={(event) => {
            if (disabled) event.preventDefault();
          }}
          onKeyDown={(event) => {
            if (event.key === "Tab" && ref.current?.open && !event.shiftKey) {
              event.preventDefault();
              ref.current.querySelector<HTMLButtonElement>("button")?.focus();
            }
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </summary>
        <div
          className="canvas-action-menu"
          style={{
            top: position?.top ?? 0,
            left: position?.left ?? 0,
            visibility: position ? "visible" : "hidden",
          }}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("button"))
              ref.current?.removeAttribute("open");
          }}
        >
          <button disabled={disabled} onClick={onCopy}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="8" y="8" width="12" height="12" rx="2" />
              <path d="M15 4H6a2 2 0 0 0-2 2v9" />
            </svg>
            Copy block
          </button>
          <div className="arrange-actions">
            <button
              disabled={disabled}
              aria-label="Move selected block earlier"
              onClick={onEarlier}
            >
              ← Move earlier
            </button>
            <button
              disabled={disabled}
              aria-label="Move selected block later"
              onClick={onLater}
            >
              Move later →
            </button>
            {block.type !== "control.repeat" &&
              repeats.map((repeat) => (
                <button
                  key={repeat.id}
                  disabled={disabled}
                  onClick={() => onInto(repeat.id)}
                >
                  Into repeat at step {repeat.step}
                </button>
              ))}
            {onOut && (
              <button disabled={disabled} onClick={onOut}>
                Move out of Repeat
              </button>
            )}
          </div>
        </div>
        {/* The menu uses viewport coordinates so the scrolling program cannot clip it. */}
        <MenuPosition details={ref} onPosition={setPosition} />
      </details>
    </div>
  );
}
export function MenuPosition({
  details,
  onPosition,
  menuSelector = ".canvas-action-menu",
}: {
  details: React.RefObject<HTMLDetailsElement | null>;
  menuSelector?: string;
  onPosition: (value: { top: number; left: number }) => void;
}) {
  useEffect(() => {
    const element = details.current;
    if (!element) return;
    const position = () => {
      if (!element.open) return;
      const anchor = element.querySelector("summary")!.getBoundingClientRect(),
        menu = element
          .querySelector(menuSelector)!
          .getBoundingClientRect();
      onPosition({
        left: Math.max(
          8,
          Math.min(anchor.right - menu.width, innerWidth - menu.width - 8),
        ),
        top: Math.max(
          8,
          anchor.bottom + menu.height + 14 <= innerHeight
            ? anchor.bottom + 6
            : anchor.top - menu.height - 6,
        ),
      });
    };
    element.addEventListener("toggle", position);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      element.removeEventListener("toggle", position);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [details, menuSelector, onPosition]);
  return null;
}
export function RemoveIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
    </svg>
  );
}

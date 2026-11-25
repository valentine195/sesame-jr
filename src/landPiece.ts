export interface Landing {
  rect: DOMRect;
  preview: HTMLDivElement;
  lift: string;
  positions: Map<HTMLElement, DOMRect>;
}

export function captureLanding(overlay: HTMLDivElement): Landing | undefined {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const positions = new Map<HTMLElement, DOMRect>();
  const workspace = document.querySelector(".workspace");
  if (workspace) {
    const bounds = workspace.getBoundingClientRect();
    for (const content of workspace.querySelectorAll<HTMLElement>(
      ".sequence-item > :is(.placed-block, .repeat-shell)",
    )) {
      const rect = content.getBoundingClientRect();
      if (rect.right > bounds.left && rect.left < bounds.right)
        positions.set(content, rect);
    }
  }
  const art = overlay.querySelector(".magnetic-art");
  return {
    rect: overlay.getBoundingClientRect(),
    preview: overlay.cloneNode(true) as HTMLDivElement,
    lift: art ? getComputedStyle(art).transform : "none",
    positions,
  };
}

export function landPiece(piece: HTMLButtonElement, landing?: Landing) {
  if (typeof piece.animate !== "function") return () => {};
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !landing) {
    const cue = piece.animate(
      [{ filter: "brightness(1.12)" }, { filter: "brightness(1)" }],
      { duration: 120, easing: "ease-out" },
    );
    return () => cue.cancel();
  }

  // The floating preview can travel outside the workspace's scrolling bounds.
  const target = piece.getBoundingClientRect();
  const { rect, preview, lift, positions } = landing;
  const x = rect.left - target.left;
  const y = rect.top - target.top;
  const approach = Math.min(145, 95 + Math.hypot(x, y) * 0.2);
  const duration = approach + 100;
  const contact = approach / duration;
  const easing = "cubic-bezier(0.16, 1, 0.3, 1)";
  Object.assign(preview.style, {
    position: "fixed",
    left: `${target.left}px`,
    top: `${target.top}px`,
    width: `${target.width}px`,
    height: `${target.height}px`,
    zIndex: "35",
    transformOrigin: "top left",
    pointerEvents: "none",
  });
  preview.querySelector(".repeat-drag-caption")?.remove();
  preview.inert = true;
  document.body.append(preview);

  const conceal = piece.animate([{ opacity: 0 }, { opacity: 0 }], {
    duration,
  });
  const flight = preview.animate(
    [
      {
        transform: `translate(${x}px, ${y}px) scale(${rect.width / target.width}, ${rect.height / target.height})`,
        easing,
      },
      { transform: "none", offset: contact },
      { transform: "none" },
    ],
    { duration },
  );

  const art = preview.querySelector<HTMLElement>(".magnetic-art");
  const settle = art?.animate(
    [
      { transform: lift, easing },
      { transform: "translateY(2px) scaleY(0.95)", offset: contact, filter: "none", easing: "ease-out" },
      { transform: "translateY(-2px) scaleY(1.025)", offset: contact + (1 - contact) * 0.5, easing: "ease-out" },
      { transform: "none" },
    ],
    { duration },
  );

  // Read every destination before starting any transforms. If a Repeat moves as
  // a unit, its children inherit that movement from the shell.
  const offsets = new Map<HTMLElement, { x: number; y: number }>();
  for (const [content, before] of positions) {
    if (!content.isConnected || content.contains(piece)) continue;
    const after = content.getBoundingClientRect();
    const dx = before.left - after.left;
    const dy = before.top - after.top;
    if (Math.hypot(dx, dy) >= 0.5) offsets.set(content, { x: dx, y: dy });
  }
  const neighbors: Animation[] = [];
  for (const [content, offset] of offsets) {
    const repeat = content.parentElement?.closest<HTMLElement>(".repeat-shell");
    const parentOffset = repeat && offsets.get(repeat);
    const dx = offset.x - (parentOffset?.x ?? 0);
    const dy = offset.y - (parentOffset?.y ?? 0);
    if (Math.hypot(dx, dy) < 0.5) continue;
    neighbors.push(content.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
      { duration, easing },
    ));
  }
  const listeners = new AbortController();
  function finish() {
    listeners.abort();
    flight.cancel();
    conceal.cancel();
    settle?.cancel();
    neighbors.forEach((animation) => animation.cancel());
    preview.remove();
  }
  flight.addEventListener("finish", finish, { once: true });
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  motionPreference.addEventListener("change", finish, { signal: listeners.signal });
  const options = { capture: true, signal: listeners.signal };
  for (const event of ["pointerdown", "keydown", "scroll", "resize", "visibilitychange"]) {
    window.addEventListener(event, finish, options);
  }
  return finish;
}

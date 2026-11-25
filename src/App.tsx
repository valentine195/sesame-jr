import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  DndContext,
  pointerWithin,
  rectIntersection,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  DragOverlay,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  registry,
  emotions,
  durationOptions,
  newProgram,
  createBlock,
  cloneBlock,
  validateProgram,
  type Block,
  type BlockType,
  type Program,
  type Category,
} from "../shared/model";
import { initialPreview, type Progress } from "../shared/engine";
import { api } from "./api";
import { BlockActions, MenuPosition, RemoveIcon } from "./BlockActions";
import { ActionPicture } from "./ActionPicture";
import { FacePicture } from "./FacePicture";
import { PieceShape, RepeatShape } from "./PieceShape";
import { UIIcon } from "./UIIcon";
import { RobotController } from "./RobotController";
import type { ControllerBlock } from "../shared/controller";
import { captureLanding, landPiece, type Landing } from "./landPiece";
import {
  blockAnnouncement,
  blockSummary,
  findBlockAnnouncement,
} from "../shared/accessibility";
const activeRunStates = ["validating", "running", "stopping"];

type RobotConnection = {
  connected: boolean;
  hostname: string;
  currentCommand?: string;
  currentFace?: string;
  motionCommands?: string[];
  capabilities?: { faceControl?: boolean; physicalExecution?: boolean };
};
type RobotStatus = "checking" | "connected" | "offline" | "unavailable";

const robotStatusLabels: Record<RobotStatus, string> = {
  checking: "Checking robot…",
  connected: "Robot connected",
  offline: "Robot offline",
  unavailable: "Robot status unavailable",
};

type TrashedProgram = Program & { deletedAt: string };
function Tile({
  block,
  palette = false,
  selected = false,
  active = false,
  onClick,
  disabled = false,
  announcement,
  bare = false,
  socket,
  tab,
}: {
  block: Block;
  bare?: boolean;
  socket?: boolean;
  tab?: boolean;
  palette?: boolean;
  selected?: boolean;
  active?: boolean;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  announcement?: string;
}) {
  const def = registry[block.type];
  const { attributes, listeners, setNodeRef, isDragging } =
    useDraggable({
      id: palette
        ? `palette:${block.type}${block.type === "face.set" ? ":" + block.params.emotion : ""}`
        : block.id,
      data: {
        block,
        type: block.type,
        palette,
        emotion: block.type === "face.set" ? block.params.emotion : undefined,
      },
      disabled,
    });
  return (
    <button
      ref={setNodeRef}
      data-block-id={palette ? undefined : block.id}
      {...attributes}
      {...listeners}
      disabled={disabled}
      onClick={onClick}
      aria-label={
        palette
          ? block.type === "face.set"
            ? `Add ${block.params.emotion} face`
            : `Add ${def.label}`
          : `${announcement ?? blockSummary(block)}, select block`
      }
      aria-description={
        palette
          ? "Drag into your program. With a keyboard, use Space, arrow keys, then Space to drop."
          : `Press Enter to select. Block settings change its values; the selected block has a Block actions button.${block.type === "control.repeat" ? " Moving Repeat also moves every piece inside." : ""}`
      }
      aria-pressed={palette ? undefined : selected}
      className={`block ${def.category.toLowerCase()} ${selected ? "selected" : ""} ${active ? "executing" : ""} ${isDragging ? "is-drag-source" : ""}`}
      style={{
        opacity: isDragging ? 0.22 : 1,
      }}
    >
      <PieceArtwork block={block} palette={palette} bare={bare} socket={socket} tab={tab} />
    </button>
  );
}
function PieceArtwork({
  block,
  palette = false,
  bare = false,
  socket,
  tab,
}: {
  block: Block;
  palette?: boolean;
  bare?: boolean;
  socket?: boolean;
  tab?: boolean;
}) {
  const def = registry[block.type];
  return (
    <>
      {!bare && <PieceShape socket={socket} tab={tab} />}
      <span className="block-icon">
        {block.type.startsWith("action.") ? (
          <ActionPicture type={block.type} />
        ) : block.type === "face.set" ? (
          <FacePicture emotion={block.params.emotion} />
        ) : (
          def.icon
        )}
      </span>
      <span className="block-label">
        {palette && block.type === "face.set"
          ? block.params.emotion[0].toUpperCase() +
            block.params.emotion.slice(1)
          : def.label}
      </span>
      <span className="block-value" data-parameter={Object.keys(block.params).length > 0 || undefined}>
        {"duration" in block.params
          ? `${block.params.duration}s`
          : block.type === "control.repeat"
            ? `${block.params.count} times`
            : block.type === "face.set"
              ? block.params.emotion
              : " "}
      </span>
    </>
  );
}
function GalleryMenu({
  name,
  disabled,
  children,
}: {
  name: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>();
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const menu = details.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  return (
    <details className="block-menu gallery-menu" ref={details} inert={disabled}>
      <summary aria-label={`More actions for ${name}`}>More</summary>
      <div
        className="block-menu-actions"
        style={{ ...position, visibility: position ? "visible" : "hidden" }}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button") && details.current)
            details.current.open = false;
        }}
      >
        {children}
      </div>
      <MenuPosition
        details={details}
        onPosition={setPosition}
        menuSelector=".block-menu-actions"
      />
    </details>
  );
}

function Drop({
  parent,
  index,
  disabled,
  empty = false,
}: {
  parent?: string;
  index: number;
  disabled: boolean;
  empty?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `drop:${parent ?? "root"}:${index}`,
    data: { parent, index },
    disabled,
  });
  return (
    <div
      ref={setNodeRef}
      data-disabled={disabled || undefined}
      className={`drop-point ${isOver ? "over" : ""} ${empty ? "empty-drop" : ""}`}
      aria-hidden="true"
    >
      {empty && (isOver ? "Release to place" : parent ? "Drag blocks here" : "Drop a block here")}
    </div>
  );
}
function RemoveDrop() {
  const { setNodeRef, isOver } = useDroppable({
    id: "remove-block",
    data: { remove: true },
  });
  return (
    <div ref={setNodeRef} className={`remove-drop ${isOver ? "over" : ""}`}>
      <RemoveIcon />
      <span>Drop here to remove</span>
    </div>
  );
}
function Robot({
  progress,
  robotStatus,
  facesOnRobot,
  motionAvailable,
}: {
  progress: Progress;
  robotStatus: RobotStatus;
  facesOnRobot: boolean;
  motionAvailable: boolean;
}) {
  const p = progress.preview;
  const robot = useRef<HTMLDivElement>(null);
  const previousState = useRef(progress.state);
  useEffect(() => {
    const finished =
      previousState.current === "running" && progress.state === "completed";
    previousState.current = progress.state;
    if (!finished || document.hidden) return;

    const signal = robot.current?.querySelector(".antenna-signal");
    const eyes = robot.current?.querySelector(".robot-screen b");
    if (!signal || !eyes) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animations = [
      signal.animate(
        reducedMotion
          ? [{ opacity: 0 }, { opacity: 0.7, offset: 0.3 }, { opacity: 0 }]
          : [
              { opacity: 0, transform: "scale(0.6)" },
              { opacity: 0.7, transform: "scale(1)", offset: 0.2 },
              { opacity: 0, transform: "scale(2.4)" },
            ],
        { duration: reducedMotion ? 240 : 700, easing: "ease-out" },
      ),
    ];
    if (!reducedMotion) {
      animations.push(
        eyes.animate(
          [
            { transform: "scaleY(1)" },
            { transform: "scaleY(0.14)", offset: 0.35 },
            { transform: "scaleY(1)" },
          ],
          { duration: 260, delay: 140, easing: "ease-in-out" },
        ),
      );
    }
    const finish = () => animations.forEach((animation) => animation.cancel());
    document.addEventListener("visibilitychange", finish, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", finish);
      finish();
    };
  }, [progress.state]);
  const targetLabel = progress.target === "robot" ? "Robot" :
    progress.target === "simulator-with-faces" ? "Simulator + faces" : "Simulator";
  const stageNote = progress.target
    ? `${activeRunStates.includes(progress.state) ? "Running" : "Last run"}: ${targetLabel}`
    : motionAvailable ? "Play runs on Sesame."
    : facesOnRobot ? "Play: faces on robot · movement simulated"
    : robotStatus === "offline" || robotStatus === "unavailable" ? "You can still play in the simulator."
    : "Preview only · distances are imaginary";
  const action = p.action.replace("action.", "");
  const zoom = Math.min(
    1,
    130 / Math.max(1, Math.abs(p.x)),
    45 / Math.max(1, Math.abs(p.y)),
  );
  return (
    <div
      className="stage"
      aria-label={`Simulator: ${p.pose}, ${p.face}, heading ${Math.round(p.heading)} degrees`}
    >
      <div className="stage-header">
        <div className="stage-tag">Simulator</div>
        <div className="robot-connection" data-status={robotStatus} role="status">
          {robotStatus === "offline" || robotStatus === "unavailable" ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3l18 18M8.5 8.5A11 11 0 0 0 3 11m10-3a11 11 0 0 1 8 3M6 15a8 8 0 0 1 8-1m-5 4a4 4 0 0 1 6 0m-3 3h.01" />
            </svg>
          ) : (
            <span className="dot" aria-hidden="true" />
          )}
          {robotStatusLabels[robotStatus]}
        </div>
      </div>
      <div
        className="robot-position"
        style={{
          transform: `translate(${p.x * zoom}px,${p.y * zoom}px) rotate(${p.heading}deg)`,
        }}
      >
        <div
          ref={robot}
          className={`robot ${p.pose === "resting" ? "resting" : ""} ${action}`}
        >
          <i className="antenna" aria-hidden="true">
            <span className="antenna-signal" />
          </i>
          <i className="leg leg-a" />
          <i className="leg leg-b" />
          <i className="leg leg-c" />
          <i className="leg leg-d" />
          <div className="robot-body">
            <span className="robot-screen">
              <b><FacePicture emotion={p.face} /></b>
            </span>
            <span className="robot-mark">sesame</span>
            <i className="screw left" />
            <i className="screw right" />
          </div>
        </div>
      </div>
      <div className="stage-ground" aria-live="polite">
        {progress.state === "running"
          ? p.action === "control.wait"
            ? "Taking a little pause…"
            : p.action === "face.set"
              ? `Feeling ${p.face}`
              : p.pose === "resting"
                ? "Time for a rest"
                : p.action === "action.stand"
                  ? "Standing up…"
                  : p.action.startsWith("action.")
                    ? `${registry[p.action as BlockType]?.label ?? "Watch Sesame go"}…`
                    : "Watch Sesame go!"
          : progress.state === "completed"
            ? "Ta-da! Let’s make something else."
            : progress.state === "cancelled"
              ? "All stopped. Ready when you are."
              : "Hi! What shall we do today?"}
      </div>
      <span className="stage-note">{stageNote}</span>
    </div>
  );
}
export function App() {
  const [program, setProgram] = useState<Program>();
  const programName = useRef<HTMLInputElement>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [category, setCategory] = useState<Category>("Movement");
  const [selected, setSelected] = useState<string>();
  const [inside, setInside] = useState<string>();
  const [history, setHistory] = useState<Program[]>([]);
  const [gallery, setGallery] = useState(false);
  const [settings, setSettings] = useState(false);
  const [view, setView] = useState<"programs" | "controller">("programs");
  const [controllerError, setControllerError] = useState("");
  const [saveStatus, setSaveStatus] = useState("Opening…");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<Progress>({
    state: "idle",
    preview: initialPreview(),
  });
  const previewWasReset = useRef(false);
  const [drag, setDrag] = useState<Block>();
  const [magnet, setMagnet] = useState<{ parent?: string; index: number }>();
  const overlayRef = useRef<HTMLDivElement>(null);
  const cancelLanding = useRef<() => void>(undefined);
  useEffect(() => () => cancelLanding.current?.(), []);
  const [dragFromPalette, setDragFromPalette] = useState(true);
  const [connected, setConnected] = useState(true);
  const [robotConnection, setRobotConnection] = useState<
    RobotConnection | "unavailable" | null
  >(null);
  const robotStatus: RobotStatus =
    robotConnection === null
      ? "checking"
      : robotConnection === "unavailable"
        ? "unavailable"
        : robotConnection.connected ? "connected" : "offline";
  const [starting, setStarting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [trash, setTrash] = useState<TrashedProgram[]>([]);
  const [showTrash, setShowTrash] = useState(false);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const [stopError, setStopError] = useState("");
  const [sendingFace, setSendingFace] = useState(false);
  const faceSendLock = useRef(false);
  const [faceFeedback, setFaceFeedback] = useState<{
    blockId: string; emotion: string; error: boolean; message: string;
  }>();
  const [lastDeleted, setLastDeleted] = useState<Program>();
  const [announcement, setAnnouncement] = useState("");
  const actionLock = useRef(false);
  const retryAction = useRef<() => Promise<void>>(async () => {});
  const queue = useRef(Promise.resolve());
  const serial = useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      keyboardCodes: { start: ["Space"], end: ["Space"], cancel: ["Escape"] },
    }),
  );
  const runActive = activeRunStates.includes(progress.state);
  const canStop = runActive && progress.state !== "stopping";
  const busy = starting || runActive;
  const actionsDisabled = busy || !connected || loading || galleryBusy;
  const disabled = actionsDisabled || !program;
  const paletteDisabled = actionsDisabled || (!program && !!loadError);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await api<RobotConnection>("/api/robot", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setRobotConnection(result);
      } catch {
        if (!controller.signal.aborted) setRobotConnection("unavailable");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 5000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    (async () => {
      let keys: string[] = [];
      try {
        keys = Object.keys(localStorage).filter((k) =>
          k.startsWith("sesame-draft:"),
        );
      } catch {}
      for (const key of keys) {
        let raw: string | null = null;
        let draft: Program | undefined;
        try {
          raw = localStorage.getItem(key);
          if (raw) draft = validateProgram(JSON.parse(raw)).program;
        } catch {}
        if (draft && raw) {
          try {
            await api(`/api/programs/${draft.id}`, {
              method: "PUT",
              body: raw,
              signal: controller.signal,
            });
          } catch (error) {
            if ((error as Error).message.includes("in Trash")) {
              localStorage.removeItem(key);
              continue;
            }
            throw error;
          }
          try {
            if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
          } catch {}
        }
      }
      return Promise.all([
        api<Program[]>("/api/programs", { signal: controller.signal }),
        api<TrashedProgram[]>("/api/trash", { signal: controller.signal }),
      ]);
    })()
      .then(([ps, deleted]) => {
        if (controller.signal.aborted) return;
        setPrograms(ps);
        setTrash(deleted);
        setProgram(ps[0]);
        setSaveStatus(ps.length ? "All changes saved" : "");
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError((error as Error).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    const stream = new EventSource("/api/events");
    stream.onmessage = (e) => {
      const next: Progress = JSON.parse(e.data);
      setConnected(true);
      // A reconnect can replay the previous run's final pose.
      if (previewWasReset.current && !activeRunStates.includes(next.state))
        return;
      previewWasReset.current = false;
      setProgress(next);
    };
    stream.onerror = () => setConnected(false);
    return () => {
      controller.abort();
      stream.close();
    };
  }, [loadAttempt]);
  useEffect(() => {
    if (progress.state === "running" && progress.blockId) {
      document
        .querySelector(`[data-block-id="${CSS.escape(progress.blockId)}"]`)
        ?.scrollIntoView({
          block: "nearest",
          inline: "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
    }
  }, [progress.blockId, progress.state]);
  useEffect(() => {
    if (!gallery && !settings) return;
    const previous = document.activeElement as HTMLElement | null;
    const modal = document.querySelector<HTMLElement>(".modal");
    const focusable = () =>
      Array.from(
        modal?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),a[href],summary,[tabindex="0"]',
        ) ?? [],
      ).filter(
        (element) =>
          element.getClientRects().length > 0 &&
          !element.closest("[inert]") &&
          !(
            element.tagName !== "SUMMARY" &&
            element.closest("details:not([open])")
          ),
      );
    focusable()[0]?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setGallery(false);
        setSettings(false);
      }
      if (event.key === "Tab") {
        const items = focusable();
        if (!items.length) return;
        const current = items.indexOf(document.activeElement as HTMLElement);
        const next =
          current < 0
            ? event.shiftKey
              ? items.length - 1
              : 0
            : (current + (event.shiftKey ? -1 : 1) + items.length) %
              items.length;
        event.preventDefault();
        items[next]?.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      if (previous?.isConnected) previous.focus();
      else
        document.querySelector<HTMLButtonElement>(".gallery-button")?.focus();
    };
  }, [gallery, settings]);
  useEffect(() => {
    const escapeMenu = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const menu = document.activeElement?.closest("details[open]");
      if (menu) {
        event.preventDefault();
        event.stopImmediatePropagation();
        menu.removeAttribute("open");
        menu.querySelector<HTMLElement>("summary")?.focus();
      } else if (!gallery && !settings) closeBlockSettings();
    };
    document.addEventListener("keydown", escapeMenu, true);
    return () => document.removeEventListener("keydown", escapeMenu, true);
  }, [gallery, settings]);
  async function refreshGallery() {
    const [ps, deleted] = await Promise.all([
      api<Program[]>("/api/programs"),
      api<TrashedProgram[]>("/api/trash"),
    ]);
    setPrograms(ps);
    setTrash(deleted);
    return ps;
  }
  async function runGalleryAction(operation: () => Promise<void>) {
    if (actionLock.current || busy || !connected || loading) return;
    actionLock.current = true;
    setGalleryBusy(true);
    setGalleryError("");
    retryAction.current = operation;
    try {
      await queue.current;
      await operation();
    } catch (error) {
      setGalleryError((error as Error).message);
    } finally {
      actionLock.current = false;
      setGalleryBusy(false);
      requestAnimationFrame(() => {
        if (
          gallery &&
          (document.activeElement === document.body ||
            !document.activeElement?.isConnected)
        )
          document
            .querySelector<HTMLElement>(
              ".gallery button:not(:disabled),.gallery summary",
            )
            ?.focus();
      });
    }
  }
  function showGallery() {
    setAnnouncement("");
    setGallery(true);
    setShowTrash(false);
    void runGalleryAction(async () => {
      if (program && saveStatus !== "All changes saved") await persist(program);
      await refreshGallery();
    });
  }
  function createProgram(firstPiece?: Block, landing?: Landing) {
    const created = newProgram(`Adventure ${programs.length + 1}`);
    const draft = firstPiece ? { ...created, blocks: [firstPiece] } : created;
    void runGalleryAction(async () => {
      setError("");
      if (program && saveStatus !== "All changes saved") await persist(program);
      const saved = await persist(draft);
      setPrograms((ps) => [saved, ...ps]);
      open(saved);
      resetPreview();
      if (firstPiece) {
        setHistory([created]);
        selectInsertedPiece(firstPiece, landing);
      }
      setAnnouncement(
        firstPiece
          ? "New program started."
          : "New program ready. Drag a block into your program.",
      );
    });
  }
  function deleteProgram(p: Program) {
    void runGalleryAction(async () => {
      const deletingOpenProgram = program?.id === p.id;
      const latest = deletingOpenProgram ? program : p;
      if (deletingOpenProgram && saveStatus !== "All changes saved") {
        await persist(latest);
      }
      await api(`/api/programs/${p.id}`, { method: "DELETE" });
      try {
        localStorage.removeItem(`sesame-draft:${p.id}`);
      } catch {}
      const remaining = programs.filter((item) => item.id !== p.id);
      setPrograms(remaining);
      setTrash((items) => [
        { ...latest, deletedAt: new Date().toISOString() },
        ...items.filter((item) => item.id !== p.id),
      ]);
      setLastDeleted(latest);
      if (deletingOpenProgram) {
        open(remaining[0]);
        resetPreview();
        setSaveStatus(remaining.length ? "All changes saved" : "");
      }
      setAnnouncement(`${p.name} moved to Trash. Undo deletion is available.`);
    });
  }
  function restoreProgram(id: string) {
    void runGalleryAction(async () => {
      const restored = await api<Program>(`/api/programs/${id}/restore`, {
        method: "POST",
        body: "{}",
      });
      await refreshGallery();
      if (lastDeleted?.id === id) setLastDeleted(undefined);
      if (!program) {
        setProgram(restored);
        setSaveStatus("All changes saved");
      }
      setAnnouncement(`${restored.name} restored to My programs.`);
    });
  }
  function deletionNotice() {
    return lastDeleted ? (
      <div className="deletion-notice">
        <span>
          Moved <bdi>{lastDeleted.name}</bdi> to Trash.
        </span>
        <button
          disabled={actionsDisabled}
          onClick={() => restoreProgram(lastDeleted.id)}
        >
          Undo deletion
        </button>
        <button
          disabled={actionsDisabled}
          onClick={() => {
            setShowTrash(true);
            setGallery(true);
            void runGalleryAction(async () => {
              await refreshGallery();
            });
          }}
        >
          View Trash
        </button>
      </div>
    ) : null;
  }
  function closeBlockSettings() {
    const tile = document.querySelector<HTMLButtonElement>(
      ".workspace .block.selected",
    );
    setSelected(undefined);
    requestAnimationFrame(() => tile?.focus());
  }
  function requestStop() {
    if (!canStop) return;
    setStopError("");
    void api("/api/execution/stop", { method: "POST", body: "{}" }).catch(
      (error) => {
        setStopError((error as Error).message);
        setError((error as Error).message);
      },
    );
  }
  function persist(p: Program) {
    p = { ...p, name: p.name.trim() || "My adventure" };
    const raw = JSON.stringify(p),
      key = `sesame-draft:${p.id}`;
    try {
      localStorage.setItem(key, raw);
    } catch {
      /* Server saving still works if browser storage is full. */
    }
    const n = ++serial.current;
    setSaveStatus("Saving…");
    const request = queue.current.then(() =>
      api<Program>(`/api/programs/${p.id}`, { method: "PUT", body: raw }),
    );
    queue.current = request.then(
      () => {
        try {
          if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
        } catch {}
        if (n === serial.current) setSaveStatus("All changes saved");
      },
      () => {
        if (n === serial.current) setSaveStatus("Not saved · tap to retry");
      },
    );
    return request;
  }
  function edit(next: Program) {
    if (disabled) return;
    setHistory((h) => [...h.slice(-29), structuredClone(program!)]);
    const p = { ...next, updatedAt: new Date().toISOString() };
    setProgram(p);
    setPrograms((ps) => [p, ...ps.filter((x) => x.id !== p.id)]);
    void persist(p).catch((e) => setError(`Could not save: ${e.message}`));
  }
  const all =
    program?.blocks.flatMap((b) =>
      b.type === "control.repeat" ? [b, ...b.children] : [b],
    ) ?? [];
  const chosen = all.find((b) => b.id === selected);
  const validation = program ? validateProgram(program) : undefined;
  const [editingPiece, setEditingPiece] = useState(false);
  const hasParameters =
    editingPiece &&
    chosen &&
    ("duration" in chosen.params ||
      chosen.type === "face.set" ||
      chosen.type === "control.repeat");
  const editingFace = hasParameters && chosen?.type === "face.set";
  const faceControlsAvailable = !!robotConnection && robotConnection !== "unavailable" && !!robotConnection.capabilities?.faceControl;
  const motionAvailable = robotStatus === "connected" && robotConnection &&
    robotConnection !== "unavailable" && robotConnection.capabilities?.physicalExecution;
  const robotMoving = !!robotConnection && robotConnection !== "unavailable" && !!robotConnection.currentCommand?.trim();
  const canSendFace = faceControlsAvailable && robotStatus === "connected" && !robotMoving && !disabled && !sendingFace;
  const currentFaceFeedback = chosen?.type === "face.set" && faceFeedback?.blockId === chosen.id && faceFeedback.emotion === chosen.params.emotion ? faceFeedback : undefined;
  async function showRobotFace() {
    if (!chosen || chosen.type !== "face.set" || !canSendFace || faceSendLock.current) return;
    const { id: blockId, params: { emotion } } = chosen;
    faceSendLock.current = true;
    setSendingFace(true);
    setFaceFeedback(undefined);
    try {
      const result = await api<{ currentFace: string }>("/api/robot/face", {
        method: "POST", body: JSON.stringify({ emotion }),
      });
      if (result.currentFace !== emotion) throw new Error("The robot's face could not be confirmed. Please try again.");
      setFaceFeedback({ blockId, emotion, error: false, message: `Robot reports ${emotion}.` });
    } catch (error) {
      setFaceFeedback({ blockId, emotion, error: true, message: (error as Error).message });
    } finally {
      faceSendLock.current = false;
      setSendingFace(false);
    }
  }
  const [inspectorPosition, setInspectorPosition] = useState({
    top: 0,
    left: 0,
  });
  useLayoutEffect(() => {
    if (!selected || !hasParameters) return;
    const position = () => {
      if (editingFace) return;
      const anchor = document.querySelector<HTMLElement>(
        `[data-block-id="${CSS.escape(selected)}"]`,
      );
      const inspector = document.querySelector<HTMLElement>(".piece-inspector");
      if (!anchor || !inspector) return;
      const rect = anchor.getBoundingClientRect();
      const height = inspector.getBoundingClientRect().height;
      const width = Math.min(400, innerWidth - 24);
      const left = Math.max(12, Math.min(rect.left, innerWidth - width - 12));
      const controls = document
        .querySelector(".run-controls")
        ?.getBoundingClientRect();
      const overlapsControls =
        controls && left < controls.right && left + width > controls.left;
      // Leave both the piece tools and Play/Stop reachable while editing.
      const above =
        Math.min(
          rect.top - 52,
          overlapsControls ? controls.top - 8 : Infinity,
        ) - height;
      const below = rect.bottom + 10;
      setInspectorPosition({
        left,
        top: Math.max(
          12,
          above >= 12 ? above : Math.min(below, innerHeight - height - 12),
        ),
      });
    };
    const outside = (event: Event) => {
      if (
        !(event.target as Element).closest(
          ".piece-inspector, .workspace .block, .block-tools",
        )
      )
        setSelected(undefined);
    };
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    // The inline face panel changes the layout when dismissed. Let the
    // clicked control receive its click before collapsing that panel.
    const dismissEvent = editingFace ? "click" : "pointerdown";
    document.addEventListener(dismissEvent, outside);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      document.removeEventListener(dismissEvent, outside);
    };
  }, [selected, hasParameters, editingFace]);
  function selectPiece(id: string, event: React.MouseEvent<HTMLButtonElement>) {
    setFaceFeedback(undefined);
    if (all.find((block) => block.id === id)?.type === "face.set") {
      event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    setSelected(id);
    setEditingPiece(true);
    if (event.detail === 0)
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLButtonElement>(
            ".piece-inspector .parameter-options button",
          )
          ?.focus(),
      );
  }
  const selectedAnnouncement =
    chosen && program ? findBlockAnnouncement(program.blocks, chosen.id) : "";
  useEffect(() => {
    if (selectedAnnouncement)
      setAnnouncement(`Selected ${selectedAnnouncement}.`);
  }, [selectedAnnouncement]);
  useEffect(() => {
    if (progress.state === "running" && progress.blockId && program) {
      const label = findBlockAnnouncement(program.blocks, progress.blockId);
      if (label)
        setAnnouncement(
          `Running ${label}${progress.iteration ? `, round ${progress.iteration}` : ""}.`,
        );
    } else if (["completed", "cancelled", "failed"].includes(progress.state))
      setAnnouncement(
        progress.state === "completed"
          ? "Program completed."
          : progress.state === "cancelled"
            ? "Program stopped."
            : `Program could not finish. ${progress.error ?? ""}`,
      );
  }, [progress.state, progress.blockId, progress.iteration]);
  function changeBlock(id: string, fn: (b: Block) => Block) {
    if (!program) return;
    setFaceFeedback(undefined);
    edit({
      ...program,
      blocks: program.blocks.map((b) =>
        b.id === id
          ? fn(b)
          : b.type === "control.repeat"
            ? {
                ...b,
                children: b.children.map((c) => (c.id === id ? fn(c) : c)),
              }
            : b,
      ),
    });
  }
  function insert(
    block: Block,
    parent?: string,
    index?: number,
    removeId?: string,
    landing?: Landing,
  ) {
    if (!program || disabled) return;
    if (parent && (block.type === "control.repeat" || parent === block.id))
      return;
    let blocks = structuredClone(program.blocks)
      .filter((b) => b.id !== removeId)
      .map((b) =>
        b.type === "control.repeat"
          ? { ...b, children: b.children.filter((c) => c.id !== removeId) }
          : b,
      );
    const list = parent
      ? (
          blocks.find((b) => b.id === parent) as
            Extract<Block, { type: "control.repeat" }> | undefined
        )?.children
      : blocks;
    if (!list) return;
    list.splice(Math.min(index ?? list.length, list.length), 0, block);
    edit({ ...program, blocks });
    selectInsertedPiece(block, landing);
  }
  function selectInsertedPiece(block: Block, landing?: Landing) {
    setSelected(block.id);
    setEditingPiece(false);
    requestAnimationFrame(() => {
      const piece = document.querySelector<HTMLButtonElement>(
        `[data-block-id="${CSS.escape(block.id)}"]`,
      );
      piece?.focus({ preventScroll: true });
      if (piece) {
        cancelLanding.current?.();
        cancelLanding.current = landPiece(piece, landing);
      }
    });
  }
  function remove(id: string) {
    if (!program) return;
    edit({
      ...program,
      blocks: program.blocks
        .filter((b) => b.id !== id)
        .map((b) =>
          b.type === "control.repeat"
            ? { ...b, children: b.children.filter((c) => c.id !== id) }
            : b,
        ),
    });
    if (inside === id) setInside(undefined);
    setSelected(undefined);
    setAnnouncement("Block deleted. Undo last change restores it.");
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".undo")?.focus(),
    );
  }
  function deleteAllBlocks() {
    if (disabled || !program?.blocks.length) return;
    edit({ ...program, blocks: [] });
    setSelected(undefined);
    setEditingPiece(false);
    setInside(undefined);
    setAnnouncement("All blocks deleted. Undo last change restores them.");
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".undo")?.focus(),
    );
  }
  function move(delta: number, target = chosen) {
    if (!target || !program) return;
    const parent = program.blocks.find(
      (b) =>
        b.type === "control.repeat" &&
        b.children.some((c) => c.id === target.id),
    );
    const list =
      parent?.type === "control.repeat" ? parent.children : program.blocks;
    const i = list.findIndex((b) => b.id === target.id);
    insert(target, parent?.id, Math.max(0, i + delta), target.id);
  }
  function endDrag(e: DragEndEvent) {
    setMagnet(undefined);
    setDrag(undefined);
    setInside(undefined);
    if (paletteDisabled || !e.over) return;
    const data = e.over.data.current;
    if (!data) return;
    const source = e.active.data.current!;
    if (data.remove) {
      if (program && !source.palette) remove(String(e.active.id));
      return;
    }
    const b = source.palette
      ? createBlock(source.type)
      : all.find((block) => block.id === e.active.id);
    if (!b) return;
    if (
      source.palette &&
      b.type === "face.set" &&
      emotions.includes(source.emotion)
    ) {
      b.params.emotion = source.emotion;
    }
    const overlay = overlayRef.current;
    const landing = overlay ? captureLanding(overlay) : undefined;
    if (!program) {
      if (source.palette && !data.parent) createProgram(b, landing);
      return;
    }
    let index = data.index as number;
    const oldList = data.parent
      ? (
          all.find((b) => b.id === data.parent) as Extract<
            Block,
            { type: "control.repeat" }
          >
        )?.children
      : program?.blocks;
    const oldIndex = oldList?.findIndex((x) => x.id === b.id) ?? -1;
    if (!source.palette && oldIndex >= 0 && oldIndex < index) index--;
    // Dropping at either seam of the original slot does not change the program.
    if (!source.palette && oldIndex === index) {
      selectInsertedPiece(b, landing);
      return;
    }
    insert(b, data.parent, index, source.palette ? undefined : b.id, landing);
  }
  async function play() {
    if (!program || disabled) return;
    setStarting(true);
    setEditingPiece(false);
    setError("");
    try {
      await persist(program);
      await api("/api/execution", {
        method: "POST",
        body: JSON.stringify({
          programId: program.id,
          target: motionAvailable ? "robot" :
            faceControlsAvailable && robotStatus === "connected" ? "simulator-with-faces" : "simulator",
        }),
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  }
  async function sendControl(type: ControllerBlock) {
    if (!motionAvailable || !connected || busy || robotMoving) return;
    setStarting(true);
    setControllerError("");
    setStopError("");
    try {
      await api("/api/robot/control", { method: "POST", body: JSON.stringify({ type }) });
    } catch (error) {
      setControllerError((error as Error).message);
    } finally {
      setStarting(false);
    }
  }
  function resetPreview() {
    previewWasReset.current = true;
    setProgress({ state: "idle", preview: initialPreview() });
    setStopError("");
  }
  function open(p: Program | undefined) {
    if (busy || !connected || loading) return;
    setProgram(p);
    setSelected(undefined);
    setEditingPiece(false);
    setInside(undefined);
    setHistory([]);
    setGallery(false);
    setError("");
  }
  function renderActions(block: Block) {
    const parent = program?.blocks.find(
      (b) =>
        b.type === "control.repeat" &&
        b.children.some((child) => child.id === block.id),
    );
    return (
      <BlockActions
        block={block}
        disabled={disabled}
        onCopy={() => {
          const list =
            parent?.type === "control.repeat"
              ? parent.children
              : (program?.blocks ?? []);
          insert(
            cloneBlock(block),
            parent?.id,
            list.findIndex((item) => item.id === block.id) + 1,
          );
        }}
        onRemove={() => remove(block.id)}
        onEarlier={() => move(-1, block)}
        onLater={() => move(1, block)}
        repeats={
          program?.blocks.flatMap((b, index) =>
            b.type === "control.repeat" && b.id !== parent?.id
              ? [{ id: b.id, step: index + 1 }]
              : [],
          ) ?? []
        }
        onInto={(id) => insert(block, id, undefined, block.id)}
        onOut={
          parent
            ? () => insert(block, undefined, undefined, block.id)
            : undefined
        }
      />
    );
  }
  function renderSequence(blocks: Block[], parent?: string) {
    const dropDisabled = (program ? disabled : paletteDisabled) ||
      (!!parent && drag?.type === "control.repeat");
    return (
      <div
        className={`sequence ${parent ? "child-sequence" : ""}`}
        role="group"
        aria-label={
          parent
            ? `Blocks inside Repeat at step ${(program?.blocks.findIndex((block) => block.id === parent) ?? 0) + 1}`
            : "Program steps"
        }
      >
        {blocks.map((b, i) => (
          <div
            className={`sequence-item ${magnet && magnet.parent === parent ? (i < magnet.index ? "magnet-before" : "magnet-after") : ""}`}
            key={b.id}
          >
            <Drop parent={parent} index={i} disabled={dropDisabled} />
            {b.type === "control.repeat" ? (
              <div
                className={`repeat-shell ${inside === b.id ? "adding-inside" : ""} ${progress.state === "running" && progress.repeatId === b.id ? "repeat-running" : ""}`}
              >
                <RepeatShape />
                <div className="repeat-top">
                  <div
                    className={`placed-block ${selected === b.id ? "is-selected" : ""}`}
                  >
                    <Tile
                      block={b}
                      bare
                      announcement={blockAnnouncement(b, i, blocks.length)}
                      selected={selected === b.id}
                      active={
                        progress.state === "running" &&
                        progress.blockId === b.id
                      }
                      onClick={(event) => selectPiece(b.id, event)}
                      disabled={disabled}
                    />
                    {renderActions(b)}
                  </div>
                </div>
                <div className="repeat-body">
                  {progress.state === "running" && progress.repeatId === b.id && (
                    <div className="repeat-label" aria-hidden="true">
                      Round {progress.iteration} of {b.params.count}
                    </div>
                  )}
                  {renderSequence(b.children, b.id)}
                </div>
              </div>
            ) : (
              <div
                className={`placed-block ${selected === b.id ? "is-selected" : ""}`}
              >
                <Tile
                  block={b}
                  socket={!parent || i !== 0}
                  tab={!parent || i !== blocks.length - 1}
                  announcement={blockAnnouncement(
                    b,
                    i,
                    blocks.length,
                    parent
                      ? (program?.blocks.findIndex(
                          (block) => block.id === parent,
                        ) ?? 0) + 1
                      : undefined,
                  )}
                  selected={selected === b.id}
                  active={
                    progress.state === "running" && progress.blockId === b.id
                  }
                  onClick={(event) => selectPiece(b.id, event)}
                  disabled={disabled}
                />
                {renderActions(b)}
              </div>
            )}
          </div>
        ))}
        <Drop
          parent={parent}
          index={blocks.length}
          disabled={dropDisabled}
          empty={blocks.length === 0}
        />
      </div>
    );
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(args) => {
        const pointed = pointerWithin(args);
        return pointed.length ? pointed : rectIntersection(args);
      }}
      onDragStart={(e) => {
        cancelLanding.current?.();
        const source = e.active.data.current;
        if (!source) return;
        setDrag(source.block);
        setDragFromPalette(!!source.palette);
      }}
      onDragOver={(e) => {
        const target = e.over?.data.current;
        setInside(target?.parent);
        setMagnet(typeof target?.index === "number"
          ? { parent: target.parent, index: target.index }
          : undefined);
      }}
      onDragEnd={endDrag}
      onDragCancel={() => {
        setMagnet(undefined);
        setDrag(undefined);
        setInside(undefined);
      }}
    >
      <div className="app">
        <div
          className="visually-hidden"
          role="status"
          aria-live={gallery || settings ? "off" : "polite"}
          aria-atomic="true"
        >
          {announcement}
        </div>
        <div className="app-shell" inert={gallery || settings}>
          <a className="skip-link" href={view === "programs" ? "#program-workspace" : "#controller-view"}>
            {view === "programs" ? "Skip to program" : "Skip to controller"}
          </a>
          <header>
            <a className="brand" href="/" aria-label="Sesame Jr. home">
              <span className="brand-face">◡ ◡</span>sesame<span>jr.</span>
            </a>
            <nav aria-label="Programs and parent information" hidden={view !== "programs"}>
              <button
                className="new-program header-new"
                disabled={actionsDisabled || !!loadError}
                onClick={() => createProgram()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span>New program</span>
              </button>
              <button
                className="gallery-button"
                disabled={busy || loading}
                onClick={showGallery}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
                <span>My programs</span>
              </button>
              <button
                className="settings-button"
                aria-label="Parent information"
                onClick={() => {
                  setAnnouncement("");
                  setSettings(true);
                }}
              >
                <UIIcon name="info" />
              </button>
            </nav>
          </header>
          <div
            className="app-views"
            role="tablist"
            aria-label="Sesame Jr. views"
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? "programs" : event.key === "End" ? "controller"
                : view === "programs" ? "controller" : "programs";
              setView(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}
          >
            {(["programs", "controller"] as const).map((tab) => (
              <button
                key={tab}
                id={`tab-${tab}`}
                role="tab"
                aria-selected={view === tab}
                aria-controls={`${tab}-view`}
                tabIndex={view === tab ? 0 : -1}
                onClick={() => setView(tab)}
              >
                {tab === "programs" ? "Programs" : "Controller"}
              </button>
            ))}
          </div>
          <main>
          <div id="controller-view" role="tabpanel" aria-labelledby="tab-controller" tabIndex={0} hidden={view !== "controller"}>
            {view === "controller" && (
              <RobotController
                status={!connected ? "Connection to Sesame Jr. lost" :
                  progress.state === "stopping" ? "Stopping Sesame…" :
                  runActive || starting ? "Command in progress" :
                  robotMoving ? "Sesame is busy" :
                  robotStatus === "connected" && !motionAvailable ? "Direct controls require program motion firmware" :
                  robotStatusLabels[robotStatus]}
                hostname={robotConnection && robotConnection !== "unavailable" ? robotConnection.hostname : undefined}
                advertisedCommands={robotConnection && robotConnection !== "unavailable" ? robotConnection.motionCommands : undefined}
                motionAvailable={!!motionAvailable}
                canSend={!!motionAvailable && connected && !busy && !robotMoving}
                canStop={canStop}
                stopping={progress.state === "stopping"}
                error={stopError || controllerError || (progress.target === "robot" ? progress.error : undefined)}
                send={(type) => void sendControl(type)}
                stop={requestStop}
              />
            )}
          </div>
          <div id="programs-view" role="tabpanel" aria-labelledby="tab-programs" hidden={view !== "programs"}>
            {loading && (
              <div className="loading-message" role="status">
                Opening your programs…
              </div>
            )}
            {loadError && (
              <div className="notice" role="alert">
                <span>Could not open your programs. {loadError}</span>
                <button onClick={() => setLoadAttempt((n) => n + 1)}>
                  Try again
                </button>
              </div>
            )}
            {!gallery && deletionNotice()}
            {!gallery && galleryError && (
              <div role="alert" className="notice">
                {galleryError}
                <button
                  onClick={() => void runGalleryAction(retryAction.current)}
                >
                  Try again
                </button>
              </div>
            )}
            <h1 className="visually-hidden">Sesame Jr. program editor</h1>
            <section
              className={`preview-section${editingFace ? " face-editing" : ""}`}
              aria-label="Preview and block settings"
            >
              <Robot
                progress={progress}
                robotStatus={robotStatus}
                facesOnRobot={faceControlsAvailable && robotStatus === "connected"}
                motionAvailable={!!motionAvailable}
              />
              {chosen && hasParameters && (
                <section
                  className={`inspector piece-inspector${editingFace ? " face-inspector" : ""}`}
                  style={editingFace ? undefined : inspectorPosition}
                  aria-label="Selected block settings"
                >
                  <div className="inspector-heading">
                    <strong>
                      {chosen.type === "face.set"
                        ? <><span className="face-title-long">Change this face</span><span className="face-title-short">Face</span></>
                        : chosen.type === "control.repeat"
                          ? "How many times?"
                          : "Change seconds"}
                    </strong>
                    {chosen.type === "face.set" && (
                      <button className="show-robot-face" disabled={!canSendFace} onClick={() => void showRobotFace()}>
                        {sendingFace ? "Sending…" : "Show on robot"}
                      </button>
                    )}
                    <button
                      className="close-settings"
                      aria-label="Close block settings"
                      onClick={closeBlockSettings}
                    >
                      <UIIcon name="close" />
                    </button>
                  </div>
                  <div
                    className={`parameter-options ${chosen.type === "face.set" ? "face-options" : ""}`}
                  >
                    {("duration" in chosen.params
                      ? chosen.type === "control.wait"
                        ? [1, 2, 3, 4, 5]
                        : durationOptions
                      : chosen.type === "control.repeat"
                        ? [2, 3, 4, 5]
                        : []
                    ).map((n) => (
                      <button
                        disabled={disabled}
                        key={n}
                        aria-pressed={
                          "duration" in chosen.params
                            ? chosen.params.duration === n
                            : chosen.type === "control.repeat" &&
                              chosen.params.count === n
                        }
                        onClick={() =>
                          changeBlock(
                            chosen.id,
                            (b) =>
                              ({
                                ...b,
                                params:
                                  b.type === "control.repeat"
                                    ? { count: n }
                                    : { duration: n },
                              }) as Block,
                          )
                        }
                      >
                        {n}
                        {chosen.type === "control.repeat" ? "×" : "s"}
                      </button>
                    ))}
                    {chosen.type === "face.set" &&
                      emotions.map((emotion) => (
                        <button
                          disabled={disabled || sendingFace}
                          className="emotion-option"
                          key={emotion}
                          aria-label={`Choose ${emotion} face`}
                          aria-pressed={chosen.params.emotion === emotion}
                          onClick={() =>
                            changeBlock(
                              chosen.id,
                              (b) => ({ ...b, params: { emotion } }) as Block,
                            )
                          }
                        >
                          <FacePicture emotion={emotion} />
                          <small>{emotion}</small>
                        </button>
                      ))}
                    {chosen.type === "face.set" && (
                      <p className={`robot-face-feedback ${currentFaceFeedback?.error ? "face-send-error" : ""}`}
                        role={currentFaceFeedback?.error ? "alert" : "status"} aria-live="polite">
                        {currentFaceFeedback?.message ?? (sendingFace ? "Sending face…" : robotStatus !== "connected" ? "Connect robot to send." : !faceControlsAvailable ? "No face control." : robotMoving ? "Robot is busy." : busy ? "Stop to send." : "Play sends face pieces too.")}
                      </p>
                    )}
                  </div>
                </section>
              )}
            </section>
            <section
              id="program-workspace"
              tabIndex={-1}
              className="program-section"
              aria-label="Program workspace"
            >
              <div className="program-toolbar">
                <div className="program-title">
                  <input
                    ref={programName}
                    aria-label="Program name"
                    dir="auto"
                    maxLength={80}
                    size={Math.max(8, Math.min(28, (program?.name.length ?? 8) + 1))}
                    value={program?.name ?? ""}
                    disabled={disabled || !program}
                    onChange={(e) => {
                      if (program) edit({ ...program, name: e.target.value });
                    }}
                    onBlur={() => {
                      if (program && !program.name.trim())
                        edit({ ...program, name: "My adventure" });
                    }}
                  />
                  {program && (
                    <button
                      className="rename-program"
                      disabled={disabled}
                      onClick={() => {
                        programName.current?.focus();
                        programName.current?.select();
                      }}
                    >
                      Rename
                    </button>
                  )}
                </div>
                <div className="run-controls">
                  {!!program?.blocks.length && (
                    <button
                      className="delete-all"
                      disabled={disabled || !!drag}
                      onClick={deleteAllBlocks}
                    >
                      <RemoveIcon />
                      Delete all
                    </button>
                  )}
                  <button
                    className="undo"
                    disabled={disabled || !history.length}
                    aria-label="Undo last change"
                    onClick={() => {
                      const p = history.at(-1)!;
                      setHistory((h) => h.slice(0, -1));
                      setProgram(p);
                      setPrograms((ps) => [
                        p,
                        ...ps.filter((x) => x.id !== p.id),
                      ]);
                      setSelected(undefined);
                      setInside(undefined);
                      void persist(p).catch((e) => setError(e.message));
                    }}
                  >
                    <UIIcon name="undo" />
                  </button>
                  <button
                    className={runActive ? "stop" : "play"}
                    aria-label={runActive ? "Stop program" : "Play"}
                    disabled={
                      runActive
                        ? !canStop
                        : disabled || !!validation?.issues.length ||
                          (!!motionAvailable && (robotMoving || !program?.blocks.length))
                    }
                    onClick={runActive ? requestStop : () => void play()}
                  >
                    <UIIcon name={runActive ? "stop" : "play"} />
                    {runActive ? "Stop" : "Play"}
                  </button>
                </div>
              </div>
              <div className={`workspace ${drag ? "is-dragging" : ""}`}>
                <div className="workspace-track">
                  <div className="start-block">
                    <PieceShape start />
                    <span>⚑</span><span>Start</span>
                  </div>
                  {renderSequence(program?.blocks ?? [])}
                </div>
              </div>
              {program && (
                <div className="workspace-footer">
                  {inside ? (
                    <span>Drop to repeat this block</span>
                  ) : program.blocks.length === 1 ? (
                    <span>Tap a block to edit</span>
                  ) : null}
                  <button
                    className="save-status"
                    aria-label={saveStatus}
                    onClick={() => void persist(program).catch((e) => setError(e.message))}
                  >
                    {saveStatus === "All changes saved" ? "✓ " : ""}
                    {saveStatus}
                  </button>
                </div>
              )}
              {!connected ||
              error ||
              progress.error ||
              validation?.issues.length ? (
                <div role="alert" className="notice">
                  {!connected
                    ? "Reconnecting to Sesame Jr. Editing and Play will return when connected."
                    : error || progress.error || validation?.issues[0].message}
                  <button
                    onClick={() => {
                      setError("");
                      setProgress((p) => ({ ...p, error: undefined }));
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}
            </section>
            <section
              className="palette"
              data-editing-face={editingFace || undefined}
              aria-label="Block palette"
            >
              <div className="palette-header">
                <strong className="palette-intent">Add pieces</strong>
                <div
                  className="category-tabs"
                  role="tablist"
                  aria-label="Block categories"
                >
                  {(
                    ["Movement", "Actions", "Faces", "Control"] as Category[]
                  ).map((c) => (
                    <button
                      role="tab"
                      aria-selected={category === c}
                      id={`category-${c}`}
                      aria-controls="block-palette-options"
                      tabIndex={category === c ? 0 : -1}
                      onKeyDown={(event) => {
                        const categories: Category[] = [
                          "Movement",
                          "Actions",
                          "Faces",
                          "Control",
                        ];
                        const index = categories.indexOf(c);
                        let next = index;
                        if (event.key === "ArrowRight") next = (index + 1) % 4;
                        else if (event.key === "ArrowLeft")
                          next = (index + 3) % 4;
                        else if (event.key === "Home") next = 0;
                        else if (event.key === "End") next = 3;
                        else return;
                        event.preventDefault();
                        setCategory(categories[next]);
                        document
                          .getElementById(`category-${categories[next]}`)
                          ?.focus();
                      }}
                      key={c}
                      className={`tab ${c.toLowerCase()}`}
                      onClick={() => setCategory(c)}
                    >
                      <span>
                        {c === "Movement"
                          ? "↗"
                          : c === "Actions"
                            ? "★"
                            : c === "Faces"
                              ? "☺"
                              : "↻"}
                      </span>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div
                className={`palette-blocks ${category === "Faces" ? "face-palette" : ""}`}
                id="block-palette-options"
                role="tabpanel"
                aria-labelledby={`category-${category}`}
              >
                {category === "Faces"
                  ? emotions.map((emotion) => {
                      const block: Block = {
                        ...createBlock("face.set"),
                        type: "face.set",
                        params: { emotion },
                      };
                      return (
                        <Tile
                          key={emotion}
                          palette
                          block={block}
                          disabled={paletteDisabled}
                        />
                      );
                    })
                  : (Object.keys(registry) as BlockType[])
                      .filter((t) => registry[t].category === category)
                      .map((t) => (
                        <Tile
                          key={t}
                          palette
                          block={createBlock(t)}
                          disabled={
                            paletteDisabled || (t === "control.repeat" && !!inside)
                          }
                        />
                      ))}
              </div>
            </section>
          </div>
          </main>
        </div>
        {gallery && (
          <div className="modal-backdrop">
            <section
              className="gallery modal"
              role="dialog"
              aria-modal="true"
              aria-label="My programs"
            >
              <div
                className="visually-hidden"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                {announcement}
              </div>
              {runActive && (
                <button
                  className="stop modal-stop"
                  disabled={!canStop}
                  aria-label="Stop running program"
                  onClick={requestStop}
                >
                  <UIIcon name="stop" /> Stop
                </button>
              )}
              {stopError && (
                <div role="alert" className="notice">
                  {stopError}
                </div>
              )}
              <div className="modal-heading">
                <div>
                  <h2>Little adventures</h2>
                </div>
                <button
                  onClick={() => setGallery(false)}
                  aria-label="Close programs"
                >
                  <UIIcon name="close" />
                </button>
              </div>
              <div className="gallery-toolbar">
                <button
                  className="new-program"
                  disabled={actionsDisabled}
                  onClick={() => createProgram()}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>{" "}
                  New program
                </button>
                <div className="gallery-views">
                  <button
                    aria-pressed={!showTrash}
                    onClick={() => setShowTrash(false)}
                  >
                    My programs
                  </button>
                  <button
                    aria-pressed={showTrash}
                    onClick={() => setShowTrash(true)}
                  >
                    Trash ({trash.length})
                  </button>
                </div>
              </div>
              {deletionNotice()}
              {galleryBusy && (
                <div role="status" className="loading-message">
                  Updating programs…
                </div>
              )}
              {galleryError && (
                <div className="notice" role="alert">
                  <span>{galleryError}</span>
                  <button
                    disabled={galleryBusy}
                    onClick={() => void runGalleryAction(retryAction.current)}
                  >
                    Try again
                  </button>
                </div>
              )}
              {(showTrash ? trash : programs).length === 0 && (
                <p className="gallery-empty">
                  {showTrash
                    ? "Trash is empty. Deleted programs will stay here until you restore them."
                    : "No programs yet. Choose New program to begin."}
                </p>
              )}
              <div className="gallery-grid">
                {(showTrash ? trash : programs).map((p) => (
                  <article key={p.id}>
                    <div className="thumbnail">
                      ⚑{" "}
                      {p.blocks.slice(0, 5).map((b) => (
                        <span
                          key={b.id}
                          className={registry[b.type].category.toLowerCase()}
                        >
                          {b.type.startsWith("action.") ? (
                            <ActionPicture type={b.type} />
                          ) : b.type === "face.set" ? (
                            <FacePicture emotion={b.params.emotion} />
                          ) : (
                            registry[b.type].icon
                          )}
                        </span>
                      ))}
                    </div>
                    <h3 dir="auto">{p.name}</h3>
                    <small>
                      {showTrash ? "Deleted " : ""}
                      {new Date(
                        showTrash
                          ? (p as TrashedProgram).deletedAt
                          : p.updatedAt,
                      ).toLocaleString()}
                    </small>
                    {showTrash ? (
                      <div>
                        <button
                          disabled={actionsDisabled}
                          className="gallery-open"
                          onClick={() => restoreProgram(p.id)}
                        >
                          Restore
                        </button>
                      </div>
                    ) : (
                      <div>
                        <button
                          disabled={actionsDisabled}
                          className="gallery-open"
                          onClick={() => open(p)}
                        >
                          Open
                        </button>
                        <GalleryMenu name={p.name} disabled={actionsDisabled}>
                          <button
                            disabled={actionsDisabled}
                            onClick={() =>
                              void runGalleryAction(async () => {
                                await api(`/api/programs/${p.id}/duplicate`, {
                                  method: "POST",
                                  body: "{}",
                                });
                                await refreshGallery();
                                setAnnouncement(`${p.name} duplicated.`);
                              })
                            }
                          >
                            Duplicate
                          </button>
                          <button
                            disabled={actionsDisabled}
                            onClick={() => deleteProgram(p)}
                          >
                            Delete
                          </button>
                        </GalleryMenu>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}
        {settings && (
          <div className="modal-backdrop">
            <section
              className="modal parent-info"
              role="dialog"
              aria-modal="true"
              aria-label="Parent information"
            >
              <div
                className="visually-hidden"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                {announcement}
              </div>
              {runActive && (
                <button
                  className="stop modal-stop"
                  disabled={!canStop}
                  aria-label="Stop running program"
                  onClick={requestStop}
                >
                  <UIIcon name="stop" /> Stop
                </button>
              )}
              {stopError && (
                <div role="alert" className="notice">
                  {stopError}
                </div>
              )}
              <div className="modal-heading">
                <h2>Parent information</h2>
                <button
                  onClick={() => setSettings(false)}
                  aria-label="Close parent information"
                >
                  <UIIcon name="close" />
                </button>
              </div>
              <p>
                <strong>
                  Simulator is ready. Robot face updates are available when connected.
                </strong>
              </p>
              <p>
                {motionAvailable
                  ? "Play uses the robot’s walks, turns, poses and faces. Move Left and Move Right are simulator-only. Stop ends the current robot sequence without starting a new pose."
                  : "Play sends face pieces to the robot when connected. Movement and actions stay in the simulator. Stop cancels further face updates; the last face stays on the OLED."}
              </p>
              <dl>
                <dt>Robot connection</dt>
                <dd>{robotStatusLabels[robotStatus]}</dd>
                {robotConnection && robotConnection !== "unavailable" && (
                  <>
                    <dt>Robot address</dt>
                    <dd>{robotConnection.hostname}</dd>
                  </>
                )}
                <dt>Movement duration</dt>
                <dd>Up to 3 seconds per movement block</dd>
                <dt>Storage</dt>
                <dd>
                  Saved on your Sesame Jr. server. Open the same address on
                  your other devices to share programs.
                </dd>
                <dt>Firmware calibration</dt>
                <dd>Not implemented · requires assembled hardware</dd>
              </dl>
              <p className="muted">
                These timings describe the simulator. They are not measurements
                of the robot’s animations.
              </p>
            </section>
          </div>
        )}
        {drag && !dragFromPalette && <RemoveDrop />}
        <DragOverlay dropAnimation={null}>
          {drag ? (
            <div
              ref={overlayRef}
              aria-hidden="true"
              className={`block drag-preview ${registry[drag.type].category.toLowerCase()}`}
            >
              <div className="magnetic-art">
                <PieceArtwork block={drag} />
                {drag.type === "control.repeat" && drag.children.length > 0 && (
                  <span className="repeat-drag-caption">
                    {drag.children.length} {drag.children.length === 1 ? "piece" : "pieces"} inside
                  </span>
                )}
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </div>
    </DndContext>
  );
}

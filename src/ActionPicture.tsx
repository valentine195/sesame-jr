import type { BlockType } from "../shared/model";

const extraPoses: Partial<Record<BlockType, { legs: string; cue?: string; tilt?: number; down?: number }>> = {
  "action.swim": { legs: "M21 30l-9 7h-6M43 27l9-6h7M24 33l-6 7M41 33l7 4", cue: "M5 46q5-4 10 0t10 0t10 0t10 0t10 0t10 0" },
  "action.point": { legs: "M22 30l-7 5v7M43 27h17M25 33v11h-7M40 33v11h7", cue: "m56 23 4 4-4 4" },
  "action.pushup": { legs: "M22 31l-8 10H8M43 31l9 10h6M26 34l-4 7M39 34l4 7", cue: "M6 45h54M64 18v16m-3-3 3 3 3-3", down: 5 },
  "action.cute": { legs: "M22 29l-8 4-4-6M43 30l7 4 4-6M25 33l-3 10h-6M41 33l2 10h7", cue: "M56 15c-6-4-1-10 3-5 4-5 9 1 3 5l-3 3Z", tilt: -10 },
  "action.freaky": { legs: "M22 29l-8-3-4 7M43 27l8-10 6 2M25 33l-3 10h-7M41 33l5 8h6", cue: "m59 5-4 6h5l-4 6", tilt: 13 },
  "action.worm": { legs: "M22 33l-11 7-5-2M43 32l9 7 7-4M25 34l-6 8M40 34l8 5", cue: "M7 48q7-5 14 0t14 0t14 0t14 0", down: 8, tilt: -8 },
  "action.shrug": { legs: "M22 28l-8 5-5-5M43 28l8 5 5-5M25 33v11h-7M40 33v11h7", cue: "M9 22v-7m-3 3 3-3 3 3M56 22v-7m-3 3 3-3 3 3" },
  "action.dead": { legs: "M21 36l-9 6h-5M45 36l9 6h5M24 41l-5 4M42 41l5 4", cue: "M8 48h50", down: 12 },
  "action.crab": { legs: "M22 28l-8-4-6 5 5 6M44 28l8-4 6 5-5 6M25 33l-5 11h-7M40 33l5 11h7", cue: "M9 13h10m-6-4-4 4 4 4M49 13h10m-4-4 4 4-4 4" },
};

// Small pose diagrams share Sesame's screen, antenna and four-legged silhouette.
// The surrounding block provides the visible label and accessible name.
export function ActionPicture({ type }: { type: BlockType }) {
  if (!type.startsWith("action.")) return null;
  const pose = extraPoses[type];
  return (
    <svg
      className="action-picture"
      data-action-picture={type}
      viewBox="0 0 72 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {type === "action.dance" && (
        <>
          <g transform="rotate(-12 33 26)">
            <path d="M23 29 16 35 12 31M42 29 48 33 53 27M25 33 23 43h-7M40 33 42 40h7" />
            <Body />
          </g>
          <path d="M56 17V7l9-2v10M56 10l9-2" />
          <ellipse
            cx="53.5"
            cy="18"
            rx="2.5"
            ry="2"
            fill="currentColor"
            stroke="none"
          />
          <ellipse
            cx="62.5"
            cy="16"
            rx="2.5"
            ry="2"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
      {type === "action.wave" && (
        <>
          <path d="M23 29 16 32 13 39M43 27 52 20 52 11M25 33v11h-7M40 33v11h7M57 11q5 4 0 9M61 7q9 8 0 17" />
          <Body />
        </>
      )}
      {type === "action.rest" && (
        <>
          <path d="m21 34-8 3 7 6M45 34l8 3-7 6M25 38l-4 5M41 38l4 5M9 46h48" />
          <g transform="translate(0 12)">
            <Body sleepy />
          </g>
        </>
      )}
      {type === "action.stand" && (
        <>
          <path d="M23 29 16 33v10h-5M43 29l7 4v10h5M25 33v11h-7M40 33v11h7M60 34V14m-5 5 5-5 5 5M9 47h49" />
          <Body />
        </>
      )}
      {type === "action.bow" && (
        <>
          <path d="m19 34-5 9H8M28 35l-3 9h-6M43 25l6 17h7M39 30l2 14h7M7 47h52" />
          <g transform="rotate(-26 43 27)">
            <Body />
          </g>
          <path d="M8 20v12m-4-4 4 4 4-4" />
        </>
      )}
      {type === "action.shake" && (
        <>
          <path d="M23 29 16 34l2 9M43 29l7 5-2 9M25 33l-2 11h-6M40 33l2 11h6M8 19l-4 6 4 6M60 19l4 6-4 6M12 16l-3-4M56 16l3-4" />
          <Body />
        </>
      )}
      {pose && (
        <>
          <path d={pose.legs} />
          <g transform={`translate(0 ${pose.down ?? 0}) rotate(${pose.tilt ?? 0} 33 26)`}>
            <Body sleepy={type === "action.dead"} />
          </g>
          {pose.cue && <path d={pose.cue} />}
        </>
      )}
    </svg>
  );
}

function Body({ sleepy = false }: { sleepy?: boolean }) {
  return (
    <>
      <path d="M33 12V7" />
      <circle cx="33" cy="5.5" r="1.5" fill="currentColor" stroke="none" />
      <rect x="19" y="12" width="28" height="22" rx="6" fill="#fffdf1" />
      <rect
        x="23"
        y="16"
        width="20"
        height="12"
        rx="3"
        fill="currentColor"
        stroke="none"
      />
      {sleepy ? (
        <path d="M27 22h3m6 0h3" stroke="#fffdf1" strokeWidth="2" />
      ) : (
        <g fill="#fffdf1" stroke="none">
          <circle cx="28" cy="21.5" r="1.5" />
          <circle cx="38" cy="21.5" r="1.5" />
        </g>
      )}
      <path d="M31 24q2 2 4 0" stroke="#fffdf1" strokeWidth="1.4" />
    </>
  );
}

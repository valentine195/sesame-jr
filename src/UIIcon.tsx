type IconName = "play" | "stop" | "undo" | "close" | "info";

/** Shared controls use the same geometry on every browser and platform. */
export function UIIcon({ name }: { name: IconName }) {
  return (
    <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {name === "play" && <path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none" />}
      {name === "stop" && <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" />}
      {name === "undo" && <path d="m9 14-5-5 5-5M4 9h9a7 7 0 0 1 0 14h-2" />}
      {name === "close" && <path d="m6 6 12 12M6 18 18 6" />}
      {name === "info" && <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>}
    </svg>
  );
}

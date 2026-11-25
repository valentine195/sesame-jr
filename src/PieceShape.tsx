type Connectors = { socket?: boolean; tab?: boolean; start?: boolean };

/** Neighboring pieces share a seam at the centerline of their connectors. */
export function PieceShape({ socket = true, tab = true, start = false }: Connectors) {
  const right = tab ? "V42C123 42 123 66 107 66" : "";
  const left = socket ? "V66C17 66 17 42 1 42" : "";
  const outline = start
    ? `M34 1H93Q107 1 107 15${right}V93Q107 107 93 107H34C15 107 1 93 1 74V34C1 15 15 1 34 1Z`
    : `M15 1H93Q107 1 107 15${right}V93Q107 107 93 107H15Q1 107 1 93${left}V15Q1 1 15 1Z`;
  return (
    <svg
      className="piece-shape"
      viewBox="0 0 120 108"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={outline} />
    </svg>
  );
}

/** The middle stretches with Repeat's contents while both connectors stay fixed. */
export function RepeatShape() {
  return (
    <div className="repeat-shape" aria-hidden="true">
      <svg viewBox="0 0 22 144" focusable="false">
        <path d="M22 1H15Q1 1 1 15V60C17 60 17 84 1 84V129Q1 143 15 143H22" />
      </svg>
      <span />
      <svg viewBox="0 0 34 144" focusable="false">
        <path d="M0 1H7Q21 1 21 15V60C37 60 37 84 21 84V129Q21 143 7 143H0" />
      </svg>
    </div>
  );
}

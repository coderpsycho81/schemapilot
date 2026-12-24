export interface RoutePoint {
  x: number;
  y: number;
  /** The side of the table that the line leaves from. */
  side: "left" | "right";
}

export type RouteEnd = "one" | "zeroOrOne" | "many";

const CORNER_RADIUS = 8;
const LOOP_WIDTH = 28;
const MIN_GAP = 32;
const CROW_FOOT_LENGTH = 12;
const MARK_DISTANCE = 8;
const MARK_HALF_HEIGHT = 6;
const RING_RADIUS = 4;

export function chooseSides(
  start: { left: number; right: number },
  end: { left: number; right: number },
): [RoutePoint["side"], RoutePoint["side"]] {
  if (end.left - start.right >= MIN_GAP) return ["right", "left"];
  if (start.left - end.right >= MIN_GAP) return ["left", "right"];
  return ["right", "right"];
}

/**
 * Draws a right-angled line with rounded corners, and reports where a label fits.
 * Lines with different offsets turn at different places, so they stay apart when they run in parallel.
 */
export function routeLine(
  start: RoutePoint,
  end: RoutePoint,
  offset = 0,
): { path: string; labelX: number; labelY: number } {
  let turnX = (start.x + end.x) / 2 + offset;
  if (start.side === end.side) {
    turnX =
      start.side === "right"
        ? Math.max(start.x, end.x) + LOOP_WIDTH + Math.abs(offset)
        : Math.min(start.x, end.x) - LOOP_WIDTH - Math.abs(offset);
  }

  const rise = end.y - start.y;
  const label = { labelX: turnX, labelY: start.y + rise / 2 };
  const radius = Math.min(
    CORNER_RADIUS,
    Math.abs(rise) / 2,
    Math.abs(turnX - start.x),
    Math.abs(end.x - turnX),
  );
  if (radius === 0) return { path: `M${start.x} ${start.y}H${turnX}V${end.y}H${end.x}`, ...label };

  const beforeTurn = turnX - Math.sign(turnX - start.x) * radius;
  const afterTurn = turnX + Math.sign(end.x - turnX) * radius;
  const vertical = Math.sign(rise) * radius;
  const path = [
    `M${start.x} ${start.y}H${beforeTurn}`,
    `Q${turnX} ${start.y} ${turnX} ${start.y + vertical}`,
    `V${end.y - vertical}`,
    `Q${turnX} ${end.y} ${afterTurn} ${end.y}H${end.x}`,
  ].join("");
  return { path, ...label };
}

/** Draws the crow's foot notation where a line meets a table. */
export function routeEnd({ x, y, side }: RoutePoint, end: RouteEnd): string {
  const direction = side === "right" ? 1 : -1;
  if (end === "many") {
    const tip = x + direction * CROW_FOOT_LENGTH;
    return `M${x} ${y - MARK_HALF_HEIGHT}L${tip} ${y}L${x} ${y + MARK_HALF_HEIGHT}`;
  }
  const markX = x + direction * MARK_DISTANCE;
  const bar = `M${markX} ${y - MARK_HALF_HEIGHT}v${MARK_HALF_HEIGHT * 2}`;
  if (end === "one") return bar;
  const ringX = markX + direction * RING_RADIUS;
  const diameter = direction * RING_RADIUS * 2;
  return `${bar}M${ringX} ${y}a${RING_RADIUS} ${RING_RADIUS} 0 1 0 ${diameter} 0a${RING_RADIUS} ${RING_RADIUS} 0 1 0 ${-diameter} 0`;
}

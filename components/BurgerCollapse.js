import { INGREDIENTS, supportHalfWidth } from "./BurgerArt";

const TILT_TIME = 0.55;
const FLOOR = 532;
const GRAVITY = 900;
const radians = (degrees) => degrees * Math.PI / 180;
const dimensions = (kind) => INGREDIENTS.find((item) => item.kind === kind);

function body(piece, vx, vy, angle, spin) {
  return { kind: piece.kind, x: piece.x, y: piece.bottom, vx, vy, angle, spin };
}

export function beginCollapse(stack, active, direction, splitIndex = 0) {
  const base = stack[splitIndex];
  const below = stack[splitIndex - 1];
  const supportX = below ? below.x : 320;
  const supportHalf = below ? supportHalfWidth(dimensions(below.kind)) : 145;
  const baseHalf = base ? supportHalfWidth(dimensions(base.kind)) : 0;
  const edge = base
    ? direction > 0 ? Math.min(supportX + supportHalf, base.x + baseHalf)
      : Math.max(supportX - supportHalf, base.x - baseHalf)
    : supportX;
  return {
    elapsed: 0,
    direction,
    splitIndex,
    pivotX: edge,
    pivotY: base?.bottom ?? 486,
    tilt: 0,
    loose: null,
    falling: active ? body(active, direction * 65, 20, 0, direction * 145) : null,
  };
}

function rotateAround(x, y, pivotX, pivotY, angle) {
  const a = radians(angle);
  const dx = x - pivotX;
  const dy = y - pivotY;
  return {
    x: pivotX + dx * Math.cos(a) - dy * Math.sin(a),
    y: pivotY + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

function bounds(piece) {
  const { width, height } = dimensions(piece.kind);
  const a = radians(piece.angle);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const corners = [[-width / 2, 0], [width / 2, 0], [-width / 2, -height], [width / 2, -height]];
  const xs = corners.map(([x, y]) => x * c - y * s);
  const ys = corners.map(([x, y]) => x * s + y * c);
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.max(...ys) };
}

function advanceBody(piece, dt, supports = [], direction = 1) {
  if (piece.restAngle != null) {
    piece.angle += (piece.restAngle - piece.angle) * (1 - Math.exp(-12 * dt));
    if (Math.abs(piece.restAngle - piece.angle) < 0.3) piece.angle = piece.restAngle;
    piece.x += piece.vx * dt;
    piece.vx *= Math.exp(-7 * dt);
    placeOnFloor(piece);
    return;
  }
  const previousBottom = piece.y + bounds(piece).bottom;
  piece.vy += GRAVITY * dt;
  piece.x += piece.vx * dt;
  piece.y += piece.vy * dt;
  piece.angle += piece.spin * dt;
  let box = bounds(piece);
  if (piece.x + box.left < 2) {
    piece.x = 2 - box.left;
    piece.vx = Math.abs(piece.vx) * 0.55;
  } else if (piece.x + box.right > 638) {
    piece.x = 638 - box.right;
    piece.vx = -Math.abs(piece.vx) * 0.55;
  }
  if (piece.vy > 0) {
    for (let i = supports.length - 1; i >= 0; i--) {
      const support = supports[i];
      const size = dimensions(support.kind);
      const surface = support.bottom - size.height + 3;
      const half = supportHalfWidth(size);
      if (previousBottom <= surface + 4 && piece.y + box.bottom >= surface &&
          piece.x + box.right > support.x - half && piece.x + box.left < support.x + half) {
        piece.y = surface - box.bottom;
        piece.vy = -Math.min(180, piece.vy * 0.3);
        piece.vx += direction * 55;
        piece.spin += direction * 45;
        break;
      }
    }
  }
  if (piece.y + box.bottom >= FLOOR) {
    piece.y = FLOOR - box.bottom;
    if (piece.vy > 65) {
      piece.vy = -piece.vy * 0.38;
    } else {
      piece.vy = 0;
      piece.restAngle = Math.round(piece.angle / 180) * 180;
    }
    piece.vx *= Math.pow(0.12, dt);
    piece.spin *= Math.pow(0.035, dt);
  }
}

function placeOnFloor(piece) {
  const box = bounds(piece);
  piece.x = Math.max(2 - box.left, Math.min(638 - box.right, piece.x));
  piece.y = FLOOR - box.bottom;
}

function finishCollapse(collapse) {
  const pieces = [...(collapse.loose || []), ...(collapse.falling ? [collapse.falling] : [])];
  for (const piece of pieces) {
    piece.angle = piece.restAngle ?? Math.round(piece.angle / 180) * 180;
    piece.restAngle = piece.angle;
    piece.vx = 0;
    piece.vy = 0;
    piece.spin = 0;
    placeOnFloor(piece);
  }
}

export function advanceCollapse(collapse, stack, dt) {
  collapse.elapsed += dt;
  if (collapse.falling) advanceBody(collapse.falling, dt);
  if (collapse.elapsed < TILT_TIME) {
    const progress = collapse.elapsed / TILT_TIME;
    collapse.tilt = collapse.direction * 58 * (1 - Math.pow(1 - progress, 2));
    return;
  }
  if (!collapse.loose) {
    collapse.tilt = collapse.direction * 58;
    collapse.loose = stack.slice(collapse.splitIndex).map((piece, index) => {
      const pos = rotateAround(piece.x, piece.bottom, collapse.pivotX, collapse.pivotY, collapse.tilt);
      const height = Math.max(0, collapse.pivotY - piece.bottom);
      const result = body(piece, collapse.direction * (65 + height * 1.5 + index * 13),
        -35 - index * 20, collapse.tilt, collapse.direction * (100 + index * 38));
      result.x = pos.x;
      result.y = pos.y;
      return result;
    });
  }
  const supports = stack.slice(0, collapse.splitIndex);
  collapse.loose.forEach((piece) => advanceBody(piece, dt, supports, collapse.direction));
  if (collapse.elapsed >= 2.6) finishCollapse(collapse);
}

export function collapseSnapshot(collapse) {
  if (!collapse) return null;
  return {
    ...collapse,
    falling: collapse.falling ? { ...collapse.falling } : null,
    loose: collapse.loose ? collapse.loose.map((piece) => ({ ...piece })) : null,
  };
}

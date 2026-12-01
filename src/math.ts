export function sign(x: number): number {
  if (x > 0) return 1;
  if (x < 0) return -1;
  return 0;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function wrapAngle360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function wrapCoord(val: number, max: number): number {
  return ((val % max) + max) % max;
}

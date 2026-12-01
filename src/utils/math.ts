import type { Vec2 } from '../types';

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const TWO_PI = Math.PI * 2;

export function degToRad(degrees: number): number {
  return degrees * DEG_TO_RAD;
}

export function radToDeg(radians: number): number {
  return radians * RAD_TO_DEG;
}

/**
 * Clamp a scalar value to the inclusive range [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Cap a signed value so its magnitude does not exceed `maxMagnitude`.
 */
export function capMagnitude(value: number, maxMagnitude: number): number {
  const limit = Math.abs(maxMagnitude);
  if (Math.abs(value) > limit) {
    return Math.sign(value) * limit;
  }
  return value;
}

/**
 * Normalize an angle in degrees to the half-open interval [0, 360).
 */
export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/**
 * Return the angle in radians in [0, 2π) for vector (x, y).
 */
export function getAngle(y: number, x: number): number {
  const angle = Math.atan2(y, x);
  return angle >= 0 ? angle : angle + TWO_PI;
}

/**
 * Wrap a coordinate into the half-open interval [0, max).
 */
export function wrap(value: number, max: number): number {
  if (max <= 0) return 0;
  return ((value % max) + max) % max;
}

/**
 * Return the squared Euclidean distance between two points.
 */
export function distanceSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/**
 * Safely remove the first occurrence of `item` from `list`, returning true if removed.
 */
export function removeItem<T>(list: T[], item: T): boolean {
  const index = list.indexOf(item);
  if (index === -1) return false;
  list.splice(index, 1);
  return true;
}

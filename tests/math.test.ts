import { describe, expect, it } from 'vitest';
import {
  capMagnitude,
  clamp,
  degToRad,
  distanceSq,
  getAngle,
  normalizeAngle,
  radToDeg,
  removeItem,
  wrap,
} from '../src/utils/math';

describe('math utilities', () => {
  it('caps magnitude without clobbering values inside bounds', () => {
    expect(capMagnitude(5, 10)).toBe(5);
    expect(capMagnitude(-4, 10)).toBe(-4);
    expect(capMagnitude(15, 10)).toBe(10);
    expect(capMagnitude(-25, 10)).toBe(-10);
    expect(capMagnitude(0, 10)).toBe(0);
  });

  it('clamps values to [min, max]', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(12, 0, 10)).toBe(10);
  });

  it('normalizes positive and negative angles into [0, 360)', () => {
    expect(normalizeAngle(0)).toBe(0);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(450)).toBe(90);
    expect(normalizeAngle(-10)).toBe(350);
    expect(normalizeAngle(-730)).toBe(350);
  });

  it('converts between degrees and radians', () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI);
    expect(radToDeg(Math.PI / 2)).toBeCloseTo(90);
  });

  it('computes angles in [0, 2π)', () => {
    expect(getAngle(0, 1)).toBeCloseTo(0);
    expect(getAngle(1, 0)).toBeCloseTo(Math.PI / 2);
    expect(getAngle(-1, 0)).toBeCloseTo((3 * Math.PI) / 2);
  });

  it('wraps coordinates cleanly into [0, max)', () => {
    expect(wrap(10, 100)).toBe(10);
    expect(wrap(105, 100)).toBe(5);
    expect(wrap(-5, 100)).toBe(95);
    expect(wrap(-205, 100)).toBe(95);
  });

  it('computes squared distance accurately', () => {
    expect(distanceSq({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(25);
  });

  it('removeItem does not remove last element when target is absent', () => {
    const list = ['a', 'b', 'c'];
    expect(removeItem(list, 'missing')).toBe(false);
    expect(list).toEqual(['a', 'b', 'c']);

    expect(removeItem(list, 'b')).toBe(true);
    expect(list).toEqual(['a', 'c']);
  });
});

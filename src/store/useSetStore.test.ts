import { describe, expect, it } from 'vitest';
import { swapPadContents } from './useSetStore';
import type { PadAssignment } from '../types';

function makePad(id: string, overrides: Partial<PadAssignment> = {}): PadAssignment {
  return { id, libraryId: `lib-${id}`, label: `Label ${id}`, ...overrides };
}

describe('swapPadContents', () => {
  it('trades two pads\' content while each slot keeps its own id', () => {
    const pads = [makePad('a'), makePad('b'), makePad('c')];
    const next = swapPadContents(pads, 'a', 'c');

    expect(next[0]).toEqual({ id: 'a', libraryId: 'lib-c', label: 'Label c' });
    expect(next[2]).toEqual({ id: 'c', libraryId: 'lib-a', label: 'Label a' });
    // untouched pad keeps its identity entirely
    expect(next[1]).toEqual(pads[1]);
  });

  it('does not reorder the array - only the two slots swap content', () => {
    const pads = [makePad('a'), makePad('b'), makePad('c'), makePad('d')];
    const next = swapPadContents(pads, 'b', 'd');
    expect(next.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('is a no-op (same array reference) when swapping a pad with itself', () => {
    const pads = [makePad('a'), makePad('b')];
    expect(swapPadContents(pads, 'a', 'a')).toBe(pads);
  });

  it('is a no-op (same array reference) when either id is not found', () => {
    const pads = [makePad('a'), makePad('b')];
    expect(swapPadContents(pads, 'a', 'missing')).toBe(pads);
    expect(swapPadContents(pads, 'missing', 'b')).toBe(pads);
  });

  it('swapping an empty pad with an assigned one moves the assignment, not just a copy', () => {
    const empty = { id: 'a', libraryId: null };
    const assigned = makePad('b');
    const next = swapPadContents([empty, assigned], 'a', 'b');
    expect(next[0]).toEqual({ id: 'a', libraryId: 'lib-b', label: 'Label b' });
    expect(next[1]).toEqual({ id: 'b', libraryId: null });
  });
});

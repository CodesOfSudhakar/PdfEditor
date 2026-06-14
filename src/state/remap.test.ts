import { describe, it, expect } from 'vitest';
import { remapByOrder } from './remap';

describe('remapByOrder', () => {
  it('moves items to their page’s new position', () => {
    const items = [
      { id: 'a', pageIndex: 0 },
      { id: 'b', pageIndex: 2 },
    ];
    // new order: old page 2 first, then 0, then 1
    const out = remapByOrder(items, [2, 0, 1]);
    expect(out).toEqual([
      { id: 'a', pageIndex: 1 }, // old 0 -> new pos 1
      { id: 'b', pageIndex: 0 }, // old 2 -> new pos 0
    ]);
  });

  it('drops items whose page was removed from the order', () => {
    const items = [
      { id: 'a', pageIndex: 0 },
      { id: 'b', pageIndex: 1 },
    ];
    const out = remapByOrder(items, [0]); // page 1 dropped
    expect(out).toEqual([{ id: 'a', pageIndex: 0 }]);
  });

  it('preserves extra item fields', () => {
    const items = [{ id: 'x', pageIndex: 1, text: 'hi', size: 14 }];
    const out = remapByOrder(items, [1, 0]);
    expect(out[0]).toEqual({ id: 'x', pageIndex: 0, text: 'hi', size: 14 });
  });

  it('returns empty for empty input', () => {
    expect(remapByOrder([], [0, 1, 2])).toEqual([]);
  });
});

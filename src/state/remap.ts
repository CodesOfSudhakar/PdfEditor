/**
 * After pages are reordered, anything pinned to a page index (highlights,
 * bookmarks, text boxes) must follow its page to the new position. `order[newPos]`
 * holds the old index that now lives at `newPos`. Items on pages that were dropped
 * are removed.
 */
export function remapByOrder<T extends { pageIndex: number }>(items: T[], order: number[]): T[] {
  const oldToNew = new Map<number, number>();
  order.forEach((oldIdx, newPos) => oldToNew.set(oldIdx, newPos));
  return items
    .filter((it) => oldToNew.has(it.pageIndex))
    .map((it) => ({ ...it, pageIndex: oldToNew.get(it.pageIndex)! }));
}

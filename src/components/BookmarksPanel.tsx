import type { Bookmark } from '../types';
import { IconTrash } from './icons';

interface Props {
  bookmarks: Bookmark[];
  onJump: (pageIndex: number) => void;
  onDelete: (id: string) => void;
}

export default function BookmarksPanel({ bookmarks, onJump, onDelete }: Props) {
  return (
    <div className="panel">
      <div className="panel-head">Bookmarks</div>
      <div className="panel-body">
        {bookmarks.length === 0 ? (
          <div className="panel-empty">
            No bookmarks yet.
            <br />
            Use the bookmark button to mark the page you are viewing.
          </div>
        ) : (
          bookmarks
            .slice()
            .sort((a, b) => a.pageIndex - b.pageIndex)
            .map((bm) => (
              <div key={bm.id} className="bm-row" onClick={() => onJump(bm.pageIndex)}>
                <div className="bm-badge">{bm.pageIndex + 1}</div>
                <div className="bm-label">{bm.label}</div>
                <button
                  className="bm-del"
                  title="Remove bookmark"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(bm.id);
                  }}
                >
                  <IconTrash style={{ width: 16, height: 16 }} />
                </button>
              </div>
            ))
        )}
      </div>
    </div>
  );
}

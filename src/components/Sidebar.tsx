import type { PanelId } from '../types';
import type { EditMode } from './Page';
import {
  IconOpen,
  IconSave,
  IconSaveAs,
  IconPages,
  IconMerge,
  IconSplit,
  IconBookmark,
  IconBookmarkAdd,
  IconText,
  IconCompress,
} from './icons';

interface Props {
  hasDoc: boolean;
  activePanel: PanelId;
  mode: EditMode;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onMerge: () => void;
  onSplit: () => void;
  onCompress: () => void;
  onToggleText: () => void;
  onAddBookmark: () => void;
  onTogglePanel: (p: Exclude<PanelId, null>) => void;
}

export default function Sidebar({
  hasDoc,
  activePanel,
  mode,
  onOpen,
  onSave,
  onSaveAs,
  onMerge,
  onSplit,
  onCompress,
  onToggleText,
  onAddBookmark,
  onTogglePanel,
}: Props) {
  return (
    <div className="sidebar">
      <div className="sidebar-brand">P</div>

      <button className="side-btn" data-tip="Open PDF" onClick={onOpen}>
        <IconOpen />
      </button>
      <button className="side-btn" data-tip="Save (overwrite original)" onClick={onSave} disabled={!hasDoc}>
        <IconSave />
      </button>
      <button className="side-btn" data-tip="Save As…" onClick={onSaveAs} disabled={!hasDoc}>
        <IconSaveAs />
      </button>

      <button
        className={'side-btn' + (activePanel === 'pages' ? ' active' : '')}
        data-tip="Pages & reorder"
        onClick={() => onTogglePanel('pages')}
        disabled={!hasDoc}
      >
        <IconPages />
      </button>

      <button className="side-btn" data-tip="Merge PDFs" onClick={onMerge} disabled={!hasDoc}>
        <IconMerge />
      </button>
      <button className="side-btn" data-tip="Split / extract" onClick={onSplit} disabled={!hasDoc}>
        <IconSplit />
      </button>
      <button className="side-btn" data-tip="Compress file" onClick={onCompress} disabled={!hasDoc}>
        <IconCompress />
      </button>

      <button
        className={'side-btn' + (mode === 'text' ? ' active' : '')}
        data-tip="Add text"
        onClick={onToggleText}
        disabled={!hasDoc}
      >
        <IconText />
      </button>

      <button
        className="side-btn"
        data-tip="Bookmark current page"
        onClick={onAddBookmark}
        disabled={!hasDoc}
      >
        <IconBookmarkAdd />
      </button>
      <button
        className={'side-btn' + (activePanel === 'bookmarks' ? ' active' : '')}
        data-tip="Bookmarks"
        onClick={() => onTogglePanel('bookmarks')}
        disabled={!hasDoc}
      >
        <IconBookmark />
      </button>

      <div className="sidebar-spacer" />
    </div>
  );
}

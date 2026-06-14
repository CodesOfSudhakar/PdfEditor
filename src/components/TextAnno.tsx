import { useEffect, useRef } from 'react';
import type { TextItem } from '../types';

interface Props {
  item: TextItem;
  scale: number;
  editing: boolean;
  onEdit: (id: string) => void;
  onChange: (id: string, text: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onDelete: (id: string) => void;
}

/** A single draggable / editable text box overlaid on a page. */
export default function TextAnno({
  item,
  scale,
  editing,
  onEdit,
  onChange,
  onMove,
  onDelete,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  // set initial text once so the caret is never reset while typing
  useEffect(() => {
    if (boxRef.current && boxRef.current.textContent !== item.text) {
      boxRef.current.textContent = item.text;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // focus when this box becomes the editing target
  useEffect(() => {
    if (editing && boxRef.current) {
      boxRef.current.focus();
      // place caret at end
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(boxRef.current);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [editing]);

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: item.x, oy: item.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = (e.clientX - drag.current.sx) / scale;
    const dy = (e.clientY - drag.current.sy) / scale;
    onMove(item.id, drag.current.ox + dx, drag.current.oy + dy);
  };
  const endDrag = (e: React.PointerEvent) => {
    if (drag.current) {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      drag.current = null;
    }
  };

  return (
    <div
      className={'text-anno' + (editing ? ' editing' : '')}
      style={{ left: item.x * scale, top: item.y * scale }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        className="grip"
        title="Drag to move"
        onPointerDown={startDrag}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
      />
      <div
        ref={boxRef}
        className="text-box"
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        style={{
          fontSize: item.size * scale,
          fontFamily: item.fontFamily ?? "'Segoe UI', system-ui, sans-serif",
          fontWeight: item.bold ? 700 : 400,
          fontStyle: item.italic ? 'italic' : 'normal',
          color: item.color ?? 'var(--slate)',
          textAlign: item.align ?? 'left',
        }}
        onMouseDown={() => onEdit(item.id)}
        onInput={(e) => onChange(item.id, e.currentTarget.textContent ?? '')}
        onBlur={(e) => {
          // keep the box if focus moved into the formatting toolbar
          const next = e.relatedTarget as HTMLElement | null;
          if (next && next.closest && next.closest('.text-toolbar')) return;
          const txt = e.currentTarget.textContent ?? '';
          if (txt.trim().length === 0) onDelete(item.id);
        }}
      />
      <button
        className="anno-del"
        title="Delete text"
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDelete(item.id);
        }}
      >
        ×
      </button>
    </div>
  );
}

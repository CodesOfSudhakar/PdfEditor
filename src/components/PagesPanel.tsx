import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface Props {
  doc: PDFDocumentProxy | null;
  /** bump this to force thumbnails + order to rebuild after a document change */
  version: number;
  onReorder: (order: number[]) => void;
  onJump: (pageIndex: number) => void;
}

function Thumb({ doc, pageIndex }: { doc: PDFDocumentProxy; pageIndex: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(pageIndex + 1);
      if (cancelled) return;
      const viewport = page.getViewport({ scale: 0.32 });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d')!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pageIndex]);

  return <canvas ref={canvasRef} />;
}

export default function PagesPanel({ doc, version, onReorder, onJump }: Props) {
  const [order, setOrder] = useState<number[]>([]);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  useEffect(() => {
    if (doc) setOrder(Array.from({ length: doc.numPages }, (_, i) => i));
  }, [doc, version]);

  const changed =
    order.length > 0 && order.some((p, i) => p !== i);

  const handleDrop = (pos: number) => {
    if (dragFrom === null || dragFrom === pos) {
      setDragFrom(null);
      setDragOver(null);
      return;
    }
    const next = order.slice();
    const [moved] = next.splice(dragFrom, 1);
    next.splice(pos, 0, moved);
    setOrder(next);
    setDragFrom(null);
    setDragOver(null);
  };

  if (!doc) return null;

  return (
    <div className="panel">
      <div className="panel-head">Pages</div>
      <div className="panel-body">
        {order.map((pageIndex, pos) => (
          <div
            key={pageIndex}
            className={
              'thumb' +
              (dragFrom === pos ? ' dragging' : '') +
              (dragOver === pos && dragFrom !== pos ? ' drop-target' : '')
            }
            draggable
            onDragStart={() => setDragFrom(pos)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(pos);
            }}
            onDrop={() => handleDrop(pos)}
            onDragEnd={() => {
              setDragFrom(null);
              setDragOver(null);
            }}
            onDoubleClick={() => onJump(pageIndex)}
            title="Drag to reorder · double-click to go to page"
          >
            <Thumb doc={doc} pageIndex={pageIndex} />
            <div className="thumb-num">{pos + 1}</div>
          </div>
        ))}
      </div>
      {changed && (
        <div className="dialog-actions" style={{ borderTop: '1px solid var(--neutral-200)' }}>
          <button
            className="btn btn-cancel"
            onClick={() => setOrder(Array.from({ length: doc.numPages }, (_, i) => i))}
          >
            Reset
          </button>
          <button className="btn btn-ok" onClick={() => onReorder(order)}>
            Apply order
          </button>
        </div>
      )}
    </div>
  );
}

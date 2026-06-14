import { forwardRef } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import Page, { EditMode, EditExistingPayload } from './Page';
import type { Highlight, Rect, TextItem } from '../types';
import { IconPlus, IconMinus, IconFit } from './icons';

interface Props {
  doc: PDFDocumentProxy | null;
  numPages: number;
  scale: number;
  currentPage: number;
  mode: EditMode;
  highlightsByPage: Map<number, Highlight[]>;
  textByPage: Map<number, TextItem[]>;
  editingTextId: string | null;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  registerRef: (pageIndex: number, el: HTMLDivElement | null) => void;
  onAddHighlight: (pageIndex: number, rects: Rect[]) => void;
  onAddText: (pageIndex: number, x: number, y: number) => void;
  onEditExisting: (pageIndex: number, payload: EditExistingPayload) => void;
  onEditText: (id: string) => void;
  onChangeText: (id: string, text: string) => void;
  onMoveText: (id: string, x: number, y: number) => void;
  onDeleteText: (id: string) => void;
}

const Viewer = forwardRef<HTMLDivElement, Props>(function Viewer(props, scrollRef) {
  const {
    doc,
    numPages,
    scale,
    currentPage,
    mode,
    highlightsByPage,
    textByPage,
    editingTextId,
    onZoomIn,
    onZoomOut,
    onZoomReset,
    registerRef,
    onAddHighlight,
    onAddText,
    onEditExisting,
    onEditText,
    onChangeText,
    onMoveText,
    onDeleteText,
  } = props;

  return (
    <div className="viewer-shell">
      <div className="viewer" ref={scrollRef}>
        {doc &&
          Array.from({ length: numPages }, (_, i) => (
            <Page
              key={i}
              doc={doc}
              pageIndex={i}
              scale={scale}
              mode={mode}
              highlights={highlightsByPage.get(i) ?? []}
              textItems={textByPage.get(i) ?? []}
              editingTextId={editingTextId}
              registerRef={registerRef}
              onAddHighlight={onAddHighlight}
              onAddText={onAddText}
              onEditExisting={onEditExisting}
              onEditText={onEditText}
              onChangeText={onChangeText}
              onMoveText={onMoveText}
              onDeleteText={onDeleteText}
            />
          ))}
      </div>

      {doc && (
        <div className="zoombar">
          <button onClick={onZoomOut} title="Zoom out">
            <IconMinus />
          </button>
          <button className="zoom-val" onClick={onZoomReset} title="Reset zoom">
            {Math.round(scale * 100)}%
          </button>
          <button onClick={onZoomIn} title="Zoom in">
            <IconPlus />
          </button>
          <div className="sep" />
          <button onClick={onZoomReset} title="Fit width">
            <IconFit />
          </button>
          <span className="zoom-val">
            {currentPage + 1} / {numPages}
          </span>
        </div>
      )}
    </div>
  );
});

export default Viewer;

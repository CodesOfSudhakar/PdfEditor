import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import Sidebar from './components/Sidebar';
import Viewer from './components/Viewer';
import type { EditMode, EditExistingPayload } from './components/Page';
import BookmarksPanel from './components/BookmarksPanel';
import PagesPanel from './components/PagesPanel';
import Dialog from './components/Dialog';
import TextToolbar from './components/TextToolbar';
import { IconHighlight, IconText, IconUndo, IconRedo, IconClose } from './components/icons';
import {
  loadPdfDocument,
  mergePdfs,
  reorderPages,
  extractPages,
  exportPdf,
  compressToTarget,
} from './pdf/pdfEngine';
import { compressionTargetsMb } from './pdf/pdfOps';
import { remapByOrder } from './state/remap';
import type { Bookmark, Highlight, LoadedFile, PanelId, Rect, TextItem } from './types';

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.2;

type DialogState =
  | null
  | { type: 'bookmark'; value: string }
  | { type: 'split'; from: string; to: string }
  | { type: 'compress'; targetMb: number; options: number[] }
  | { type: 'confirm'; title: string; message: string; onOk: () => void }
  | { type: 'alert'; title: string; message: string };

const uid = () => Math.random().toString(36).slice(2, 10);
const MB = 1024 * 1024;
const fmtSize = (bytes: number) =>
  bytes >= MB ? `${(bytes / MB).toFixed(2)} MB` : `${Math.round(bytes / 1024)} KB`;

export default function App() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [docVersion, setDocVersion] = useState(0);

  const [scale, setScale] = useState(1.2);
  const [currentPage, setCurrentPage] = useState(0);

  const [mode, setMode] = useState<EditMode>('none');
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [textItems, setTextItems] = useState<TextItem[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  // undo/redo history: snapshots of the editable annotation state
  type Snap = { highlights: Highlight[]; textItems: TextItem[]; bookmarks: Bookmark[] };
  const [past, setPast] = useState<Snap[]>([]);
  const [future, setFuture] = useState<Snap[]>([]);
  const stateRef = useRef<Snap>({ highlights, textItems, bookmarks });

  const [activePanel, setActivePanel] = useState<PanelId>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  // keep a live mirror of the annotation state so pushHistory captures the latest
  useEffect(() => {
    stateRef.current = { highlights, textItems, bookmarks };
  }, [highlights, textItems, bookmarks]);

  const applySnap = useCallback((snap: Snap) => {
    setHighlights(snap.highlights);
    setTextItems(snap.textItems);
    setBookmarks(snap.bookmarks);
    setEditingTextId(null);
  }, []);

  /** Snapshot current annotation state before a discrete edit, so it can be undone. */
  const pushHistory = useCallback(() => {
    setPast((p) => [...p.slice(-49), stateRef.current]);
    setFuture([]); // a fresh edit invalidates the redo stack
  }, []);

  const undo = useCallback(() => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture([...future, stateRef.current]);
    applySnap(prev);
  }, [past, future, applySnap]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[future.length - 1];
    setFuture(future.slice(0, -1));
    setPast([...past, stateRef.current]);
    applySnap(next);
  }, [past, future, applySnap]);

  const registerRef = useCallback((pageIndex: number, el: HTMLDivElement | null) => {
    if (el) pageRefs.current.set(pageIndex, el);
    else pageRefs.current.delete(pageIndex);
  }, []);

  // ---- loading ----
  const loadBytes = useCallback(async (bytes: Uint8Array, name: string, path: string) => {
    const pdf = await loadPdfDocument(bytes);
    setFile({ name, path, data: bytes });
    setDoc(pdf);
    setNumPages(pdf.numPages);
    setDocVersion((v) => v + 1);
    setCurrentPage(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, []);

  /** Replace the working document after a structural edit, keeping name + path. */
  const replaceBytes = useCallback(
    async (bytes: Uint8Array) => {
      const pdf = await loadPdfDocument(bytes);
      setFile((f) => (f ? { ...f, data: bytes } : { name: 'document.pdf', path: '', data: bytes }));
      setDoc(pdf);
      setNumPages(pdf.numPages);
      setDocVersion((v) => v + 1);
    },
    [],
  );

  const handleOpen = useCallback(async () => {
    const res = await window.api.openPdf();
    if (!res) return;
    setHighlights([]);
    setTextItems([]);
    setEditingTextId(null);
    setMode('none');
    setBookmarks([]);
    setPast([]);
    setFuture([]);
    setActivePanel(null);
    await loadBytes(res.data, res.name, res.path);
    showToast(`Opened ${res.name}`);
  }, [loadBytes, showToast]);

  // ---- save ----
  /** Save As — always writes a new file chosen by the user. */
  const handleSaveAs = useCallback(async () => {
    if (!file) return;
    const out = await exportPdf(file.data, highlights, textItems);
    const base = file.name.replace(/\.pdf$/i, '');
    const saved = await window.api.savePdf(`${base}-edited.pdf`, out);
    if (saved) showToast('Saved as new file');
  }, [file, highlights, textItems, showToast]);

  /** Save — overwrites the original file, after a confirmation warning. */
  const handleSave = useCallback(() => {
    if (!file) return;
    if (!file.path) {
      // no known path (e.g. a freshly merged doc) → fall back to Save As
      handleSaveAs();
      return;
    }
    setDialog({
      type: 'confirm',
      title: 'Save to original file?',
      message: `This will apply your changes to the existing file:\n\n${file.name}\n\nThe original will be overwritten. To keep it and write a new file instead, use “Save As”.`,
      onOk: async () => {
        const out = await exportPdf(file.data, highlights, textItems);
        const ok = await window.api.overwritePdf(file.path, out);
        setDialog(null);
        if (ok) showToast('Saved to original file');
      },
    });
  }, [file, highlights, textItems, handleSaveAs, showToast]);

  // ---- merge ----
  const handleMerge = useCallback(async () => {
    if (!file) return;
    const others = await window.api.openPdfMultiple();
    if (others.length === 0) return;
    const merged = await mergePdfs([file.data, ...others.map((o) => o.data)]);
    await replaceBytes(merged);
    showToast(`Merged ${others.length} file(s)`);
  }, [file, replaceBytes, showToast]);

  // ---- split / extract ----
  const handleSplit = useCallback(() => {
    if (!file) return;
    setDialog({ type: 'split', from: '1', to: String(numPages) });
  }, [file, numPages]);

  const confirmSplit = useCallback(
    async (from: number, to: number) => {
      if (!file) return;
      const lo = Math.max(1, Math.min(from, to));
      const hi = Math.min(numPages, Math.max(from, to));
      const indices: number[] = [];
      for (let i = lo - 1; i <= hi - 1; i++) indices.push(i);
      const out = await extractPages(file.data, indices);
      const base = file.name.replace(/\.pdf$/i, '');
      const saved = await window.api.savePdf(`${base}-pages-${lo}-${hi}.pdf`, out);
      setDialog(null);
      if (saved) showToast(`Extracted pages ${lo}–${hi}`);
    },
    [file, numPages, showToast],
  );

  // ---- compress ----
  const handleCompress = useCallback(() => {
    if (!file) return;
    // offer only thresholds smaller than the current size
    const options = compressionTargetsMb(file.data.length);
    if (options.length === 0) {
      setDialog({
        type: 'alert',
        title: 'Already small',
        message: `This file is ${fmtSize(file.data.length)} — already under 1 MB. Nothing to compress.`,
      });
      return;
    }
    setDialog({ type: 'compress', targetMb: options[0], options });
  }, [file]);

  const confirmCompress = useCallback(
    async (targetMb: number) => {
      if (!file) return;
      setDialog(null);
      setBusy(`Compressing to under ${targetMb} MB…`);
      try {
        const result = await compressToTarget(file.data, targetMb * MB);
        const base = file.name.replace(/\.pdf$/i, '');
        const saved = await window.api.savePdf(`${base}-compressed.pdf`, result.data);
        if (saved) {
          showToast(
            result.reached
              ? `Compressed to ${fmtSize(result.size)}`
              : `Smallest achievable was ${fmtSize(result.size)} (target not fully met)`,
          );
        }
      } catch {
        setDialog({ type: 'alert', title: 'Compression failed', message: 'Could not compress this file.' });
      } finally {
        setBusy(null);
      }
    },
    [file, showToast],
  );

  // ---- reorder ----
  const handleReorder = useCallback(
    (order: number[]) => {
      if (!file) return;
      setDialog({
        type: 'confirm',
        title: 'Apply new page order?',
        message: 'The document pages will be rearranged to match the order shown in the panel.',
        onOk: async () => {
          const out = await reorderPages(file.data, order);
          // remap anything pinned to a page index to its page's new position
          setHighlights((hs) => remapByOrder(hs, order));
          setBookmarks((bs) => remapByOrder(bs, order));
          setTextItems((ts) => remapByOrder(ts, order));
          await replaceBytes(out);
          setDialog(null);
          showToast('Page order updated');
        },
      });
    },
    [file, replaceBytes, showToast],
  );

  // ---- bookmarks ----
  const handleAddBookmark = useCallback(() => {
    if (!file) return;
    setDialog({ type: 'bookmark', value: `Page ${currentPage + 1}` });
  }, [file, currentPage]);

  const confirmBookmark = useCallback(
    (label: string) => {
      pushHistory();
      setBookmarks((bs) => [
        ...bs,
        { id: uid(), pageIndex: currentPage, label: label.trim() || `Page ${currentPage + 1}` },
      ]);
      setDialog(null);
      setActivePanel('bookmarks');
      showToast(`Bookmarked page ${currentPage + 1}`);
    },
    [currentPage, showToast],
  );

  const jumpToPage = useCallback((pageIndex: number) => {
    const el = pageRefs.current.get(pageIndex);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // ---- highlights ----
  const addHighlight = useCallback(
    (pageIndex: number, rects: Rect[]) => {
      pushHistory();
      setHighlights((hs) => [...hs, { id: uid(), pageIndex, rects }]);
    },
    [pushHistory],
  );

  const highlightsByPage = useMemo(() => {
    const m = new Map<number, Highlight[]>();
    for (const h of highlights) {
      const arr = m.get(h.pageIndex) ?? [];
      arr.push(h);
      m.set(h.pageIndex, arr);
    }
    return m;
  }, [highlights]);

  // ---- text annotations ----
  const addText = useCallback(
    (pageIndex: number, x: number, y: number) => {
      pushHistory();
      const id = uid();
      setTextItems((ts) => [
        ...ts,
        {
          id,
          pageIndex,
          x,
          y,
          size: 14,
          text: '',
          fontFamily: "'Segoe UI', system-ui, sans-serif",
          kind: 'sans',
          bold: false,
          italic: false,
        },
      ]);
      setEditingTextId(id);
    },
    [pushHistory],
  );

  const editExistingText = useCallback(
    (pageIndex: number, payload: EditExistingPayload) => {
      pushHistory();
      const id = uid();
      setTextItems((ts) => [...ts, { id, pageIndex, ...payload }]);
      setEditingTextId(id);
    },
    [pushHistory],
  );

  const editText = useCallback((id: string) => setEditingTextId(id), []);

  const changeText = useCallback((id: string, text: string) => {
    setTextItems((ts) => ts.map((t) => (t.id === id ? { ...t, text } : t)));
  }, []);

  /** Apply a formatting change (size/bold/italic/align/color/font) to a text box. */
  const updateText = useCallback((id: string, patch: Partial<TextItem>) => {
    setTextItems((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const moveText = useCallback((id: string, x: number, y: number) => {
    setTextItems((ts) => ts.map((t) => (t.id === id ? { ...t, x, y } : t)));
  }, []);

  const deleteText = useCallback(
    (id: string) => {
      // only record history for deleting a real box, not auto-cleanup of empty ones
      const item = stateRef.current.textItems.find((t) => t.id === id);
      if (item && item.text.trim().length > 0) pushHistory();
      setTextItems((ts) => ts.filter((t) => t.id !== id));
      setEditingTextId((cur) => (cur === id ? null : cur));
    },
    [pushHistory],
  );

  const textByPage = useMemo(() => {
    const m = new Map<number, TextItem[]>();
    for (const t of textItems) {
      const arr = m.get(t.pageIndex) ?? [];
      arr.push(t);
      m.set(t.pageIndex, arr);
    }
    return m;
  }, [textItems]);

  const editingItem = useMemo(
    () => textItems.find((t) => t.id === editingTextId) ?? null,
    [textItems, editingTextId],
  );

  // ---- close the current file (keep the app open) ----
  const handleCloseFile = useCallback(() => {
    const doClose = () => {
      setFile(null);
      setDoc(null);
      setNumPages(0);
      setHighlights([]);
      setTextItems([]);
      setBookmarks([]);
      setEditingTextId(null);
      setMode('none');
      setPast([]);
      setFuture([]);
      setActivePanel(null);
    };
    if (highlights.length > 0 || textItems.length > 0) {
      setDialog({
        type: 'confirm',
        title: 'Close this file?',
        message: 'You have unsaved edits. Closing will discard them.\nSave first if you want to keep them.',
        onOk: () => {
          doClose();
          setDialog(null);
        },
      });
    } else {
      doClose();
    }
  }, [highlights, textItems]);

  // ---- edit modes (mutually exclusive) ----
  const toggleHighlight = useCallback(() => {
    setEditingTextId(null);
    setMode((m) => (m === 'highlight' ? 'none' : 'highlight'));
  }, []);

  const toggleTextMode = useCallback(() => {
    setEditingTextId(null);
    setMode((m) => (m === 'text' ? 'none' : 'text'));
  }, []);

  // ---- zoom ----
  const zoomIn = () => setScale((s) => Math.min(ZOOM_MAX, +(s + ZOOM_STEP).toFixed(2)));
  const zoomOut = () => setScale((s) => Math.max(ZOOM_MIN, +(s - ZOOM_STEP).toFixed(2)));
  const zoomReset = () => setScale(1.2);

  // ---- track current page on scroll ----
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mid = el.scrollTop + el.clientHeight * 0.35;
        let best = 0;
        let bestDist = Infinity;
        pageRefs.current.forEach((pageEl, idx) => {
          const top = pageEl.offsetTop;
          const dist = Math.abs(top - mid);
          if (top <= mid + 40 && dist < bestDist) {
            bestDist = dist;
            best = idx;
          }
        });
        setCurrentPage(best);
      });
    };
    el.addEventListener('scroll', onScroll);
    return () => el.removeEventListener('scroll', onScroll);
  }, [doc]);

  const togglePanel = useCallback((p: Exclude<PanelId, null>) => {
    setActivePanel((cur) => (cur === p ? null : p));
  }, []);

  return (
    <div className="app">
      <Sidebar
        hasDoc={!!doc}
        activePanel={activePanel}
        mode={mode}
        onOpen={handleOpen}
        onSave={handleSave}
        onSaveAs={handleSaveAs}
        onMerge={handleMerge}
        onSplit={handleSplit}
        onCompress={handleCompress}
        onToggleText={toggleTextMode}
        onAddBookmark={handleAddBookmark}
        onTogglePanel={togglePanel}
      />

      {activePanel === 'pages' && (
        <PagesPanel doc={doc} version={docVersion} onReorder={handleReorder} onJump={jumpToPage} />
      )}
      {activePanel === 'bookmarks' && (
        <BookmarksPanel
          bookmarks={bookmarks}
          onJump={jumpToPage}
          onDelete={(id) => {
            pushHistory();
            setBookmarks((bs) => bs.filter((b) => b.id !== id));
          }}
        />
      )}

      <div className="main">
        <div className="topbar">
          <div className="doc-title">{file ? file.name : 'PDF Editor'}</div>
          {file && (
            <button className="close-file" onClick={handleCloseFile} title="Close file">
              <IconClose />
            </button>
          )}
          {mode === 'highlight' && (
            <span className="mode-hint">Select text on a page to highlight it</span>
          )}
          {mode === 'text' && (
            <span className="mode-hint">Click existing text to edit it, or an empty area to add new text</span>
          )}
          <div className="topbar-spacer" />
          {past.length > 0 && (
            <button className="hl-toggle" onClick={undo} title="Undo last edit">
              <IconUndo />
              Undo
            </button>
          )}
          {future.length > 0 && (
            <button className="hl-toggle" onClick={redo} title="Redo">
              <IconRedo />
              Redo
            </button>
          )}
          <button
            className={'hl-toggle' + (mode === 'text' ? ' on' : '')}
            onClick={toggleTextMode}
            disabled={!doc}
            title="Click on the page to add a text box"
          >
            <IconText />
            {mode === 'text' ? 'Adding text' : 'Add text'}
          </button>
          <button
            className={'hl-toggle' + (mode === 'highlight' ? ' on' : '')}
            onClick={toggleHighlight}
            disabled={!doc}
            title="Select text on the page to highlight it"
          >
            <IconHighlight />
            {mode === 'highlight' ? 'Highlighting' : 'Highlight'}
          </button>
        </div>

        {editingItem && (
          <TextToolbar
            item={editingItem}
            onUpdate={(patch) => updateText(editingItem.id, patch)}
          />
        )}

        {doc ? (
          <Viewer
            ref={scrollRef}
            doc={doc}
            numPages={numPages}
            scale={scale}
            currentPage={currentPage}
            mode={mode}
            highlightsByPage={highlightsByPage}
            textByPage={textByPage}
            editingTextId={editingTextId}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onZoomReset={zoomReset}
            registerRef={registerRef}
            onAddHighlight={addHighlight}
            onAddText={addText}
            onEditExisting={editExistingText}
            onEditText={editText}
            onChangeText={changeText}
            onMoveText={moveText}
            onDeleteText={deleteText}
          />
        ) : (
          <div className="viewer">
            <div className="viewer-empty">
              <h2>No document open</h2>
              <p>Use the Open button on the left to load a PDF file.</p>
              <button className="btn btn-ok" onClick={handleOpen}>
                Open PDF
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ---------- Dialogs ---------- */}
      {dialog?.type === 'bookmark' && (
        <Dialog
          title="Add bookmark"
          okLabel="OK"
          onOk={() => confirmBookmark(dialog.value)}
          onCancel={() => setDialog(null)}
        >
          Bookmark page {currentPage + 1} with a label:
          <input
            autoFocus
            value={dialog.value}
            onChange={(e) => setDialog({ type: 'bookmark', value: e.target.value })}
          />
        </Dialog>
      )}

      {dialog?.type === 'split' && (
        <Dialog
          title="Split / extract pages"
          okLabel="OK"
          onOk={() => confirmSplit(parseInt(dialog.from, 10) || 1, parseInt(dialog.to, 10) || 1)}
          onCancel={() => setDialog(null)}
        >
          Choose the page range to extract into a new PDF (1–{numPages}):
          <div className="dialog-row">
            <input
              type="number"
              min={1}
              max={numPages}
              value={dialog.from}
              onChange={(e) => setDialog({ ...dialog, from: e.target.value })}
              placeholder="From"
            />
            <input
              type="number"
              min={1}
              max={numPages}
              value={dialog.to}
              onChange={(e) => setDialog({ ...dialog, to: e.target.value })}
              placeholder="To"
            />
          </div>
        </Dialog>
      )}

      {dialog?.type === 'compress' && file && (
        <Dialog
          title="Compress PDF"
          okLabel="Compress"
          onOk={() => confirmCompress(dialog.targetMb)}
          onCancel={() => setDialog(null)}
        >
          Current size: <strong>{fmtSize(file.data.length)}</strong>. Choose a target size:
          <select
            value={dialog.targetMb}
            onChange={(e) => setDialog({ ...dialog, targetMb: parseInt(e.target.value, 10) })}
          >
            {dialog.options.map((m) => (
              <option key={m} value={m}>
                Under {m} MB
              </option>
            ))}
          </select>
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--neutral-500)', lineHeight: 1.5 }}>
            Compression flattens pages to images to reach the target size, so text in the compressed
            copy won’t be selectable. It is saved as a new file — your original is untouched.
          </div>
        </Dialog>
      )}

      {dialog?.type === 'confirm' && (
        <Dialog title={dialog.title} okLabel="OK" onOk={dialog.onOk} onCancel={() => setDialog(null)}>
          <span style={{ whiteSpace: 'pre-line' }}>{dialog.message}</span>
        </Dialog>
      )}

      {dialog?.type === 'alert' && (
        <Dialog title={dialog.title} okLabel="OK" hideCancel onOk={() => setDialog(null)} onCancel={() => setDialog(null)}>
          {dialog.message}
        </Dialog>
      )}

      {busy && (
        <div className="overlay">
          <div className="busy-box">
            <div className="spinner" />
            {busy}
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

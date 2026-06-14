import { useEffect, useRef } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { pdfjsLib } from '../pdf/pdfEngine';
import { detectFontKind } from '../pdf/pdfOps';
import type { FontKind, Highlight, Rect, TextItem } from '../types';
import TextAnno from './TextAnno';

export type EditMode = 'none' | 'highlight' | 'text';

/** Everything needed to recreate an existing PDF text run as an editable box. */
export interface EditExistingPayload {
  x: number;
  y: number;
  size: number;
  text: string;
  fontFamily: string;
  kind: FontKind;
  bold: boolean;
  italic: boolean;
  color: string;
  cover: Rect;
}

/**
 * The visible glyph color lives on the rendered canvas (the text layer is
 * transparent), so read it back by sampling the most "inked" pixels in a region.
 */
function sampleTextColor(
  canvas: HTMLCanvasElement,
  xCss: number,
  yCss: number,
  wCss: number,
  hCss: number,
): string {
  const fallback = 'rgb(15, 23, 42)';
  try {
    const dpr = canvas.clientWidth ? canvas.width / canvas.clientWidth : window.devicePixelRatio || 1;
    const x = Math.max(0, Math.floor(xCss * dpr));
    const y = Math.max(0, Math.floor(yCss * dpr));
    const w = Math.max(1, Math.min(canvas.width - x, Math.ceil(wCss * dpr)));
    const h = Math.max(1, Math.min(canvas.height - y, Math.ceil(hCss * dpr)));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;
    const { data } = ctx.getImageData(x, y, w, h);

    // pass 1: find the darkest (most inked) pixel
    let maxInk = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 10) continue;
      const ink = 765 - (data[i] + data[i + 1] + data[i + 2]);
      if (ink > maxInk) maxInk = ink;
    }
    if (maxInk < 60) return fallback; // essentially blank region

    // pass 2: average the core glyph pixels (close to the darkest) for a stable color
    const thr = maxInk * 0.6;
    let R = 0, G = 0, B = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 10) continue;
      const ink = 765 - (data[i] + data[i + 1] + data[i + 2]);
      if (ink >= thr) {
        R += data[i];
        G += data[i + 1];
        B += data[i + 2];
        n++;
      }
    }
    if (!n) return fallback;
    return `rgb(${Math.round(R / n)}, ${Math.round(G / n)}, ${Math.round(B / n)})`;
  } catch {
    return fallback;
  }
}

interface Props {
  doc: PDFDocumentProxy;
  pageIndex: number;
  scale: number;
  mode: EditMode;
  highlights: Highlight[];
  textItems: TextItem[];
  editingTextId: string | null;
  registerRef: (pageIndex: number, el: HTMLDivElement | null) => void;
  onAddHighlight: (pageIndex: number, rects: Rect[]) => void;
  onAddText: (pageIndex: number, x: number, y: number) => void;
  onEditExisting: (pageIndex: number, payload: EditExistingPayload) => void;
  onEditText: (id: string) => void;
  onChangeText: (id: string, text: string) => void;
  onMoveText: (id: string, x: number, y: number) => void;
  onDeleteText: (id: string) => void;
}

export default function Page({
  doc,
  pageIndex,
  scale,
  mode,
  highlights,
  textItems,
  editingTextId,
  registerRef,
  onAddHighlight,
  onAddText,
  onEditExisting,
  onEditText,
  onChangeText,
  onMoveText,
  onDeleteText,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  // Render canvas + selectable text layer whenever the page or scale changes.
  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void } | null = null;

    (async () => {
      const page = await doc.getPage(pageIndex + 1);
      if (cancelled) return;
      const viewport = page.getViewport({ scale });

      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      const textDiv = textRef.current;
      if (!wrap || !canvas || !textDiv) return;

      wrap.style.width = `${viewport.width}px`;
      wrap.style.height = `${viewport.height}px`;

      const ctx = canvas.getContext('2d')!;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderTask = page.render({ canvasContext: ctx, viewport });
      try {
        await (renderTask as any).promise;
      } catch {
        return; // cancelled
      }
      if (cancelled) return;

      // selectable text layer (used for selecting/copying and for highlighting)
      textDiv.innerHTML = '';
      textDiv.style.setProperty('--scale-factor', String(scale));
      const textContent = await page.getTextContent();
      if (cancelled) return;
      const textLayer = new (pdfjsLib as any).TextLayer({
        textContentSource: textContent,
        container: textDiv,
        viewport,
      });
      await textLayer.render();
    })();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        /* noop */
      }
    };
  }, [doc, pageIndex, scale]);

  const handleMouseUp = () => {
    if (mode !== 'highlight') return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const wrapBox = wrap.getBoundingClientRect();

    const range = selection.getRangeAt(0);
    const rects: Rect[] = Array.from(range.getClientRects())
      .filter((r) => r.width > 1 && r.height > 1)
      .map((r) => ({
        x: (r.left - wrapBox.left) / scale,
        y: (r.top - wrapBox.top) / scale,
        w: r.width / scale,
        h: r.height / scale,
      }))
      .filter((r) => r.x >= -2 && r.y >= -2 && r.x * scale < wrapBox.width + 2);

    if (rects.length > 0) onAddHighlight(pageIndex, rects);
    selection.removeAllRanges();
  };

  // In text mode: clicking existing PDF text edits it in place; clicking an
  // empty area places a new text box.
  const handlePageClick = (e: React.MouseEvent) => {
    if (mode !== 'text') return;
    const target = e.target as HTMLElement;
    if (target.closest('.text-anno')) return; // already-added box handles itself
    const wrap = wrapRef.current;
    if (!wrap) return;
    const wrapBox = wrap.getBoundingClientRect();

    // clicked a pdf.js text span → edit existing text using its real font + size
    if (target.tagName === 'SPAN' && target.closest('.textLayer')) {
      const r = target.getBoundingClientRect();
      const cs = window.getComputedStyle(target);
      const sizePx = parseFloat(cs.fontSize) || 12;
      const family = cs.fontFamily || 'sans-serif';
      const f = family.toLowerCase();
      const kind = detectFontKind(family);
      const bold = parseInt(cs.fontWeight, 10) >= 600 || /bold|black|heavy|semibold/.test(f);
      const italic = cs.fontStyle === 'italic' || /italic|oblique/.test(f);
      const lx = r.left - wrapBox.left;
      const ly = r.top - wrapBox.top;
      const color = canvasRef.current
        ? sampleTextColor(canvasRef.current, lx, ly, r.width, r.height)
        : 'rgb(15, 23, 42)';
      onEditExisting(pageIndex, {
        x: lx / scale,
        y: ly / scale,
        size: sizePx / scale,
        text: target.textContent ?? '',
        fontFamily: family,
        kind,
        bold,
        italic,
        color,
        cover: {
          x: (r.left - wrapBox.left) / scale,
          y: (r.top - wrapBox.top) / scale,
          w: r.width / scale,
          h: r.height / scale,
        },
      });
      return;
    }

    // empty area → new text box
    const x = (e.clientX - wrapBox.left) / scale;
    const y = (e.clientY - wrapBox.top) / scale;
    onAddText(pageIndex, x, y);
  };

  return (
    <div
      className="page-wrap"
      ref={(el) => {
        wrapRef.current = el;
        registerRef(pageIndex, el);
      }}
      onMouseUp={handleMouseUp}
      onClick={handlePageClick}
    >
      <canvas ref={canvasRef} />

      {/* existing highlights, beneath the text layer */}
      <div className="highlight-layer">
        {highlights.map((hl, hi) =>
          hl.rects.map((r, ri) => (
            <div
              key={`${hi}-${ri}`}
              className="highlight-rect"
              style={{
                left: r.x * scale,
                top: r.y * scale,
                width: r.w * scale,
                height: r.h * scale,
              }}
            />
          )),
        )}
      </div>

      {/* white-out rectangles covering edited original text */}
      <div className="cover-layer">
        {textItems
          .filter((t) => t.cover)
          .map((t) => (
            <div
              key={t.id}
              className="text-cover"
              style={{
                left: t.cover!.x * scale,
                top: t.cover!.y * scale,
                width: t.cover!.w * scale,
                height: t.cover!.h * scale,
              }}
            />
          ))}
      </div>

      {/* selectable pdf text (spans stay clickable so existing text can be edited) */}
      <div
        className={'textLayer' + (mode === 'highlight' ? ' hl-mode' : '') + (mode === 'text' ? ' text-mode' : '')}
        ref={textRef}
      />

      {/* added text boxes */}
      <div className="text-layer-anno">
        {textItems.map((t) => (
          <TextAnno
            key={t.id}
            item={t}
            scale={scale}
            editing={t.id === editingTextId}
            onEdit={onEditText}
            onChange={onChangeText}
            onMove={onMoveText}
            onDelete={onDeleteText}
          />
        ))}
      </div>
    </div>
  );
}

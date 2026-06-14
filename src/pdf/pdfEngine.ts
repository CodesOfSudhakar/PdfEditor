import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * pdf.js may detach/consume the ArrayBuffer it is given, so we always hand it a
 * fresh copy and keep the original bytes intact for pdf-lib operations.
 */
export async function loadPdfDocument(data: Uint8Array): Promise<PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({ data: data.slice(0) });
  return await loadingTask.promise;
}

export { pdfjsLib };

// Re-export the pure document operations for convenience.
export {
  mergePdfs,
  reorderPages,
  extractPages,
  exportPdf,
  detectFontKind,
  pickStandardFont,
} from './pdfOps';

// ---------------------------------------------------------------------------
// Compression: rasterize each page to JPEG and rebuild the PDF, stepping down
// resolution/quality until the result fits under the target size.
// (Note: the compressed copy's pages become images — text is no longer selectable.)
// ---------------------------------------------------------------------------

interface RenderedPage {
  canvas: HTMLCanvasElement;
  ptW: number; // page width in PDF points (rotation-aware)
  ptH: number;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function buildJpegPdf(pages: RenderedPage[], quality: number): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const p of pages) {
    const jpg = dataUrlToBytes(p.canvas.toDataURL('image/jpeg', quality));
    const img = await out.embedJpg(jpg);
    const page = out.addPage([p.ptW, p.ptH]);
    page.drawImage(img, { x: 0, y: 0, width: p.ptW, height: p.ptH });
  }
  return out.save();
}

export interface CompressResult {
  data: Uint8Array;
  size: number;
  reached: boolean; // whether the target size was actually met
}

/** Compress `buffer` so it is at most `targetBytes`, trying progressively lower quality. */
export async function compressToTarget(
  buffer: Uint8Array,
  targetBytes: number,
): Promise<CompressResult> {
  const doc = await loadPdfDocument(buffer);
  const n = doc.numPages;

  // (renderScale, [jpegQualities]) tiers from best to most aggressive
  const tiers: { scale: number; qs: number[] }[] = [
    { scale: 2.0, qs: [0.82, 0.7] },
    { scale: 1.5, qs: [0.7, 0.6, 0.5] },
    { scale: 1.2, qs: [0.6, 0.5, 0.4] },
    { scale: 1.0, qs: [0.5, 0.4, 0.35] },
    { scale: 0.8, qs: [0.4, 0.35, 0.3] },
    { scale: 0.6, qs: [0.35, 0.3, 0.25] },
  ];

  let smallest: Uint8Array | null = null;

  for (const tier of tiers) {
    // render every page once at this resolution
    const pages: RenderedPage[] = [];
    for (let i = 1; i <= n; i++) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: tier.scale });
      const base = page.getViewport({ scale: 1 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff'; // JPEG has no alpha
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      pages.push({ canvas, ptW: base.width, ptH: base.height });
    }

    for (const q of tier.qs) {
      const out = await buildJpegPdf(pages, q);
      if (!smallest || out.length < smallest.length) smallest = out;
      if (out.length <= targetBytes) {
        return { data: out, size: out.length, reached: true };
      }
    }
  }

  const data = smallest ?? buffer;
  return { data, size: data.length, reached: false };
}

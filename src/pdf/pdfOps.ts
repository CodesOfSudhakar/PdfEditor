// Pure pdf-lib document operations — no pdf.js / browser dependencies, so these
// can be unit-tested directly under Node.
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import type { FontKind, Highlight, TextItem } from '../types';

/** Merge several PDFs (in order) into one. */
export async function mergePdfs(buffers: Uint8Array[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const buf of buffers) {
    const src = await PDFDocument.load(buf);
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return await out.save();
}

/** Rebuild a document with pages in a new order. `order` holds old 0-based indices. */
export async function reorderPages(buffer: Uint8Array, order: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(buffer);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, order);
  pages.forEach((p) => out.addPage(p));
  return await out.save();
}

/** Extract an arbitrary set of pages into a new document. */
export async function extractPages(buffer: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(buffer);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, indices);
  pages.forEach((p) => out.addPage(p));
  return await out.save();
}

const HIGHLIGHT = rgb(20 / 255, 184 / 255, 166 / 255); // teal accent
const TEXT_COLOR = rgb(15 / 255, 23 / 255, 42 / 255); // slate
const WHITE = rgb(1, 1, 1);

/** Parse a CSS rgb()/rgba()/#hex color into a pdf-lib color (falls back to slate). */
export function cssToRgb(css?: string) {
  if (!css) return TEXT_COLOR;
  const hex = css.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  const m = css.match(/rgba?\(([^)]+)\)/i);
  if (!m) return TEXT_COLOR;
  const [r, g, b] = m[1].split(',').map((s) => parseFloat(s));
  if ([r, g, b].some((n) => Number.isNaN(n))) return TEXT_COLOR;
  return rgb(r / 255, g / 255, b / 255);
}

/**
 * Classify a CSS font-family string into sans / serif / mono.
 * Order matters: "sans-serif" contains the substring "serif", so sans/mono must
 * be tested before serif.
 */
export function detectFontKind(family: string): FontKind {
  const f = (family || '').toLowerCase();
  if (/mono|courier|consol/.test(f)) return 'mono';
  if (/sans|arial|helvetica|segoe|verdana|calibri|tahoma|roboto/.test(f)) return 'sans';
  if (/serif|times|georgia|roman|garamond|book|cambria|minion|palatino/.test(f)) return 'serif';
  return 'sans';
}

/** Map a font kind + style flags to the closest built-in (Standard 14) font. */
export function pickStandardFont(
  kind: FontKind = 'sans',
  bold = false,
  italic = false,
): StandardFonts {
  if (kind === 'serif') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (kind === 'mono') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

/** Which "< N MB" compression targets make sense for a file of `bytes` (smaller than current). */
export function compressionTargetsMb(bytes: number): number[] {
  const mb = bytes / (1024 * 1024);
  return [5, 4, 3, 2, 1].filter((m) => m < mb);
}

/** Convert a top-left screen rect to a pdf-lib (bottom-left origin) draw rect. */
export function rectToPdf(pageHeight: number, x: number, y: number, w: number, h: number) {
  return { x, y: pageHeight - y - h, width: w, height: h };
}

/** Baseline Y (bottom-left origin) for line `i` of a text item placed at screen `y`. */
export function textBaselineY(pageHeight: number, y: number, size: number, i: number) {
  return pageHeight - y - size * (0.8 + i * 1.15);
}

/**
 * Burn highlight rectangles and added text into the PDF. Screen coordinates use a
 * top-left origin in unscaled page units; pdf-lib uses a bottom-left origin.
 */
export async function exportPdf(
  buffer: Uint8Array,
  highlights: Highlight[],
  textItems: TextItem[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer);
  const pages = doc.getPages();

  for (const hl of highlights) {
    const page = pages[hl.pageIndex];
    if (!page) continue;
    const { height } = page.getSize();
    for (const r of hl.rects) {
      page.drawRectangle({
        ...rectToPdf(height, r.x, r.y, r.w, r.h),
        color: HIGHLIGHT,
        opacity: 0.35,
      });
    }
  }

  const withText = textItems.filter((t) => t.text.trim().length > 0);
  if (withText.length > 0) {
    // embed each needed standard font at most once
    const fontCache = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>();
    const getFont = async (name: StandardFonts) => {
      let f = fontCache.get(name);
      if (!f) {
        f = await doc.embedFont(name);
        fontCache.set(name, f);
      }
      return f;
    };

    for (const t of withText) {
      const page = pages[t.pageIndex];
      if (!page) continue;
      const { height } = page.getSize();

      // white-out the original text when editing existing content
      if (t.cover) {
        page.drawRectangle({
          ...rectToPdf(height, t.cover.x, t.cover.y, t.cover.w, t.cover.h),
          color: WHITE,
        });
      }

      const font = await getFont(pickStandardFont(t.kind, t.bold, t.italic));
      const color = cssToRgb(t.color);
      const lines = t.text.split('\n');
      const align = t.align ?? 'left';
      // box width = the widest line, so center/right align lines within it (matches screen)
      const widths = lines.map((l) => font.widthOfTextAtSize(l, t.size));
      const boxWidth = Math.max(0, ...widths);
      lines.forEach((line, i) => {
        let x = t.x;
        if (align === 'center') x = t.x + (boxWidth - widths[i]) / 2;
        else if (align === 'right') x = t.x + (boxWidth - widths[i]);
        page.drawText(line, {
          x,
          y: textBaselineY(height, t.y, t.size, i),
          size: t.size,
          font,
          color,
        });
      });
    }
  }

  return await doc.save();
}

import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  mergePdfs,
  reorderPages,
  extractPages,
  exportPdf,
  rectToPdf,
  textBaselineY,
  pickStandardFont,
  cssToRgb,
  detectFontKind,
  compressionTargetsMb,
} from './pdfOps';
import type { Highlight, TextItem } from '../types';

/** Build a PDF whose page i has width `widths[i]` (used to verify page order). */
async function makePdf(widths: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const w of widths) doc.addPage([w, 200]);
  return doc.save();
}

/** Read back the (rounded) width of every page. */
async function pageWidths(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => Math.round(p.getWidth()));
}

describe('coordinate helpers', () => {
  it('rectToPdf flips the y origin from top-left to bottom-left', () => {
    expect(rectToPdf(200, 10, 20, 30, 5)).toEqual({ x: 10, y: 175, width: 30, height: 5 });
  });

  it('textBaselineY drops the baseline per line', () => {
    expect(textBaselineY(200, 20, 10, 0)).toBeCloseTo(172, 5);
    expect(textBaselineY(200, 20, 10, 1)).toBeCloseTo(160.5, 5);
  });
});

describe('compressionTargetsMb', () => {
  it('offers only thresholds below the current size', () => {
    expect(compressionTargetsMb(3.4 * 1024 * 1024)).toEqual([3, 2, 1]);
    expect(compressionTargetsMb(6 * 1024 * 1024)).toEqual([5, 4, 3, 2, 1]);
  });

  it('returns nothing for files already under 1 MB', () => {
    expect(compressionTargetsMb(500 * 1024)).toEqual([]);
  });
});

describe('detectFontKind', () => {
  it('classifies sans-serif as sans (not serif — the substring trap)', () => {
    expect(detectFontKind('"g_d0_f1", sans-serif')).toBe('sans');
    expect(detectFontKind('sans-serif')).toBe('sans');
    expect(detectFontKind('Arial')).toBe('sans');
    expect(detectFontKind('Helvetica Neue')).toBe('sans');
  });

  it('classifies real serif families as serif', () => {
    expect(detectFontKind('"g_d0_f2", serif')).toBe('serif');
    expect(detectFontKind('Times New Roman')).toBe('serif');
    expect(detectFontKind('Georgia')).toBe('serif');
  });

  it('classifies monospace families as mono', () => {
    expect(detectFontKind('"x", monospace')).toBe('mono');
    expect(detectFontKind('Courier New')).toBe('mono');
    expect(detectFontKind('Consolas')).toBe('mono');
  });

  it('defaults to sans for unknown/empty', () => {
    expect(detectFontKind('')).toBe('sans');
    expect(detectFontKind('g_d0_f9')).toBe('sans');
  });
});

describe('cssToRgb', () => {
  it('parses rgb() into normalized 0..1 channels', () => {
    const c = cssToRgb('rgb(0, 128, 0)');
    expect(c.red).toBeCloseTo(0, 5);
    expect(c.green).toBeCloseTo(128 / 255, 5);
    expect(c.blue).toBeCloseTo(0, 5);
  });

  it('parses rgba() and ignores alpha', () => {
    const c = cssToRgb('rgba(10, 20, 30, 0.5)');
    expect(c.red).toBeCloseTo(10 / 255, 5);
    expect(c.green).toBeCloseTo(20 / 255, 5);
    expect(c.blue).toBeCloseTo(30 / 255, 5);
  });

  it('falls back to slate for missing/invalid input', () => {
    const slate = cssToRgb(undefined);
    expect(slate.red).toBeCloseTo(15 / 255, 5);
    expect(cssToRgb('transparent').green).toBeCloseTo(23 / 255, 5);
  });
});

describe('pickStandardFont', () => {
  it('defaults to Helvetica for plain sans', () => {
    expect(pickStandardFont()).toBe(StandardFonts.Helvetica);
    expect(pickStandardFont('sans', false, false)).toBe(StandardFonts.Helvetica);
  });

  it('maps serif to the Times family with style flags', () => {
    expect(pickStandardFont('serif')).toBe(StandardFonts.TimesRoman);
    expect(pickStandardFont('serif', true, false)).toBe(StandardFonts.TimesRomanBold);
    expect(pickStandardFont('serif', false, true)).toBe(StandardFonts.TimesRomanItalic);
    expect(pickStandardFont('serif', true, true)).toBe(StandardFonts.TimesRomanBoldItalic);
  });

  it('maps mono to Courier and bold/italic sans to Helvetica variants', () => {
    expect(pickStandardFont('mono', true, true)).toBe(StandardFonts.CourierBoldOblique);
    expect(pickStandardFont('sans', true, false)).toBe(StandardFonts.HelveticaBold);
    expect(pickStandardFont('sans', false, true)).toBe(StandardFonts.HelveticaOblique);
  });
});

describe('mergePdfs', () => {
  it('concatenates pages from every input in order', async () => {
    const a = await makePdf([100, 110]);
    const b = await makePdf([120]);
    const merged = await mergePdfs([a, b]);
    expect(await pageWidths(merged)).toEqual([100, 110, 120]);
  });

  it('handles a single input', async () => {
    const a = await makePdf([90]);
    const merged = await mergePdfs([a]);
    expect(await pageWidths(merged)).toEqual([90]);
  });
});

describe('reorderPages', () => {
  it('rebuilds the document in the requested order', async () => {
    const a = await makePdf([100, 110, 120]);
    const out = await reorderPages(a, [2, 0, 1]);
    expect(await pageWidths(out)).toEqual([120, 100, 110]);
  });

  it('can duplicate or drop pages via the order array', async () => {
    const a = await makePdf([100, 110, 120]);
    const out = await reorderPages(a, [0, 0]);
    expect(await pageWidths(out)).toEqual([100, 100]);
  });
});

describe('extractPages', () => {
  it('keeps only the requested page indices', async () => {
    const a = await makePdf([100, 110, 120, 130]);
    const out = await extractPages(a, [1, 3]);
    expect(await pageWidths(out)).toEqual([110, 130]);
  });
});

describe('exportPdf', () => {
  it('preserves page count when there is nothing to burn in', async () => {
    const a = await makePdf([100, 110]);
    const out = await exportPdf(a, [], []);
    expect(await pageWidths(out)).toEqual([100, 110]);
  });

  it('produces a larger, still-valid document when text is added', async () => {
    const a = await makePdf([300, 300]);
    const text: TextItem[] = [{ id: 't1', pageIndex: 0, x: 20, y: 20, size: 14, text: 'Hello PDF' }];
    const out = await exportPdf(a, [], text);
    expect(out.length).toBeGreaterThan(a.length);
    expect(await pageWidths(out)).toEqual([300, 300]); // structure intact
  });

  it('ignores empty/whitespace-only text items (no font embedded)', async () => {
    const a = await makePdf([300]);
    const text: TextItem[] = [{ id: 't1', pageIndex: 0, x: 10, y: 10, size: 12, text: '   ' }];
    const out = await exportPdf(a, [], text);
    expect(await pageWidths(out)).toEqual([300]);
  });

  it('burns highlight rectangles without changing page count', async () => {
    const a = await makePdf([300, 300]);
    const hl: Highlight[] = [
      { id: 'h1', pageIndex: 1, rects: [{ x: 10, y: 10, w: 50, h: 8 }] },
    ];
    const out = await exportPdf(a, hl, []);
    expect(await pageWidths(out)).toEqual([300, 300]);
  });

  it('white-outs and replaces edited existing text, keeping structure', async () => {
    const a = await makePdf([300, 300]);
    const edited: TextItem[] = [
      {
        id: 'e1',
        pageIndex: 0,
        x: 40,
        y: 50,
        size: 12,
        text: 'replacement',
        kind: 'serif',
        bold: true,
        italic: false,
        cover: { x: 40, y: 48, w: 80, h: 14 },
      },
    ];
    const out = await exportPdf(a, [], edited);
    expect(out.length).toBeGreaterThan(a.length);
    expect(await pageWidths(out)).toEqual([300, 300]);
  });

  it('renders multi-line, centered, colored text without error', async () => {
    const a = await makePdf([400]);
    const text: TextItem[] = [
      {
        id: 'm1',
        pageIndex: 0,
        x: 50,
        y: 50,
        size: 16,
        text: 'line one\nlonger line two',
        align: 'center',
        color: '#00aa55',
        kind: 'sans',
      },
    ];
    const out = await exportPdf(a, [], text);
    expect(out.length).toBeGreaterThan(a.length);
    expect(await pageWidths(out)).toEqual([400]);
  });

  it('skips items whose pageIndex is out of range', async () => {
    const a = await makePdf([300]);
    const text: TextItem[] = [{ id: 't1', pageIndex: 5, x: 10, y: 10, size: 12, text: 'off page' }];
    const out = await exportPdf(a, [], text);
    expect(await pageWidths(out)).toEqual([300]);
  });
});

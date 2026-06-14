// A rectangle in "unscaled" page coordinates (scale = 1, top-left origin),
// which equals PDF points when the page has no rotation.
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Highlight {
  id: string;
  pageIndex: number; // 0-based
  rects: Rect[];
}

export interface Bookmark {
  id: string;
  pageIndex: number; // 0-based
  label: string;
}

export type FontKind = 'sans' | 'serif' | 'mono';
export type TextAlign = 'left' | 'center' | 'right';

export interface TextItem {
  id: string;
  pageIndex: number; // 0-based
  x: number; // unscaled (point) coords, top-left origin
  y: number;
  size: number; // font size in points
  text: string;
  fontFamily?: string; // CSS family used for on-screen editing
  kind?: FontKind; // used to pick the closest standard font on save
  bold?: boolean;
  italic?: boolean;
  align?: TextAlign;
  color?: string; // CSS color string, e.g. "rgb(0, 128, 0)" or "#00ff00"
  cover?: Rect; // white-out region when editing existing PDF text
}

export interface LoadedFile {
  name: string;
  path: string; // absolute path on disk, for in-place Save
  data: Uint8Array; // pristine working buffer used by pdf-lib
}

export type PanelId = 'pages' | 'bookmarks' | null;

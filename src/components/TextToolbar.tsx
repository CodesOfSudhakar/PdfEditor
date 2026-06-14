import type { FontKind, TextAlign, TextItem } from '../types';
import { IconAlignLeft, IconAlignCenter, IconAlignRight } from './icons';

interface Props {
  item: TextItem;
  onUpdate: (patch: Partial<TextItem>) => void;
}

// Generic CSS families used when the font kind is changed from the toolbar.
const FAMILY: Record<FontKind, string> = {
  sans: "'Segoe UI', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Consolas', 'Courier New', monospace",
};

/** Convert an rgb()/#hex color string to "#rrggbb" for the color input. */
function toHex(css?: string): string {
  if (!css) return '#0f172a';
  if (/^#[0-9a-f]{6}$/i.test(css.trim())) return css.trim();
  const m = css.match(/rgba?\(([^)]+)\)/i);
  if (!m) return '#0f172a';
  const [r, g, b] = m[1].split(',').map((s) => Math.max(0, Math.min(255, Math.round(parseFloat(s)))));
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Floating formatting toolbar shown while a text box is being edited. */
export default function TextToolbar({ item, onUpdate }: Props) {
  const size = Math.round(item.size);
  const align = item.align ?? 'left';
  const kind = item.kind ?? 'sans';

  const setKind = (k: FontKind) => onUpdate({ kind: k, fontFamily: FAMILY[k] });
  const setSize = (s: number) => onUpdate({ size: Math.max(4, Math.min(200, s)) });
  // buttons must not steal focus from the text box (that would blur/erase an empty box)
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div className="text-toolbar">
      <select
        className="tt-select"
        value={kind}
        onChange={(e) => setKind(e.target.value as FontKind)}
        title="Font"
      >
        <option value="sans">Sans</option>
        <option value="serif">Serif</option>
        <option value="mono">Mono</option>
      </select>

      <div className="tt-sep" />

      <div className="tt-size">
        <button className="tt-btn" onMouseDown={keepFocus} onClick={() => setSize(size - 1)} title="Smaller">
          −
        </button>
        <input
          className="tt-num"
          type="number"
          min={4}
          max={200}
          value={size}
          onChange={(e) => setSize(parseInt(e.target.value, 10) || size)}
        />
        <button className="tt-btn" onMouseDown={keepFocus} onClick={() => setSize(size + 1)} title="Larger">
          +
        </button>
      </div>

      <div className="tt-sep" />

      <button
        className={'tt-btn tt-b' + (item.bold ? ' on' : '')}
        onMouseDown={keepFocus}
        onClick={() => onUpdate({ bold: !item.bold })}
        title="Bold"
      >
        B
      </button>
      <button
        className={'tt-btn tt-i' + (item.italic ? ' on' : '')}
        onMouseDown={keepFocus}
        onClick={() => onUpdate({ italic: !item.italic })}
        title="Italic"
      >
        I
      </button>

      <div className="tt-sep" />

      {(['left', 'center', 'right'] as TextAlign[]).map((a) => {
        const Icon = a === 'left' ? IconAlignLeft : a === 'center' ? IconAlignCenter : IconAlignRight;
        return (
          <button
            key={a}
            className={'tt-btn tt-icon' + (align === a ? ' on' : '')}
            onMouseDown={keepFocus}
            onClick={() => onUpdate({ align: a })}
            title={`Align ${a}`}
          >
            <Icon />
          </button>
        );
      })}

      <div className="tt-sep" />

      <label className="tt-color" title="Text color">
        <span className="tt-swatch" style={{ background: item.color ?? '#0f172a' }} />
        <input
          type="color"
          value={toHex(item.color)}
          onChange={(e) => onUpdate({ color: e.target.value })}
        />
      </label>
    </div>
  );
}

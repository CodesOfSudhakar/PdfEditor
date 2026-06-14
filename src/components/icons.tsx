// Minimal, consistent stroke icons (currentColor) so the palette stays controlled.
import React from 'react';

const S = (p: React.SVGProps<SVGSVGElement>) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...p,
});

export const IconOpen = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>
);

export const IconSave = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M5 3h11l3 3v15H5z" />
    <path d="M8 3v5h7" />
    <rect x="8" y="13" width="8" height="5" />
  </svg>
);

export const IconPages = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <rect x="4" y="3" width="9" height="12" rx="1.5" />
    <path d="M8 8h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-3" />
  </svg>
);

export const IconMerge = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M7 4v6a4 4 0 0 0 4 4h6" />
    <path d="M17 4v6a4 4 0 0 1-4 4H7" opacity="0.45" />
    <path d="M14 11l3 3-3 3" />
  </svg>
);

export const IconSplit = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M7 20V8a4 4 0 0 1 4-4h6" />
    <path d="M7 20V8a4 4 0 0 0-4-0" opacity="0" />
    <path d="M14 7l3-3-3-3" transform="translate(0 4)" />
    <path d="M3 12h8" />
    <path d="M14 16l-3 3 3 3" transform="translate(0 -4)" opacity="0" />
  </svg>
);

export const IconHighlight = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M4 20h16" />
    <path d="M9 16l-3 1 1-3 8-8a1.5 1.5 0 0 1 2 0l1 1a1.5 1.5 0 0 1 0 2z" />
  </svg>
);

export const IconBookmark = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M6 4h12v16l-6-4-6 4z" />
  </svg>
);

export const IconBookmarkAdd = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M6 4h8v16l-4-3-4 3z" />
    <path d="M17 4v6M14 7h6" />
  </svg>
);

export const IconPlus = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconMinus = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M5 12h14" />
  </svg>
);

export const IconFit = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4" />
  </svg>
);

export const IconTrash = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M5 7h14M10 7V5h4v2M6 7l1 13h10l1-13" />
  </svg>
);

export const IconText = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M5 6V4h14v2M12 4v16M9 20h6" />
  </svg>
);

export const IconSaveAs = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M5 3h9l5 5v6" />
    <path d="M8 3v5h6" />
    <path d="M14 21l3-3 3 3M17 18v-6" transform="translate(0 0)" />
    <path d="M14.5 21H6a1 1 0 0 1-1-1V3" opacity="0" />
  </svg>
);

export const IconUndo = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M9 7L4 12l5 5" />
    <path d="M4 12h11a5 5 0 0 1 5 5v1" />
  </svg>
);

export const IconRedo = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M15 7l5 5-5 5" />
    <path d="M20 12H9a5 5 0 0 0-5 5v1" />
  </svg>
);

export const IconClose = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconCompress = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M9 4v4H5M4 9h4M15 20v-4h4M20 15h-4" />
    <path d="M9 8L4 3M15 16l5 5M15 8l5-5M9 16l-5 5" opacity="0.5" />
  </svg>
);

export const IconAlignLeft = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />
  </svg>
);

export const IconAlignCenter = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />
  </svg>
);

export const IconAlignRight = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...S(p)}>
    <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />
  </svg>
);

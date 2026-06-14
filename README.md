# Elegant PDF Editor

A simple, modern desktop PDF editor built with **Electron + React + TypeScript**,
using Mozilla's `pdf.js` for rendering and `pdf-lib` for editing.

The interface uses a controlled three-colour palette — dark slate chrome, light
neutral surfaces, and a single teal accent.

## Features

- **Open & view** PDF files with smooth, crisp (high-DPI) rendering
- **Zoom** in / out / reset and a live page indicator (floating toolbar)
- **Reorder pages** by drag-and-drop in the Pages panel (with OK / Cancel confirm)
- **Merge** one or more PDFs onto the current document
- **Split / extract** a page range into a new PDF file
- **Highlight text** — toggle Highlight mode, then select text on the page.
  Highlights are burned into the file when you save.
- **Bookmark pages** — the Bookmarks panel lists every bookmark; click one to jump
  straight to that page.
- All primary menus live on the narrow left activity bar.
- All acknowledgements use **OK / Cancel** buttons.

## Running

> Node.js is required. On this machine it lives at `C:\Program Files\nodejs`.

```powershell
# install dependencies (first time only)
npm install

# development (hot-reload renderer + Electron)
npm run dev

# production preview (build, then launch)
npm start
```

## Project layout

```
electron/
  main.cjs       Electron main process — window + file dialogs + read/write
  preload.cjs    Secure bridge exposing window.api to the renderer
src/
  App.tsx        App shell, state, and all actions
  pdf/pdfEngine  pdf.js loading + pdf-lib edit/save helpers
  components/    Sidebar, Viewer, Page, panels, Dialog, icons
  index.css      Design tokens & styling
```

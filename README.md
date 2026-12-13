<p align="left">
  <img src="public/core/logo.png" alt="Duhlupa logo" width="64" />
</p>

# Duhlupa

A minimal tabbed notepad that runs entirely in your browser. Write in multiple tabs, everything is saved locally — no account, no server.

## Features

- Multiple note tabs — add, close, select, and drag to scroll
- Tab titles auto-derive from the first line of each note
- Word wrap width control (desktop & tablet) — drag the wrap handles
- Spreadsheet tables with XLSX import/export, resizable columns, row and column delete
- Image gallery — drop in files or paste with Ctrl+V, tap to zoom, wheel or pinch to scale, drag to pan
- Gallery loads 5 rows at a time, images stored one per IndexedDB record so large galleries stay light
- Kanban boards (Trello style, just for you) — lists, cards with custom colors, due dates, checklists, search, drag and drop for cards and lists on mouse, pen and touch
- Draw canvas, audio recorder and screen recorder with camera, logo overlay and live preview
- Custom accent & text colors via a circular color picker
- Font choice: Mono or Sans
- Settings modal with save / reset / unsaved-changes guard
- Export & import all data as JSON backup
- Auto-save everything to IndexedDB; appearance settings (colors/font) in localStorage, applied before first paint (no flash)
- Fully responsive (mobile / tablet / desktop)

## Tech Stack

- Next.js 16 (App Router) + React 19
- Tailwind CSS 4
- TypeScript
- Vitest + Testing Library
- IndexedDB, XLSX

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Project Structure

```
app/           pages (write, table, gallery, draw, record, screen, kanban, landing), layout, global styles
components/    UI components (editor, tab strip, table grid, gallery, kanban, landing, modals, icons)
lib/           pure logic (storage, types)
public/        static assets (init.js, fonts, favicons)
tests/         vitest specs mirroring app/, components/, lib/
```

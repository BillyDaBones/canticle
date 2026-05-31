# Church Song Sheet Generator — Design Spec
**Date:** 2026-05-30

## Overview

A browser-based tool for generating printable church song sheets from FreeShow `.show` files. Users drag-drop up to 6 songs, optionally upload a cover logo and enter a Bible verse, preview the folded layout, and print. No backend processing, no file hosting — everything runs client-side.

---

## Architecture

### Hosting
- Deployed on Railway
- Bun serves the static files (`Bun.serve()`)
- No npm dependencies

### File Structure
```
song-sheet/
├── server.js          # Bun.serve() static file server (~10 lines)
├── package.json       # "start": "bun server.js", no dependencies
├── index.html         # markup only, no inline JS or CSS
├── style.css          # app styles + @media print rules
├── parser.js          # pure functions: .show JSON → song data
├── app.js             # UI logic: drag-drop, slot state, screen transitions
└── print-layout.js    # builds 2-page print DOM from parsed songs + cover
```

Each file has one clear job. `parser.js` knows nothing about the UI. `print-layout.js` knows nothing about drag-drop. `app.js` coordinates between them.

---

## Physical Output

An 8.5×11" sheet, printed double-sided in landscape, folded in half to create a 5.5×8.5" booklet.

```
Page 1 — Inside Spread (landscape 11×8.5")
┌─────────────┬─────────────┐
│ Inside Left │ Inside Right│
│  Song 1     │  Song 3     │
│  Song 2     │  Song 4     │
└─────────────┴─────────────┘

Page 2 — Outside Spread (landscape 11×8.5")
┌─────────────┬─────────────┐
│  Back       │ Front Cover │
│  Song 5     │  [Logo]     │
│  Song 6     │  [Verse]    │
└─────────────┴─────────────┘
```

- Each panel: 5.5×8.5" with 0.4" margins
- CSS `@page { size: 11in 8.5in; }` controls the print size
- `print-layout.js` builds the two-page DOM

---

## UI Flow

### Screen 1: Song Builder
- **Cover section:** image upload (PNG/JPG/SVG) + text field for Bible verse/subtext
  - Image read via FileReader API → data URL, never leaves the browser
  - Image centered and scaled to fit the cover panel with padding
  - Text renders small and centered below the image
- **Song slots:** 6 numbered slots in a grid (2 per panel — inside-left, inside-right, back)
  - Each slot accepts a `.show` file via drag-drop or click-to-browse
  - Filled slots display the song title + a remove button
  - Slots can be reordered by dragging within the grid
  - Fewer than 6 is allowed; empty slots print as blank space
- **Preview button:** enabled as soon as 1+ slot is filled

### Screen 2: Print Preview
- Renders the full 2-page landscape layout at a scaled size
- Front cover shows as a labeled placeholder: "Front Cover — not included" if no image uploaded; otherwise shows the logo + verse
- Overflow warning: if a song's lyrics overflow its panel, that slot gets a red border in the preview
- **Print button:** calls `window.print()` → browser print dialog
- **Back button:** returns to Screen 1 with all state preserved
- `@media print` hides everything except the 2-page layout

---

## Data Parsing (`parser.js`)

Input: raw `.show` JSON (parsed from the dropped file)
Output: a plain song object

```js
{
  title: string,        // meta.title || show.name
  artist: string|null,
  author: string|null,
  copyright: string|null,
  CCLI: string|null,
  slides: [
    {
      id: string,
      group: string,    // e.g. "Verse 1", "Chorus", "Bridge"
      lines: string[],  // flattened text lines from all items
      collapsed: bool   // true if this slide ID was already seen in layout order
    }
  ]
}
```

### Slide Ordering
Follows `layouts[activeLayout].slides` array — the same order FreeShow would display them.

### Repeat Collapsing
The parser walks the layout's slide array and tracks seen slide IDs in a `Set`.
- **First occurrence** of a slide ID → full lyrics included
- **Subsequent occurrences** of the same slide ID → `collapsed: true`, no lyrics

"Chorus 1" and "Chorus 2" are different slide IDs and always print in full.

### Child Slides
Child slides (listed in a parent's `children` array) are flattened into the parent group's lines in order.

### Attribution Line
Built from whichever of `artist`, `author`, `copyright`, `CCLI` exist — joined and printed small at the bottom of the song block. If none exist, no attribution line is rendered.

---

## Print Rendering (`print-layout.js`)

Each song block renders as:

```
[Verse 1]              ← tiny tag, top-left, subdued color
Amazing grace how sweet the sound
That saved a wretch like me

[Chorus]
How great thou art...

[Verse 2]
Through many dangers toils and snares

        [Chorus]       ← collapsed repeat: centered, indented, no lyrics

                       Artist / © Copyright / CCLI #
```

- Group labels: small, muted, top-left of each lyrics block
- Collapsed repeats: same label styling, centered with horizontal indent
- Attribution: small, right-aligned, at the bottom of the song block

---

## Constraints & Edge Cases

- Max 6 songs; the UI prevents adding more
- Empty slots print as blank space — no error
- Overflow warning (red border in preview) if lyrics exceed the panel height — no automatic truncation
- Image and verse text are in-memory only; page refresh clears them
- No song library, no persistence, no accounts — print-and-done workflow


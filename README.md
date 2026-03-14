# Tag Explorer

An Obsidian plugin that treats tags as the primary way to navigate your vault — inspired by the Bear app on macOS.

## Features

- **Tag tree sidebar** — collapsible tree of all your tags, nested for `#parent/child` tags
- **File counts** — each tag shows the total number of files (including nested tags)
- **Custom icons** — right-click any tag to pick a custom icon from the full Lucide library (~1900 icons)
- **Notes & Untagged sections** — quick access to all files or files with no tags
- **Native Obsidian styling** — matches the File Explorer and Bookmarks panels, theme-aware
- **Full context menu** — right-click files for the same menu as the File Explorer (open in new tab, rename, delete, etc.)
- **`ignore_tags` frontmatter** — add `ignore_tags: true` to a note to exclude it from the tag tree

## Installation

### Manual

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](../../releases/latest)
2. Copy them to `.obsidian/plugins/tag-explorer/` in your vault
3. Enable **Tag Explorer** in Settings → Community Plugins

### Community Plugin Browser

Search for **Tag Explorer** in Settings → Community Plugins → Browse.

## Usage

Click the tag icon in the ribbon or run **Open Tag Explorer** from the command palette to open the sidebar.

### Navigating

- Click a tag to expand/collapse it and show its files
- Click a file to open it
- Nested tags (`#project/work`) appear as a tree

### Custom icons

Right-click any tag → **Edit icon** to open the icon picker. Type to fuzzy-search ~1900 Lucide icons. To revert, right-click → **Reset to default icon**.

### Ignoring tags for a file

Add `ignore_tags: true` to a note's frontmatter to exclude it from the tag tree. The note still appears under **Notes** and **Untagged**.

```yaml
---
tags: [project]
ignore_tags: true
---
```

## Development

```bash
npm install
npm run build      # production build → main.js
npm run dev        # watch mode
npm run gen-icons  # regenerate the Lucide icon list (after lucide package update)
```

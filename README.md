# Cinnamon Theme Builder (`ctb`)

Global CLI to scaffold, build, live-test, and package modular **Cinnamon** desktop themes (Cinnamon Shell, GTK 2/3/4, Metacity, dynamic PNG thumbnails, `index.theme`, and `.zip` releases).

## Installation

**Prerequisites:** Node.js 18+.

```bash
# Install globally from npm
npm install -g cinnamon-theme-builder

# Or link locally during development
npm install
npm link
```

## Commands

| Command | Description |
| --- | --- |
| `ctb init [dir]` | Download the starter template from `murilo-henrique060/cinnamon-theme-builder` into `[dir]` (default `.`) |
| `ctb build [variant...]` | Build all variants (or specified ones) into `dist/<variant>/` and package zips into `dist/release/` |
| `ctb build --no-zip` | Build themes without generating `.zip` files |
| `ctb dev <variant>` | Live-test a variant: build, symlink into `~/.themes/`, apply via `gsettings`, watch `src/` & `theme.json`, restore on `Ctrl+C` |
| `ctb dev <variant> --no-apply` | Live-test without automatically switching active desktop themes |
| `ctb clean` | Remove the `dist/` directory |

### `ctb init` Options

- `--repo <owner/repo>` — Override the GitHub template repository (default: `murilo-henrique060/cinnamon-theme-builder`)
- `--branch <branch>` — Override the template branch (default: `main`)
- `--force` — Extract into a non-empty directory

## Project Configuration (`theme.json`)

Place a `theme.json` file at the root of your theme project (outside `src/`) to configure `index.theme` metadata and the combined release archive name:

```json
{
  "name": "My Cinnamon Theme",
  "version": "1.0.0",
  "comment": "Modular Cinnamon & GTK theme",
  "author": "Your Name",
  "license": "GPL-3.0",
  "buttonLayout": "close,minimize,maximize:menu",
  "iconTheme": "",
  "cursorTheme": "",
  "variants": {
    "plain-dark": {
      "name": "Plain-Dark",
      "comment": "Neutral dark Cinnamon & GTK theme"
    },
    "plain-light": {
      "name": "Plain-Light",
      "comment": "Neutral light Cinnamon & GTK theme"
    }
  }
}
```

Any variant in `src/variants/*.scss` not listed in `variants` automatically inherits top-level defaults and derives a title-cased display name.

## Release Packaging (`dist/release/`)

Running `ctb build` generates:

- `dist/<variant>/` — Unpacked, ready-to-copy theme folders
- `dist/release/<variant>.zip` — Individual zip archive for each built variant (extractable directly into `~/.themes/`)
- `dist/release/<slug>-all.zip` — Combined archive containing all built variants

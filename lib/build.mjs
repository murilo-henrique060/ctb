/**
 * Build complete Cinnamon themes (cinnamon, gtk-2.0, gtk-3.0, gtk-4.0, metacity-1, index.theme)
 * from src/variants/*.scss into dist/<variant>/ and optionally zip into dist/release/.
 */

import fs from "node:fs";
import path from "node:path";
import * as sass from "sass";
import {
  formatIndexTheme,
  getProjectPaths,
  loadThemeConfig,
  resolveVariantMeta,
  toSlug,
} from "./config.mjs";
import {
  renderCinnamonThumbnail,
  renderGtkThumbnail,
  renderMetacityThumbnail,
} from "./thumbnails.mjs";
import { createAllVariantsZip, createVariantZip } from "./zip.mjs";

function extractVariantTokens(variantPath, paths) {
  const source = fs.readFileSync(variantPath, "utf8");
  const probe =
    '@use "sass:color";\n' +
    source.replace(/@use\s+["']\.\.\/cinnamon["']\s*;/g, "") +
    `
:root {
  --bg: #{colors.$bg};
  --bg-elevated: #{colors.$bg-elevated};
  --bg-dark: #{colors.$bg-dark};
  --bg-crust: #{colors.$bg-crust};
  --fg: #{colors.$fg};
  --fg-r: #{math.round(color.channel(colors.$fg, "red", $space: rgb))};
  --fg-g: #{math.round(color.channel(colors.$fg, "green", $space: rgb))};
  --fg-b: #{math.round(color.channel(colors.$fg, "blue", $space: rgb))};
  --on-accent: #{colors.$on-accent};
  --accent: #{colors.$accent};
  --accent-r: #{math.round(color.channel(colors.$accent, "red", $space: rgb))};
  --accent-g: #{math.round(color.channel(colors.$accent, "green", $space: rgb))};
  --accent-b: #{math.round(color.channel(colors.$accent, "blue", $space: rgb))};
  --accent-strong: #{colors.$accent-strong};
  --error: #{colors.$error};
  --warning: #{colors.$warning};
  --success: #{colors.$success};
  --link: #{colors.$link};
  --wm-close: #{colors.$wm-close};
  --wm-close-active: #{colors.$wm-close-active};
  --wm-maximize: #{colors.$wm-maximize};
  --wm-maximize-active: #{colors.$wm-maximize-active};
  --wm-minimize: #{colors.$wm-minimize};
  --wm-minimize-active: #{colors.$wm-minimize-active};
  --panel-bg: #{colors.$panel-bg};
  --fg-secondary: #{colors.$fg-secondary};
  --fg-disabled: #{colors.$fg-disabled};
  --border-color: #{colors.$border-color};
  --border-outer: #{colors.$border-outer};
  --border-radius: #{colors.$border-radius};
  --border-radius-lg: #{colors.$border-radius-lg};
}
`;

  const result = sass.compileString('@use "sass:math";\n' + probe, {
    loadPaths: [paths.variantsDir, paths.srcDir],
    sourceMap: false,
  });

  const tokens = {};
  for (const match of result.css.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function recolorGtkCss(cssText, tokens) {
  const fgRgb = `${tokens["fg-r"]}, ${tokens["fg-g"]}, ${tokens["fg-b"]}`;
  const accentRgb = `${tokens["accent-r"]}, ${tokens["accent-g"]}, ${tokens["accent-b"]}`;

  let out = cssText
    .replace(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([0-9.]+)\s*\)/g, `rgba(${fgRgb}, $1)`)
    .replace(/rgba\(\s*245\s*,\s*194\s*,\s*231\s*,\s*([0-9.]+)\s*\)/g, `rgba(${accentRgb}, $1)`)
    .replace(/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.87\s*\)/g, tokens["on-accent"]);

  const hexMap = new Map([
    ["#1e1e2e", tokens["bg"]],
    ["#313244", tokens["bg-elevated"]],
    ["#393947", tokens["bg-elevated"]],
    ["#353543", tokens["bg-elevated"]],
    ["#11111b", tokens["bg-dark"]],
    ["#0b0b12", tokens["bg-crust"]],
    ["#060609", tokens["bg-crust"]],
    ["#ffffff", tokens["fg"]],
    ["#f5c2e7", tokens["accent"]],
    ["#ea76cb", tokens["accent-strong"]],
    ["#f44336", tokens["error"]],
    ["#fbc02d", tokens["warning"]],
    ["#66bb6a", tokens["success"]],
    ["#3c84f7", tokens["link"]],
    ["#f38ba8", tokens["wm-close"]],
    ["#ed547e", tokens["wm-close-active"]],
    ["#a6e3a1", tokens["wm-maximize"]],
    ["#79d572", tokens["wm-maximize-active"]],
    ["#f9e2af", tokens["wm-minimize"]],
    ["#f5cd76", tokens["wm-minimize-active"]],
  ]);

  const pattern = new RegExp(
    [...hexMap.keys()].map(escapeRegExp).join("|") + "(?![0-9a-fA-F])",
    "gi"
  );
  out = out.replace(pattern, (match) => hexMap.get(match.toLowerCase()) ?? match);
  return out;
}

function buildGtkFolder(versionDirName, outThemeDir, tokens, paths) {
  const srcGtkDir = path.join(paths.templatesDir, versionDirName);
  if (!fs.existsSync(srcGtkDir)) return;

  const outGtkDir = path.join(outThemeDir, versionDirName);
  copyDirRecursive(srcGtkDir, outGtkDir);

  for (const cssFile of ["gtk.css", "gtk-dark.css"]) {
    const filePath = path.join(outGtkDir, cssFile);
    if (fs.existsSync(filePath)) {
      const original = fs.readFileSync(filePath, "utf8");
      fs.writeFileSync(filePath, recolorGtkCss(original, tokens), "utf8");
    }
  }
}

function buildGtk2Folder(outThemeDir, tokens, paths) {
  const srcGtk2Dir = path.join(paths.templatesDir, "gtk-2.0");
  if (!fs.existsSync(srcGtk2Dir)) return;

  const outGtk2Dir = path.join(outThemeDir, "gtk-2.0");
  copyDirRecursive(srcGtk2Dir, outGtk2Dir);

  const gtkrcPath = path.join(outGtk2Dir, "gtkrc");
  if (fs.existsSync(gtkrcPath)) {
    const gtkrc = [
      `# Auto-generated GTK 2 color scheme`,
      `gtk-color-scheme = "text_color:${tokens["fg"]}\\nbase_color:${tokens["bg"]}"`,
      `gtk-color-scheme = "fg_color:${tokens["fg"]}\\nbg_color:${tokens["bg"]}"`,
      `gtk-color-scheme = "selected_fg_color:${tokens["on-accent"]}\\nselected_bg_color:${tokens["accent"]}"`,
      `gtk-color-scheme = "titlebar_fg_color:${tokens["fg"]}\\ntitlebar_bg_color:${tokens["bg-dark"]}"`,
      `gtk-color-scheme = "menu_color:${tokens["bg"]}"`,
      `gtk-color-scheme = "tooltip_fg_color:${tokens["fg"]}\\ntooltip_bg_color:${tokens["bg-dark"]}"`,
      `gtk-color-scheme = "link_color:${tokens["link"]}\\nvisited_link_color:${tokens["accent"]}"`,
      "",
      "gtk-auto-mnemonics              = 1",
      "gtk-primary-button-warps-slider = 1",
      "",
      'include "main.rc"',
      'include "apps.rc"',
      'include "hacks.rc"',
      "",
    ].join("\n");
    fs.writeFileSync(gtkrcPath, gtkrc, "utf8");
  }
}

function buildMetacityFolder(outThemeDir, tokens, paths) {
  const srcMetacityDir = path.join(paths.templatesDir, "metacity-1");
  if (!fs.existsSync(srcMetacityDir)) return;

  const outMetacityDir = path.join(outThemeDir, "metacity-1");
  copyDirRecursive(srcMetacityDir, outMetacityDir);

  const assetsDir = path.join(outMetacityDir, "assets");
  if (fs.existsSync(assetsDir)) {
    for (const file of fs.readdirSync(assetsDir)) {
      if (!file.endsWith(".svg")) continue;
      const svgPath = path.join(assetsDir, file);
      const svgText = fs
        .readFileSync(svgPath, "utf8")
        .replace(/#ffffff(?![0-9a-fA-F])/gi, tokens["fg"]);
      fs.writeFileSync(svgPath, svgText, "utf8");
    }
  }
}

export function buildVariant(variantPath, paths = getProjectPaths(), config = loadThemeConfig(paths.root)) {
  const name = path.basename(variantPath, ".scss");
  const outThemeDir = path.join(paths.distDir, name);
  const outCinnamonDir = path.join(outThemeDir, "cinnamon");
  const outAssetsDir = path.join(outCinnamonDir, "assets");

  fs.rmSync(outThemeDir, { recursive: true, force: true });
  fs.mkdirSync(outAssetsDir, { recursive: true });

  // 1. Evaluate effective Sass color tokens
  const tokens = extractVariantTokens(variantPath, paths);

  // 2. Compile Cinnamon SCSS -> cinnamon/cinnamon.css
  const compiled = sass.compile(variantPath, {
    loadPaths: [paths.srcDir],
    sourceMap: false,
  });
  fs.writeFileSync(path.join(outCinnamonDir, "cinnamon.css"), compiled.css + "\n", "utf8");

  // 3. Copy + recolor Cinnamon SVG assets
  const svgColorMap = new Map([
    ["#f5c2e7", tokens["accent"]],
    ["#ea76cb", tokens["accent-strong"]],
    ["#f38ba8", tokens["wm-close"]],
    ["#ed547e", tokens["wm-close-active"]],
    ["#f75a61", tokens["wm-close"]],
    ["#ff7a80", tokens["wm-close"]],
    ["#d8354a", tokens["wm-close-active"]],
  ]);
  const svgPattern = new RegExp(
    [...svgColorMap.keys()].map(escapeRegExp).join("|") + "(?![0-9a-fA-F])",
    "gi"
  );

  if (fs.existsSync(paths.assetsDir)) {
    for (const file of fs.readdirSync(paths.assetsDir).sort()) {
      if (file.endsWith(".svg")) {
        const svgText = fs
          .readFileSync(path.join(paths.assetsDir, file), "utf8")
          .replace(svgPattern, (m) => svgColorMap.get(m.toLowerCase()) ?? m);
        fs.writeFileSync(path.join(outAssetsDir, file), svgText, "utf8");
      }
    }
  }

  // 4. Build GTK 2, GTK 3, GTK 4, and Metacity folders
  buildGtk2Folder(outThemeDir, tokens, paths);
  buildGtkFolder("gtk-3.0", outThemeDir, tokens, paths);
  buildGtkFolder("gtk-4.0", outThemeDir, tokens, paths);
  buildMetacityFolder(outThemeDir, tokens, paths);

  // 5. Generate matching PNG thumbnails per variant
  const cinnamonThumb = renderCinnamonThumbnail(tokens);
  const gtkThumb = renderGtkThumbnail(tokens);
  const metacityThumb = renderMetacityThumbnail(tokens);

  fs.writeFileSync(path.join(outCinnamonDir, "thumbnail.png"), cinnamonThumb);
  if (fs.existsSync(path.join(outThemeDir, "gtk-3.0"))) {
    fs.writeFileSync(path.join(outThemeDir, "gtk-3.0", "thumbnail.png"), gtkThumb);
  }
  if (fs.existsSync(path.join(outThemeDir, "gtk-4.0"))) {
    fs.writeFileSync(path.join(outThemeDir, "gtk-4.0", "thumbnail.png"), gtkThumb);
  }
  if (fs.existsSync(path.join(outThemeDir, "metacity-1"))) {
    fs.writeFileSync(path.join(outThemeDir, "metacity-1", "thumbnail.png"), metacityThumb);
  }

  // 6. Generate index.theme from theme.json metadata
  const meta = resolveVariantMeta(name, config);
  const indexTheme = formatIndexTheme(meta);
  fs.writeFileSync(path.join(outThemeDir, "index.theme"), indexTheme, "utf8");

  return outThemeDir;
}

export async function runBuild(rawArgs = [], rootDir = process.cwd()) {
  const paths = getProjectPaths(rootDir);

  if (!fs.existsSync(paths.variantsDir)) {
    throw new Error(
      `No src/variants/ directory found in ${paths.root}. Run this command inside a Cinnamon theme project (or run 'ctb init').`
    );
  }

  const noZip = rawArgs.includes("--no-zip");
  const positional = rawArgs.filter((a) => !a.startsWith("--"));
  const config = loadThemeConfig(paths.root);

  let targets;
  if (positional.length > 0) {
    targets = positional.map((v) =>
      path.join(paths.variantsDir, `${v.replace(/\.scss$/, "")}.scss`)
    );
    const missing = targets.filter((t) => !fs.existsSync(t));
    if (missing.length > 0) {
      throw new Error(`Variant(s) not found: ${missing.join(", ")}`);
    }
  } else {
    targets = fs
      .readdirSync(paths.variantsDir)
      .filter((f) => f.endsWith(".scss"))
      .sort()
      .map((f) => path.join(paths.variantsDir, f));
  }

  if (targets.length === 0) {
    throw new Error("No variants found in src/variants/.");
  }

  const built = [];
  for (const variantPath of targets) {
    const outDir = buildVariant(variantPath, paths, config);
    const name = path.basename(variantPath, ".scss");
    built.push({ name, outDir });
    console.log(`Built   ${name.padEnd(20)} -> ${path.relative(paths.root, outDir)}`);
  }

  if (!noZip) {
    fs.mkdirSync(paths.releaseDir, { recursive: true });
    for (const { name, outDir } of built) {
      const { zipPath } = await createVariantZip(name, outDir, paths.releaseDir);
      console.log(`Zipped  ${name.padEnd(20)} -> ${path.relative(paths.root, zipPath)}`);
    }

    if (positional.length === 0 || built.length > 1) {
      const bundleSlug = toSlug(config.name, "themes");
      const { zipPath } = await createAllVariantsZip(bundleSlug, built, paths.releaseDir);
      console.log(`Zipped  ${"all variants".padEnd(20)} -> ${path.relative(paths.root, zipPath)}`);
    }
  }
}

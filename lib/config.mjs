/**
 * Project path resolution and theme.json configuration loader.
 */

import fs from "node:fs";
import path from "node:path";

export function getProjectPaths(rootDir = process.cwd()) {
  const root = path.resolve(rootDir);
  const srcDir = path.join(root, "src");
  const distDir = path.join(root, "dist");
  return {
    root,
    srcDir,
    variantsDir: path.join(srcDir, "variants"),
    assetsDir: path.join(srcDir, "assets"),
    templatesDir: path.join(srcDir, "templates"),
    distDir,
    releaseDir: path.join(distDir, "release"),
    configPath: path.join(root, "theme.json"),
  };
}

export function loadThemeConfig(rootDir = process.cwd()) {
  const { configPath } = getProjectPaths(rootDir);
  if (!fs.existsSync(configPath)) {
    return {};
  }

  let raw;
  try {
    raw = fs.readFileSync(configPath, "utf8");
  } catch (err) {
    throw new Error(`Failed to read theme.json: ${err.message}`);
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("theme.json must contain a JSON object.");
    }
    return parsed;
  } catch (err) {
    throw new Error(`Invalid JSON in theme.json: ${err.message}`);
  }
}

export function toDisplayName(variantName) {
  return variantName
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join("-");
}

export function toSlug(name, fallback = "themes") {
  if (!name || typeof name !== "string") return fallback;
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

export function resolveVariantMeta(variantName, config = {}) {
  const variantCfg =
    config.variants && typeof config.variants === "object"
      ? config.variants[variantName] || {}
      : {};

  return {
    name: variantCfg.name || toDisplayName(variantName),
    comment:
      variantCfg.comment ||
      config.comment ||
      `Cinnamon & GTK theme built from variant '${variantName}'`,
    gtkTheme: variantCfg.gtkTheme || variantName,
    metacityTheme: variantCfg.metacityTheme || variantName,
    iconTheme: variantCfg.iconTheme ?? config.iconTheme ?? "",
    cursorTheme: variantCfg.cursorTheme ?? config.cursorTheme ?? "",
    buttonLayout:
      variantCfg.buttonLayout ||
      config.buttonLayout ||
      "close,minimize,maximize:menu",
  };
}

export function formatIndexTheme(meta) {
  const lines = [
    "[Desktop Entry]",
    "Type=X-GNOME-Metatheme",
    `Name=${meta.name}`,
    `Comment=${meta.comment}`,
    "Encoding=UTF-8",
    "",
    "[X-GNOME-Metatheme]",
    `GtkTheme=${meta.gtkTheme}`,
    `MetacityTheme=${meta.metacityTheme}`,
  ];

  if (meta.iconTheme) {
    lines.push(`IconTheme=${meta.iconTheme}`);
  }
  if (meta.cursorTheme) {
    lines.push(`CursorTheme=${meta.cursorTheme}`);
  }

  lines.push(`ButtonLayout=${meta.buttonLayout}`, "");
  return lines.join("\n");
}

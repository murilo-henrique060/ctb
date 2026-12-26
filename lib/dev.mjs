/**
 * Live-test a complete Cinnamon theme variant:
 * 1. Builds the variant into dist/<variant>/
 * 2. Creates a symlink at ~/.themes/<variant> -> dist/<variant>
 * 3. Applies Desktop, GTK Applications, and Window Border themes in Cinnamon (via gsettings)
 * 4. Watches src/ and theme.json for changes, rebuilding & reloading live on save
 * 5. On Ctrl+C (SIGINT/SIGTERM), restores previous themes and removes the symlink
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildVariant } from "./build.mjs";
import { getProjectPaths, loadThemeConfig } from "./config.mjs";

const THEME_KEYS = [
  { schema: "org.cinnamon.theme", key: "name", label: "Desktop" },
  { schema: "org.cinnamon.desktop.interface", key: "gtk-theme", label: "GTK" },
  { schema: "org.cinnamon.desktop.wm.preferences", key: "theme", label: "WM" },
];

function listVariants(variantsDir) {
  return fs
    .readdirSync(variantsDir)
    .filter((f) => f.endsWith(".scss"))
    .map((f) => path.basename(f, ".scss"))
    .sort();
}

function gsettingsGet(schema, key) {
  try {
    const out = execFileSync("gsettings", ["get", schema, key], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out.replace(/^['"]|['"]$/g, "");
  } catch {
    return null;
  }
}

function gsettingsSet(schema, key, value) {
  try {
    execFileSync("gsettings", ["set", schema, key, value], {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

function reloadThemes(themeName, fallbackName) {
  let shellReloaded = false;
  try {
    execFileSync(
      "dbus-send",
      [
        "--session",
        "--dest=org.Cinnamon",
        "--type=method_call",
        "/org/Cinnamon",
        "org.Cinnamon.Eval",
        "string:Main.themeManager._changeTheme();",
      ],
      { stdio: "ignore" }
    );
    shellReloaded = true;
  } catch {
    const tmp = fallbackName && fallbackName !== themeName ? fallbackName : "";
    gsettingsSet("org.cinnamon.theme", "name", tmp);
    shellReloaded = gsettingsSet("org.cinnamon.theme", "name", themeName);
  }

  const tmpGtk = fallbackName && fallbackName !== themeName ? fallbackName : "Adwaita";
  gsettingsSet("org.cinnamon.desktop.interface", "gtk-theme", tmpGtk);
  gsettingsSet("org.cinnamon.desktop.interface", "gtk-theme", themeName);
  gsettingsSet("org.cinnamon.desktop.wm.preferences", "theme", tmpGtk);
  gsettingsSet("org.cinnamon.desktop.wm.preferences", "theme", themeName);

  return shellReloaded;
}

export function runDev(rawArgs = [], rootDir = process.cwd()) {
  const paths = getProjectPaths(rootDir);

  if (!fs.existsSync(paths.variantsDir)) {
    throw new Error(
      `No src/variants/ directory found in ${paths.root}. Run this command inside a Cinnamon theme project (or run 'ctb init').`
    );
  }

  const noApply = rawArgs.includes("--no-apply") || Boolean(process.env.THEMES_DIR);
  const positional = rawArgs.filter((a) => !a.startsWith("--"));

  const available = listVariants(paths.variantsDir);
  if (positional.length === 0) {
    console.error("Usage: ctb dev <variant> [--no-apply]");
    console.error(`Available variants: ${available.join(", ")}`);
    process.exit(1);
  }

  const variantName = positional[0].replace(/\.scss$/, "");
  const variantPath = path.join(paths.variantsDir, `${variantName}.scss`);
  if (!fs.existsSync(variantPath)) {
    console.error(`Error: variant '${variantName}' not found.`);
    console.error(`Available variants: ${available.join(", ")}`);
    process.exit(1);
  }

  const themesDir = process.env.THEMES_DIR || path.join(os.homedir(), ".themes");
  const linkPath = path.join(themesDir, variantName);

  if (fs.existsSync(linkPath)) {
    const stat = fs.lstatSync(linkPath);
    if (!stat.isSymbolicLink()) {
      console.error(
        `Error: '${linkPath}' already exists and is not a symlink. Refusing to overwrite.`
      );
      process.exit(1);
    }
  }

  // 1. Initial build
  const outDir = buildVariant(variantPath, paths, loadThemeConfig(paths.root));
  console.log(`Built '${variantName}' -> ${outDir}`);

  // 2. Create symlink in ~/.themes/<variant>
  fs.mkdirSync(themesDir, { recursive: true });
  try {
    fs.unlinkSync(linkPath);
  } catch {
    // Ignore if it didn't exist (including broken symlink)
  }
  fs.symlinkSync(outDir, linkPath, "dir");
  console.log(`Linked ${linkPath} -> ${outDir}`);

  // 3. Apply Desktop + GTK + WM themes in Cinnamon (best-effort)
  const previousThemes = new Map();
  let appliedAny = false;
  if (!noApply) {
    for (const { schema, key, label } of THEME_KEYS) {
      const prev = gsettingsGet(schema, key);
      if (prev !== null) previousThemes.set(`${schema}:${key}`, { schema, key, prev });
      if (gsettingsSet(schema, key, variantName)) {
        appliedAny = true;
        console.log(`Applied ${label} theme '${variantName}' (previous: '${prev ?? "unknown"}')`);
      }
    }
    if (!appliedAny) {
      console.log(`Select '${variantName}' in System Settings -> Themes to preview.`);
    }
  }

  // 4. Watch src/ and theme.json for changes
  let debounceTimer = null;
  function scheduleRebuild(changedFile) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const time = new Date().toLocaleTimeString();
      try {
        buildVariant(variantPath, paths, loadThemeConfig(paths.root));
        if (appliedAny) {
          const prevShell = previousThemes.get("org.cinnamon.theme:name")?.prev;
          reloadThemes(variantName, prevShell);
        }
        console.log(`[${time}] Rebuilt '${variantName}' (${changedFile})`);
      } catch (err) {
        console.error(`[${time}] Build error:\n${err.message}`);
      }
    }, 150);
  }

  const watchers = [];
  watchers.push(
    fs.watch(paths.srcDir, { recursive: true }, (_eventType, filename) => {
      if (!filename || (!filename.endsWith(".scss") && !filename.endsWith(".svg"))) return;
      if (filename.startsWith("templates" + path.sep)) return;
      scheduleRebuild(filename);
    })
  );

  if (fs.existsSync(paths.configPath)) {
    watchers.push(
      fs.watch(paths.configPath, () => {
        scheduleRebuild("theme.json");
      })
    );
  }

  console.log(`Watching src/ and theme.json for changes... Press Ctrl+C to stop and clean up.`);

  // 5. Clean up on Ctrl+C / SIGTERM
  let cleanedUp = false;
  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;

    clearTimeout(debounceTimer);
    for (const watcher of watchers) {
      watcher.close();
    }

    if (appliedAny) {
      for (const { schema, key, prev } of previousThemes.values()) {
        if (prev && prev !== variantName) {
          gsettingsSet(schema, key, prev);
        }
      }
      console.log("\nRestored previous Cinnamon/GTK/WM themes");
    }

    try {
      if (fs.lstatSync(linkPath).isSymbolicLink()) {
        fs.unlinkSync(linkPath);
        console.log(`Removed symlink ${linkPath}`);
      }
    } catch {
      // Already removed
    }

    process.exit(0);
  }

  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
}

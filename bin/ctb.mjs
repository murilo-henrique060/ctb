#!/usr/bin/env node
/**
 * ctb - Cinnamon Theme Builder CLI
 *
 * Usage:
 *   ctb init [dir] [--repo <owner/repo>] [--branch <branch>] [--force]
 *   ctb build [variant...] [--no-zip]
 *   ctb dev <variant> [--no-apply]
 *   ctb clean
 *   ctb --help | --version
 */

import fs from "node:fs";
import path from "node:path";
import { runBuild } from "../lib/build.mjs";
import { runDev } from "../lib/dev.mjs";
import { runInit } from "../lib/init.mjs";

const pkg = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")
);

function printHelp() {
  console.log(`cinnamon-theme-builder (ctb) v${pkg.version}

Usage:
  ctb <command> [options]

Commands:
  init [dir]              Scaffold a new Cinnamon theme project from GitHub
    --repo <owner/repo>   Template repository (default: murilo-henrique060/cinnamon-theme-builder)
    --branch <branch>     Branch name (default: main)
    --force               Allow extracting into a non-empty directory

  build [variant...]      Build theme variants into dist/ and zip into dist/release/
    --no-zip              Skip creating zip archives in dist/release/

  dev <variant>           Live-test a variant (symlink, apply, watch, Ctrl+C to restore)
    --no-apply            Skip automatic gsettings theme switching

  clean                   Remove the dist/ directory in the current project

Options:
  -h, --help              Show this help message
  -v, --version           Show CLI version
`);
}

function runClean() {
  const distDir = path.join(process.cwd(), "dist");
  if (fs.existsSync(distDir)) {
    fs.rmSync(distDir, { recursive: true, force: true });
    console.log(`Removed ${distDir}`);
  } else {
    console.log("Nothing to clean (dist/ does not exist).");
  }
}

async function main() {
  const [command, ...args] = process.argv.slice(2);

  if (!command || command === "-h" || command === "--help" || command === "help") {
    printHelp();
    return;
  }

  if (command === "-v" || command === "--version") {
    console.log(pkg.version);
    return;
  }

  switch (command) {
    case "init":
      await runInit(args);
      break;
    case "build":
      await runBuild(args);
      break;
    case "dev":
      runDev(args);
      break;
    case "clean":
      runClean();
      break;
    default:
      console.error(`Unknown command: '${command}'\n`);
      printHelp();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});

/**
 * Scaffold a new Cinnamon theme project by downloading the latest tarball
 * from the cinnamon-theme-builder GitHub repository.
 */

import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import * as tar from "tar";

const DEFAULT_REPO = "murilo-henrique060/cinnamon-theme-builder";
const DEFAULT_BRANCH = "main";

function parseInitArgs(rawArgs) {
  let dir = ".";
  let repo = DEFAULT_REPO;
  let branch = DEFAULT_BRANCH;
  let force = false;

  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (arg === "--force" || arg === "-f") {
      force = true;
    } else if (arg === "--repo" && rawArgs[i + 1]) {
      repo = rawArgs[++i];
    } else if (arg === "--branch" && rawArgs[i + 1]) {
      branch = rawArgs[++i];
    } else if (!arg.startsWith("-")) {
      dir = arg;
    }
  }

  return { dir, repo, branch, force };
}

export async function runInit(rawArgs = [], cwd = process.cwd()) {
  const { dir, repo, branch, force } = parseInitArgs(rawArgs);
  const targetDir = path.resolve(cwd, dir);

  if (fs.existsSync(targetDir)) {
    const entries = fs.readdirSync(targetDir);
    if (entries.length > 0 && !force) {
      throw new Error(
        `Target directory '${targetDir}' is not empty. Use --force to overwrite.`
      );
    }
  } else {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const tarballUrl = `https://github.com/${repo}/archive/refs/heads/${branch}.tar.gz`;
  console.log(`Downloading template from ${repo} (${branch})...`);

  const response = await fetch(tarballUrl, { redirect: "follow" });
  if (!response.ok || !response.body) {
    throw new Error(
      `Failed to download template from ${tarballUrl} (HTTP ${response.status} ${response.statusText})`
    );
  }

  await pipeline(
    Readable.fromWeb(response.body),
    tar.x({
      cwd: targetDir,
      strip: 1,
    })
  );

  console.log(`\nInitialized Cinnamon theme project in ${targetDir}`);
  console.log("\nNext steps:");
  if (dir !== ".") {
    console.log(`  cd ${dir}`);
  }
  console.log("  ctb build              # Build all variants and release zips");
  console.log("  ctb dev plain-dark     # Live-test a variant with auto-reload");
}

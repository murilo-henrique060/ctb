/**
 * Zip packaging for built themes inside dist/release/.
 */

import fs from "node:fs";
import path from "node:path";
import archiver from "archiver";

function writeZip(zipPath, entries) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(zipPath), { recursive: true });
    const output = fs.createWriteStream(zipPath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", () => resolve({ zipPath, bytes: archive.pointer() }));
    output.on("error", reject);
    archive.on("warning", (err) => {
      if (err.code !== "ENOENT") reject(err);
    });
    archive.on("error", reject);

    archive.pipe(output);
    for (const { dirPath, destName } of entries) {
      archive.directory(dirPath, destName);
    }
    archive.finalize();
  });
}

export function createVariantZip(variantName, variantDir, releaseDir) {
  const zipPath = path.join(releaseDir, `${variantName}.zip`);
  return writeZip(zipPath, [{ dirPath: variantDir, destName: variantName }]);
}

export function createAllVariantsZip(bundleSlug, builtVariants, releaseDir) {
  const zipPath = path.join(releaseDir, `${bundleSlug}-all.zip`);
  const entries = builtVariants.map(({ name, outDir }) => ({
    dirPath: outDir,
    destName: name,
  }));
  return writeZip(zipPath, entries);
}

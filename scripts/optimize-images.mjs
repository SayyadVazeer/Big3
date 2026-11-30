/**
 * Converts .cache/images-src originals into sized WebP files in site/images.
 * Run after scripts/fetch-images.mjs (or use: npm run images).
 */
import { readFile, readdir, stat, unlink, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC_DIR = path.join(ROOT, ".cache", "images-src");
const OUT_DIR = path.join(ROOT, "site", "images");
const MANIFEST = path.join(ROOT, ".cache", "manifest.json");

const QUALITY = 78;

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

async function main() {
  const manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
  await mkdir(OUT_DIR, { recursive: true });

  let before = 0;
  let after = 0;

  for (const item of manifest) {
    const srcPath = path.join(SRC_DIR, item.src);
    const outPath = path.join(OUT_DIR, item.out);

    const srcStat = await stat(srcPath);
    before += srcStat.size;

    const info = await sharp(srcPath)
      .resize({ width: item.width, withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 5 })
      .toFile(outPath);

    after += info.size;
    console.log(`  ${item.out.padEnd(42)} ${String(info.width).padStart(4)}px  ${kb(info.size)}`);
  }

  // Drop the old JPEGs that shipped in the first build.
  for (const file of await readdir(OUT_DIR)) {
    if (file.endsWith(".jpg") || file.endsWith(".jpeg") || file.endsWith(".png")) {
      await unlink(path.join(OUT_DIR, file));
    }
  }

  const saved = ((1 - after / before) * 100).toFixed(1);
  console.log(`\n${manifest.length} images: ${kb(before)} -> ${kb(after)} (${saved}% smaller)`);
}

main().catch((err) => {
  console.error("FAILED:", err.message);
  process.exit(1);
});

// news-image-20261126: place the pre-rendered front page in the output dir.
//
// The repository ships entry.png, a dense 1024x1024 front page that sums
// up the world's news of Thursday 26 November 2026 in thirty dated
// stories. This program copies that file to /output/entry.png (or to the
// directory named by $MAKEFUN_OUTPUT_DIR). The copy is byte for byte, so
// every run produces the same file and no network is needed.
//
// Before anything is written, the image is measured against the
// competition's own limits: it must really be a PNG, whole down to its
// closing IEND chunk, no bigger than 1024 by 1024 pixels and no bigger
// than 1 MiB. A file that fails any of those stops the run with an error
// instead of reaching the grader. The write itself goes to a temporary
// file that is renamed into place, so an interrupted run never leaves a
// half-written entry.png behind.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const sourcePath = join(scriptDir, "entry.png");
const targetPath = join(outputDir, "entry.png");

function measureImage(image: Buffer): { width: number; height: number } {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (image.length < 33 || !image.subarray(0, 8).equals(signature)) {
    throw new Error("entry.png does not start with the PNG signature");
  }
  const width = image.readUInt32BE(16);
  const height = image.readUInt32BE(20);
  if (width > 1024 || height > 1024) {
    throw new Error(`entry.png measures ${width}x${height}, past the 1024x1024 limit`);
  }
  if (image.length > 1048576) {
    throw new Error(`entry.png is ${image.length} bytes, past the 1 MiB limit`);
  }
  const closingChunk = Buffer.from([
    0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
  if (!image.subarray(image.length - 12).equals(closingChunk)) {
    throw new Error("entry.png is cut short: its closing IEND chunk is missing");
  }
  return { width, height };
}

function writeAtomically(destination: string, image: Buffer): void {
  mkdirSync(dirname(destination), { recursive: true });
  const staging = `${destination}.tmp-${process.pid}`;
  try {
    writeFileSync(staging, image);
    renameSync(staging, destination);
  } catch (err) {
    rmSync(staging, { force: true });
    throw err;
  }
}

const image = readFileSync(sourcePath);
const { width, height } = measureImage(image);
writeAtomically(targetPath, image);
console.log(`wrote ${targetPath} (${width}x${height}, ${image.length} bytes)`);

/**
 * Builds the loader that shops embed: src/widget/loader.ts → public/widget.js.
 * Fails when it grows past its budget, because it loads on every page of every shop.
 */
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { buildSync } from "esbuild";

const OUTPUT = "public/widget.js";
const LIMIT_BYTES = 10_000;

buildSync({
  entryPoints: ["src/widget/loader.ts"],
  outfile: OUTPUT,
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  charset: "utf8",
});

const file = readFileSync(OUTPUT);
console.log(`${OUTPUT}: ${file.length} bytes (${gzipSync(file).length} gzipped)`);
if (file.length > LIMIT_BYTES) {
  console.error(`The loader must stay under ${LIMIT_BYTES} bytes.`);
  process.exitCode = 1;
}

// Compiles each monster's QR sticker into the image target the phone camera tracks (media/ar/card-NN.mind), from
// qr-NN.png (tools/ar/qr.py), exactly as printed. Only the QR: the coloured card carries the same QR, and with both the
// camera would sometimes take a QR sticker for the much bigger card and blow the monster up.
// Run from tools/ar after `npm install --ignore-scripts && npm run fix`:  node compile-mind.mjs 09 10 13
// The browser compiler stalls in a hidden window, so this runs MindAR's offline compiler in Node instead.
import { OfflineCompiler } from "mind-ar/src/image-target/offline-compiler.js";
import { loadImage } from "canvas";
import * as tf from "@tensorflow/tfjs";
import { writeFileSync } from "fs";
import { fileURLToPath } from "url";

const dir = fileURLToPath(new URL("../../media/ar/", import.meta.url));
await tf.setBackend("cpu");
for (const id of process.argv.slice(2)) {
  const images = [await loadImage(`${dir}qr-${id}.png`)];
  const compiler = new OfflineCompiler();
  await compiler.compileImageTargets(images, () => {});
  const data = compiler.exportData();
  writeFileSync(`${dir}card-${id}.mind`, Buffer.from(data));
  console.log("mind", id, data.byteLength, "bytes");
}

// Compiles each printed sticker into the image targets the phone camera tracks (media/ar/card-NN.mind): target 0 is
// the full coloured card (card-NN.png), target 1 the black-and-white QR sticker (qr-NN.png, from tools/ar/qr.py).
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
  const images = [await loadImage(`${dir}card-${id}.png`), await loadImage(`${dir}qr-${id}.png`)];
  const compiler = new OfflineCompiler();
  await compiler.compileImageTargets(images, () => {});
  const data = compiler.exportData();
  writeFileSync(`${dir}card-${id}.mind`, Buffer.from(data));
  console.log("mind", id, data.byteLength, "bytes");
}

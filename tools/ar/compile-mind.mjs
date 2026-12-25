// Compiles each monster's QR stickers into the image targets the phone camera tracks (media/ar/card-NN.mind): target 0
// is the sticker with the name in the middle (qr-NN.png, tools/ar/qr.py), target 1 the first printing without a name
// (qr-NN-v1.png), so both kinds of sticker work. Monsters that never had that first printing get target 0 only. QR stickers only: the coloured card carries the same QR, and with it
// the camera would sometimes take a QR sticker for the much bigger card and blow the monster up.
// Run from tools/ar after `npm install --ignore-scripts && npm run fix`:  node compile-mind.mjs 09 10 13
// The browser compiler stalls in a hidden window, so this runs MindAR's offline compiler in Node instead.
import { OfflineCompiler } from "mind-ar/src/image-target/offline-compiler.js";
import { loadImage } from "canvas";
import * as tf from "@tensorflow/tfjs";
import { existsSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";

const dir = fileURLToPath(new URL("../../media/ar/", import.meta.url));
await tf.setBackend("cpu");
for (const id of process.argv.slice(2)) {
  const images = [await loadImage(`${dir}qr-${id}.png`)];
  if (existsSync(`${dir}qr-${id}-v1.png`)) images.push(await loadImage(`${dir}qr-${id}-v1.png`));
  const compiler = new OfflineCompiler();
  await compiler.compileImageTargets(images, () => {});
  const data = compiler.exportData();
  writeFileSync(`${dir}card-${id}.mind`, Buffer.from(data));
  console.log("mind", id, data.byteLength, "bytes");
}

import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const input = fileURLToPath(new URL('../data/airpods-studio/frames/', import.meta.url));
const output = fileURLToPath(new URL('../public/media/', import.meta.url));
const columns = 6;
const rows = 5;
const perAtlas = columns * rows;
const frame = index => input + 'frame-' + String(index).padStart(2, '0') + '.png';
const prefix = output + 'airpods-profile-';

async function packAtlas(tile, index) {
  const images = await Promise.all(Array.from({length: perAtlas}, async (_, position) => ({
    input: await sharp(frame(index * perAtlas + position)).resize(tile, tile).png().toBuffer(),
    left: (position % columns) * tile,
    top: Math.floor(position / columns) * tile,
  })));
  await sharp({create:{width:columns * tile,height:rows * tile,channels:4,background:'#0000'}})
    .composite(images)
    .webp({quality:91,smartSubsample:true})
    .toFile(prefix + tile + '-frames-' + index + '.webp');
}

await mkdir(output, { recursive: true });
await Promise.all([
  sharp(frame(0)).webp({quality:94}).toFile(prefix + 'closed.webp'),
  sharp(frame(2 * perAtlas - 1)).webp({quality:94}).toFile(prefix + 'open.webp'),
]);
for (const tile of [640,448]) {
  for (const index of [0,1]) await packAtlas(tile,index);
}

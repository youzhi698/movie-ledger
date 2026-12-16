// 生成 PWA 图标（纯 Node，零依赖）：玫红渐变圆角方块 + 白色播放三角
import zlib from 'node:zlib';
import fs from 'node:fs';

const SS = 4;
const c1 = [244, 63, 94], c2 = [159, 18, 57];

function render(size, bleed) {
  const S = size * SS, r = bleed ? 0 : S * 0.22, data = Buffer.alloc(S * S * 4);
  const cx = S / 2, tx = S * (bleed ? 0.118 : 0.124), ty = S * (bleed ? 0.19 : 0.2);
  const ax = cx - tx, ccx = cx + ty * 0.92;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x + 0.5, py = y + 0.5;
      const nx = Math.min(px, S - px), ny = Math.min(py, S - py);
      let a = 1;
      if (r > 0 && nx < r && ny < r) {
        const dx = r - nx, dy = r - ny;
        a = Math.sqrt(dx * dx + dy * dy) <= r ? 1 : 0;
      }
      if (!a) continue;
      const t = px / S * 0.35 + py / S * 0.65;
      let R = Math.round(c1[0] + (c2[0] - c1[0]) * t);
      let G = Math.round(c1[1] + (c2[1] - c1[1]) * t);
      let B = Math.round(c1[2] + (c2[2] - c1[2]) * t);
      const inTri = (px >= ax) && (px <= ccx) &&
        Math.abs(py - S / 2) <= ty * (1 - (px - ax) / (ccx - ax) * 0.999) + 0.001;
      if (inTri) { R = 255; G = 255; B = 255; }
      const i = (y * S + x) * 4;
      data[i] = R; data[i + 1] = G; data[i + 2] = B; data[i + 3] = 255;
    }
  }
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rr = 0, gg = 0, bb = 0, aa = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const i = ((y * SS + dy) * S + x * SS + dx) * 4;
          rr += data[i]; gg += data[i + 1]; bb += data[i + 2]; aa += data[i + 3];
        }
      }
      const n = SS * SS, o = (y * size + x) * 4;
      out[o] = Math.round(rr / n); out[o + 1] = Math.round(gg / n);
      out[o + 2] = Math.round(bb / n); out[o + 3] = Math.round(aa / n);
    }
  }
  return out;
}

const table = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  return c;
});
const crc32 = (buf) => {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = table[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function png(rgba, size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))
  ]);
}

for (const [name, size, bleed] of [['icon-180.png', 180, false], ['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-512-maskable.png', 512, true]]) {
  fs.writeFileSync(name, png(render(size, bleed), size));
  console.log('wrote', name, size);
}

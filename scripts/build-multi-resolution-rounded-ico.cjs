const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

// 1. Read source
const srcPath = path.resolve(__dirname, '../public/canonical-icon.png');
const src = PNG.sync.read(fs.readFileSync(srcPath));

function renderRoundedIcon(size) {
  const W = size;
  const H = size;
  const dst = new PNG({ width: W, height: H });

  const pad = Math.max(1, Math.round(W * 0.015)); // minimal margin for AA
  const rw = W - pad * 2;
  const rh = H - pad * 2;
  const radius = Math.round(rw * 0.14); // smooth gentle rounded corners (14%)

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;

      const left = pad;
      const right = pad + rw;
      const top = pad;
      const bottom = pad + rh;

      let alphaFactor = 0;

      if (x < left - 1 || x > right || y < top - 1 || y > bottom) {
        alphaFactor = 0;
      } else {
        const cx = Math.min(Math.max(x, left + radius), right - radius);
        const cy = Math.min(Math.max(y, top + radius), bottom - radius);
        const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);

        if (d <= radius - 0.5) {
          alphaFactor = 1;
        } else if (d >= radius + 0.5) {
          alphaFactor = 0;
        } else {
          alphaFactor = Math.min(1, Math.max(0, 0.5 - (d - radius)));
        }
      }

      if (alphaFactor <= 0) {
        dst.data[idx] = 0;
        dst.data[idx + 1] = 0;
        dst.data[idx + 2] = 0;
        dst.data[idx + 3] = 0;
        continue;
      }

      // Bilinear sampling
      const u = x / (W - 1);
      const v = y / (H - 1);
      const sx = u * (src.width - 1);
      const sy = v * (src.height - 1);

      const x0 = Math.floor(sx), x1 = Math.min(src.width - 1, x0 + 1);
      const y0 = Math.floor(sy), y1 = Math.min(src.height - 1, y0 + 1);
      const wx = sx - x0, wy = sy - y0;

      const i00 = (y0 * src.width + x0) * 4;
      const i10 = (y0 * src.width + x1) * 4;
      const i01 = (y1 * src.width + x0) * 4;
      const i11 = (y1 * src.width + x1) * 4;

      for (let c = 0; c < 3; c++) {
        const val =
          (1 - wx) * (1 - wy) * src.data[i00 + c] +
          wx * (1 - wy) * src.data[i10 + c] +
          (1 - wx) * wy * src.data[i01 + c] +
          wx * wy * src.data[i11 + c];
        dst.data[idx + c] = Math.round(val);
      }
      dst.data[idx + 3] = Math.round(alphaFactor * 255);
    }
  }

  return dst;
}

const sizes = [256, 128, 64, 48, 32, 24, 16];
const frames = sizes.map(sz => {
  const rendered = renderRoundedIcon(sz);
  const pngBuf = PNG.sync.write(rendered, { deflateLevel: 9 });
  return { size: sz, buf: pngBuf, png: rendered };
});

// Save 256 preview
fs.writeFileSync(path.resolve(__dirname, '../public/app-icon-preview.png'), frames[0].buf);
fs.writeFileSync(path.resolve(__dirname, '../public/app-icon-rounded.png'), frames[0].buf);

// Build Multi-Image ICO file
const count = frames.length;
const headerSize = 6 + count * 16;
let currentOffset = headerSize;

const dirEntries = [];
for (const f of frames) {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(f.size === 256 ? 0 : f.size, 0); // Width
  entry.writeUInt8(f.size === 256 ? 0 : f.size, 1); // Height
  entry.writeUInt8(0, 2);                          // Colors (0 for >8bpp)
  entry.writeUInt8(0, 3);                          // Reserved
  entry.writeUInt16LE(1, 4);                       // Planes
  entry.writeUInt16LE(32, 6);                      // Bit count
  entry.writeUInt32LE(f.buf.length, 8);             // Size
  entry.writeUInt32LE(currentOffset, 12);          // Offset
  dirEntries.push(entry);
  currentOffset += f.buf.length;
}

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);     // Reserved
header.writeUInt16LE(1, 2);     // Type = 1 (Icon)
header.writeUInt16LE(count, 4); // Count

const icoBuffer = Buffer.concat([
  header,
  ...dirEntries,
  ...frames.map(f => f.buf)
]);

console.log(`Generated Multi-Resolution ICO: ${icoBuffer.length} bytes containing ${count} resolutions [${sizes.join(', ')}]`);

const targets = [
  path.resolve(__dirname, '../installer/app.ico'),
  path.resolve(__dirname, '../app.ico'),
  path.resolve(__dirname, '../public/favicon.ico'),
  path.resolve(__dirname, '../public/app.ico'),
  path.resolve(__dirname, '../desktop-release/win-unpacked/resources/app/app.ico'),
  path.resolve(__dirname, '../desktop-release/win-unpacked/resources/app/public/favicon.ico'),
  path.resolve(__dirname, '../desktop-release/win-unpacked/resources/app/public/app.ico'),
];

targets.forEach((dest) => {
  const dir = path.dirname(dest);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dest, icoBuffer);
  console.log('Saved ICO to:', dest);
});


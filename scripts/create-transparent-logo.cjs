const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const srcPath = path.resolve(__dirname, '../public/Garage-crm-logo.png');
const src = PNG.sync.read(fs.readFileSync(srcPath));
const W = src.width;
const H = src.height;

const bgR = 254, bgG = 95, bgB = 1;

function colorDist(r, g, b) {
  const dr = r - bgR, dg = g - bgG, db = b - bgB;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

const transparentPng = new PNG({ width: W, height: H });

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const idx = (y * W + x) * 4;
    const r = src.data[idx];
    const g = src.data[idx + 1];
    const b = src.data[idx + 2];

    const d = colorDist(r, g, b);

    if (d < 35) {
      // Pure background
      transparentPng.data[idx] = 0;
      transparentPng.data[idx + 1] = 0;
      transparentPng.data[idx + 2] = 0;
      transparentPng.data[idx + 3] = 0;
    } else if (d < 75) {
      // Anti-aliased transition edge
      const t = (d - 35) / 40; // 0 to 1
      const alpha = Math.min(255, Math.max(0, Math.round(t * 255)));

      // Estimate foreground color: since foreground is black or white
      // Subtract the background contribution: C_fg = (C - (1-t)*C_bg) / t
      const fgR = Math.min(255, Math.max(0, Math.round((r - (1 - t) * bgR) / t)));
      const fgG = Math.min(255, Math.max(0, Math.round((g - (1 - t) * bgG) / t)));
      const fgB = Math.min(255, Math.max(0, Math.round((b - (1 - t) * bgB) / t)));

      transparentPng.data[idx] = fgR;
      transparentPng.data[idx + 1] = fgG;
      transparentPng.data[idx + 2] = fgB;
      transparentPng.data[idx + 3] = alpha;
    } else {
      // Fully opaque foreground
      transparentPng.data[idx] = r;
      transparentPng.data[idx + 1] = g;
      transparentPng.data[idx + 2] = b;
      transparentPng.data[idx + 3] = 255;
    }
  }
}

// Write to all target locations for transparent CRM logo
const transparentBuffer = PNG.sync.write(transparentPng, { deflateLevel: 9 });

const targets = [
  path.resolve(__dirname, '../public/Garage-crm-logo-light.png'),
  path.resolve(__dirname, '../public/Garage-crm-logo.png'),
  path.resolve(__dirname, '../public/garage-workspace-logo.png'),
  path.resolve(__dirname, '../desktop-release/win-unpacked/resources/app/public/Garage-crm-logo-light.png'),
  path.resolve(__dirname, '../desktop-release/win-unpacked/resources/app/public/Garage-crm-logo.png'),
  path.resolve(__dirname, '../desktop-release/win-unpacked/resources/app/public/garage-workspace-logo.png'),
];

targets.forEach((dest) => {
  const dir = path.dirname(dest);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dest, transparentBuffer);
  console.log('Saved transparent logo to:', dest);
});

console.log('Transparent logo generation completed!');


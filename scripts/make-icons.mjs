// Ritar appens ikoner som PNG utan externa beroenden.
import { deflateSync } from 'node:zlib';
import { writeFileSync, existsSync, readdirSync } from 'node:fs';

const BG = [0xe9, 0xe1, 0xd3];
const FG = [0x5f, 0x7d, 0x6e];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))
  ]);
}

function draw(size, { maskable = false, rounded = true, circle = false, transparentBg = false, scale: forcedScale } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = 4;
  const scale = forcedScale ?? (maskable ? 0.72 : 1); // håll motivet inom säker zon
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let bgA = 0, fgA = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const X = ((px + (sx + 0.5) / ss) / size) * 512;
        const Y = ((py + (sy + 0.5) / ss) / size) * 512;
        // bakgrund
        let inBg = true;
        if (circle) inBg = (X - 256) ** 2 + (Y - 256) ** 2 <= 256 * 256;
        else if (rounded && !maskable && !transparentBg) {
          const r = 112, cx = Math.min(Math.max(X, r), 512 - r), cy = Math.min(Math.max(Y, r), 512 - r);
          inBg = (X - cx) ** 2 + (Y - cy) ** 2 <= r * r;
        }
        if (!inBg) continue;
        bgA++;
        // motiv i skalade koordinater
        const x = (X - 256) / scale + 256, y = (Y - 256) / scale + 256;
        const d = Math.hypot(x - 256, y - 256);
        let on = Math.abs(d - 150) <= 11;
        // horisont
        if (!on) on = Math.abs(y - 300) <= 10 && d < 150;
        // sol som går upp
        if (!on) on = y < 288 && Math.hypot(x - 256, y - 288) <= 62;
        // två stråk vatten under horisonten
        if (!on) on = Math.abs(y - 345) <= 7 && Math.abs(x - 256) <= 70;
        if (!on) on = Math.abs(y - 385) <= 7 && Math.abs(x - 256) <= 36;
        if (on) fgA++;
      }
      const n = ss * ss, i = (py * size + px) * 4;
      if (bgA === 0) continue;
      if (transparentBg) {
        buf[i] = FG[0]; buf[i + 1] = FG[1]; buf[i + 2] = FG[2];
        buf[i + 3] = Math.round((fgA / n) * 255);
        continue;
      }
      const f = fgA / bgA;
      buf[i] = Math.round(BG[0] * (1 - f) + FG[0] * f);
      buf[i + 1] = Math.round(BG[1] * (1 - f) + FG[1] * f);
      buf[i + 2] = Math.round(BG[2] * (1 - f) + FG[2] * f);
      buf[i + 3] = Math.round((bgA / n) * 255);
    }
  }
  return png(size, buf);
}

writeFileSync('public/icon-192.png', draw(192, {}));
writeFileSync('public/icon-512.png', draw(512, {}));
writeFileSync('public/icon-maskable-512.png', draw(512, { maskable: true }));
writeFileSync('public/apple-touch-icon.png', draw(180, { rounded: false }));
// Android (Capacitor)
const RES = 'android/app/src/main/res';
if (existsSync(RES)) {
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    writeFileSync(`${RES}/mipmap-${d}/ic_launcher.png`, draw(Math.round(48 * k), {}));
    writeFileSync(`${RES}/mipmap-${d}/ic_launcher_round.png`, draw(Math.round(48 * k), { circle: true, scale: 0.86 }));
    // Förgrunden i adaptiva ikoner är 108dp där bara mitten (66dp) syns säkert.
    writeFileSync(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, draw(Math.round(108 * k), { transparentBg: true, scale: 0.6 }));
  }
  // Startskärmen: bara lugn bakgrundsfärg, ingen Capacitor-logga.
  const solid = Buffer.alloc(4 * 4 * 4);
  for (let i = 0; i < 16; i++) { solid[i * 4] = 0xf4; solid[i * 4 + 1] = 0xef; solid[i * 4 + 2] = 0xe6; solid[i * 4 + 3] = 255; }
  for (const f of readdirSync(RES)) if (f.startsWith('drawable') && existsSync(`${RES}/${f}/splash.png`)) writeFileSync(`${RES}/${f}/splash.png`, png(4, solid));
}
console.log('Ikoner skapade.');

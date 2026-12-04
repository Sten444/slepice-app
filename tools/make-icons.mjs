// Vyrobí ikony appky (PNG) bez dalších knihoven: node tools/make-icons.mjs
// Kreslí vejce na červeném pozadí, pixel po pixelu.
import { writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

const RED = [181, 64, 47], CREAM = [251, 243, 226], SHADOW = [214, 196, 170], YOLK = [244, 182, 60];

// Vrátí barvu bodu (x, y v rozsahu -1..1)
// Je bod uvnitř vejce? Elipsa, nahoře užší (y < 0 je nahoře)
function inEgg(x, y) {
  const ex = x / (0.40 * (1 + 0.16 * (y - 0.05) / 0.52));
  const ey = (y - 0.05) / 0.52;
  return ex * ex + ey * ey <= 1;
}

function colorAt(x, y) {
  if (inEgg(x, y)) {
    // Lesk vlevo nahoře
    const hx = x + 0.14, hy = y + 0.18;
    if (hx * hx + hy * hy < 0.012) return [255, 255, 255];
    // Stín: srpek vpravo dole (co je mimo trochu posunuté vejce)
    return inEgg(x + 0.07, y + 0.06) ? CREAM : SHADOW;
  }
  // Žlutý proužek „slámy“ pod vejcem
  if (y > 0.62 && y < 0.72 && Math.abs(x) < 0.5) return YOLK;
  return RED;
}

function png(size) {
  const SS = 4; // vyhlazení: každý pixel = průměr 4×4 vzorků
  const raw = Buffer.alloc(size * (size * 3 + 1));
  let i = 0;
  for (let py = 0; py < size; py++) {
    raw[i++] = 0; // filtr řádku
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = colorAt(((px + (sx + 0.5) / SS) / size) * 2 - 1, ((py + (sy + 0.5) / SS) / size) * 2 - 1);
        sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
      }
      for (const v of sum) raw[i++] = Math.round(v / (SS * SS));
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bitů, RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [180, 192, 512]) {
  writeFileSync(new URL(`../public/icons/icon-${size}.png`, import.meta.url), png(size));
  console.log(`icon-${size}.png hotovo`);
}

// scripts/gizli-portre/pafta.ts — Gizli Portre tasarımlarından müşteriye WhatsApp'tan
// gönderilecek tek bir "seçim paftası" üretir: numaralı küçük kareler + çapraz filigran.
//
// Amaç: müşteri "7 numara" diye seçsin, ama eline baskıya uygun dijital dosya geçmesin.
// Her kare en fazla 400 px (40 cm baskı ~3000 px ister), JPEG kalite 70, filigran kareleri keser.
//
// Kullanım:
//   npx -y tsx scripts/gizli-portre/pafta.ts <tasarım-klasörü> [--siparis AB12CD34] [--cikti pafta.jpg]
// Klasördeki .jpg/.jpeg/.png/.webp dosyaları ad sırasıyla (1, 2, … 10 doğal sıra) numaralanır.
// Çıktı varsayılanı: <klasör>/pafta.jpg (pafta.jpg kendisi girdi sayılmaz).

import fs from "node:fs";
import path from "node:path";

const MAX_CELL = 400;
const GAP = 16;
const HEADER = 90;

export type PaftaLayout = {
  cols: number;
  rows: number;
  cell: number;
  width: number;
  height: number;
  cells: { no: number; left: number; top: number }[];
};

/** n tasarımı en fazla maxWidth genişliğe, kareleri MAX_CELL'i aşmadan dizer. */
export function paftaLayout(n: number, maxWidth: number): PaftaLayout {
  if (n < 1) throw new Error("Pafta için en az 1 tasarım gerekli");
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const cell = Math.min(MAX_CELL, Math.floor((maxWidth - GAP * (cols + 1)) / cols));
  const width = cols * cell + GAP * (cols + 1);
  const height = HEADER + rows * cell + GAP * (rows + 1);
  const cells = Array.from({ length: n }, (_, i) => ({
    no: i + 1,
    left: GAP + (i % cols) * (cell + GAP),
    top: HEADER + GAP + Math.floor(i / cols) * (cell + GAP),
  }));
  return { cols, rows, cell, width, height, cells };
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function badgeSvg(no: number): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56">
      <circle cx="28" cy="28" r="24" fill="#e07a5f" stroke="#fff" stroke-width="3"/>
      <text x="28" y="37" font-family="sans-serif" font-size="24" font-weight="700" fill="#fff" text-anchor="middle">${no}</text>
    </svg>`,
  );
}

function headerSvg(width: number, orderNo: string | null): Buffer {
  const sub = orderNo ? `Sipariş #${esc(orderNo)} · ` : "";
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEADER}">
      <text x="${GAP}" y="42" font-family="serif" font-size="30" fill="#3d405b">AnıBaskı · Gizli Portre tasarımlarınız</text>
      <text x="${GAP}" y="74" font-family="sans-serif" font-size="18" fill="#8187a2">${sub}Beğendiğiniz tasarımın numarasını WhatsApp'tan yazmanız yeterli.</text>
    </svg>`,
  );
}

/** Tüm paftayı kaplayan, -30° eğik tekrar eden yarı saydam yazı. */
function watermarkSvg(width: number, height: number): Buffer {
  const lines: string[] = [];
  const step = 150;
  for (let y = -height; y < height * 2; y += step) {
    for (let x = -width; x < width * 2; x += 520) {
      lines.push(`<text x="${x + ((y / step) % 2) * 260}" y="${y}">AnıBaskı · ÖNİZLEME</text>`);
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <g transform="rotate(-30 ${width / 2} ${height / 2})" font-family="sans-serif" font-size="40" font-weight="700"
         fill="#ffffff" fill-opacity="0.35" stroke="#3d405b" stroke-opacity="0.18" stroke-width="1">
        ${lines.join("")}
      </g>
    </svg>`,
  );
}

const IMG_EXT = /\.(jpe?g|png|webp)$/i;

export function listDesigns(dir: string, outputName: string): string[] {
  return fs
    .readdirSync(dir)
    .filter((f) => IMG_EXT.test(f) && f !== outputName)
    .sort((a, b) => a.localeCompare(b, "tr", { numeric: true }))
    .map((f) => path.join(dir, f));
}

export async function buildPafta(files: string[], orderNo: string | null): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const l = paftaLayout(files.length, 1600);
  const tiles = await Promise.all(
    files.map((f) =>
      sharp(f).rotate().resize(l.cell, l.cell, { fit: "contain", background: "#ffffff" }).jpeg({ quality: 80 }).toBuffer(),
    ),
  );
  return sharp({ create: { width: l.width, height: l.height, channels: 3, background: "#fdfbf7" } })
    .composite([
      { input: headerSvg(l.width, orderNo), left: 0, top: 0 },
      ...l.cells.flatMap((c, i) => [
        { input: tiles[i], left: c.left, top: c.top },
        { input: badgeSvg(c.no), left: c.left + 8, top: c.top + 8 },
      ]),
      { input: watermarkSvg(l.width, l.height - HEADER), left: 0, top: HEADER },
    ])
    .jpeg({ quality: 70 })
    .toBuffer();
}

async function main() {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith("--"));
  const opt = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] ?? null : null;
  };
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.error("Kullanım: npx -y tsx scripts/gizli-portre/pafta.ts <tasarım-klasörü> [--siparis NO] [--cikti dosya.jpg]");
    process.exit(1);
  }
  const output = opt("--cikti") ?? path.join(dir, "pafta.jpg");
  const files = listDesigns(dir, path.basename(output));
  if (!files.length) {
    console.error(`Klasörde tasarım görseli yok: ${dir}`);
    process.exit(1);
  }
  fs.writeFileSync(output, await buildPafta(files, opt("--siparis")));
  files.forEach((f, i) => console.log(`${i + 1}. ${path.basename(f)}`));
  console.log(`\nPafta hazır: ${output}`);
}

if (process.argv[1] && /pafta\.ts$/.test(process.argv[1])) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

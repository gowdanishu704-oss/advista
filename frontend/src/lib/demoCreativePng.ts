import zlib from "zlib";
import type { CreativeAspectRatio } from "@/lib/strategiesStore";

// Compact 5x7 uppercase bitmap font glyphs (5 cols x 7 rows encoded as 7 strings of 5 bits)
const FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function drawText(
  raw: Buffer,
  stride: number,
  width: number,
  height: number,
  text: string,
  startX: number,
  startY: number,
  scale: number,
  rgb: [number, number, number]
) {
  const upper = text.toUpperCase();
  let cursorX = Math.round(startX);
  for (const ch of upper) {
    const glyph = FONT_5X7[ch] || FONT_5X7[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              const px = cursorX + col * scale + sx;
              const py = Math.round(startY) + row * scale + sy;
              if (px >= 0 && px < width && py >= 0 && py < height) {
                const idx = py * stride + 1 + px * 3;
                raw[idx] = rgb[0];
                raw[idx + 1] = rgb[1];
                raw[idx + 2] = rgb[2];
              }
            }
          }
        }
      }
    }
    cursorX += 6 * scale;
  }
}

export function renderDemoCreativePng(params: {
  aspectRatio: CreativeAspectRatio;
  conceptIndex: number;
  conceptLabel: string;
  conceptTitle: string;
  businessTitle: string;
  ctaLabel: string;
  variantSeed?: number;
}): { buffer: Buffer; width: number; height: number } {
  const width = 540;
  const height =
    params.aspectRatio === "9:16"
      ? 960
      : params.aspectRatio === "4:5"
        ? 675
        : 540;

  const variant = ((params.conceptIndex + (params.variantSeed || 0)) % 3 + 3) % 3;

  // Palettes aligned to ADVISTA Navy & Royal Blue design system
  const palettes: Array<{
    top: [number, number, number];
    bottom: [number, number, number];
    card: [number, number, number];
    text: [number, number, number];
    muted: [number, number, number];
    accent: [number, number, number];
  }> = [
    {
      top: [13, 27, 64],
      bottom: [8, 103, 232],
      card: [20, 44, 102],
      text: [255, 255, 255],
      muted: [182, 199, 227],
      accent: [90, 168, 250],
    },
    {
      top: [233, 242, 255],
      bottom: [255, 255, 255],
      card: [255, 255, 255],
      text: [11, 26, 62],
      muted: [104, 113, 132],
      accent: [8, 103, 232],
    },
    {
      top: [8, 26, 59],
      bottom: [30, 74, 148],
      card: [16, 40, 88],
      text: [255, 255, 255],
      muted: [182, 199, 227],
      accent: [8, 103, 232],
    },
  ];

  const pal = palettes[variant];
  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);

  const cardLeft = Math.round(width * 0.08);
  const cardRight = Math.round(width * 0.92);
  const cardTop = Math.round(height * 0.14);
  const cardBottom = Math.round(height * 0.86);

  const pillLeft = Math.round(width * 0.14);
  const pillRight = Math.round(width * 0.56);
  const pillTop = Math.round(cardBottom - 78);
  const pillBottom = Math.round(cardBottom - 26);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0;
    const t = y / Math.max(height - 1, 1);
    const bgR = Math.round(pal.top[0] * (1 - t) + pal.bottom[0] * t);
    const bgG = Math.round(pal.top[1] * (1 - t) + pal.bottom[1] * t);
    const bgB = Math.round(pal.top[2] * (1 - t) + pal.bottom[2] * t);

    for (let x = 0; x < width; x++) {
      const px = rowOffset + 1 + x * 3;
      const insideCard =
        x >= cardLeft && x <= cardRight && y >= cardTop && y <= cardBottom;
      const onCardBorder =
        insideCard &&
        (x <= cardLeft + 2 ||
          x >= cardRight - 2 ||
          y <= cardTop + 2 ||
          y >= cardBottom - 2);
      const insidePill =
        x >= pillLeft && x <= pillRight && y >= pillTop && y <= pillBottom;
      const inAccentStrip =
        x >= cardLeft + 32 &&
        x <= cardLeft + 92 &&
        y >= cardTop + 98 &&
        y <= cardTop + 104;

      if (insidePill) {
        raw[px] = pal.accent[0];
        raw[px + 1] = pal.accent[1];
        raw[px + 2] = pal.accent[2];
      } else if (inAccentStrip) {
        raw[px] = pal.accent[0];
        raw[px + 1] = pal.accent[1];
        raw[px + 2] = pal.accent[2];
      } else if (onCardBorder) {
        raw[px] = pal.accent[0];
        raw[px + 1] = pal.accent[1];
        raw[px + 2] = pal.accent[2];
      } else if (insideCard) {
        raw[px] = pal.card[0];
        raw[px + 1] = pal.card[1];
        raw[px + 2] = pal.card[2];
      } else {
        raw[px] = bgR;
        raw[px + 1] = bgG;
        raw[px + 2] = bgB;
      }
    }
  }

  // Render crisp typography labels inside PNG
  drawText(
    raw,
    stride,
    width,
    height,
    `ADVISTA DEMO / ${params.conceptLabel}`,
    cardLeft + 32,
    cardTop + 36,
    2,
    pal.muted
  );

  // Wrap the title in reading order across up to 3 lines (never moving a later
  // word back onto an earlier line); mark truncation with an ellipsis.
  const MAX_LINE_CHARS = 19;
  const MAX_TITLE_LINES = 3;
  const words = params.conceptTitle.trim().split(/\s+/).filter(Boolean);
  const titleLines: string[] = [];
  let truncated = false;
  for (const w of words) {
    const current = titleLines[titleLines.length - 1];
    if (current !== undefined && (current + " " + w).length <= MAX_LINE_CHARS) {
      titleLines[titleLines.length - 1] = current + " " + w;
    } else if (titleLines.length < MAX_TITLE_LINES) {
      titleLines.push(w.slice(0, MAX_LINE_CHARS));
    } else {
      truncated = true;
      break;
    }
  }
  if (truncated && titleLines.length > 0) {
    const last = titleLines[titleLines.length - 1];
    titleLines[titleLines.length - 1] =
      last.length <= MAX_LINE_CHARS - 3 ? `${last}...` : `${last.slice(0, MAX_LINE_CHARS - 3)}...`;
  }
  titleLines.forEach((line, idx) => {
    drawText(raw, stride, width, height, line, cardLeft + 32, cardTop + 126 + idx * 32, 3, pal.text);
  });
  const bizLine = params.businessTitle.slice(0, 28);
  drawText(
    raw,
    stride,
    width,
    height,
    bizLine,
    cardLeft + 32,
    cardTop + 136 + Math.max(1, titleLines.length) * 32,
    2,
    pal.muted
  );

  const ctaRgb: [number, number, number] =
    variant === 0 ? [11, 26, 62] : [255, 255, 255];
  drawText(
    raw,
    stride,
    width,
    height,
    params.ctaLabel.slice(0, 14),
    pillLeft + 22,
    pillTop + 18,
    2,
    ctaRgb
  );

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);

  return { buffer, width, height };
}

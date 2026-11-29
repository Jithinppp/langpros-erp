// Pure SVG barcode (Code 128B) and QR Code (Version 1-M / 2-M) encoders.
// Zero external dependencies; unit-tested in labels.test.ts.

// Code 128 patterns (values 0..105) + Stop (106, 13 modules).
const CODE128_PATTERNS: readonly string[] = [
  "11011001100", "11001101100", "11001100110", "10010011000", "10010001100",
  "10001001100", "10011001000", "10011000100", "10001100100", "11001001000",
  "11001000100", "11000100100", "10110011100", "10011011100", "10011001110",
  "10111001100", "10011101100", "10011100110", "11001110010", "11001011100",
  "11001001110", "11011100100", "11001110100", "11101101110", "11101001100",
  "11100101100", "11100100110", "11101100100", "11100110100", "11100110010",
  "11011011000", "11011000110", "11000110110", "10100011000", "10001011000",
  "10001000110", "10110001000", "10001101000", "10001100010", "11010001000",
  "11000101000", "11000100010", "10110111000", "10110001110", "10001101110",
  "10111011000", "10111000110", "10001110110", "11101110110", "11010001110",
  "11000101110", "11011101000", "11011100010", "11011101110", "11101011000",
  "11101000110", "11100010110", "11101101000", "11101100010", "11100011010",
  "11101111010", "11001000010", "11110001010", "10100110000", "10100001100",
  "10010110000", "10010000110", "10000101100", "10000100110", "10110010000",
  "10110000100", "10011010000", "10011000010", "10000110100", "10000110010",
  "11000010010", "11001010000", "11110111010", "11000010100", "10001111010",
  "10100111100", "10010111100", "10010011110", "10111100100", "10011110100",
  "10011110010", "11110100100", "11110010100", "11110010010", "11011011110",
  "11011110110", "11110110110", "10101111000", "10100011110", "10001011110",
  "10111101000", "10111100010", "11110101000", "11110100010", "10111011110",
  "10111101110", "11101011110", "11110101110", "11010000100", "11010010000",
  "11010011100", "1100011101011",
];

// Encodes printable ASCII (32..126) as a Code 128B binary bar string.
export function encodeCode128(input: string): string {
  if (!input || !input.trim()) {
    throw new Error("Barcode value cannot be empty.");
  }
  const value = input;

  const startCode = 104; // Start B
  let checksum = startCode;
  const parts: string[] = [CODE128_PATTERNS[startCode]];

  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code > 126) {
      throw new Error("Code 128B only supports printable ASCII characters.");
    }
    const sym = code - 32;
    checksum += sym * (i + 1);
    parts.push(CODE128_PATTERNS[sym]);
  }

  parts.push(CODE128_PATTERNS[checksum % 103]);
  parts.push(CODE128_PATTERNS[106]); // Stop
  return parts.join("");
}

// --- QR Code (Version 1-M 21x21 and Version 2-M 25x25, byte mode) ---

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function reedSolomon(data: number[], ecLen: number): number[] {
  let gen = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array<number>(gen.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], root);
    }
    gen = next;
  }

  const rem = new Array<number>(ecLen).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.shift();
    rem.push(0);
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function formatBits(ecLevel: number, mask: number): number {
  const data = (ecLevel << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

export function encodeQrMatrix(input: string): boolean[][] {
  const text = input.trim();
  if (!text) throw new Error("QR value cannot be empty.");
  const bytes = Array.from(new TextEncoder().encode(text));
  if (bytes.length > 26) {
    throw new Error("QR value exceeds 26 bytes.");
  }

  const version = bytes.length <= 14 ? 1 : 2;
  const size = version === 1 ? 21 : 25;
  const dataCap = version === 1 ? 16 : 28;
  const ecLen = version === 1 ? 10 : 16;

  // Build data bit stream: 0100 (byte mode) + 8-bit length + bytes + terminator
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = dataCap * 8;
  const term = Math.min(4, maxBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataBytes.push(b);
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < dataCap) {
    dataBytes.push(pads[padIdx % 2]);
    padIdx++;
  }

  const ecBytes = reedSolomon(dataBytes, ecLen);
  const allBits: number[] = [];
  for (const b of [...dataBytes, ...ecBytes]) {
    for (let i = 7; i >= 0; i--) allBits.push((b >> i) & 1);
  }
  if (version === 2) {
    for (let i = 0; i < 7; i++) allBits.push(0);
  }

  const matrix: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );

  const setModule = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    matrix[r][c] = dark;
    reserved[r][c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(top + r, left + c, inOuter && (onBorder || inCore));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  if (version === 2) {
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const dark =
          Math.max(Math.abs(r), Math.abs(c)) === 2 || (r === 0 && c === 0);
        setModule(18 + r, 18 + c, dark);
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setModule(6, i, i % 2 === 0);
    if (!reserved[i][6]) setModule(i, 6, i % 2 === 0);
  }

  // Dark module and format reservation
  setModule(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }

  // Place data bits in 2-column upward/downward zigzag, Mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (reserved[r][c]) continue;
        const bit = bitIdx < allBits.length ? allBits[bitIdx++] === 1 : false;
        const mask = (r + c) % 2 === 0;
        matrix[r][c] = bit !== mask;
      }
    }
    upward = !upward;
  }

  // Format information for Error Correction Level M (00), Mask 0 (000)
  const fmt = formatBits(0b00, 0);
  const fBits: boolean[] = [];
  for (let i = 0; i < 15; i++) fBits.push(((fmt >> i) & 1) === 1);

  // Around top-left finder
  const tlRows = [8, 8, 8, 8, 8, 8, 8, 8, 7, 5, 4, 3, 2, 1, 0];
  const tlCols = [0, 1, 2, 3, 4, 5, 7, 8, 8, 8, 8, 8, 8, 8, 8];
  for (let i = 0; i < 15; i++) {
    matrix[tlRows[i]][tlCols[i]] = fBits[14 - i];
  }

  // Bottom-left and top-right format copies
  for (let i = 0; i < 7; i++) {
    matrix[size - 1 - i][8] = fBits[14 - i];
  }
  for (let i = 7; i < 15; i++) {
    matrix[8][size - 15 + i] = fBits[14 - i];
  }

  return matrix;
}

// --- SVG renderers (shared by the asset, case and unit sticker pages) ---

export function qrSvg(text: string): string {
  const matrix = encodeQrMatrix(text);
  const n = matrix.length;
  const pad = 8;
  const size = n * 6;
  const rects: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        rects.push(
          `<rect x="${pad + c * 6}" y="${pad + r * 6}" width="6" height="6" />`,
        );
      }
    }
  }
  return `<svg width="${size + pad * 2}" height="${size + pad * 2}" xmlns="http://www.w3.org/2000/svg">${rects.join("")}</svg>`;
}

export function barcodeSvg(text: string): string {
  const bits = encodeCode128(text);
  const barW = 2.6;
  const height = 40;
  const pad = 6;
  const width = bits.length * barW + pad * 2;
  const rects: string[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") {
      const x = pad + i * barW;
      rects.push(`<rect x="${x}" y="${pad}" width="${barW}" height="${height}" />`);
    }
  }
  return `<svg width="${width}" height="${height + pad * 2}" xmlns="http://www.w3.org/2000/svg">${rects.join("")}</svg>`;
}

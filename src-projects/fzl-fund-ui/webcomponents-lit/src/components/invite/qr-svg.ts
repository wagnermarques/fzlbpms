/**
 * Zero-dependency client-side ISO/IEC 18004 QR Code SVG generator (Byte Mode, Error Correction Level L).
 *
 * Keeps invite tokens completely offline and private — never calls external image APIs.
 */

interface QrVersionSpec {
  version: number;
  size: number;
  totalCodewords: number;
  ecPerBlock: number;
  group1Blocks: number;
  group1Data: number;
  group2Blocks: number;
  group2Data: number;
  alignment: number[];
}

// Versions 1–14, Error Correction Level L (supports up to 455 UTF-8 bytes).
const QR_VERSIONS_L: QrVersionSpec[] = [
  { version: 1, size: 21, totalCodewords: 26, ecPerBlock: 7, group1Blocks: 1, group1Data: 19, group2Blocks: 0, group2Data: 0, alignment: [] },
  { version: 2, size: 25, totalCodewords: 44, ecPerBlock: 10, group1Blocks: 1, group1Data: 34, group2Blocks: 0, group2Data: 0, alignment: [6, 18] },
  { version: 3, size: 29, totalCodewords: 70, ecPerBlock: 15, group1Blocks: 1, group1Data: 55, group2Blocks: 0, group2Data: 0, alignment: [6, 22] },
  { version: 4, size: 33, totalCodewords: 100, ecPerBlock: 20, group1Blocks: 1, group1Data: 80, group2Blocks: 0, group2Data: 0, alignment: [6, 26] },
  { version: 5, size: 37, totalCodewords: 134, ecPerBlock: 26, group1Blocks: 1, group1Data: 108, group2Blocks: 0, group2Data: 0, alignment: [6, 30] },
  { version: 6, size: 41, totalCodewords: 172, ecPerBlock: 18, group1Blocks: 2, group1Data: 68, group2Blocks: 0, group2Data: 0, alignment: [6, 34] },
  { version: 7, size: 45, totalCodewords: 196, ecPerBlock: 20, group1Blocks: 2, group1Data: 78, group2Blocks: 0, group2Data: 0, alignment: [6, 22, 38] },
  { version: 8, size: 49, totalCodewords: 242, ecPerBlock: 24, group1Blocks: 2, group1Data: 97, group2Blocks: 0, group2Data: 0, alignment: [6, 24, 42] },
  { version: 9, size: 53, totalCodewords: 292, ecPerBlock: 30, group1Blocks: 2, group1Data: 116, group2Blocks: 0, group2Data: 0, alignment: [6, 26, 46] },
  { version: 10, size: 57, totalCodewords: 346, ecPerBlock: 18, group1Blocks: 2, group1Data: 68, group2Blocks: 2, group2Data: 69, alignment: [6, 28, 50] },
  { version: 11, size: 61, totalCodewords: 404, ecPerBlock: 20, group1Blocks: 4, group1Data: 81, group2Blocks: 0, group2Data: 0, alignment: [6, 30, 54] },
  { version: 12, size: 65, totalCodewords: 466, ecPerBlock: 24, group1Blocks: 2, group1Data: 92, group2Blocks: 2, group2Data: 93, alignment: [6, 32, 58] },
  { version: 13, size: 69, totalCodewords: 532, ecPerBlock: 26, group1Blocks: 4, group1Data: 107, group2Blocks: 0, group2Data: 0, alignment: [6, 34, 62] },
  { version: 14, size: 73, totalCodewords: 581, ecPerBlock: 30, group1Blocks: 3, group1Data: 115, group2Blocks: 1, group2Data: 116, alignment: [6, 26, 46, 66] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecCount; i++) {
    const factor = new Uint8Array([1, GF_EXP[i]]);
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], factor[0]);
      next[j + 1] ^= gfMul(poly[j], factor[1]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function encodeUtf8(text: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }
  const encoded = unescape(encodeURIComponent(text));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) {
    out[i] = encoded.charCodeAt(i);
  }
  return out;
}

function selectVersion(byteLength: number): QrVersionSpec {
  for (const spec of QR_VERSIONS_L) {
    const totalDataCodewords = spec.group1Blocks * spec.group1Data + spec.group2Blocks * spec.group2Data;
    const countBits = spec.version <= 9 ? 8 : 16;
    const maxBytes = Math.floor((totalDataCodewords * 8 - 4 - countBits) / 8);
    if (byteLength <= maxBytes) {
      return spec;
    }
  }
  throw new Error(`QR payload length (${byteLength} bytes) exceeds supported capacity (max 455 bytes).`);
}

function buildFinalCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const totalData = spec.group1Blocks * spec.group1Data + spec.group2Blocks * spec.group2Data;
  const countBits = spec.version <= 9 ? 8 : 16;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator (0100) + byte length
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  // Terminator (up to 4 zeros)
  const totalDataBits = totalData * 8;
  const terminator = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminator; i++) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const dataCodewords = new Uint8Array(totalData);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i + b];
    }
    dataCodewords[byteIdx++] = val;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (byteIdx < totalData) {
    dataCodewords[byteIdx++] = padBytes[padIdx];
    padIdx ^= 1;
  }

  // Split into blocks and compute Reed-Solomon EC codewords
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let b = 0; b < spec.group1Blocks; b++) {
    const block = dataCodewords.slice(offset, offset + spec.group1Data);
    offset += spec.group1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock));
  }
  for (let b = 0; b < spec.group2Blocks; b++) {
    const block = dataCodewords.slice(offset, offset + spec.group2Data);
    offset += spec.group2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock));
  }

  const result = new Uint8Array(spec.totalCodewords);
  let out = 0;
  const maxDataLen = Math.max(spec.group1Data, spec.group2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        result[out++] = block[i];
      }
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      result[out++] = ec[i];
    }
  }

  return result;
}

function drawFinder(modules: number[][], isFunction: boolean[][], row: number, col: number): void {
  const size = modules.length;
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      modules[rr][cc] = inOuter && (isBorder || isInner) ? 1 : 0;
      isFunction[rr][cc] = true;
    }
  }
}

function drawAlignment(modules: number[][], isFunction: boolean[][], centerR: number, centerC: number): void {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dist = Math.max(Math.abs(r), Math.abs(c));
      modules[centerR + r][centerC + c] = dist === 1 ? 0 : 1;
      isFunction[centerR + r][centerC + c] = true;
    }
  }
}

function reserveFormatAndVersion(isFunction: boolean[][], version: number): void {
  const size = isFunction.length;
  // Format information around top-left, top-right, bottom-left finders + dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
    isFunction[size - 1 - i][8] = true;
  }
  isFunction[4 * version + 9][8] = true;

  if (version >= 7) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        isFunction[i][size - 11 + j] = true;
        isFunction[size - 11 + j][i] = true;
      }
    }
  }
}

function bchFormatBits(ecLevelBits: number, maskPattern: number): number {
  const data = (ecLevelBits << 3) | maskPattern;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 4; i >= 0; i--) {
    if ((rem >>> (i + 10)) & 1) {
      rem ^= poly << i;
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function bchVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 5; i >= 0; i--) {
    if ((rem >>> (i + 12)) & 1) {
      rem ^= poly << i;
    }
  }
  return (version << 12) | rem;
}

function writeFormatAndVersion(modules: number[][], version: number, mask: number): void {
  const size = modules.length;
  // Level L indicator is 01
  const format = bchFormatBits(0b01, mask);

  for (let i = 0; i < 6; i++) {
    const bit = (format >>> i) & 1;
    modules[8][i] = bit;
    modules[size - 1 - i][8] = bit;
  }
  modules[8][7] = (format >>> 6) & 1;
  modules[size - 7][8] = (format >>> 6) & 1;
  modules[8][8] = (format >>> 7) & 1;
  modules[8][size - 8] = (format >>> 7) & 1;
  modules[7][8] = (format >>> 8) & 1;
  modules[8][size - 7] = (format >>> 8) & 1;

  for (let i = 9; i < 15; i++) {
    const bit = (format >>> i) & 1;
    modules[14 - i][8] = bit;
    modules[8][size - 15 + i] = bit;
  }

  modules[4 * version + 9][8] = 1;

  if (version >= 7) {
    const vBits = bchVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >>> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      modules[r][c] = bit;
      modules[c][r] = bit;
    }
  }
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function penaltyScore(modules: number[][]): number {
  const n = modules.length;
  let score = 0;

  // Rule 1: 5+ consecutive same-color modules in row/col
  for (let r = 0; r < n; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    let colColor = modules[0][r];
    let colLen = 1;
    for (let c = 1; c < n; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }

      if (modules[c][r] === colColor) {
        colLen++;
      } else {
        if (colLen >= 5) score += 3 + (colLen - 5);
        colColor = modules[c][r];
        colLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
    if (colLen >= 5) score += 3 + (colLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = modules[r][c];
      if (modules[r][c + 1] === v && modules[r + 1][c] === v && modules[r + 1][c + 1] === v) {
        score += 3;
      }
    }
  }

  // Rule 3: finder-like patterns in rows/cols
  const hasPattern = (arr: number[]) => {
    let count = 0;
    for (let i = 0; i <= arr.length - 11; i++) {
      const a =
        arr[i] === 1 &&
        arr[i + 1] === 0 &&
        arr[i + 2] === 1 &&
        arr[i + 3] === 1 &&
        arr[i + 4] === 1 &&
        arr[i + 5] === 0 &&
        arr[i + 6] === 1 &&
        arr[i + 7] === 0 &&
        arr[i + 8] === 0 &&
        arr[i + 9] === 0 &&
        arr[i + 10] === 0;
      const b =
        arr[i] === 0 &&
        arr[i + 1] === 0 &&
        arr[i + 2] === 0 &&
        arr[i + 3] === 0 &&
        arr[i + 4] === 1 &&
        arr[i + 5] === 0 &&
        arr[i + 6] === 1 &&
        arr[i + 7] === 1 &&
        arr[i + 8] === 1 &&
        arr[i + 9] === 0 &&
        arr[i + 10] === 1;
      if (a || b) count += 40;
    }
    return count;
  };

  for (let r = 0; r < n; r++) {
    score += hasPattern(modules[r]);
    const col: number[] = [];
    for (let c = 0; c < n; c++) col.push(modules[c][r]);
    score += hasPattern(col);
  }

  // Rule 4: dark module balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules[r][c] === 1) dark++;
    }
  }
  const pct = (dark * 100) / (n * n);
  const k = Math.min(Math.abs(Math.floor(pct / 5) * 5 - 50), Math.abs(Math.ceil(pct / 5) * 5 - 50)) / 5;
  score += Math.floor(k) * 10;

  return score;
}

/**
 * Generates an ISO/IEC 18004 QR code boolean matrix (`true` = dark module) for `text`.
 */
export function generateQrMatrix(text: string): boolean[][] {
  const bytes = encodeUtf8(String(text ?? ''));
  const spec = selectVersion(bytes.length);
  const codewords = buildFinalCodewords(bytes, spec);
  const size = spec.size;

  const baseModules = Array.from({ length: size }, () => Array<number>(size).fill(0));
  const isFunction = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  drawFinder(baseModules, isFunction, 0, 0);
  drawFinder(baseModules, isFunction, 0, size - 7);
  drawFinder(baseModules, isFunction, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    baseModules[6][i] = bit;
    baseModules[i][6] = bit;
    isFunction[6][i] = true;
    isFunction[i][6] = true;
  }

  // Alignment patterns
  const centers = spec.alignment;
  for (const r of centers) {
    for (const c of centers) {
      if (isFunction[r][c]) continue;
      drawAlignment(baseModules, isFunction, r, c);
    }
  }

  reserveFormatAndVersion(isFunction, spec.version);

  // Place data & EC bits in zigzag column pairs
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (const c of [rightCol, rightCol - 1]) {
        if (isFunction[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        baseModules[r][c] = bit;
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestModules = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((row, r) =>
      row.map((val, c) => (isFunction[r][c] ? val : maskCondition(mask, r, c) ? val ^ 1 : val))
    );
    writeFormatAndVersion(candidate, spec.version, mask);
    const score = penaltyScore(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  void bestMask;
  return bestModules.map((row) => row.map((v) => v === 1));
}

/**
 * Renders an offline, CSP-safe SVG markup string for a QR code encoding `text`.
 */
export function renderQrSvg(
  text: string,
  options: { size?: number; margin?: number; label?: string } = {}
): string {
  const matrix = generateQrMatrix(text);
  const count = matrix.length;
  const margin = options.margin ?? 2;
  const total = count + margin * 2;
  const px = options.size ?? 168;
  const ariaLabel = String(options.label ?? 'QR Code')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const rects: string[] = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        rects.push(`<rect x="${c + margin}" y="${r + margin}" width="1" height="1"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${ariaLabel}" width="${px}" height="${px}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#0f172a">${rects.join('')}</g></svg>`;
}

// Fastest Top-10 Word Frequency Sprint in Node.
//
// Reads the single test file from the input directory (MAKEFUN_INPUT_DIR,
// falling back to /input), counts lowercase ASCII words ([a-z]+ runs; every
// other byte is a separator), and writes the ten most frequent words to the
// output directory (MAKEFUN_OUTPUT_DIR, falling back to /output), one
// "<word> <count>" line each, count descending and ties in ascending
// lexicographic (byte) order. Fewer than ten distinct words: all are written.
//
// Counting avoids allocating a string per occurrence. A word of up to ten
// letters is packed injectively into one exact integer: base 32, five bits
// per letter (a=1 .. z=26), with a leading sentinel digit 1 that also encodes
// the length, so distinct words always get distinct keys and no hash
// collision can merge two words. Words of one to three letters are counted in
// a direct-indexed array by that key; words of four to ten letters go into a
// small open-addressing table keyed by the packed integer (the hash only
// picks a slot; equality is the full key). Longer words are counted as
// strings in a Map. Only the ten winners are decoded back to text.
//
// A very large file whose words are very long on average is cheaper to split
// with the native regular-expression engine and count as strings, because
// the byte-at-a-time scan then dominates; a short sample of the file decides.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let inName = '';
for (const name of readdirSync(inDir)) {
  if (name.endsWith('.in')) { inName = name; break; }
  if (!inName) inName = name;
}
const buf = readFileSync(inDir + '/' + inName);
const outName = inName.endsWith('.in') ? inName.slice(0, -3) + '.out' : inName + '.out';

// POW32[i] = 32^i, exact in a double for i up to 10.
const POW32 = [1, 32, 1024, 32768, 1048576, 33554432, 1073741824,
  34359738368, 1099511627776, 35184372088832, 1125899906842624];

function decode(k: number): string {
  const ch: string[] = [];
  while (k > 1) {
    const d = k % 32;
    ch.push(String.fromCharCode(96 + d));
    k = (k - d) / 32;
  }
  return ch.reverse().join('');
}

// Length of the word a packed key stands for, from its magnitude: a word of
// L letters packs into [32^L, 32^(L+1)).
function lenOf(k: number): number {
  return k < 64 ? 1 : k < 2048 ? 2 : k < 65536 ? 3 : k < 2097152 ? 4
    : k < 67108864 ? 5 : k < 2147483648 ? 6 : k < 68719476736 ? 7
    : k < 2199023255552 ? 8 : k < 70368744177664 ? 9 : 10;
}

type Pair = [string, number];

// The ten best [word, count] pairs of a string-keyed counter, best first.
function topOfStringMap(m: Map<string, number>): Pair[] {
  const lt: Pair[] = [];
  for (const [w, c] of m) {
    if (lt.length === 10 && (c < lt[9][1] || (c === lt[9][1] && w > lt[9][0]))) continue;
    let i = lt.length < 10 ? lt.length : 9;
    while (i > 0 && (lt[i - 1][1] < c || (lt[i - 1][1] === c && lt[i - 1][0] > w))) {
      lt[i] = lt[i - 1];
      i--;
    }
    lt[i] = [w, c];
  }
  return lt;
}

function solvePacked(): Pair[] {
  // One to three letters: the packed key is below 32^4, so count directly.
  const shortCounts = new Int32Array(65536);
  const shortUsed: number[] = [];

  // Four to ten letters: open-addressing table over packed keys. Capacity is
  // a power of two sized to the file, so the load factor stays low: distinct
  // words of four or more letters need at least five bytes each in the file.
  let cap = 16384;
  let capBits = 14;
  while (cap < buf.length / 6 && cap < 1048576) { cap <<= 1; capBits++; }
  const mask = cap - 1;
  const shift = 32 - capBits;
  const keys = new Float64Array(cap);
  const counts = new Int32Array(cap);
  const used: number[] = [];

  // Over ten letters: plain strings.
  const longMap = new Map<string, number>();

  const n = buf.length;
  let i = 0;
  while (i < n) {
    let c = buf[i];
    if (c < 97 || c > 122) { i++; continue; }
    const s = i;
    let k = 1;
    do {
      k = k * 32 + (c - 96);
      i++;
      if (i >= n) break;
      c = buf[i];
    } while (c >= 97 && c <= 122);
    const len = i - s;
    if (len <= 3) {
      if (shortCounts[k] === 0) shortUsed.push(k);
      shortCounts[k]++;
    } else if (len <= 10) {
      const h = Math.imul(k | 0, 2654435761) ^ Math.imul((k / 4294967296) | 0, 2246822519);
      let idx = h >>> shift;
      for (;;) {
        const kk = keys[idx];
        if (kk === k) { counts[idx]++; break; }
        if (kk === 0) { keys[idx] = k; counts[idx] = 1; used.push(idx); break; }
        idx = (idx + 1) & mask;
      }
    } else {
      const w = buf.toString('latin1', s, i);
      longMap.set(w, (longMap.get(w) || 0) + 1);
    }
  }

  // Partial selection of the best ten packed keys. Ties break by the key
  // scaled up to a common length, which orders exactly like the words
  // themselves: the sentinel lands in the same digit for every length, the
  // letters follow, and a word that begins another is padded with zeros,
  // which sort before any letter.
  const topK: number[] = [];
  const topC: number[] = [];
  const topN: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    const list = pass === 0 ? shortUsed : used;
    for (let j = 0; j < list.length; j++) {
      const k = pass === 0 ? list[j] : keys[list[j]];
      const c = pass === 0 ? shortCounts[k] : counts[list[j]];
      const tl = topC.length;
      if (tl === 10 && c < topC[9]) continue;
      const norm = k * POW32[10 - lenOf(k)];
      if (tl === 10 && c === topC[9] && norm > topN[9]) continue;
      let p = tl < 10 ? tl : 9;
      while (p > 0 && (topC[p - 1] < c || (topC[p - 1] === c && topN[p - 1] > norm))) {
        topC[p] = topC[p - 1];
        topK[p] = topK[p - 1];
        topN[p] = topN[p - 1];
        p--;
      }
      topC[p] = c;
      topK[p] = k;
      topN[p] = norm;
      if (tl < 10) { topC.length = tl + 1; topK.length = tl + 1; topN.length = tl + 1; }
    }
  }

  const cand: Pair[] = topK.map((k, j) => [decode(k), topC[j]]);
  if (longMap.size > 0) {
    for (const e of topOfStringMap(longMap)) cand.push(e);
    cand.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  }
  return cand.slice(0, 10);
}

function solveByRegex(): Pair[] {
  const words = buf.toString('latin1').match(/[a-z]+/g) || [];
  const m = new Map<string, number>();
  for (let j = 0; j < words.length; j++) {
    const w = words[j];
    m.set(w, (m.get(w) || 0) + 1);
  }
  return topOfStringMap(m);
}

// Decide the strategy for a large file from a short sample: if its words are
// very long on average, the native regex split beats the byte scan.
let useRegex = false;
if (buf.length > 2000000) {
  const sample = Math.min(buf.length, 8192);
  let letters = 0;
  let starts = 0;
  let inWord = false;
  for (let j = 0; j < sample; j++) {
    const c = buf[j];
    if (c >= 97 && c <= 122) {
      letters++;
      if (!inWord) { starts++; inWord = true; }
    } else {
      inWord = false;
    }
  }
  useRegex = starts > 0 && letters / starts > 18;
}

const best = useRegex ? solveByRegex() : solvePacked();
let out = '';
for (const [w, c] of best) out += w + ' ' + c + '\n';
writeFileSync(outDir + '/' + outName, out);

/**
 * Text helpers shared by matching, NLU and FAQ search. Pure functions.
 * Handles English, Bangla script and Banglish (Bangla written in Latin letters).
 */

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** "৩টি" → "3টি". */
export function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/**
 * Lowercase, ASCII digits, punctuation → spaces (keeps letters, Bangla vowel signs,
 * digits, decimal points inside numbers and "%"), single spaces.
 */
export function normalizeText(text: string): string {
  return toAsciiDigits(text.normalize("NFKC"))
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{M}\p{N}.%\s]/gu, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Words of a text; numbers glued to letters are split ("500g" → "500", "g"; "3ta" → "3", "ta"). */
export function tokenize(text: string): string[] {
  return normalizeText(text)
    .replace(/(\d)(\p{L})/gu, "$1 $2")
    .replace(/(\p{L})(\d)/gu, "$1 $2")
    .split(" ")
    .filter(Boolean);
}

/** Light English plural stemming so "dates", "nuts", "lentils" match "date", "nut", "lentil". */
export function stem(token: string): string {
  if (!/^[a-z]+$/.test(token) || token.length <= 3) return token;
  if (token.endsWith("ies") && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith("ses") || token.endsWith("ss") || token.endsWith("us")) return token;
  if (token.endsWith("s")) return token.slice(0, -1);
  return token;
}

const BANGLA_LETTER = /[ঀ-৿]/g;
const LATIN_LETTER = /[a-z]/gi;

/** "bn" when most letters are Bangla script; Banglish counts as English for replies. */
export function detectLanguage(text: string): "en" | "bn" {
  const bn = text.match(BANGLA_LETTER)?.length ?? 0;
  const latin = text.match(LATIN_LETTER)?.length ?? 0;
  return bn > 0 && bn >= latin ? "bn" : "en";
}

/** Damerau–Levenshtein distance (optimal string alignment), capped for speed. */
export function editDistance(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i++) {
    let rowMin = Number.POSITIVE_INFINITY;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length]![b.length]!;
}

/** Typo tolerance for Latin words: 1 edit for 4–6 letters, 2 for 7+. Bangla words must match exactly. */
export function isTypoOf(input: string, word: string): boolean {
  if (!/^[a-z]+$/.test(input) || !/^[a-z]+$/.test(word)) return false;
  if (input.length < 4 || word.length < 4) return false;
  const allowed = Math.min(input.length, word.length) >= 7 ? 2 : 1;
  return editDistance(input, word, allowed) <= allowed;
}

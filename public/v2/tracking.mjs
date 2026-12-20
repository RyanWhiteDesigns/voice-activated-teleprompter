const small =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = "x x twenty thirty forty fifty sixty seventy eighty ninety".split(
  " ",
);
function number(n) {
  if (n < 20) return small[n];
  if (n < 100)
    return tens[Math.floor(n / 10)] + (n % 10 ? " " + small[n % 10] : "");
  if (n < 1000)
    return (
      small[Math.floor(n / 100)] +
      " hundred" +
      (n % 100 ? " " + number(n % 100) : "")
    );
  return String(n);
}
const names = {
  yeshua: "yeshua",
  yahshua: "yeshua",
  melchisedec: "melchizedek",
  melchisedek: "melchizedek",
  isaiah: "isaiah",
  isaias: "isaiah",
  pharisees: "pharisees",
  "pharisees’": "pharisees",
  shabbat: "shabbat",
  shabbath: "shabbat",
};
export function words(s) {
  return (
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replaceAll("’", "'")
      .replace(/\bwon't\b/g, "will not")
      .replace(/\b(can't|cannot)\b/g, "can not")
      .replace(/n't\b/g, " not")
      .replace(/'re\b/g, " are")
      .replace(/'ll\b/g, " will")
      .replace(/'ve\b/g, " have")
      .replace(/\bi'm\b/g, "i am")
      .replace(/'/g, "")
      .replace(/\b\d{1,3}\b/g, (n) => number(+n))
      .match(/[\p{L}\d]+/gu) || []
  ).map((w) => (Object.hasOwn(names, w) ? names[w] : w));
}
export function parse(raw, outline = false) {
  const parts = [],
    tokens = [],
    index = new Map(),
    chapters = [],
    sentences = [0],
    paragraphs = [0],
    display = [];
  let count = 0,
    para = false,
    sent = false,
    b = false,
    i = false;
  for (const [lineNo, line] of raw.replace(/\r/g, "").split("\n").entries()) {
    if (lineNo) parts.push({ text: "\n" });
    para = true;
    const start = count;
    for (const [t] of line.matchAll(
      /\[[^\]]*\]|\*\*|__|\*|_|[\p{L}\d]+(?:['’][\p{L}\d]+)*|[^\p{L}\d\[*_]+/gu,
    )) {
      if (t === "**" || t === "__") {
        b = !b;
        continue;
      }
      if (t === "*" || t === "_") {
        i = !i;
        continue;
      }
      if (t.startsWith("[")) {
        const label = t.match(/^\[\s*(?:section|chapter)\s*:\s*(.+?)\s*\]$/i);
        if (label) chapters.push({ title: label[1], pos: count });
        else parts.push({ text: t, cue: true });
        continue;
      }
      if (!/^[\p{L}\d]/u.test(t)) {
        parts.push({ text: t });
        if (/[.?!]/.test(t)) sent = true;
        continue;
      }
      if (count && para) paragraphs.push(count);
      if (count && (para || sent)) sentences.push(count);
      para = sent = false;
      const pos = outline ? start : count;
      parts.push({ text: t, pos, b, i });
      if (!outline || count === start) {
        display.push(t);
        count++;
      }
      for (const w of words(t)) {
        if (!index.has(w)) index.set(w, []);
        index.get(w).push(tokens.length);
        tokens.push({ w, pos });
      }
    }
    b = i = false;
  }
  return {
    parts,
    tokens,
    index,
    chapters: chapters.filter((x) => x.pos < count),
    sentences,
    paragraphs,
    display,
    count,
  };
}
// Align only the latest spoken suffix. Small edits cost less than losing a whole phrase.
function near(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1)
    return false;
  if (a.length > b.length) [a, b] = [b, a];
  let j = 0;
  while (a[j] === b[j] && j < a.length) j++;
  return a.slice(j + Number(a.length === b.length)) === b.slice(j + 1);
}
export function match(script, heard, cursor) {
  const a = words(heard).slice(-14),
    { tokens: t, index } = script,
    last = a.at(-1);
  if (!last) return null;
  const candidates = new Set(index.get(last) || []);
  let lo = 0,
    hi = t.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t[mid].pos < cursor) lo = mid + 1;
    else hi = mid;
  }
  for (let k = lo; k < Math.min(lo + 5, t.length); k++)
    if (near(t[k].w, last)) candidates.add(k);
  let best = null,
    runner = null;
  for (const end of candidates) {
    const next = t[end].pos + 1,
      delta = next - cursor;
    if (delta < 0 || delta > 230) continue;
    let x = a.length - 1,
      y = end,
      hits = 0,
      errors = 0,
      distinct = new Set();
    while (x >= 0 && y >= 0) {
      if (near(a[x], t[y].w)) {
        distinct.add(t[y].w);
        hits++;
        x--;
        y--;
        continue;
      }
      if (errors >= 2 || hits === 0) break;
      if (x && a[x - 1] === t[y].w) x--;
      else if (y && a[x] === t[y - 1].w) y--;
      else if (x && y && a[x - 1] === t[y - 1].w) {
        x--;
        y--;
      } else break;
      errors++;
    }
    const gap = Math.max(0, delta - hits);
    const need = gap === 0 ? 1 : gap <= 2 ? 2 : gap <= 12 ? 3 : 5;
    if (hits < need || (gap > 12 && distinct.size < 4)) continue;
    // Single-word updates must be fresh, not a previously consumed interim result.
    if (hits === 1 && a.length > 1 && last.length < 4 && errors && delta > 1)
      continue;
    const score =
      hits +
      (delta === 0 && hits > 1 ? 0.3 : 0) -
      Math.min(gap, 10) * 0.18 -
      errors * 0.35;
    const item = { next, score, hits, gap };
    if (!best || score > best.score) {
      runner = best;
      best = item;
    } else if (!runner || score > runner.score) runner = item;
  }
  if (best?.gap > 12 && runner && best.score - runner.score < 0.5) return null;
  return best?.next > cursor ? best.next : null;
}
export function archived(entry, now = Date.now()) {
  return now - entry.updated >= 14 * 86400000;
}

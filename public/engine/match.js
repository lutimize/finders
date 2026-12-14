// Two small decisions, both plain arithmetic: could these two reports be about one item, and does an answer prove it.
import { words, colorOf, weight } from "./extract.js";

const DAY = 86400000;
export const ENOUGH = 2;

/** 0 = cannot be the same item. ENOUGH or more = worth asking the question. */
export function score(found, lost) {
  if (!found.type || found.type !== lost.type) return 0;
  if (found.brand && lost.brand && found.brand !== lost.brand) return 0;
  if (found.colors.length && lost.colors.length && !found.colors.some((c) => lost.colors.includes(c))) return 0;
  const late = found.day && lost.day ? (Date.parse(found.day) - Date.parse(lost.day)) / DAY : null;
  if (late < -7) return 0; // found long before it was lost. A few days are a matter of memory
  let s = 1;
  if (found.colors.length && lost.colors.length) s += 1;
  if (found.brand && lost.brand) s += 2;
  if (found.places.length && lost.places.length) s += found.places.some((p) => lost.places.includes(p)) ? 2 : -2;
  if (late !== null && late >= -1 && late <= 14) s += 1;
  const secret = new Set(found.marks.flatMap((m) => m.words)), plain = found.words.filter((w) => !secret.has(w) && !colorOf(w) && w !== found.type);
  if (plain.filter((w) => lost.words.includes(w)).length >= 2) s += 1; // "Elm Street", "Studio B on Thursday"
  return s;
}

const near = (a, b) => { // one typo in a word of five letters or more
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || /\d/.test(a + b) || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
};

/** Does this text name the detail? Rare words count two points, plain ones one, and what everybody would guess half. */
export function proves(text, mark) {
  const told = text.split(/(?<=[.!?\n])/).filter((s) => !s.trim().endsWith("?")).join(" "); // asking is not telling
  const said = words(told), tint = (list) => list.map(colorOf).filter(Boolean), digits = (list) => list.filter((w) => /\d/.test(w));
  if (said.length > 14) return false; // a list of guesses
  for (const [want, have] of [[tint(mark.words), tint(said)], [digits(mark.words), digits(said)]]) {
    if (have.length > 2 || (want.length && have.length && !want.some((w) => have.includes(w)))) return false; // wrong colour or number
  }
  return mark.words.filter((w) => said.some((s) => near(w, s) || (w === "number" && /^\d/.test(s)) || (colorOf(w) && colorOf(w) === colorOf(s)))).reduce((n, w) => n + weight(w), 0) >= 2;
}

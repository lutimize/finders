// Two small decisions, both plain arithmetic: could these two reports be about one item, and does an answer prove it.
import { words, colorOf, weight, strength } from "./extract.js";

const DAY = 86400000;
/** 0 = cannot be the same item. Anything else is worth the question, which gives nothing away. The best fit is asked first. */
export function score(found, lost) {
  if (!found.type || !lost.type) return 0;
  const same = found.type === lost.type;
  if (!same && ![lost.type, ...(lost.also || [])].some((t) => t === found.type || (found.also || []).includes(t))) return 0;
  if (found.brand && lost.brand && found.brand !== lost.brand) return 0;
  if (found.colors.length && lost.colors.length && !found.colors.some((c) => lost.colors.includes(c))) return 0;
  const late = found.day && lost.day ? (Date.parse(found.day) - Date.parse(lost.day)) / DAY : null;
  if (late < -7) return 0; // found long before it was lost. A few days are a matter of memory
  let s = 1;
  if (found.colors.length && lost.colors.length) s += 1;
  if (found.brand && lost.brand) s += 2;
  if (found.places.some((p) => lost.places.includes(p))) s += 2;
  if (late !== null && late >= -1 && late <= 14) s += 1;
  const secret = new Set(found.marks.flatMap((m) => m.words)), plain = found.words.filter((w) => !secret.has(w) && !colorOf(w) && w !== found.type);
  if (plain.filter((w) => lost.words.includes(w)).length >= 2) s += 1; // "Elm Street", "Studio B on Thursday"
  return same ? s + 1 : s > 2 ? s - 1 : 0; // another name for it, "stick" and "cane": then more has to agree
}

const near = (a, b) => { // one typo in a word of five letters or more
  if (a.toLowerCase() === b.toLowerCase() || (Math.min(a.length, b.length) > 2 && (a.endsWith(b) || b.endsWith(a)))) return true; // "bee", "bumblebee"
  if (Math.min(a.length, b.length) < 5 || /\d/.test(a + b) || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
};

const kin = (a, b) => near(a, b) || (Math.min(a.length, b.length) >= 4 && a.slice(0, 4) === b.slice(0, 4)); // knit, knitted, knitting

/**
 * Does this text name the detail? Rare words count two points, plain ones one, and what everybody would guess half.
 * It takes about half of what the finder described: never less than two points, never more than three.
 * What the person had already told (known) counts for nothing.
 */
export function proves(text, mark, known = []) {
  const told = text.split(/(?<=[.!?\n])/).filter((s) => !s.trim().endsWith("?")).join(" ") // asking is not telling
    .split(/\bor\b/i)[0]; // "a photo or a ticket" is two guesses: only the first one counts
  const secret = { words: mark.words.filter((w) => !known.some((k) => kin(w, k))) };
  const need = Math.min(3, Math.max(2, strength(secret) / 2));
  const parts = told.split(/(?:[,;!\n]|\.(?!\d))+|\band (?=(?:an?|the|some|my|his|her|there|it)\b)/i).filter((p) => words(p).length);
  if (parts.length > 4 || words(told).length > 14) return false;
  // One or two things are an answer. Three or four look like guesses, and then one of them must be enough alone.
  return (parts.length < 3 ? [told] : [...parts, ...told.split(/(?:[!\n]|\.(?!\d))+/).filter((s) => s.split(",").length < 3)]).some((part) => names(part, secret) >= need);
}

/** How much of the secret these words name. A wrong colour or number makes it nothing. */
function names(text, secret) {
  const said = words(text), tint = (list) => list.map(colorOf).filter(Boolean), digits = (list) => list.filter((w) => /\d/.test(w));
  for (const [want, have, most] of [[tint(secret.words), tint(said), 2], [digits(secret.words), digits(said), 3]]) { // a date has three numbers
    if (have.length > most || (want.length && have.length && !want.some((w) => have.includes(w)))) return 0;
  }
  const named = secret.words.filter((w) => said.some((s) => near(w, s) || (w === "number" && /^\d/.test(s)) || (colorOf(w) && colorOf(w) === colorOf(s))));
  const special = (w) => weight(w) >= 2 || colorOf(w) || /\d/.test(w);
  return secret.words.some(special) && !named.some(special) ? 0 : strength({ words: named }); // "tape on the hinge" is true of many glasses
}

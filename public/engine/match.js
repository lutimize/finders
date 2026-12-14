// Two small decisions, both plain arithmetic: could these two reports be about one item, and does an answer prove it.
import { words, colorOf } from "./extract.js";

const DAY = 86400000;
export const ENOUGH = 3;

/** 0 = cannot be the same item. ENOUGH or more = worth asking the question. */
export function score(found, lost) {
  if (!found.type || found.type !== lost.type) return 0;
  if (found.brand && lost.brand && found.brand !== lost.brand) return 0;
  if (found.colors.length && lost.colors.length && !found.colors.some((c) => lost.colors.includes(c))) return 0;
  if (found.day && lost.day && Date.parse(found.day) < Date.parse(lost.day) - DAY) return 0; // found before it was lost
  let s = 1;

  if (found.colors.length && lost.colors.length) s += 1;
  if (found.brand && lost.brand) s += 2;
  if (found.places.length && lost.places.length) s += found.places.some((p) => lost.places.includes(p)) ? 2 : -1;
  if (found.day && lost.day && Date.parse(found.day) - Date.parse(lost.day) <= 14 * DAY) s += 1;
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

/** Does this text name the detail? Listing many guesses, or only a colour, is not enough. */
export function proves(text, mark) {
  const said = words(text);
  if (said.length > 14) return false;
  const tint = (list) => list.map(colorOf).filter(Boolean);
  const [want, have] = [tint(mark.words), tint(said)];
  if (have.length > 2 || (want.length && have.length && !want.some((c) => have.includes(c)))) return false;
  const solid = mark.words.filter((w) => !colorOf(w));
  const hit = (list) => list.filter((w) => said.some((s) => near(w, s) || (colorOf(w) && colorOf(w) === colorOf(s)))).length;
  return solid.length ? hit(solid) >= Math.ceil(solid.length / 3) && hit(mark.words) * 2 >= Math.min(mark.words.length, 4) : hit(mark.words) === mark.words.length && said.length <= 4;
}
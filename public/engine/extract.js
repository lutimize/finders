// Reads a plain email and pulls out what matters: what the item is, where, when, and the small details
// that only its owner would know ("marks"). Rules only, no model, so the same mail always gives the same result.

const ITEMS = {
  phone: "phone|smartphone|iphone|cell phone|mobile phone|mobile|cellphone",
  wallet: "wallet|purse|card holder|cardholder|billfold|coin pouch",
  keys: "keys|key|car key|house key|key fob|bunch of keys|set of keys",
  earbuds: "earbuds|airpods|earphones|headphones|headset|earbud|airpod|galaxy buds",
  umbrella: "umbrella|parasol",
  bag: "bag|backpack|rucksack|tote bag|tote|handbag|gym bag|laptop bag|pouch|suitcase",
  bottle: "water bottle|bottle|tumbler|flask|thermos",
  glasses: "glasses|sunglasses|spectacles|reading glasses",
  card: "student id|id card|student card|bus card|credit card|bank card|card|passport|badge holder",
  laptop: "laptop|macbook|notebook computer|chromebook",
  tablet: "tablet|ipad|kindle|e-reader",
  charger: "charger|charging cable|power bank|adapter|usb cable|cable",
  usb: "usb stick|usb drive|flash drive|memory stick",
  jacket: "jacket|coat|hoodie|sweater|cardigan|sweatshirt|jumper",
  hat: "hat|cap|beanie",
  scarf: "scarf|gloves|glove|mittens",
  watch: "smartwatch|apple watch|watch|wristwatch",
  jewelry: "ring|necklace|bracelet|earring|earrings|pendant",
  notebook: "notebook|planner|diary|sketchbook|journal",
  book: "textbook|book|novel",
  calculator: "calculator",
  toy: "teddy bear|plush|stuffed animal|soft toy|doll|toy",
};
export const ITEM_TYPES = Object.keys(ITEMS);

const COLORS = {
  black: "black", white: "white|ivory|cream", grey: "grey|gray|charcoal", silver: "silver", gold: "gold|golden",
  red: "red|maroon|burgundy|crimson", blue: "blue|navy|teal|turquoise", green: "green|olive|khaki|mint",
  yellow: "yellow|mustard", orange: "orange", brown: "brown|tan|beige", pink: "pink|rose", purple: "purple|violet|lilac|lavender",
};
const BRANDS = ("apple samsung google sony lenovo dell asus huawei xiaomi nike adidas puma northface patagonia fjallraven "
  + "herschel jansport casio rayban oakley stanley hydroflask thermos moleskine anker logitech bose jbl gucci coach fossil").split(" ");
const PLACES = {
  library: "library", gym: "gym|gymnasium|fitness center|fitness centre", cafeteria: "cafeteria|canteen|dining hall|food court|mess hall",
  cafe: "cafe|coffee shop|coffee bar", "bus stop": "bus stop|bus shelter", station: "station|subway|metro|platform",
  bus: "bus|shuttle|tram", parking: "parking lot|car park|parking garage|garage", lab: "lab|laboratory|computer room",
  classroom: "classroom|lecture hall|lecture theatre|seminar room|auditorium|room", dorm: "dorm|dormitory|residence hall|laundry room",
  restroom: "restroom|bathroom|toilet|washroom|locker room|changing room", park: "park|garden|playground|lawn|quad",
  field: "field|pitch|court|stadium|track|pool", store: "store|shop|bookstore|bookshop|supermarket", stairs: "stairs|staircase|stairwell|elevator|lift",
  entrance: "entrance|lobby|front desk|reception|main gate|gate", office: "office",
};
// What kind of detail a mark is. The question for each kind is only used after the open question failed.
export const MARKS = {
  stuck: ["sticker|stickers|decal|patch|pin|badge|tape", "Is there anything stuck or pinned on it? What does it show?"],
  attached: ["keychain|keyring|key ring|charm|strap|lanyard|tag|ribbon|pompom|carabiner", "Is there anything attached to it? What is it?"],
  written: ["initials|engraved|engraving|written|handwriting|label|labelled|labeled|says|name on|reads|signed", "Is anything written or engraved on it? What does it say?"],
  screen: ["lock screen|lockscreen|wallpaper|screen background", "What is the picture on its lock screen?"],
  inside: ["inside|contains|photo|picture|receipt|ticket|bookmark|coin|coins", "What is inside it? Name one thing."],
  damage: ["crack|cracked|scratch|scratched|scratches|dent|dented|torn|tear|broken|missing|stain|stained|bent|chipped|chip", "Is it damaged anywhere? Where, and how?"],
  cover: ["case|cover|sleeve|lining", "Does it have a case or cover? What does it look like?"],
};

const STOP = new Set(("a an the and or of on in at to for with from by it its is was are were be been has have had there this that these those "
  + "i we you my your our their his her me someone somebody anyone one two three some any very really just also like looks look about "
  + "small little big large tiny old new back front side top bottom left right inside outside corner part near around which who when where "
  + "found lost find picked up left dropped think maybe probably but not no yes so if as can could would will please thanks thank hi hello "
  + "something thing item color colour colored coloured kind type made shows showing show says say reads written name print printed picture "
  + "photo image drawing both all other than then them they he she him got get stuck attached pinned hanging holding contains").split(" "));
const SAME = { gray: "grey", kitty: "cat", kitten: "cat", puppy: "dog", doggy: "dog", bunny: "rabbit", teddy: "bear", navy: "blue",
  broken: "crack", cracked: "crack", scratched: "scratch", torn: "tear", stained: "stain", dented: "dent", chipped: "chip",
  initial: "initials", keyring: "keychain", mum: "mother", mom: "mother", dad: "father" };

const any = (list) => new RegExp(`\\b(?:${list})\\b`, "gi");
const table = (o) => Object.entries(o).map(([key, list]) =>
  [key, any((Array.isArray(list) ? list[0] : list).split("|").sort((a, b) => b.length - a.length).join("|"))]);
const ITEM_RX = table(ITEMS), COLOR_RX = table(COLORS), PLACE_RX = table(PLACES), MARK_RX = table(MARKS);

const hits = (rows, text) => rows.flatMap(([key, rx]) => [...text.matchAll(rx)].map((m) => ({ key, at: m.index, end: m.index + m[0].length, word: m[0].toLowerCase() })))
  .sort((a, b) => a.at - b.at || b.end - a.end);

const stem = (w) => (w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : /(x|ch|sh|ss)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
/** Words that carry meaning, in one spelling. */
export function words(text) {
  const out = new Set();
  for (const raw of text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z0-9]+/g) || []) {
    if (STOP.has(raw)) continue;
    const w = stem(raw);
    if (!STOP.has(w)) out.add(SAME[raw] || SAME[w] || w);
  }
  return [...out];
}
export const colorOf = (word) => COLOR_RX.find(([, rx]) => (rx.lastIndex = 0, word.match(rx)))?.[0] || null;

/** The new part of a reply: no quoted history, no signature. */
export function newText(text) {
  const lines = String(text || "").slice(0, 5000).replace(/\r\n?/g, "\n").split("\n");
  const cut = lines.findIndex((l) => /^\s*(>|-- ?$|-{3,}\s*original message|On .{5,120} wrote:\s*$)/i.test(l));
  return (cut < 0 ? lines : lines.slice(0, cut)).join("\n").trim();
}

/** found | lost | null */
export function intentOf(text) {
  const t = text.replace(/[’]/g, "'");
  if (/\b(i|we)('ve| have)?( just| also)? (found|picked up|came across)\b(?! (my|our)\b)/i.test(t)) return "found";
  if (/\b(lost|misplaced|missing|can'?t find|cannot find|left (my|it|behind)|dropped my|forgot my|stolen|looking for my)\b/i.test(t)) return "lost";
  if (/\b(anyone|anybody|someone|somebody)\b.{0,30}\b(found|find|seen|picked|handed)\b|\bfound my\b/i.test(t)) return "lost";
  if (/\b(found|picked up|handed in|turned in|came across)\b/i.test(t)) return "found";
  return null;
}

function typeOf(text) {
  const all = hits(ITEM_RX, text).filter((h, i, a) => !a.some((o) => o !== h && o.at <= h.at && o.end >= h.end && o.end - o.at > h.end - h.at));
  if (!all.length) return null;
  const verb = text.search(/\b(found|find|lost|misplaced|missing|picked up|left|dropped|forgot|handed in|turned in)\b/i);
  let i = Math.max(0, all.findIndex((h) => h.at > verb));
  while (all[i + 1] && /^\s+$/.test(text.slice(all[i].end, all[i + 1].at))) i++; // "phone charger" is a charger
  return all[i];
}

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const WEEK = "sunday monday tuesday wednesday thursday friday saturday".split(" ");
/** The day the mail talks about, read against the day it was sent. */
export function dayOf(text, sentAt) {
  const now = new Date(sentAt).getTime(), t = text.toLowerCase();
  let m;
  if ((m = t.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/))) return m[0];
  if ((m = t.match(/\b(\d{1,2}) days? ago\b/))) return iso(now - m[1] * DAY);
  if (/\byesterday\b|\blast night\b/.test(t)) return iso(now - DAY);
  if (/\btoday\b|\bthis (morning|afternoon|evening)\b|\btonight\b|\bjust now\b/.test(t)) return iso(now);
  const mon = `(${MONTHS.join("|")})[a-z]*\\.?`;
  if ((m = t.match(new RegExp(`\\b${mon} (\\d{1,2})\\b`))) || (m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${mon}\\b`)))) {
    const [mo, d] = isNaN(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
    const y = new Date(now).getUTCFullYear(), at = (yy) => Date.UTC(yy, MONTHS.indexOf(mo), +d);
    return iso(at(y) > now + DAY ? at(y - 1) : at(y));
  }
  const w = WEEK.findIndex((name) => new RegExp(`\\b${name}\\b`).test(t));
  if (w >= 0) return iso(now - ((new Date(now).getUTCDay() - w + 7) % 7) * DAY);
  return null;
}

function marksOf(text, type) {
  const marks = [];
  for (const part of text.split(/[.;!?\n]+|,\s*(?=(?:and |with |it |there |a |an |the )?)|\s+and (?=(?:a|an|it|there|the|has|some)\b)|\s+(?=with\b|but\b)/i)) {
    const kind = part && hits(MARK_RX, part)[0];
    if (!kind) continue;
    const own = new Set([...words(kind.word), ...(type ? words(type.word) : []), ...hits(PLACE_RX, part).flatMap((p) => words(p.word))]);
    const distinct = words(part).filter((w) => !own.has(w));
    if (distinct.length) marks.push({ kind: kind.key, text: part.trim().replace(/^(and|but|with)\s+/i, ""), words: distinct });
  }
  return marks;
}

export function read(text, sentAt) {
  const type = typeOf(text);
  let colors = [];
  if (type) { // only colours said about the item itself: "black wallet", "the wallet is black", not "red sticker"
    const mentions = hits(ITEM_RX, text).filter((h) => h.key === type.key);
    const before = mentions.map((h) => text.slice(0, h.at).split(/[.;,!?\n]|\bwith\b/i).pop().split(/\s+/).slice(-5).join(" ")).join(" ");
    const after = mentions.map((h) => text.slice(h.end).match(/^[^.;!?\n]{0,12}\b(?:is|was|are|were|in|,)\s+(?:a |dark |light |all |mostly )*([a-z]+)/i)?.[1] || "").join(" ");
    const it = [...text.matchAll(/\b(?:it'?s|it is|it was|they are|they were|colou?r(?: is|:)?)\s+(?:a |dark |light |all |mostly )*([a-z]+)/gi)].map((m) => m[1]).join(" ");
    colors = [...new Set(hits(COLOR_RX, `${before} ${after} ${it}`).map((h) => h.key))];
  }
  const low = text.toLowerCase();
  return {
    type: type?.key || null,
    colors,
    brand: BRANDS.find((b) => new RegExp(`\\b${b}\\b`).test(low.replace(/north face/g, "northface").replace(/ray-?\s?ban/g, "rayban").replace(/hydro flask/g, "hydroflask"))) || null,
    places: [...new Set(hits(PLACE_RX, text).filter((h, i, a) => !a.some((o) => o !== h && o.at <= h.at && o.end >= h.end && o.end - o.at > h.end - h.at)).map((h) => h.key))],
    day: dayOf(text, sentAt),
    marks: marksOf(text, type),
  };
}
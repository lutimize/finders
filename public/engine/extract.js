// Reads a plain email and pulls out what matters: what the item is, where, when, and the small details
// that only its owner would know ("marks"). Rules only, no model, so the same mail always gives the same result.

const ITEMS = {
  phone: "phone|telephone|smartphone|iphone|cell phone|mobile phone|mobile|cellphone",
  wallet: "wallet|purse|card holder|card case|cardholder|billfold|coin pouch",
  keys: "keys|key|car key|house key|key fob|bunch of keys|set of keys",
  earbuds: "earbuds|airpods|earphones|headphones|headset|earbud|airpod|galaxy buds",
  umbrella: "umbrella|parasol",
  bag: "bag|duffel|duffle|holdall|satchel|briefcase|drawstring bag|fanny pack|bum bag|backpack|rucksack|tote bag|tote|handbag|gym bag|laptop bag|pouch|suitcase",
  bottle: "water bottle|bottle|tumbler|flask|thermos",
  glasses: "glasses|sunglasses|spectacles|reading glasses",
  card: "student id|id card|student card|bus card|credit card|bank card|card|passport|badge holder",
  laptop: "laptop|macbook|notebook computer|chromebook",
  tablet: "tablet|ipad|kindle|e-reader",
  charger: "charger|charging cable|power bank|battery pack|adapter|usb cable|cable",
  usb: "thumb drive|pen drive|pendrive|memory card|sd card|hard drive|external drive|usb stick|usb drive|flash drive|memory stick",
  jacket: "jacket|raincoat|anorak|parka|blazer|fleece|vest|gilet|coat|hoodie|sweater|cardigan|sweatshirt|jumper",
  hat: "bobble hat|woolly hat|beret|hat|cap|beanie",
  scarf: "scarf|gloves|glove|mittens",
  watch: "smartwatch|apple watch|watch|wristwatch",
  jewelry: "ring|necklace|bracelet|earring|earrings|pendant",
  notebook: "notebook|planner|diary|sketchbook|sketch book|journal|notepad",
  book: "textbook|book|novel|paperback|cookbook",
  calculator: "calculator",
  toy: "bear|teddy bear|teddy|plush|plushie|stuffed [a-z]+|soft toy|doll|toy|toy [a-z]+",
  helmet: "helmet|bike helmet", camera: "camera", lunchbox: "lunchbox|lunch box|bento box", shoes: "shoes|shoe|sneakers|boots|slippers",
  belt: "belt", skateboard: "skateboard|skate board|longboard|board", scooter: "scooter|kick scooter",
  case: "zip case|small case|zipped case|pencil pouch", holder: "holder|passport holder|passport cover|passport case|document holder|travel document holder|travel wallet|passport wallet",
  cane: "walking cane|cane|walking stick|stick|crutch|crutches", leash: "leash|dog lead|lead|dog leash|harness|dog collar|pet collar",
  mat: "yoga mat|exercise mat|mat", blanket: "blanket|baby blanket|throw|shawl", pills: "pill organiser|pill organizer|pill box|pillbox|pill case|medicine box|medicine case|inhaler",
  instrument: "guitar|ukulele|violin|flute|clarinet|trumpet|harmonica|recorder|saxophone|tuning fork|drumsticks|violin bow",
  racket: "racket|racquet|tennis racket|badminton racket", ball: "ball|football|basketball|soccer ball|rugby ball", mouse: "mouse|wireless mouse", keyboard: "keyboard",
  pen: "fountain pen|pen|stylus|pencil case|pencil|apple pencil", tie: "tie|bow tie", dress: "dress|skirt|shirt|t-shirt|tshirt|blouse|trousers|jeans|shorts|leggings|uniform|apron|swimsuit|goggles",
  towel: "towel|beach towel", stroller: "stroller|pushchair|pram|buggy", pacifier: "pacifier|dummy|soother", drone: "drone", tripod: "tripod", speaker: "speaker|bluetooth speaker",
  remote: "remote|remote control|controller|game controller", console: "nintendo switch|game console|gameboy|playstation", lighter: "lighter", knife: "pocket knife|penknife|multitool|multi-tool|screwdriver|tool bag|toolbox",
  torch: "torch|flashlight|head torch|headlamp", cup: "travel mug|mug|coffee cup|reusable cup|keep cup", hearing: "hearing aid|hearing aids", denture: "retainer|dentures|mouthguard|mouth guard",
  compass: "compass", binoculars: "binoculars", fan: "hand fan|fan", folder: "folder|binder|portfolio|document folder|envelope", cards: "deck of cards|playing cards|trading cards|card deck", puzzle: "puzzle|rubiks cube|board game",
  wig: "wig|hair clip|hairclip|hairband|headband|hairbrush", brooch: "brooch|cufflink|cufflinks|medal", knitting: "knitting|crochet", bike: "bike pump|bike light|bike lock|bicycle|bike", trolley: "shopping trolley|trolley|cart", "power drill": "drill",
};
export const ITEM_TYPES = Object.keys(ITEMS);

const COLORS = {
  black: "black", white: "white|ivory|cream", grey: "grey|gray|charcoal", silver: "silver|chrome", gold: "gold|golden",
  red: "red|maroon|burgundy|crimson", blue: "blue|navy|teal|turquoise", green: "green|olive|khaki|mint",
  yellow: "yellow|mustard", orange: "orange", brown: "brown|tan|beige", pink: "pink|rose", purple: "purple|violet|lilac|lavender",
};
const BRANDS = ("apple samsung google sony lenovo dell asus huawei xiaomi nike adidas puma northface patagonia fjallraven "
  + "herschel jansport casio rayban oakley stanley hydroflask thermos moleskine anker logitech bose jbl gucci fossil").split(" ");
const PLACES = {
  library: "library", gym: "gym|gymnasium|fitness center|fitness centre", cafeteria: "cafeteria|canteen|dining hall|food court|mess hall",
  cafe: "cafe|café|coffee place|coffeeshop|tea room|coffee shop|coffee bar", "bus stop": "bus stop|bus shelter", station: "station|platform", train: "train|subway|metro",
  bus: "bus|shuttle|tram", taxi: "taxi|cab|uber", clinic: "pharmacy|chemist|dentist|doctor|doctors|surgery|clinic|hospital|waiting room", restaurant: "restaurant|bakery|diner|bar|pub", studio: "studio|theatre|theater|cinema|museum", parking: "parking lot|car park|parking garage|garage", lab: "lab|laboratory|computer room",
  classroom: "classroom|lecture hall|lecture theatre|seminar room|auditorium|study room|hall", dorm: "dorm|dormitory|residence hall|laundry room",
  restroom: "restroom|bathroom|toilet|washroom|locker room|changing room|changing rooms", park: "skate park|dog park|park|pond|lake|swings|garden|playground|lawn|quad",
  field: "swimming baths|leisure centre|sports centre|sports hall|field|pitch|court|stadium|track|pool|swimming pool", store: "store|shop|bookstore|bookshop|supermarket", stairs: "stairs|staircase|stairwell|elevator|lift",
  beach: "beach|seafront|pier|harbour|harbor|promenade|waterfront", airport: "airport|terminal|boarding gate|departures", school: "school|campus|university|college",
  entrance: "entrance|foyer|lobby|front desk|reception|main gate|gate", office: "office",
};
// Words that announce a detail only the owner would know.
const CUES = "sticker|stickers|decal|patch|pin|pinned|badge|tape|keychain|keyring|key ring|charm|strap|lanyard|tag|ribbon|pompom|carabiner|initials|engraved|engraving|"
  + "written|wrote|handwriting|handwritten|letters|label|labelled|labeled|says|saying|name|number|message|note|reads|signed|signature|drawn|drew|drawing|doodle|lock screen|"
  + "lockscreen|wallpaper|screen background|inside|contains|photo|picture|receipt|ticket|bookmark|coin|coins|tucked|crack|cracked|scratch|scratched|scratches|dent|dented|"
  + "torn|tear|ripped|rip|broken|missing|stain|stained|bent|chipped|chip|sewn|stitched|repaired|hole|knot|tied|attached|hanging|hang|hangs|case|cover|sleeve|lining";

const STOP = new Set(("a an the and or of on in at to for with from by it its is was are were be been has have had there this that these those "
  + "i we you my your our their his her me someone somebody anyone who one some any very really just also like looks look about so if as than then "
  + "small little big large tiny short long old new back front side top left right near around which when where up down out off over "
  + "found lost find picked left dropped think maybe probably but not no yes can could would will please thanks thank hi hello "
  + "something thing item color colour colored coloured kind type made shows showing show says say saying read reads written wrote handwritten drawn drew name print printed "
  + "both all other them they he she him got get stuck attached pinned hanging hang hangs hold holding contain contains inside into under put has know which mine own "
  + "im ive its theres dont didnt cant tucked across because same still always remember do does did done want need needs post here now time times keep kept give gave take took taken come came "
  + "go going went tell told ask question answer list everything anything nothing only even ever never should must may might let see saw seen sure sorry exactly actually already before after "
  + "service customer team sir madam dear finder while more than needed less much many most quite rather pretty somehow else lots anybody else whole how what why whose whoever writing write believe guess maybe somewhere "
  + "am ill collect send said confirm pick hand describe prove few plus bit check try spoke upset today yesterday slightly missing morning afternoon evening night room floor outside near full sort "
  + "between shape shaped underneath under way keeps stuffed insisted monday tuesday wednesday thursday friday saturday sunday").split(" "));
const SAME = { gray: "grey", kitty: "cat", kitten: "cat", puppy: "dog", doggy: "dog", bunny: "rabbit", teddy: "bear",
  broken: "crack", cracked: "crack", scratched: "scratch", torn: "tear", ripped: "tear", rip: "tear", stained: "stain", dented: "dent", chipped: "chip",
  initial: "initials", engraving: "engraved", keyring: "keychain", mum: "mother", mom: "mother", dad: "father", fingertip: "finger", smiley: "smile", smiling: "smile",
  drawing: "doodle", picture: "photo", message: "note", taped: "tape", sewed: "sewn", stitched: "sewn", mended: "sewn", darned: "sewn", wrapped: "wrap", wound: "wrap", fabric: "cloth", sharpie: "marker", len: "lens", canva: "canvas",
  two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twelve: "12", twenty: "20", thirty: "30", january: "1", february: "2", march: "3", april: "4", june: "6", july: "7", august: "8", september: "9", october: "10", november: "11", december: "12" };

// How much it proves when somebody names this word. Two points are needed. What everybody would guess is worth little.
const COMMON = new Set("sticker crack scratch screen photo card receipt case paper cover money cash wallpaper stain plastic leather metal initials tag label keychain logo name strap".split(" "));
const ORDINARY = new Set(("folded behind thumb wrist arm cup seat section used half worn peeled peeling lot highlighter highlighted medical repaired starting two inner outer rubber elastic velvet wool cotton silk knitted embroidered thread stitching red-stitched tape tag label patch pin badge keychain charm strap lanyard ribbon pompom carabiner initials engraved letter number note doodle ticket coin bookmark dent tear chip bent hole "
  + "knot sewn stitched lid page pocket handle zipper zip corner bottom end middle edge finger band cushion sleeve lining pen marker ink cable plug battery button logo flower heart star word text "
  + "wood wooden glass key piece strip half first last second ear lens frame sole heel canvas string cord spine pouch tip end buckle chain collar cuff wheel date year day box pack pair school work bus home "
  // and what strangers tried most in our test mails
  + "id student bottle ring phone brand company loop library slot cloth scuff holder pass clip protector frayed lock mark clear worn arm stripe fob torch loose velcro hinge pad bank boarding memory song lyric").split(" "));

const any = (list) => new RegExp(`\\b(?:${list})\\b`, "gi");
const table = (o) => Object.entries(o).map(([key, list]) =>
  [key, any(list.split("|").sort((a, b) => b.length - a.length).join("|"))]);
const ITEM_RX = table(ITEMS), COLOR_RX = table(COLORS), PLACE_RX = table(PLACES), CUE_RX = any(CUES);

const hits = (rows, text) => rows.flatMap(([key, rx]) => [...text.matchAll(rx)].map((m) => ({ key, at: m.index, end: m.index + m[0].length, word: m[0].toLowerCase() })))
  .sort((a, b) => a.at - b.at || b.end - a.end);

const stem = (w) => (w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : /(x|ch|sh|ss)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
/** Words that carry meaning, in one spelling. */
export function words(text) {
  const out = new Set();
  // Two initials are one fact, however they are written: "ZK", "Z and K", "Z. K."
  text = text.replace(/\b([A-Z])(?:[.\s]|&|and\b)+([A-Z])\b\.?|\b(?!ID|TV|OK|PM|AM)([A-Z]{2})\b/g, (_, a, b, ab) => { out.add(ab || a + b); return " "; });
  for (const raw of text.toLowerCase().replace(/\b(twenty|thirty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => +SAME[a] + +SAME[b]).replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/[’']s\b/g, "").replace(/[’']/g, "").match(/[a-z]{2,}|\d+/g) || []) {
    if (STOP.has(raw)) continue;
    if (/^\d+$/.test(raw)) { out.add(/^(19|20)\d\d$/.test(raw) ? raw.slice(2) : raw.replace(/^0+(?=\d)/, "")); continue; } // 06.09.19 = 6 September 2019
    const w = stem(raw);
    if (!STOP.has(w)) out.add(SAME[raw] || SAME[w] || w);
  }
  return [...out];
}
export const colorOf = (word) => COLOR_RX.find(([, rx]) => word.match(rx))?.[0] || null;
export const weight = (word) => (/^[A-Z]{2}$/.test(word) ? 3 : COMMON.has(word) ? 0.5 : colorOf(word) || ORDINARY.has(word) ? 1 : 2);

/** The new part of a reply: no quoted history, no signature. */
export function newText(text) {
  const lines = String(text || "").slice(0, 5000).replace(/\r\n?/g, "\n").split("\n");
  const cut = lines.findIndex((l) => /^\s*(>|-- ?$|-{3,}\s*original message|On .{5,120} wrote:\s*$)/i.test(l));
  return (cut < 0 ? lines : lines.slice(0, cut)).join("\n").trim();
}

/** found | lost | null */
export function intentOf(text) {
  const t = text.replace(/[’]/g, "'").replace(/\blost (property|and found|& found)\b|\blost-and-found\b/gi, " ")
    ;
  const says = (rx) => rx.test(t);
  if (says(/\bfound (it|them) (missing|gone)\b/i)) return "lost";
  const whose = [...t.matchAll(/\b(?:my|our) ([^.,;!?\n]{3,40})/gi)].some(([, rest]) => { const h = hits(ITEM_RX, rest)[0]; return h && !/\b(found|find|saw|spotted|picked|noticed|at|in|on)\b/i.test(rest.slice(0, h.at)); });
  if (whose || says(/\b(has|have|had|'ve)\b[^.!?\n]{0,20}\b(misplaced|mislaid|lost)\b|\b(trying to find|looking for|searching for)\b/i)) return "lost"; // "my bike helmet". A finder does not say that
  if (says(/\b(was|were) (found|left|forgotten|handed in|hanging|lying)\b|\b(i|we)('ve| have)? (gave|given|handed|took|taken|brought|put|kept|left) (it|them|him|her)\b/i) && !says(/\b(i|we|my \w+)\b[^.!?\n]{0,30}\b(lost|misplaced|mislaid|forgot|forgotten|missing)\b|\blost (my|our|a|an)\b|\b(misplaced|mislaid|trying to find|looking for|searching for)\b/i)) return "found";
  if (says(/^\W*(?:(?:hi|hello|hey|dear \w+)\b\W*)?found\b(?! (?:my|our)\b)/i)) return "found";
  if (says(/\b(i|we)('ve| have)?( just| also)? (found|picked up|came across|noticed|spotted)\b(?! (my|our)\b)/i)) return "found";
  // The writer, or someone of theirs, is the one who lost it.
  if (says(/\b(i|we|my \w+)\b[^.!?\n]{0,30}\b(lost|misplaced|mislaid|left|dropped|forgot|forgotten|missing)\b/i)
    || says(/\b(lost|misplaced|mislaid|left|dropped|forgot|missing|looking for|found|seen) (my|our)\b|\b(my|our)\b[^.!?\n]{0,40}\b(missing|gone|stolen|lost)\b/i)
    || says(/\b(can'?t|cannot|can not|couldn'?t) find\b|\b(anyone|anybody|someone|somebody)\b[^.!?\n]{0,30}\b(found|find|seen|picked|handed)\b/i)) return "lost";
  if (says(/\b(found|picked up|handed|handed in|turned in|came across|left|forgotten|forgot|lying|hanging|abandoned|someone (lost|dropped)|dropped (his|her|their))\b/i)) return "found";
  // No such verb. Owners speak of "my" things, finders of a thing that is somewhere and who keeps it now.
  if (says(/\b(my|our)\b[^.!?\n]{0,25}\b(is|was|are|were|has|have|might|must|may)\b/i) && typeOf(t)) return "lost";
  if (says(/\b(is|was|are|were) (still )?(on|in|at|under|by|near|behind|beside|next to|outside)\b|\b(has|have|keeping|kept|keep) (it|them)\b|\bwho(se| does| is)\b|\bthey are in\b/i) && typeOf(t)) return "found";
  if (says(/\b(lost|misplaced|mislaid|missing)\b/i)) return "lost";
  return null;
}

function typeOf(text) {
  const all = hits(ITEM_RX, text).filter((h, i, a) => !a.some((o) => o !== h && o.at <= h.at && o.end >= h.end && o.end - o.at > h.end - h.at));
  if (!all.length) { // not in the list: take the noun itself, "a tuning fork was left", "lost my kite"
    const m = text.match(/\b(?:a|an|my|our|his|her|the|some)\s+([a-z][a-z' -]{2,40}?)(?=\s+(?:at|in|on|near|from|outside|under|by|was|were|is|are|that|with|which|i|and|to|last|left|yesterday|today)\b|[.,;!?\n]|$)/i);
    const word = m && words(m[1]).filter((w) => !colorOf(w) && !BRANDS.includes(w)).at(-1);
    return word ? { key: word, at: m.index, end: m.index + m[0].length, word } : null;
  }
  const verb = text.search(/\b(found|find|lost|misplaced|missing|picked up|left|dropped|forgot|handed in|turned in)\b/i);
  const active = /\b(i|we)\b[^.!?\n]{0,30}$/i.test(text.slice(0, verb)) || /^\W*(?:(?:hi|hello|hey)\W*)?(?:lost|found)\b/i.test(text);
  const before = all.findLastIndex((h) => h.at < verb && !/[.!?\n]/.test(text.slice(h.end, verb)));
  let i = all.findIndex((h) => h.at > verb);
  if (i < 0 || (!active && before >= 0)) i = Math.max(0, before); // "a hat was left on the book shelf"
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

// Where it was and what the finder did with it is no secret detail. Neither is "Regards, Joyce".
const STORY = /\b(found|find|left|picked up|came across|lying|handed|gave|give|taken|took|put it|put them|reception|front desk|manager|staff|contact|reply|regards|thanks|thank you|cheers|sincerely|hope|safe|whose|owner|email|emailing|posted|no one|nobody|today|yesterday|morning|afternoon|evening)\b|^\W*(i|we|please|come|can|could|let|hi|hello|dear|good)\b/i;

/** What is left of a finder's mail when the story is taken out: things only the owner would know. */
function marksOf(text, type) {
  const marks = [], weak = [], item = type ? words(type.word) : [];
  for (const sentence of text.split(/(?:[;!?\n]|\.(?!\d))+/)) { // not inside 06.09.19
    const parts = [];
    for (const part of sentence.split(/,\s*(?=(?:and|with|it|there|a|an|the|so|but|i|found|left|plus|someone|somebody)\b)|\s+(?=plus\b)|\s+and (?=(?:a|an|it|there|the|has|some)\b)|\s+(?=with\b|but\b|somebody\b|someone\b)/i)) {
      const cue = CUE_RX.test(part) && !/\b(found|picked up|handed)\b/i.test(part);
      CUE_RX.lastIndex = 0;
      const told = words(part).filter((w) => !item.includes(w));
      const names = item.length && words(part).some((w) => item.includes(w)); // "brown wallet outside Tesco" is the report itself
      const inPocket = part.match(/\b(?:in(?:side)?|under|behind)\b[^,]{0,25}\b(?:pocket|lining|cover|case|sleeve|compartment|it|them)\b[^,]{0,12}\b(?:i|we) (?:found|saw)\b(.+)/i);
      if (inPocket) { parts.push(inPocket[1]); continue; } // "in one pocket I found a paper frog"
      if (cue || (!STORY.test(part) && !names && !hits(PLACE_RX, part).length && told.length >= 2)) parts.push(part);
      else if (parts.length && !STORY.test(part)) parts.push(`${parts.pop()} and ${part}`); // "initials and a date"
    }
    for (const part of parts) {
      const mark = { text: part.trim().replace(/^(and|but|with|plus)\s+/i, ""), words: words(part).filter((w) => !item.includes(w) && !BRANDS.includes(w)) };
      const special = mark.words.length > 1 && mark.words.some((w) => weight(w) >= 2 || colorOf(w)); // "engraved inside the band" is true of many rings
      (special && strength(mark) >= 2 ? marks : weak).push(mark);
    }
  }
  const all = { text: weak.map((m) => m.text).join(", "), words: [...new Set(weak.flatMap((m) => m.words))] };
  return all.words.length > 1 && strength(all) >= 2 ? [...marks, all] : marks; // "a cracked screen and a ticket in the case" is one good detail
}
export const strength = (mark) => mark.words.reduce((n, w) => n + weight(w), 0);

export function read(text, sentAt) {
  const type = typeOf(text);
  let colors = [];
  if (type) { // only colours said about the item itself: "black wallet", "the wallet is black", not "red sticker"
    const known = hits(ITEM_RX, text).filter((h) => h.key === type.key), mentions = known.length ? known : [type];
    const before = mentions.map((h) => text.slice(0, h.at).split(/[.;,!?\n]|\bwith\b/i).pop().split(/\s+/).slice(-5).join(" ")).join(" ");
    const after = mentions.map((h) => text.slice(h.end, h.end + 30).split(/[.;!?\n]|\b(?:with|has|have|and an?|its?)\b/i)[0]).join(" "); // "my watch, silver"
    const it = [...text.matchAll(/\b(?:it'?s|it is|it was|they are|they were|colou?r(?: is|:)?)\s+(?:a |dark |light |all |mostly )*([a-z]+)/gi)].map((m) => m[1]).join(" ");
    colors = [...new Set(hits(COLOR_RX, `${before} ${after} ${it}`).map((h) => h.key))];
  }
  const low = text.toLowerCase();
  return {
    type: type?.key || null,
    also: [...new Set(hits(ITEM_RX, text.split(/(?<=[.!?\n])\s/).filter((s) => s.trim().length > 2).slice(0, 2).join(" ")).map((h) => h.key))], // other names near the start
    colors,
    brand: BRANDS.find((b) => new RegExp(`\\b${b}\\b`).test(low.replace(/north face/g, "northface").replace(/ray-?\s?ban/g, "rayban").replace(/hydro flask/g, "hydroflask"))) || null,
    places: [...new Set(hits(PLACE_RX, text).filter((h, i, a) => !a.some((o) => o !== h && o.at <= h.at && o.end >= h.end && o.end - o.at > h.end - h.at)).map((h) => h.key))],
    day: dayOf(text, sentAt),
    marks: marksOf(text, type),
    words: words(text),
  };
}
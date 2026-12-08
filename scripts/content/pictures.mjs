// Finds an ARASAAC pictogram (arasaac.org, CC BY-NC-SA 4.0) for each island word
// and writes src/content/pictures.json ({ wordKey: pictogramId }).
// Only exact keyword matches are used, so a word gets no picture rather than a wrong one.
// Results are cached in scripts/content/arasaac-cache.json, so reruns only ask for new words.
// Run: node scripts/content/pictures.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ISLANDS = 'src/content/islands';
const OUT = 'src/content/pictures.json';
const CACHE = 'scripts/content/arasaac-cache.json';
const API = 'https://api.arasaac.org/v1/pictograms/de/search/';

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const wordKey = (w) => (w.article ? `${w.article} ${w.de}` : w.de).toLowerCase();

const words = new Map();
for (const file of readdirSync(ISLANDS).filter((f) => f.endsWith('.json'))) {
  const island = JSON.parse(readFileSync(join(ISLANDS, file), 'utf8'));
  for (const w of island.words) if (!words.has(wordKey(w))) words.set(wordKey(w), w);
}

/** The word as ARASAAC lists it: no "sich", no trailing preposition. */
function searchTerm(w) {
  if (!['noun', 'verb', 'adj', 'adv'].includes(w.type)) return null;
  let term = w.de.replace(/^sich /, '').replace(/ (von|auf|mit)$/, '').trim();
  if (/[…?!]/.test(term)) return null;
  return term;
}

async function lookup(term) {
  if (term in cache) return cache[term];
  let id = null;
  try {
    const res = await fetch(API + encodeURIComponent(term), { headers: { 'User-Agent': 'sprachinseln-content-script' } });
    if (res.ok) {
      const items = await res.json();
      const exact = items.find((item) =>
        (item.keywords ?? []).some((k) => k.keyword?.toLowerCase() === term.toLowerCase()),
      );
      id = exact?._id ?? null;
    }
  } catch (error) {
    console.warn(`  ! ${term}: ${error.message}`);
    return null; // not cached: try again next run
  }
  cache[term] = id;
  await new Promise((r) => setTimeout(r, 80));
  return id;
}

const pictures = {};
let done = 0;
for (const [key, w] of words) {
  const term = searchTerm(w);
  if (term) {
    const id = await lookup(term);
    if (id) pictures[key] = id;
  }
  if (++done % 100 === 0) {
    console.log(`${done}/${words.size}`);
    writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  }
}

writeFileSync(CACHE, JSON.stringify(cache, null, 1));
writeFileSync(OUT, JSON.stringify(pictures, null, 1) + '\n');
console.log(`Pictures for ${Object.keys(pictures).length} of ${words.size} words`);

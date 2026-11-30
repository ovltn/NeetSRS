// Rebuilds the bundled problem catalog and the NeetCode roadmaps from neetcode.io alone.
//
//   node scripts/build-catalog.mjs
//
// neetcode.io's main bundle embeds its problem list. Each entry's `code` starts with the LeetCode
// number cards are keyed by (`0217-contains-duplicate`); entries without one are skipped. The
// `blind75`, `neetcode150` and `neetcode250` flags and `pattern` give the roadmaps, in the order
// neetcode.io lists them.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const SITE = 'https://neetcode.io/';
const CATALOG_FILE = 'public/data/neetcode-catalog-v1';
const ROADMAP_DIR = 'public/data/roadmaps';
const ROADMAPS = [
  { id: 'blind-75', name: 'Blind 75', flag: 'blind75' },
  { id: 'neetcode-150', name: 'NeetCode 150', flag: 'neetcode150' },
  { id: 'neetcode-250', name: 'NeetCode 250', flag: 'neetcode250' },
];
// neetcode.io gives the wrong LeetCode number for these.
const NUMBER_FIXES = { 'neighboring-bitwise-xor': '2683' };

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

/** The `{problem:"…",ncLink:"…",code:"…"}` literals in NeetCode's bundle, as plain objects. */
function parseProblemList(bundle) {
  return (bundle.match(/\{problem:"[^{}]*\}/g) ?? []).map((literal) =>
    Object.fromEntries(
      [...literal.matchAll(/(\w+):("(?:[^"\\]|\\.)*"|!0|!1)/g)].map(([, key, value]) => [
        key,
        value === '!0' ? true : value === '!1' ? false : JSON.parse(value),
      ])
    )
  );
}

function writeJson(path, value) {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  writeFileSync(path, text);
  return text;
}

const html = await get(SITE);
const bundleName = html.match(/src="(main\.[0-9a-f]+\.js)"/)?.[1];
if (!bundleName) throw new Error('main.*.js not found on neetcode.io');
const listed = parseProblemList(await get(SITE + bundleName))
  .filter((entry) => entry.ncLink)
  .map((entry) => {
    const slug = entry.ncLink.replace(/\/$/, '');
    const number = entry.code?.match(/^(\d+)-/)?.[1];
    return { ...entry, slug, frontendId: NUMBER_FIXES[slug] ?? (number && String(Number(number))) };
  });

const catalog = {};
const unnumbered = [];
for (const entry of listed) {
  if (!entry.frontendId) {
    unnumbered.push(entry.slug);
    continue;
  }
  const existing = catalog[entry.frontendId];
  if (existing) throw new Error(`${entry.slug} and ${existing.slug} both have LeetCode number ${entry.frontendId}`);
  catalog[entry.frontendId] = {
    frontendId: entry.frontendId,
    title: entry.problem,
    slug: entry.slug,
    difficulty: entry.difficulty.toLowerCase(),
    isPaidOnly: entry.pro === true,
    sources: ['neetcode.io'],
    ...(/^[A-Za-z0-9_-]{11}$/.test(entry.video ?? '')
      ? { youtubeUrl: `https://www.youtube.com/watch?v=${entry.video}` }
      : {}),
  };
}

const count = Object.keys(catalog).length;
if (count < 500) throw new Error(`Only ${count} problems parsed; NeetCode's bundle format probably changed`);

const sorted = Object.fromEntries(Object.entries(catalog).sort(([a], [b]) => (a < b ? -1 : 1)));
const text = writeJson(`${CATALOG_FILE}.json`, sorted);
writeFileSync(`${CATALOG_FILE}.sha256`, `${createHash('sha256').update(text).digest('hex')}\n`);
console.log(`${count} problems written; ${unnumbered.length} skipped without a LeetCode number`);

for (const { id, name, flag } of ROADMAPS) {
  const groups = [];
  for (const entry of listed.filter((entry) => entry[flag])) {
    if (!entry.frontendId) throw new Error(`${name} lists ${entry.slug}, which has no LeetCode number`);
    let group = groups.find((group) => group.name === entry.pattern);
    if (!group) {
      group = {
        id: entry.pattern
          .toLowerCase()
          .replaceAll('&', 'and')
          .replace(/[^a-z0-9]+/g, '-'),
        name: entry.pattern,
        frontendIds: [],
      };
      groups.push(group);
    }
    group.frontendIds.push(entry.frontendId);
  }
  if (groups.length === 0) throw new Error(`No ${name} problems found; NeetCode's bundle format probably changed`);
  writeJson(`${ROADMAP_DIR}/${id}.json`, { id, name, sourceUrl: `${SITE}practice/practice/${flag}`, groups });
  console.log(`${name}: ${groups.reduce((total, group) => total + group.frontendIds.length, 0)} problems`);
}

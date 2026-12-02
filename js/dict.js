// Offline dictionary lookup over WordNet shards in dict/<letter>.json.
let EXC = {};
export function setExceptions(e) { EXC = e || {}; }

const RULES = [
  ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['ies', 'y'], ['s', ''],
  ['ied', 'y'], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'],
  ['er', ''], ['est', ''], ['er', 'e'], ['est', 'e'], ['ier', 'y'], ['iest', 'y'],
];

export function clean(word) {
  return String(word || '')
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .replace(/'s$/, '');
}

/** Morphy-style candidate base forms, most likely first. */
export function candidates(word) {
  const w = clean(word);
  if (!w) return [];
  const out = [w, ...(EXC[w] || [])];
  for (const [suf, rep] of RULES) {
    if (w.length > suf.length + 1 && w.endsWith(suf)) {
      const base = w.slice(0, -suf.length) + rep;
      out.push(base);
      // doubled consonant: "running" → "runn" → "run"
      if (rep === '' && /([b-df-hj-np-tv-z])\1$/.test(base)) out.push(base.slice(0, -1));
    }
  }
  return [...new Set(out)];
}

const shards = new Map();
const defaultFetch = async (name) => {
  const r = await fetch(new URL(`../dict/${name}.json`, import.meta.url));
  if (!r.ok) throw new Error(`dict shard ${name}: ${r.status}`);
  return r.json();
};
function shard(name, fetchShard) {
  if (!shards.has(name)) shards.set(name, fetchShard(name).catch((e) => { shards.delete(name); throw e; }));
  return shards.get(name);
}

let excLoaded = null;
/**
 * First candidate with an entry; if that is the inflected word itself and a base
 * form also exists (running → run), the base is returned too.
 * @returns {Promise<{word:string, senses:[string,string][], base?:{word:string, senses:[string,string][]}}|null>}
 */
export async function lookup(word, fetchShard = defaultFetch) {
  if (fetchShard === defaultFetch && !excLoaded) {
    excLoaded = shard('exc', fetchShard).then(setExceptions).catch(() => { excLoaded = null; });
    await excLoaded;
  }
  const found = [];
  for (const c of candidates(word)) {
    const key = 'a' <= c[0] && c[0] <= 'z' ? c[0] : '_';
    const entry = (await shard(key, fetchShard))[c];
    if (entry && entry.length) found.push({ word: c, senses: entry });
    if (found.length === 2 || (found.length === 1 && found[0].word !== candidates(word)[0])) break;
  }
  if (!found.length) return null;
  return found[1] ? { ...found[0], base: found[1] } : found[0];
}

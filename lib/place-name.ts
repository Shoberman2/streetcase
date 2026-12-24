const cache = new Map<string, string[]>();

function plain(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'`\u2018\u2019\u02bb.]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** A place name the ways people type it: "st louis", "saint louis" and "stlouis" for St. Louis. */
function spellings(name: string) {
  let forms = cache.get(name);
  if (!forms) {
    const n = plain(name);
    const short = n.replace(/\bsaint\b/g, "st").replace(/\bsainte\b/g, "ste").replace(/\bmount\b/g, "mt");
    const long = n.replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").replace(/\bmt\b/g, "mount");
    forms = [...new Set([n, short, long])];
    cache.set(name, forms);
  }
  return forms;
}

/** Where `query` sits in `name`: 0 at the start, 1 at the start of a later word, 2 inside a word, -1 not there. */
export function placeMatch(name: string, query: string) {
  const q = plain(query);
  if (!q) return -1;
  const forms = spellings(name);
  if (forms.some((n) => n.startsWith(q))) return 0;
  if (forms.some((n) => n.includes(` ${q}`))) return 1;
  if (forms.some((n) => n.includes(q))) return 2;
  // "o fallon" and "ofallon", "mc carr" and "mccarr"
  const joined = q.replace(/ /g, "");
  return forms.some((n) => n.replace(/ /g, "").startsWith(joined)) ? 1 : -1;
}
